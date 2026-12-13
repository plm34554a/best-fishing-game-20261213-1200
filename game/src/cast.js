// cast.js — aiming, the charged cast against the wind, bobber physics,
// and the waiting game: shadow fish circle, nibbles tease, then the bite.

import { SPOTS, VIEW, spotAt } from './data.js';
import { pickSpecies, spawnShadows, updateShadows } from './fish.js';
import { gearStats, say } from './state.js';
import { addRipple, addSplash } from './water.js';
import { clamp, easeInOut } from './rng.js';
import { sfx } from './audio.js';

export const surfaceY = (x) => 472 - (x - 300) * 0.062; // perspective: far water sits higher

export function handPos() {
  return { x: VIEW.anglerX + 30, y: VIEW.pierY - 58 };
}

// Rod tip from phase: raised while aiming, drawn back on the charge,
// bent toward the fish under tension.
export function rodTip(g) {
  const hand = handPos();
  const len = 158 + g.gear.rod * 14;
  let angle = -0.82; // up and to the right
  if (g.phase === 'aim' && g.aim.charging) angle = -0.82 - g.aim.power * 0.55;
  if (g.phase === 'casting' && g.cast) angle = -1.35 + easeInOut(g.cast.t / g.cast.dur) * 1.15;
  if (g.phase === 'waiting') angle = -0.62 + Math.sin(g.t * 1.7) * 0.02;
  if (g.phase === 'fight' && g.fight) angle = -0.95 + clamp(g.fight.tension / 160, 0, 0.75);
  if (g.phase === 'landed') angle = -1.15;
  return { x: hand.x + Math.cos(angle) * len, y: hand.y + Math.sin(angle) * len, angle, len };
}

// Power the aim marker asks for; the meter shows this as the sweet notch.
export function requiredPower(g) {
  return clamp((g.aim.x - 262) / 748, 0.12, 1);
}

export function beginCharge(g) {
  if (g.phase !== 'aim') return;
  g.aim.charging = true;
  g.aim.power = 0;
  g.aim.dir = 1;
}

export function updateCharge(g, dt) {
  if (!g.aim.charging) return;
  g.aim.power += g.aim.dir * dt * 0.85;
  if (g.aim.power >= 1) { g.aim.power = 1; g.aim.dir = -1; }
  if (g.aim.power <= 0) { g.aim.power = 0; g.aim.dir = 1; }
}

export function releaseCast(g) {
  if (g.phase !== 'aim' || !g.aim.charging) return;
  g.aim.charging = false;
  const stats = gearStats(g);
  const scatter = (g.rng.next() * 2 - 1) * stats.aimError * (0.4 + g.aim.power);
  const windPush = g.wind * 46 * g.aim.power;
  let landX = 262 + g.aim.power * 748 + windPush + scatter;
  landX = clamp(landX, 282, Math.min(stats.maxReach, VIEW.panelX - 12));
  const tip = rodTip(g);
  g.cast = {
    x: tip.x, y: tip.y, fromX: tip.x, fromY: tip.y,
    landX, landY: surfaceY(landX),
    t: 0, dur: 0.55 + Math.abs(landX - tip.x) / 900,
    power: g.aim.power,
  };
  g.phase = 'casting';
  g.casts += 1;
  sfx.cast();
}

export function updateCast(g, dt) {
  const c = g.cast;
  if (!c) return;
  c.t += dt;
  const k = clamp(c.t / c.dur, 0, 1);
  c.x = c.fromX + (c.landX - c.fromX) * k;
  const arc = Math.sin(k * Math.PI) * (120 + c.power * 130);
  c.y = c.fromY + (c.landY - c.fromY) * k - arc;
  if (k >= 1) landBobber(g);
}

function landBobber(g) {
  const c = g.cast;
  const spot = spotAt(c.landX);
  g.spotIndex = SPOTS.indexOf(spot);
  g.baitUsed = g.gear.bait > 0;
  if (g.baitUsed) g.gear.bait -= 1;
  g.bobber = {
    x: c.landX, y: c.landY, dip: 0, spot,
    state: 'waiting',           // waiting | nibble | bite | gone
    interest: 0,
    timer: 0,
    nextEvent: g.rng.range(1.6, 3.2),
    nibblesLeft: g.rng.int(1, 3),
    biteWindow: 0,
    biter: pickSpecies(g, spot),
    patience: 13,
  };
  g.cast = null;
  g.phase = 'waiting';
  spawnShadows(g, spot);
  addSplash(g, c.landX, c.landY, 0.55);
  addRipple(g, c.landX, c.landY, 0.8);
  sfx.plop();
  say(g, `${spot.name} · ${spot.depth.toFixed(1)} m deep${g.baitUsed ? ' · glow grub on' : ' · no bait left'}`, 2.6);
}

