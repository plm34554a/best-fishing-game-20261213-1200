// reel.js — the fight: hold to reel, ease off on the surge. Tension is
// the whole game — haul into the red and the line snaps, let it go slack
// while the fish runs and the hook falls out.

import { VIEW } from './data.js';
import { fishPixels, rollWeight } from './fish.js';
import { gearStats, recordCatch, say, toast } from './state.js';
import { addRipple, addSplash, } from './water.js';
import { surfaceY } from './cast.js';
import { clamp } from './rng.js';
import { sfx } from './audio.js';

export function startFight(g) {
  const b = g.bobber;
  const species = b.biter;
  const { kg, stars } = rollWeight(g, species);
  g.fight = {
    species, kg, stars,
    spot: b.spot,
    x: b.x, y: surfaceY(b.x) + 46,
    distance: clamp((b.x - 250) / 7.4, 26, 102), // metres of line out
    tension: 34,
    stamina: 1,
    fatigue: 0,              // grows all fight, so no fight stalls forever
    state: 'run',            // run | rest | surge | jump | landed | lost
    stateT: 0,
    nextSurge: g.rng.range(1.6, 3.0),
    slackT: 0,
    reelHeld: false,
    clickT: 0,
    jumpT: 0,
    heading: 1,
    wiggle: 0,
    landT: 0,
  };
  g.bobber = null;
  g.shadows = [];
  g.phase = 'fight';
  addSplash(g, g.fight.x, surfaceY(g.fight.x), 1.1);
  sfx.hook();
  say(g, 'Hooked! Hold to reel — ease off when it surges!', 3);
}

