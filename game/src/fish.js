// fish.js — species silhouettes painted from data.js body plans, the
// shadow-fish that circle a bobber, and the odds table that decides who
// bites where, when, and on which lure.

import { SPECIES } from './data.js';
import { clamp, hashNoise } from './rng.js';

// Who is biting: spot affinity × feeding hours × lure match × weather.
export function pickSpecies(g, spot) {
  const { hours, weather, gear } = g;
  const items = SPECIES.map((sp) => {
    let w = sp.spots[spot.id] || 0;
    if (w === 0) return { sp, w: 0 };
    const [h0, h1] = sp.hours;
    const inHours = hours >= h0 && hours <= h1;
    w *= inHours ? 1 : 0.06;
    if (sp.lure === gear.lure) w *= 2.6;
    if (sp.price >= 60) w *= weather.rare * (g.baitUsed ? 1.7 : 1);
    if (sp.id === 'koi' && hours > 17.5) w *= g.gear.lantern ? 2.2 : 1.4;
    return { sp, w };
  }).filter((i) => i.w > 0);
  return g.rng.weighted(items).sp;
}

export function rollWeight(g, species) {
  const [a, b] = species.kg;
  const skew = Math.pow(g.rng.next(), 2.2); // big ones are rare
  const kg = a + (b - a) * skew;
  const stars = skew > 0.62 ? 3 : skew > 0.30 ? 2 : 1;
  return { kg: Math.round(kg * 100) / 100, stars };
}

// ---- shadow fish: dark shapes that investigate the bobber ----

export function spawnShadows(g, spot) {
  const n = g.rng.int(2, 4);
  g.shadows = [];
  for (let i = 0; i < n; i++) {
    const sp = pickSpecies(g, spot);
    g.shadows.push({
      species: sp,
      angle: g.rng.range(0, Math.PI * 2),
      radius: g.rng.range(90, 190),
      depth: g.rng.range(26, 86),
      speed: g.rng.range(0.25, 0.55) * (g.rng.chance(0.5) ? 1 : -1),
      boldness: g.rng.range(0.4, 1),
      x: 0, y: 0, heading: 0,
    });
  }
}

export function updateShadows(g, dt, interest) {
  // interest 0..1: how curious the school is; radius shrinks as it rises.
  for (const s of g.shadows) {
    s.angle += s.speed * dt * (0.7 + interest * 0.9);
    const targetR = 150 - interest * 105 * s.boldness;
    s.radius += (targetR - s.radius) * Math.min(1, dt * 0.5);
    const bx = g.bobber ? g.bobber.x : 500;
    const by = g.bobber ? g.bobber.y : 452;
    s.x = bx + Math.cos(s.angle) * s.radius;
    s.y = by + 16 + s.depth * 0.55 + Math.sin(s.angle * 2) * 7;
    s.heading = s.speed > 0 ? Math.cos(s.angle) : -Math.cos(s.angle);
  }
}

// ---- the silhouette painter ----

