// main.js — boot, input (mouse + keyboard), the frame loop, and the
// ?seed= / ?shot= staging that renders representative scenes for the
// entry screenshots from real game state.

import { DAY_END, QUESTS, SHOP, SPOTS, VIEW, spotAt, speciesById } from './data.js';
import { beginCharge, releaseCast, tryHook, updateCast, updateCharge, updateWaiting } from './cast.js';
import { startFight, updateFight } from './reel.js';
import { drawScene } from './render.js';
import { advanceClock, buyItem, newGame, say } from './state.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const shot = params.get('shot');

let g = newGame(seed);
g.mouse = { x: -99, y: -99 };
g.buttons = [];
if (shot) stageShot(g, shot);

// ---------- input ----------

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.W / rect.width),
    y: (event.clientY - rect.top) * (VIEW.H / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  g.mouse = toGameCoords(event);
  if (g.phase === 'aim' && !g.overlay && g.mouse.x < VIEW.panelX) {
    g.aim.x = clamp(g.mouse.x, SPOTS[0].x0, VIEW.panelX - 14);
    g.spotIndex = SPOTS.indexOf(spotAt(g.aim.x));
  }
});

canvas.addEventListener('mousedown', (event) => {
  ensureAudio();
  g.mouse = toGameCoords(event);
  const hit = [...g.buttons].reverse().find((b) =>
    g.mouse.x >= b.x && g.mouse.x <= b.x + b.w && g.mouse.y >= b.y && g.mouse.y <= b.y + b.h);
  if (hit) { pressButton(hit.id); return; }
  pressAction();
});

window.addEventListener('mouseup', () => releaseAction());
canvas.addEventListener('mouseleave', () => { if (g.fight) g.fight.reelHeld = false; });

function pressAction() {
  if (g.overlay || g.paused || g.frozen) return;
  if (g.phase === 'title') { g.phase = 'aim'; say(g, 'Dawn on Lanternmere. Pick a spot and cast!', 3.4); return; }
  if (g.phase === 'aim') beginCharge(g);
  else if (g.phase === 'waiting') { if (tryHook(g) === 'hooked') startFight(g); }
  else if (g.phase === 'fight' && g.fight) g.fight.reelHeld = true;
  else if (g.phase === 'landed' && g.landed && g.landed.t > 0.8) finishLanded();
}

function releaseAction() {
  if (g.phase === 'aim' && g.aim.charging && !g.overlay) {
    releaseCast(g);
    if (advanceClock(g)) say(g, 'Last light — make this cast count.', 3);
  }
  if (g.fight) g.fight.reelHeld = false;
}

function finishLanded() {
  g.landed = null;
  g.phase = g.hours >= DAY_END ? 'summary' : 'aim';
  if (g.phase === 'summary') sfx.dusk();
}

function pressButton(id) {
  ensureAudio();
  if (id === 'start') { g.phase = 'aim'; say(g, 'Dawn on Lanternmere. Pick a spot and cast!', 3.4); }
  else if (id === 'shop') { if (g.phase === 'aim' || g.phase === 'title') g.overlay = 'shop'; }
  else if (id === 'close-shop' || id === 'close-help' || id === 'close-log') g.overlay = null;
  else if (id === 'help') g.overlay = 'help';
  else if (id === 'mute') { g.muted = toggleMute(); }
  else if (id === 'continue') finishLanded();
  else if (id === 'restart') restart();
  else if (id.startsWith('buy:')) {
    const item = SHOP.find((s) => s.id === id.slice(4));
    const result = buyItem(g, item);
    if (result === 'bought') { sfx.buy(); say(g, `${item.name} — yours.`, 2.4); }
    else if (result === 'equipped') { sfx.coin(); say(g, `${item.name} tied on.`, 2); }
    else if (result === 'poor') { sfx.denied(); say(g, 'Not enough coins yet — the lake provides.', 2.4); }
    else if (result === 'owned') say(g, 'Already in your tackle box.', 2);
  }
}