// One fight tick. Returns 'fighting' | 'landed' | 'snapped' | 'thrown'.
export function updateFight(g, dt) {
  const f = g.fight;
  if (!f) return 'fighting';
  const stats = gearStats(g);
  f.fatigue = clamp(f.fatigue + dt * 0.016, 0, 0.65);
  const power = f.species.fight * (0.7 + f.kg / Math.max(1, f.species.kg[1]) * 0.7) * (1 - f.fatigue * 0.55);
  f.stateT += dt;
  f.wiggle += dt * (6 + power * 5 + (f.state === 'surge' ? 7 : 0));

  // Fish behaviour cycle: runs and rests, with telegraphed surges.
  if (f.state === 'run' || f.state === 'rest') {
    f.nextSurge -= dt * (0.6 + f.stamina * 0.7);
    if (f.nextSurge <= 0 && f.stamina > 0.08) {
      f.state = 'surge';
      f.stateT = 0;
      f.surgeDur = g.rng.range(0.8, 1.5);
      sfx.surge();
      say(g, 'It surges — let the line run!', 1.4);
    } else if (f.stateT > g.rng.range(1.4, 2.4)) {
      f.state = f.state === 'run' ? 'rest' : 'run';
      f.stateT = 0;
    }
  } else if (f.state === 'surge' && f.stateT > f.surgeDur) {
    f.state = 'rest';
    f.stateT = 0;
    f.nextSurge = g.rng.range(1.8, 3.4) / Math.max(0.35, f.stamina);
  }

  const fishPull = f.state === 'surge' ? 46 * power
    : f.state === 'run' ? 17 * power * f.stamina
    : 5 * power * f.stamina;

  // The fish always loads the line; reeling loads it more, giving line
  // unloads it — but a surge can out-pull your release.
  f.tension += fishPull * 0.55 * dt;
  if (f.reelHeld) {
    f.tension += 34 * dt * stats.reelPower;
    const inZone = f.tension > 22 && f.tension < stats.tensionCap * 0.86;
    const gain = (inZone ? 7.0 : 3.8) * stats.reelPower / (0.8 + power * 0.55);
    f.distance -= gain * dt * (f.state === 'surge' ? 0.2 : 1);
    if (inZone) f.stamina -= dt * 0.05 * (1.6 - power * 0.5);
    f.clickT -= dt;
    if (f.clickT <= 0) { f.clickT = 0.09; sfx.reelClick(); }
  } else {
    f.tension -= 38 * dt;
    f.distance += (f.state === 'surge' ? 9.5 * power : f.state === 'run' ? 2.4 * power * f.stamina : -0.4) * dt;
    f.stamina = clamp(f.stamina + dt * 0.012, 0, 1);
  }
  f.tension = clamp(f.tension, 0, stats.tensionCap * 1.25);
  f.distance = clamp(f.distance, 0, 118);
  f.stamina = clamp(f.stamina, 0, 1);

  // Failure modes.
  if (f.tension >= stats.tensionCap) {
    sfx.snap();
    addSplash(g, f.x, surfaceY(f.x), 1.2);
    say(g, `Snap! The ${f.species.name} took your lure with it.`, 3.4);
    g.fight = null;
    g.phase = 'aim';
    return 'snapped';
  }
  if (f.tension < 4 && f.state !== 'rest') f.slackT += dt; else f.slackT = Math.max(0, f.slackT - dt * 2);
  if (f.slackT > 1.6) {
    say(g, `Slack line — the ${f.species.name} shook the hook free.`, 3.4);
    g.fight = null;
    g.phase = 'aim';
    return 'thrown';
  }

  // Position: distance maps back onto the water; the fish darts side to side.
  const targetX = 258 + f.distance * 7.4;
  f.heading = targetX >= f.x ? 1 : -1;
  f.x += (targetX - f.x) * Math.min(1, dt * 2.6);
  const dart = Math.sin(g.t * (2.2 + power)) * (10 + power * 16) * f.stamina;
  f.y = surfaceY(f.x) + 34 + Math.sin(g.t * 3.1) * 12 + (f.state === 'surge' ? -14 : 8);

  // A tired fish near the pier may leap — pure theatre, splash included.
  if (f.jumpT > 0) {
    f.jumpT -= dt;
    const k = 1 - f.jumpT / 0.62;
    f.y = surfaceY(f.x) - Math.sin(k * Math.PI) * 86;
    f.jumpAngle = (k - 0.5) * -1.5 * f.heading;
    if (f.jumpT <= 0) { addSplash(g, f.x, surfaceY(f.x), 1.3); sfx.splash(true); }
  } else if (f.distance < 34 && f.stamina < 0.55 && g.rng.chance(dt * 0.35)) {
    f.jumpT = 0.62;
    addSplash(g, f.x, surfaceY(f.x), 0.9);
    sfx.splash();
  }

  if (Math.random() < dt * (f.state === 'surge' ? 9 : 3)) {
    addRipple(g, f.x + dart * 0.4, surfaceY(f.x), f.state === 'surge' ? 1.1 : 0.6);
  }

  if (f.distance <= 1.5 || (f.stamina <= 0.02 && f.distance < 16)) {
    return landFish(g);
  }
  return 'fighting';
}

function landFish(g) {
  const f = g.fight;
  const { entry, newly } = recordCatch(g, f, f.spot.name);
  g.landed = {
    species: f.species, kg: f.kg, stars: f.stars, value: entry.value,
    spot: f.spot.name, t: 0, fromX: f.x, fromY: f.y, quests: newly,
  };
  g.fight = null;
  g.phase = 'landed';
  g.shake = Math.max(g.shake, 4);
  addSplash(g, 300, surfaceY(300), 1.5);
  sfx.landed();
  toast(g, 330, 330, `+${entry.value} coins`, '#ffd76e');
  if (newly.length) sfx.quest();
  return 'landed';
}

// Landing animation progress 0..1: fish arcs from water to the net.
export function landedPose(g) {
  const l = g.landed;
  const k = clamp(l.t / 0.85, 0, 1);
  const netX = VIEW.anglerX + 96, netY = VIEW.pierY - 66;
  const x = l.fromX + (netX - l.fromX) * k;
  const y = l.fromY + (netY - l.fromY) * k - Math.sin(k * Math.PI) * 130;
  return { x, y, k, angle: -0.5 + k * 0.9, len: fishPixels(l.species, l.kg) };
}