// Draws a fish centred at (x, y), nose toward +x when flip is false.
// opts: { shadow, wiggle (tail phase), alpha, glowBoost }
export function drawFish(ctx, species, x, y, length, angle, flip, opts = {}) {
  const b = species.body;
  const L = length;
  const D = length * b.depth;
  const wig = Math.sin(opts.wiggle || 0) * L * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = opts.alpha ?? 1;

  if (b.glow && !opts.shadow) {
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, L * 0.85);
    halo.addColorStop(0, 'rgba(255,190,90,0.40)');
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, L * 0.85, 0, Math.PI * 2); ctx.fill();
  }

  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);                                            // nose
    ctx.bezierCurveTo(L * 0.28, -D * 0.62, -L * 0.18, -D * 0.58, -L * 0.42, -D * 0.16);
    ctx.bezierCurveTo(-L * 0.30, 0, -L * 0.30, 0, -L * 0.42, D * 0.16);
    ctx.bezierCurveTo(-L * 0.18, D * 0.58, L * 0.28, D * 0.62, L * 0.5, 0);
    ctx.closePath();
  };

  // Tail first, behind the body.
  ctx.fillStyle = opts.shadow ? 'rgba(10,22,36,0.72)' : b.fin;
  ctx.beginPath();
  const tx = -L * 0.40, ty = wig * 0.7;
  if (b.tail === 'fork') {
    ctx.moveTo(tx, 0); ctx.lineTo(tx - L * 0.24, ty - D * 0.52);
    ctx.lineTo(tx - L * 0.15, ty); ctx.lineTo(tx - L * 0.24, ty + D * 0.52);
  } else if (b.tail === 'veil') {
    ctx.moveTo(tx, -D * 0.1);
    ctx.bezierCurveTo(tx - L * 0.30, ty - D * 0.75, tx - L * 0.36, ty + D * 0.2, tx - L * 0.18, ty + D * 0.62);
    ctx.bezierCurveTo(tx - L * 0.08, ty + D * 0.25, tx - L * 0.05, D * 0.12, tx, D * 0.1);
  } else if (b.tail === 'round') {
    ctx.moveTo(tx, 0);
    ctx.bezierCurveTo(tx - L * 0.22, ty - D * 0.5, tx - L * 0.22, ty + D * 0.5, tx, 0);
  } else { // fan
    ctx.moveTo(tx, 0); ctx.lineTo(tx - L * 0.20, ty - D * 0.46);
    ctx.lineTo(tx - L * 0.20, ty + D * 0.46);
  }
  ctx.closePath(); ctx.fill();

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(L * 0.16, -D * 0.48);
  ctx.quadraticCurveTo(-L * 0.05, -D * 0.86, -L * 0.26, -D * 0.40);
  ctx.quadraticCurveTo(-L * 0.05, -D * 0.52, L * 0.16, -D * 0.48);
  ctx.fill();

  // Body with back-to-belly gradient.
  bodyPath();
  if (opts.shadow) {
    ctx.fillStyle = 'rgba(10,22,36,0.72)';
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, -D * 0.6, 0, D * 0.6);
    grad.addColorStop(0, b.back);
    grad.addColorStop(0.55, b.back);
    grad.addColorStop(1, b.belly);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.save();
    bodyPath(); ctx.clip();
    paintPattern(ctx, species, L, D);
    // Wet sheen along the flank.
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.ellipse(L * 0.05, -D * 0.22, L * 0.34, D * 0.13, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    bodyPath();
    ctx.strokeStyle = 'rgba(20,24,32,0.35)';
    ctx.lineWidth = Math.max(1, L * 0.012);
    ctx.stroke();
  }

  // Pectoral fin, gill curve, eye, whiskers.
  if (!opts.shadow) {
    ctx.fillStyle = b.fin;
    ctx.beginPath();
    ctx.moveTo(L * 0.20, D * 0.16);
    ctx.quadraticCurveTo(L * 0.02, D * 0.52 + wig * 0.3, -L * 0.06, D * 0.30);
    ctx.quadraticCurveTo(L * 0.08, D * 0.20, L * 0.20, D * 0.16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,32,0.4)';
    ctx.lineWidth = Math.max(1, L * 0.014);
    ctx.beginPath();
    ctx.arc(L * 0.30, 0, D * 0.42, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#14181f';
    ctx.beginPath(); ctx.arc(L * 0.36, -D * 0.14, Math.max(1.6, L * 0.032), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(L * 0.37, -D * 0.17, Math.max(0.7, L * 0.013), 0, Math.PI * 2); ctx.fill();
    if (b.whiskers) {
      ctx.strokeStyle = 'rgba(230,226,240,0.8)';
      ctx.lineWidth = Math.max(1, L * 0.012);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.47, D * 0.08 * s);
        ctx.quadraticCurveTo(L * 0.62, D * 0.22 * s, L * 0.72, D * 0.34 * s + wig * 0.2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function paintPattern(ctx, species, L, D) {
  const b = species.body;
  ctx.fillStyle = b.stripe || 'rgba(0,0,0,0.25)';
  ctx.strokeStyle = b.stripe || 'rgba(0,0,0,0.25)';
  if (b.pattern === 'bars') {
    for (let i = 0; i < 5; i++) {
      const x = L * (0.24 - i * 0.15);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(x, -D * 0.6); ctx.lineTo(x - L * 0.05, D * 0.6);
      ctx.lineTo(x - L * 0.11, D * 0.6); ctx.lineTo(x - L * 0.06, -D * 0.6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (b.pattern === 'stripe') {
    ctx.globalAlpha = 0.8;
    ctx.fillRect(-L * 0.42, -D * 0.07, L * 0.9, D * 0.15);
    ctx.globalAlpha = 1;
  } else if (b.pattern === 'speckle') {
    for (let i = 0; i < 46; i++) {
      const x = (hashNoise(i * 3 + L) - 0.45) * L * 0.85;
      const y = (hashNoise(i * 7 + 1) - 0.5) * D * 0.85;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.arc(x, y, L * 0.016, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (b.pattern === 'scales') {
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = Math.max(1, L * 0.01);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      ctx.beginPath();
      ctx.arc(-L * 0.34 + c * L * 0.11 + (r % 2) * L * 0.05, -D * 0.32 + r * D * 0.2, L * 0.055, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (b.pattern === 'patches') {
    const blobs = [[0.22, -0.18, 0.20], [-0.05, 0.12, 0.24], [-0.30, -0.14, 0.16], [0.38, 0.10, 0.11]];
    for (const [bx, by, br] of blobs) {
      ctx.beginPath();
      ctx.ellipse(bx * L, by * D * 1.6, br * L, br * D * 1.15, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.pattern === 'moss') {
    for (let i = 0; i < 26; i++) {
      const x = (hashNoise(i * 5 + 2) - 0.45) * L * 0.85;
      const y = -D * 0.1 - hashNoise(i * 11) * D * 0.42;
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(x, y, L * (0.03 + hashNoise(i) * 0.045), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// Pixel length for a fish of this weight: weight grows with the cube.
export function fishPixels(species, kg) {
  const base = 54 * species.body.len;
  return clamp(base * Math.cbrt(kg / Math.max(0.12, species.kg[1] * 0.45)), 34, 230);
}