function restart() {
  const nextSeed = g.seed + 1;
  g = newGame(nextSeed);
  g.mouse = { x: -99, y: -99 };
  g.buttons = [];
  g.muted = isMuted();
  g.phase = 'aim';
  say(g, 'A new dawn on Lanternmere.', 3);
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === ' ') { event.preventDefault(); pressAction(); return; }
  if (key >= '1' && key <= '4' && g.phase === 'aim') {
    g.spotIndex = Number(key) - 1;
    const s = SPOTS[g.spotIndex];
    g.aim.x = (s.x0 + s.x1) / 2;
    say(g, `${s.name} — ${s.hint}`, 2.8);
  } else if (key === 'arrowleft' && g.phase === 'aim') {
    g.aim.x = clamp(g.aim.x - 26, SPOTS[0].x0, VIEW.panelX - 14);
    g.spotIndex = SPOTS.indexOf(spotAt(g.aim.x));
  } else if (key === 'arrowright' && g.phase === 'aim') {
    g.aim.x = clamp(g.aim.x + 26, SPOTS[0].x0, VIEW.panelX - 14);
    g.spotIndex = SPOTS.indexOf(spotAt(g.aim.x));
  } else if (key === 'b') g.overlay = g.overlay === 'shop' ? null : (g.phase === 'aim' || g.phase === 'title' ? 'shop' : g.overlay);
  else if (key === 'h') g.overlay = g.overlay === 'help' ? null : 'help';
  else if (key === 'l') g.overlay = g.overlay === 'log' ? null : 'log';
  else if (key === 'p') g.paused = !g.paused;
  else if (key === 'm') g.muted = toggleMute();
  else if (key === 'r') restart();
  else if (key === 'escape') g.overlay = null;
  else if (key === 'enter') pressAction();
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') releaseAction();
});

// ---------- frame loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!g.paused && !g.frozen) update(dt);
  drawScene(ctx, g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt) {
  g.t += dt;
  g.messageT = Math.max(0, g.messageT - dt);
  g.shake = Math.max(0, g.shake - dt * 14);
  g.ripples = g.ripples.filter((r) => (r.age += dt) < 1.6);
  g.splashes = g.splashes.filter((s) => (s.age += dt) < 0.9);
  g.floaters = g.floaters.filter((f) => (f.age += dt) < 1.6);
  if (g.overlay) return;

  if (g.phase === 'aim') {
    updateCharge(g, dt);
    if (g.hours >= DAY_END) { g.phase = 'summary'; sfx.dusk(); }
  } else if (g.phase === 'casting') updateCast(g, dt);
  else if (g.phase === 'waiting') updateWaiting(g, dt);
  else if (g.phase === 'fight') updateFight(g, dt);
  else if (g.phase === 'landed' && g.landed) g.landed.t += dt;
}

// ---------- screenshot staging (?shot=...) ----------
// Real game state, posed mid-action and frozen, so the screenshots are
// honest renders of the game's own code.

function seedLog(g, rows) {
  g.log = rows.map(([species, kg, value, clock, spot, stars]) => ({
    species, name: speciesById(species).name, kg, value, clock, spot, stars,
  }));
  g.caught = g.log.length;
  g.earned = g.log.reduce((sum, e) => sum + e.value, 0);
  g.coins = 40 + g.earned;
  g.questsDone = new Set(QUESTS.filter((q) => q.of(g) >= q.target).map((q) => q.id));
}

