// data.js — the lake's cast of characters: fishing spots, species, tackle
// shop stock, weather and the day's quests. Pure data, no behaviour.

// Scene geometry shared by every module (logical canvas pixels).
export const VIEW = {
  W: 1280, H: 720,
  panelX: 1012,          // day-log panel starts here; water stays left of it
  horizonY: 318,         // where sky meets water
  pierY: 486,            // deck height the angler stands on
  anglerX: 168,
};

// Four spots along the water. Landing your bobber inside a zone fishes that
// spot; each has a depth, a mood and its own regulars.
export const SPOTS = [
  { id: 'reeds',  name: 'Reed Shallows', x0: 292, x1: 478, depth: 1.2, tint: '#7fae7a',
    hint: 'Warm shallows. Small fish, quick bites, dawn is best.' },
  { id: 'lilies', name: 'Lily Cove',     x0: 478, x1: 648, depth: 2.4, tint: '#5f9e8a',
    hint: 'Shade under the pads. Trout rise here at midday.' },
  { id: 'pier',   name: 'Fallen Pier',   x0: 648, x1: 824, depth: 3.6, tint: '#8a7a5c',
    hint: 'Sunken timbers. Pike ambush from the shadows.' },
  { id: 'deep',   name: 'Deep Channel',  x0: 824, x1: 1004, depth: 6.5, tint: '#4a6fa5',
    hint: 'Cold and dark. Big, slow, valuable — if you can reach it.' },
];

export const spotAt = (x) => SPOTS.find((s) => x >= s.x0 && x < s.x1) || SPOTS[SPOTS.length - 1];