// How fast the school commits: spot depth, feeding hours, lure, bait,
// weather and dusk light all move the needle.
function interestRate(g) {
  const b = g.bobber;
  const [h0, h1] = b.biter.hours;
  let rate = 0.115;
  if (g.hours >= h0 && g.hours <= h1) rate *= 1.5;
  if (b.biter.lure === g.gear.lure) rate *= 1.45;
  if (g.baitUsed) rate *= 1.5;
  rate *= g.weather.bite;
  if (g.hours > 17.5) rate *= gearStats(g).duskBoost;
  rate *= 1.15 - b.spot.depth * 0.045; // deep water is slower to wake
  return rate;
}

export function updateWaiting(g, dt) {
  const b = g.bobber;
  if (!b) return;
  b.timer += dt;
  b.interest = clamp(b.interest + interestRate(g) * dt, 0, 1);
  updateShadows(g, dt, b.interest);

  // Bobber rides the surface; dips on nibble/bite.
  const bob = Math.sin(g.t * 2.6 + b.x) * 2.2;
  if (b.state === 'bite') {
    b.dip = Math.min(16, b.dip + dt * 90);
    b.biteWindow -= dt;
    if (b.biteWindow <= 0) {
      b.state = 'gone';
      g.shadows = [];
      say(g, 'Too slow — it spat the hook and melted away.', 3);
      endWait(g);
      return;
    }
  } else if (b.state === 'nibble') {
    b.dip = Math.max(0, 5.5 - Math.abs(b.timer - b.nibbleAt) * 22);
    if (b.timer > b.nibbleAt + 0.45) { b.state = 'waiting'; b.dip = 0; }
  } else {
    b.dip = Math.max(0, b.dip - dt * 26);
  }
  b.y = surfaceY(b.x) + bob + b.dip;

  if (Math.random() < dt * 0.5) addRipple(g, b.x, surfaceY(b.x), 0.35);

  if (b.state === 'waiting' && b.timer >= b.nextEvent) {
    if (b.nibblesLeft > 0 && b.interest < 0.92) {
      // A tease: small dip, one ring, no splash. Striking now spooks them.
      b.nibblesLeft -= 1;
      b.state = 'nibble';
      b.nibbleAt = b.timer;
      b.nextEvent = b.timer + g.rng.range(1.4, 2.8) / (0.5 + b.interest);
      addRipple(g, b.x, surfaceY(b.x), 0.5);
      sfx.nibble();
    } else if (b.interest > 0.55) {
      b.state = 'bite';
      b.biteWindow = 0.85 + g.gear.rod * 0.14;
      addSplash(g, b.x, surfaceY(b.x), 0.9);
      addRipple(g, b.x, surfaceY(b.x), 1.3);
      g.shake = Math.max(g.shake, 3);
      sfx.bite();
    } else {
      b.nextEvent = b.timer + 1.2;
    }
  }

  if (b.timer > b.patience) {
    say(g, 'Nothing but rings. Reel in and try another spot or hour.', 3.2);
    endWait(g);
  }
}

function endWait(g) {
  g.bobber = null;
  g.shadows = [];
  g.phase = 'aim';
}

// Strike! Returns 'hooked' | 'spooked' | 'empty' for main to act on.
export function tryHook(g) {
  const b = g.bobber;
  if (!b || g.phase !== 'waiting') return 'empty';
  if (b.state === 'bite') return 'hooked';
  if (b.state === 'nibble') {
    addSplash(g, b.x, surfaceY(b.x), 0.7);
    say(g, 'That was only a nibble — the school scattered!', 3);
    endWait(g);
    return 'spooked';
  }
  say(g, 'You reel in an untouched grub.', 2.2);
  endWait(g);
  return 'empty';
}
