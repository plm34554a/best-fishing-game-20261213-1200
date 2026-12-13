// state.js — one day's worth of game state and the rules that mutate it:
// clock, coins, gear, the day log, quests and weather drift.

import { CAST_MINUTES, DAY_END, DAY_START, QUESTS, SHOP, WEATHERS } from './data.js';
import { makeRng } from './rng.js';

export function newGame(seed) {
  return {
    seed,
    rng: makeRng(seed),
    t: 0,                       // animation clock, seconds
    phase: 'title',             // title | aim | casting | waiting | fight | landed | summary
    overlay: null,              // null | shop | help | log
    paused: false,
    frozen: false,              // screenshot staging holds the scene still
    hours: DAY_START,
    weather: WEATHERS[0],
    wind: 0,                    // -1..1, pushes the cast sideways
    coins: 40,
    earned: 0,
    caught: 0,
    casts: 0,
    log: [],                    // {species, name, kg, value, clock, spot}
    questsDone: new Set(),
    gear: { rod: 0, line: 0, lures: new Set(['fly']), lure: 'fly', bait: 3, lantern: false },
    spotIndex: 0,
    aim: { x: 420, power: 0, charging: false, dir: 1 },
    cast: null,                 // lure in flight
    bobber: null,               // {x, y, dip, state...}
    shadows: [],                // fish silhouettes circling the bobber
    fight: null,
    landed: null,               // catch card payload
    ripples: [],
    splashes: [],
    floaters: [],               // floating text toasts
    message: '',
    messageT: 0,
    shake: 0,
  };
}

export function say(g, text, seconds = 3.2) {
  g.message = text;
  g.messageT = seconds;
}

export function toast(g, x, y, text, color = '#ffe9b0') {
  g.floaters.push({ x, y, text, color, age: 0 });
}

// Derived gear numbers, so cast/reel code reads plain values.
export function gearStats(g) {
  const rod = g.gear.rod, line = g.gear.line;
  return {
    aimError: [46, 24, 11][rod],          // px of scatter at full power
    maxReach: [700, 860, 1010][rod],      // furthest landing x
    tensionCap: [100, 135, 180][line],    // line strength
    reelPower: [1.0, 1.12, 1.28][rod],
    duskBoost: g.gear.lantern ? 1.6 : 1.0,
  };
}

// Advance the sun after a cast; weather re-rolls every few casts.
export function advanceClock(g) {
  g.hours += CAST_MINUTES / 60;
  if (g.casts > 0 && g.casts % 4 === 0) {
    g.weather = g.rng.pick(WEATHERS);
    g.wind = g.weather.wind * g.rng.range(0.4, 1);
  }
  return g.hours >= DAY_END;
}

// Record a landed fish: price it, pay it, log it, check quests.
export function recordCatch(g, fish, spotName) {
  const value = Math.max(2, Math.round(fish.kg * fish.species.price * (fish.stars === 3 ? 1.5 : fish.stars === 2 ? 1.2 : 1)));
  const entry = {
    species: fish.species.id, name: fish.species.name,
    kg: fish.kg, value, stars: fish.stars,
    clock: g.hours, spot: spotName,
  };
  g.log.push(entry);
  g.caught += 1;
  g.coins += value;
  g.earned += value;
  const newly = [];
  for (const q of QUESTS) {
    if (!g.questsDone.has(q.id) && q.of(g) >= q.target) {
      g.questsDone.add(q.id);
      newly.push(q);
    }
  }
  return { entry, newly };
}

// Shop purchase; returns a short result string for the UI.
export function buyItem(g, item) {
  if (item.kind === 'rod' && g.gear.rod >= item.tier) return 'owned';
  if (item.kind === 'line' && g.gear.line >= item.tier) return 'owned';
  if (item.kind === 'lure' && g.gear.lures.has(item.lure)) { g.gear.lure = item.lure; return 'equipped'; }
  if (item.kind === 'lantern' && g.gear.lantern) return 'owned';
  if (g.coins < item.cost) return 'poor';
  g.coins -= item.cost;
  if (item.kind === 'rod') g.gear.rod = item.tier;
  if (item.kind === 'line') g.gear.line = item.tier;
  if (item.kind === 'lure') { g.gear.lures.add(item.lure); g.gear.lure = item.lure; }
  if (item.kind === 'bait') g.gear.bait += 5;
  if (item.kind === 'lantern') g.gear.lantern = true;
  return 'bought';
}

export const shopItemState = (g, item) => {
  if (item.kind === 'rod') return g.gear.rod >= item.tier ? 'owned' : g.gear.rod === item.tier - 1 ? 'buy' : 'locked';
  if (item.kind === 'line') return g.gear.line >= item.tier ? 'owned' : g.gear.line === item.tier - 1 ? 'buy' : 'locked';
  if (item.kind === 'lure') return g.gear.lure === item.lure ? 'equipped' : g.gear.lures.has(item.lure) ? 'equip' : 'buy';
  if (item.kind === 'lantern') return g.gear.lantern ? 'owned' : 'buy';
  return 'buy';
};

export { SHOP };