// Species. `hours` is the window they feed in (24h clock), `spots` weights
// where they live, `body` drives the silhouette painter in fish.js.
export const SPECIES = [
  { id: 'minnow', name: 'Ember Minnow', kg: [0.08, 0.35], price: 15, fight: 0.35,
    spots: { reeds: 10, lilies: 4 }, hours: [5.5, 11], lure: 'fly',
    body: { len: 0.55, depth: 0.30, tail: 'fork', back: '#c96a2e', belly: '#f2c98a', fin: '#e08a3c', pattern: 'stripe', stripe: '#8a3d14' },
    note: 'A thumb of copper that flashes like a struck match.' },
  { id: 'perch', name: 'Reed Perch', kg: [0.3, 1.1], price: 19, fight: 0.55,
    spots: { reeds: 8, lilies: 6, pier: 2 }, hours: [6, 18], lure: 'fly',
    body: { len: 0.8, depth: 0.42, tail: 'fan', back: '#4d7a3a', belly: '#d9e6b0', fin: '#c95f2e', pattern: 'bars', stripe: '#2e4d22' },
    note: 'Striped, spiny and always first to the bait.' },
  { id: 'bream', name: 'Copper Bream', kg: [0.6, 2.2], price: 23, fight: 0.7,
    spots: { lilies: 7, pier: 5, reeds: 3 }, hours: [8, 19], lure: 'spoon',
    body: { len: 0.85, depth: 0.55, tail: 'fork', back: '#a86a34', belly: '#e8c898', fin: '#8a5226', pattern: 'scales', stripe: '#7a4a20' },
    note: 'Broad as a dinner plate, stubborn as a mule.' },
  { id: 'trout', name: 'Moon Trout', kg: [0.5, 1.8], price: 36, fight: 0.95,
    spots: { lilies: 8, deep: 4 }, hours: [10, 15], lure: 'fly',
    body: { len: 1.0, depth: 0.34, tail: 'fork', back: '#5a6e8a', belly: '#e8ecf2', fin: '#c97a8a', pattern: 'speckle', stripe: '#33415c' },
    note: 'Silver-blue, speckled like the sky it mirrors.' },
  { id: 'pike', name: 'Glass Pike', kg: [1.2, 4.5], price: 31, fight: 1.25,
    spots: { pier: 9, deep: 3, lilies: 2 }, hours: [7, 20], lure: 'spoon',
    body: { len: 1.45, depth: 0.26, tail: 'fan', back: '#3f6b5a', belly: '#cfe0d2', fin: '#2e5244', pattern: 'speckle', stripe: '#d8e8c8' },
    note: 'A green torpedo with a mouth full of needles.' },
  { id: 'catfish', name: 'Velvet Catfish', kg: [1.5, 6.0], price: 29, fight: 1.35,
    spots: { deep: 8, pier: 4 }, hours: [16, 20.5], lure: 'moth',
    body: { len: 1.3, depth: 0.38, tail: 'round', back: '#3a3450', belly: '#8a84a8', fin: '#2c2840', pattern: 'plain', whiskers: true },
    note: 'Whiskered velvet that owns the channel after tea.' },
  { id: 'koi', name: 'Lantern Koi', kg: [0.8, 2.6], price: 88, fight: 1.1,
    spots: { lilies: 3, deep: 3, pier: 2 }, hours: [17.5, 20.5], lure: 'moth',
    body: { len: 1.05, depth: 0.40, tail: 'veil', back: '#e8e2d4', belly: '#f6f0e0', fin: '#e8873a', pattern: 'patches', stripe: '#d85a26', glow: true },
    note: 'It carries its own light. The lake lends it out at dusk.' },
  { id: 'mossback', name: 'Old Mossback', kg: [4.0, 9.5], price: 68, fight: 1.8,
    spots: { deep: 2.2, pier: 1 }, hours: [5.5, 20.5], lure: 'spoon',
    body: { len: 1.6, depth: 0.48, tail: 'round', back: '#4a5a3a', belly: '#a8b088', fin: '#39482c', pattern: 'moss', stripe: '#5f7a44' },
    note: 'Older than the pier. It has opinions about hooks.' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Tackle shop. Rods and line are tiered upgrades; lures are owned once and
// selected; bait is a consumable that speeds bites and lifts rare odds.
export const SHOP = [
  { id: 'rod1', kind: 'rod', tier: 1, name: 'Willow Rod', cost: 60,
    desc: 'Longer, truer casts. Aim error halved, deep water in reach.' },
  { id: 'rod2', kind: 'rod', tier: 2, name: 'Lantern Rod', cost: 170,
    desc: 'Carbon blank, glowing tip. Pinpoint casts, gentle on line.' },
  { id: 'line1', kind: 'line', tier: 1, name: 'Braided Line', cost: 55,
    desc: 'Tension ceiling +35%. Haul harder before it sings.' },
  { id: 'line2', kind: 'line', tier: 2, name: 'Silksteel Line', cost: 150,
    desc: 'Tension ceiling +80%. Built for Old Mossback.' },
  { id: 'lure-fly', kind: 'lure', lure: 'fly', name: 'Feather Fly', cost: 0,
    desc: 'Minnows, perch and trout cannot leave it alone.' },
  { id: 'lure-spoon', kind: 'lure', lure: 'spoon', name: 'Brass Spoon', cost: 45,
    desc: 'Flashes deep. Bream, pike and mossbacks strike it.' },
  { id: 'lure-moth', kind: 'lure', lure: 'moth', name: 'Glow Moth', cost: 90,
    desc: 'A dusk lure. Catfish and lantern koi rise to its light.' },
  { id: 'bait', kind: 'bait', name: 'Glow Grubs ×5', cost: 25,
    desc: 'Five baits. Faster bites, rarer fish, one per cast.' },
  { id: 'lantern', kind: 'lantern', name: 'Pier Lantern', cost: 70,
    desc: 'Your own light on the water: dusk bites come sooner.' },
];

export const WEATHERS = [
  { id: 'calm', name: 'Calm', wind: 0, bite: 1.0, rare: 1.0, icon: '☀' },
  { id: 'breeze', name: 'Breeze', wind: 1, bite: 0.95, rare: 1.0, icon: '≋' },
  { id: 'overcast', name: 'Overcast', wind: 0, bite: 1.25, rare: 1.15, icon: '☁' },
  { id: 'rain', name: 'Soft Rain', wind: -1, bite: 1.15, rare: 1.5, icon: '☂' },
];

export const QUESTS = [
  { id: 'coins', text: 'Earn 320 coins from the lake', target: 320, of: (g) => g.earned },
  { id: 'count', text: 'Land 9 fish before dark', target: 9, of: (g) => g.caught },
  { id: 'koi', text: 'Catch a Lantern Koi at dusk', target: 1, of: (g) => g.log.filter((e) => e.species === 'koi').length },
];

export const DAY_START = 5.5;   // 05:30, first light
export const DAY_END = 20.5;    // 20:30, lanterns out
export const CAST_MINUTES = 46; // each cast moves the sun along (~20 casts a day)

export function clockText(hours) {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function dayPhase(hours) {
  if (hours < 7.5) return 'Dawn';
  if (hours < 11) return 'Morning';
  if (hours < 15) return 'Midday';
  if (hours < 17.5) return 'Afternoon';
  if (hours < 19.5) return 'Golden hour';
  return 'Dusk';
}