function stageShot(g, name) {
  g.frozen = true;
  g.t = 12.34;
  if (name === 'start') {
    g.phase = 'title';
    g.hours = 6.1;
    return;
  }
  if (name === 'aim' || name === 'wait') {
    g.hours = 7.3;
    seedLog(g, [['perch', 0.62, 14, 6.5, 'Reed Shallows', 2]]);
    g.casts = 2;
    if (name === 'aim') {
      g.phase = 'aim';
      g.spotIndex = 2;
      g.aim = { x: 736, power: 0.62, charging: true, dir: 1 };
    } else {
      g.phase = 'waiting';
      g.spotIndex = 1;
      g.bobber = {
        x: 566, y: 462, dip: 13, spot: SPOTS[1], state: 'bite',
        interest: 1, timer: 6, nextEvent: 99, nibblesLeft: 0,
        biteWindow: 0.8, biter: speciesById('trout'), patience: 16,
      };
      g.shadows = [0.4, 2.2, 4.1].map((angle, i) => ({
        species: speciesById(['trout', 'perch', 'bream'][i]),
        angle, radius: 58 + i * 22, depth: 30 + i * 18, speed: 0.4,
        boldness: 0.8, x: 566 + Math.cos(angle) * (58 + i * 22),
        y: 492 + i * 16, heading: Math.cos(angle),
      }));
    }
    return;
  }
  if (name === 'cover') {
    // Golden hour: a lantern koi leaps on a taut line, log full of the day.
    g.hours = 18.85;
    seedLog(g, [
      ['minnow', 0.24, 4, 6.2, 'Reed Shallows', 2],
      ['perch', 0.72, 16, 7.4, 'Reed Shallows', 2],
      ['bream', 1.46, 40, 9.8, 'Lily Cove', 2],
      ['trout', 1.12, 48, 11.6, 'Lily Cove', 2],
      ['pike', 2.85, 106, 14.2, 'Fallen Pier', 2],
      ['perch', 0.94, 21, 16.1, 'Lily Cove', 2],
      ['catfish', 3.4, 148, 17.9, 'Deep Channel', 3],
    ]);
    g.coins = 214;
    g.casts = 11;
    g.gear = { rod: 1, line: 1, lures: new Set(['fly', 'spoon', 'moth']), lure: 'moth', bait: 2, lantern: true };
    g.phase = 'fight';
    g.fight = {
      species: speciesById('koi'), kg: 1.9, stars: 3,
      spot: SPOTS[1], x: 512, y: 356, distance: 34, tension: 96,
      stamina: 0.34, fatigue: 0.4, state: 'run', stateT: 0, nextSurge: 9, slackT: 0,
      reelHeld: true, clickT: 0, jumpT: 0.34, jumpAngle: -0.42, heading: -1, wiggle: 2.2, landT: 0,
    };
    g.message = 'A Lantern Koi! Hold the tension in the green…';
    g.messageT = 99;
    return;
  }
  if (name === 'fight') {
    g.hours = 13.4;
    g.weather = { id: 'rain', name: 'Soft Rain', wind: -1, bite: 1.15, rare: 1.5, icon: '☂' };
    g.wind = -0.7;
    seedLog(g, [
      ['perch', 0.58, 11, 7.1, 'Reed Shallows', 1],
      ['bream', 1.02, 28, 9.3, 'Lily Cove', 2],
      ['trout', 0.87, 31, 11.2, 'Lily Cove', 1],
      ['perch', 0.81, 18, 12.4, 'Reed Shallows', 2],
    ]);
    g.coins = 132;
    g.casts = 7;
    g.gear = { rod: 1, line: 0, lures: new Set(['fly', 'spoon']), lure: 'spoon', bait: 1, lantern: false };
    g.phase = 'fight';
    g.fight = {
      species: speciesById('pike'), kg: 3.1, stars: 2,
      spot: SPOTS[2], x: 742, y: 468, distance: 65, tension: 84,
      stamina: 0.68, fatigue: 0.15, state: 'surge', stateT: 0.3, surgeDur: 1.2, nextSurge: 9, slackT: 0,
      reelHeld: false, clickT: 0, jumpT: 0, heading: 1, wiggle: 4.1, landT: 0,
    };
    g.message = 'It surges — let the line run!';
    g.messageT = 99;
    return;
  }
  if (name === 'catch') {
    g.hours = 19.35;
    seedLog(g, [
      ['minnow', 0.18, 3, 6.4, 'Reed Shallows', 1],
      ['perch', 0.66, 15, 8.0, 'Reed Shallows', 2],
      ['trout', 1.34, 58, 11.8, 'Lily Cove', 2],
      ['pike', 2.2, 82, 14.6, 'Fallen Pier', 2],
      ['catfish', 2.7, 94, 17.6, 'Deep Channel', 2],
      ['koi', 1.72, 227, 19.3, 'Lily Cove', 3],
    ]);
    g.coins = 312;
    g.casts = 12;
    g.questsDone = new Set(['coins', 'koi']);
    g.gear = { rod: 2, line: 1, lures: new Set(['fly', 'spoon', 'moth']), lure: 'moth', bait: 0, lantern: true };
    g.phase = 'landed';
    g.landed = {
      species: speciesById('koi'), kg: 1.72, stars: 3, value: 227,
      spot: 'Lily Cove', t: 2.4, fromX: 520, fromY: 452,
      quests: [{ id: 'koi', text: 'Catch a Lantern Koi at dusk' }],
    };
    return;
  }
  if (name === 'shop') {
    g.hours = 12.8;
    seedLog(g, [
      ['perch', 0.74, 17, 7.2, 'Reed Shallows', 2],
      ['bream', 1.58, 44, 9.6, 'Lily Cove', 2],
      ['trout', 1.05, 45, 11.4, 'Lily Cove', 2],
    ]);
    g.coins = 186;
    g.casts = 6;
    g.gear = { rod: 1, line: 1, lures: new Set(['fly', 'spoon']), lure: 'spoon', bait: 4, lantern: false };
    g.phase = 'aim';
    g.overlay = 'shop';
    return;
  }
  g.phase = 'title';
}
