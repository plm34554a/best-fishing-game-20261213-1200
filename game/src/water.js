// water.js — the lake itself: sky that turns from dawn to dusk, hills,
// lantern reflections, reeds, lily pads, sunken pier timbers and rain.

import { SPOTS, VIEW } from './data.js';
import { clamp, hashNoise, lerp } from './rng.js';

// Sky/water colour keyframes across the day; lerped by the clock.
const KEYS = [
  { h: 5.5,  skyTop: '#3a4470', skyMid: '#c97a6a', skyLow: '#f2b98a', waterTop: '#7a6a7e', waterDeep: '#2c3550', sun: '#ffd9a0', glow: 0.9 },
  { h: 8,    skyTop: '#5a8fc4', skyMid: '#9fc4e0', skyLow: '#e8ecd2', waterTop: '#5f96b4', waterDeep: '#274a63', sun: '#fff3c8', glow: 0.55 },
  { h: 12.5, skyTop: '#3f7fc0', skyMid: '#8fc0e4', skyLow: '#dcefe8', waterTop: '#4f92b8', waterDeep: '#1f4a66', sun: '#fffbe8', glow: 0.4 },
  { h: 16,   skyTop: '#4a7ab4', skyMid: '#a8bcd4', skyLow: '#f0dcb4', waterTop: '#55889e', waterDeep: '#26455c', sun: '#ffeec0', glow: 0.55 },
  { h: 18.6, skyTop: '#4a4478', skyMid: '#c96a5a', skyLow: '#f6a45e', waterTop: '#7a5a6e', waterDeep: '#2c2c4e', sun: '#ffb060', glow: 1 },
  { h: 20.5, skyTop: '#141a38', skyMid: '#3a3560', skyLow: '#8a5a6e', waterTop: '#33355e', waterDeep: '#141830', sun: '#e8e4f2', glow: 0.35 },
];

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

export function paletteAt(hours) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (hours >= KEYS[i].h && hours <= KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  }
  const t = clamp((hours - a.h) / Math.max(0.001, b.h - a.h), 0, 1);
  const out = {};
  for (const k of ['skyTop', 'skyMid', 'skyLow', 'waterTop', 'waterDeep', 'sun']) out[k] = hexLerp(a[k], b[k], t);
  out.glow = lerp(a.glow, b.glow, t);
  out.darkness = clamp((hours - 18.2) / 2.2, 0, 1) * 0.85 + clamp((7 - hours) / 1.6, 0, 1) * 0.35;
  return out;
}

export function drawSkyAndWater(ctx, g) {
  const pal = paletteAt(g.hours);
  const { panelX, horizonY, H } = VIEW;
  const overcast = g.weather.id === 'overcast' || g.weather.id === 'rain';

  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.62, pal.skyMid); sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, panelX, horizonY);
  if (overcast) { ctx.fillStyle = 'rgba(90,100,118,0.35)'; ctx.fillRect(0, 0, panelX, horizonY); }

  drawSunAndStars(ctx, g, pal);
  drawClouds(ctx, g, overcast);
  drawHills(ctx, g, pal);

  // Water body.
  const water = ctx.createLinearGradient(0, horizonY, 0, H);
  water.addColorStop(0, pal.waterTop);
  water.addColorStop(0.35, pal.waterDeep);
  water.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, panelX, H - horizonY);
  if (overcast) { ctx.fillStyle = 'rgba(70,84,104,0.22)'; ctx.fillRect(0, horizonY, panelX, H - horizonY); }

  drawSunGlitter(ctx, g, pal);
  drawLanternReflections(ctx, g, pal);
  drawSpotZones(ctx, g);
  drawSurfaceLines(ctx, g);
  drawFarShoreLanterns(ctx, g, pal);
}

function sunPosition(hours) {
  const t = clamp((hours - 5.5) / 15, 0, 1);
  return { x: lerp(150, 900, t), y: 292 - Math.sin(t * Math.PI) * 215, t };
}

function drawSunAndStars(ctx, g, pal) {
  const sun = sunPosition(g.hours);
  if (pal.darkness > 0.25) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) {
      const x = hashNoise(i * 3.1) * VIEW.panelX;
      const y = hashNoise(i * 7.7) * 210;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(g.t * 1.4 + i));
      ctx.globalAlpha = (pal.darkness - 0.2) * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 150);
  halo.addColorStop(0, pal.sun);
  halo.addColorStop(0.25, 'rgba(255,214,150,0.35)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.globalAlpha = 0.35 + pal.glow * 0.6;
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 150, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, g.hours > 19.6 ? 17 : 24, 0, Math.PI * 2); ctx.fill();
  if (g.hours > 19.6) { // the sun has set; that's the moon now
    ctx.fillStyle = 'rgba(30,34,64,0.55)';
    ctx.beginPath(); ctx.arc(sun.x + 9, sun.y - 5, 14, 0, Math.PI * 2); ctx.fill();
  }
}

function drawClouds(ctx, g, overcast) {
  ctx.fillStyle = overcast ? 'rgba(96,106,124,0.75)' : 'rgba(255,248,238,0.75)';
  for (let i = 0; i < 6; i++) {
    const speed = 4 + hashNoise(i) * 7 + (g.weather.id === 'breeze' ? 14 : 0);
    const x = ((hashNoise(i * 13) * 1200 + g.t * speed) % 1250) - 120;
    const y = 42 + hashNoise(i * 29) * 120;
    const s = 0.7 + hashNoise(i * 7) * 0.9;
    ctx.beginPath();
    ctx.ellipse(x, y, 62 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 38 * s, y + 5 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 42 * s, y + 6 * s, 40 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills(ctx, g, pal) {
  const { horizonY, panelX } = VIEW;
  const layers = [
    { base: horizonY - 86, amp: 64, color: hexLerp('#5a6e96', '#232a4a', pal.darkness), seed: 3 },
    { base: horizonY - 34, amp: 44, color: hexLerp('#3d5a52', '#182238', pal.darkness), seed: 11 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    for (let x = 0; x <= panelX; x += 16) {
      const y = layer.base
        - Math.abs(Math.sin(x * 0.004 + layer.seed)) * layer.amp
        - hashNoise(Math.floor(x / 64) + layer.seed * 100) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(panelX, horizonY + 2);
    ctx.closePath(); ctx.fill();
  }
  // Pine silhouettes on the near shore.
  ctx.fillStyle = hexLerp('#2c463c', '#101828', pal.darkness);
  for (let i = 0; i < 46; i++) {
    const x = hashNoise(i * 17.3) * panelX;
    const h = 16 + hashNoise(i * 5.1) * 30;
    const y = horizonY - 2 - hashNoise(i * 9.7) * 16;
    ctx.beginPath();
    ctx.moveTo(x, y - h); ctx.lineTo(x - h * 0.24, y); ctx.lineTo(x + h * 0.24, y);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = hexLerp('#33503f', '#141e30', pal.darkness);
  ctx.fillRect(0, horizonY - 6, panelX, 8);
}

function drawSunGlitter(ctx, g, pal) {
  const sun = sunPosition(g.hours);
  ctx.fillStyle = pal.sun;
  for (let i = 0; i < 90; i++) {
    const row = hashNoise(i * 3.7);
    const y = VIEW.horizonY + 8 + row * 300;
    const spread = 26 + row * 130;
    const x = sun.x + (hashNoise(i * 9.3 + Math.floor(g.t * 2.2)) - 0.5) * spread * 2;
    if (x < 0 || x > VIEW.panelX) continue;
    ctx.globalAlpha = (0.10 + pal.glow * 0.30) * (1 - row * 0.55);
    ctx.fillRect(x, y, 8 + row * 26, 2);
  }
  ctx.globalAlpha = 1;
}

// Lanterns on posts along the far shore; they wake up as light fades.
export const LANTERN_XS = [96, 268, 452, 640, 812, 958];

function lanternLit(g, pal) {
  return clamp(pal.darkness * 1.5 + (g.hours > 17 ? 0.45 : 0), 0, 1);
}

function drawFarShoreLanterns(ctx, g, pal) {
  const lit = lanternLit(g, pal);
  for (const x of LANTERN_XS) {
    ctx.strokeStyle = 'rgba(24,20,28,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, VIEW.horizonY + 2); ctx.lineTo(x, VIEW.horizonY - 34); ctx.stroke();
    drawLantern(ctx, x, VIEW.horizonY - 42, 9, lit, g.t + x);
  }
}

export function drawLantern(ctx, x, y, r, lit, phase) {
  if (lit > 0.03) {
    const flicker = 0.88 + 0.12 * Math.sin(phase * 7.3);
    const halo = ctx.createRadialGradient(x, y, 2, x, y, r * 5.2);
    halo.addColorStop(0, `rgba(255,190,100,${0.5 * lit * flicker})`);
    halo.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, r * 5.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2a2230';
  ctx.fillRect(x - r * 0.75, y - r * 1.15, r * 1.5, r * 0.28);
  ctx.fillRect(x - r * 0.75, y + r * 0.9, r * 1.5, r * 0.28);
  const body = ctx.createLinearGradient(x, y - r, x, y + r);
  body.addColorStop(0, lit > 0.1 ? '#ffe2a8' : '#cbbfa4');
  body.addColorStop(1, lit > 0.1 ? '#f2a84e' : '#a89878');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.72, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,0.5)';
  ctx.lineWidth = 1;
  for (const f of [-0.4, 0, 0.4]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(f) * r + 1.5, r * 0.95, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLanternReflections(ctx, g, pal) {
  const lit = lanternLit(g, pal);
  if (lit < 0.05) return;
  for (const x of LANTERN_XS) {
    for (let i = 0; i < 16; i++) {
      const y = VIEW.horizonY + 10 + i * 13;
      const wob = Math.sin(g.t * 2.4 + i * 1.7 + x) * (3 + i * 0.8);
      ctx.globalAlpha = lit * 0.34 * (1 - i / 17);
      ctx.fillStyle = '#ffb85e';
      ctx.fillRect(x + wob - 7 - i * 0.5, y, 14 + i, 2.4);
    }
  }
  ctx.globalAlpha = 1;
}

// Spot zones: a soft tint band on the water plus a name tag at the surface.
function drawSpotZones(ctx, g) {
  for (let i = 0; i < SPOTS.length; i++) {
    const s = SPOTS[i];
    const active = i === g.spotIndex && (g.phase === 'aim' || g.phase === 'title');
    const grad = ctx.createLinearGradient(0, VIEW.horizonY, 0, VIEW.H);
    grad.addColorStop(0, s.tint + (active ? '55' : '22'));
    grad.addColorStop(1, s.tint + '08');
    ctx.fillStyle = grad;
    ctx.fillRect(s.x0, VIEW.horizonY, s.x1 - s.x0, VIEW.H - VIEW.horizonY);
    if (active) {
      ctx.strokeStyle = 'rgba(255,233,176,0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.strokeRect(s.x0 + 3, VIEW.horizonY + 26, s.x1 - s.x0 - 6, 150);
      ctx.setLineDash([]);
    }
    ctx.font = '600 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? 'rgba(255,240,200,0.95)' : 'rgba(235,242,248,0.55)';
    ctx.fillText(`${i + 1} · ${s.name}`, (s.x0 + s.x1) / 2, VIEW.horizonY + 20);
  }
}

function drawSurfaceLines(ctx, g) {
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const y = VIEW.horizonY + 14 + hashNoise(i * 4.3) * 340;
    const len = 26 + hashNoise(i * 8.9) * 90 * (0.4 + (y - VIEW.horizonY) / 380);
    const drift = Math.sin(g.t * 0.7 + i * 2.1) * 12 + g.wind * ((g.t * 26 + i * 40) % 60 - 30);
    const x = (hashNoise(i * 6.1) * 980 + drift + 1000) % 1000;
    ctx.globalAlpha = 0.25 + hashNoise(i * 2.2) * 0.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Foreground dressing drawn over the water: reeds, lilies, sunken timbers.
export function drawForeground(ctx, g) {
  drawReeds(ctx, g);
  drawLilies(ctx, g);
  drawSunkenPier(ctx, g);
  if (g.weather.id === 'rain') drawRain(ctx, g);
}

function drawReeds(ctx, g) {
  for (let i = 0; i < 64; i++) {
    const x = 292 + hashNoise(i * 3.9) * 190;
    const baseY = 468 + hashNoise(i * 7.1) * 130;
    const h = 52 + hashNoise(i * 5.3) * 78;
    const sway = Math.sin(g.t * 1.3 + i * 1.9) * 4 + g.wind * 7;
    ctx.strokeStyle = i % 3 ? 'rgba(64,104,62,0.9)' : 'rgba(96,132,74,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h);
    ctx.stroke();
    if (i % 4 === 0) { // cattail head
      ctx.fillStyle = '#6b4a2c';
      ctx.beginPath();
      ctx.ellipse(x + sway, baseY - h + 9, 3.4, 10, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLilies(ctx, g) {
  for (let i = 0; i < 17; i++) {
    const x = 492 + hashNoise(i * 11.7) * 146;
    const y = 452 + hashNoise(i * 6.3) * 168;
    const r = 13 + hashNoise(i * 4.9) * 17;
    const bob = Math.sin(g.t * 1.6 + i * 2.4) * 1.6;
    ctx.fillStyle = i % 2 ? 'rgba(52,110,78,0.92)' : 'rgba(66,128,88,0.92)';
    ctx.beginPath();
    ctx.moveTo(x, y + bob);
    ctx.arc(x, y + bob, r, 0.35 + i, Math.PI * 2 - 0.35 + i);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,48,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (i % 5 === 1) { // a lotus bloom
      ctx.fillStyle = '#f2a8c0';
      for (let p = -1; p <= 1; p++) {
        ctx.beginPath();
        ctx.ellipse(x + p * 6, y + bob - 6, 5, 9, p * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd76e';
      ctx.beginPath(); ctx.arc(x, y + bob - 7, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawSunkenPier(ctx, g) {
  ctx.save();
  ctx.translate(736, 512);
  ctx.rotate(0.045);
  ctx.fillStyle = 'rgba(74,56,40,0.92)';
  for (let i = 0; i < 5; i++) ctx.fillRect(-96 + i * 4, i * 13, 196 - i * 9, 10);
  ctx.fillStyle = 'rgba(52,40,28,0.95)';
  for (const px of [-78, -8, 66]) ctx.fillRect(px, -26, 13, 96);
  ctx.fillStyle = 'rgba(96,128,74,0.8)';
  for (let i = 0; i < 22; i++) {
    ctx.beginPath();
    ctx.arc(-92 + hashNoise(i * 3.3) * 188, hashNoise(i * 8.1) * 58, 3 + hashNoise(i) * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain(ctx, g) {
  ctx.strokeStyle = 'rgba(200,220,240,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = (hashNoise(i * 7.9) * 1080 + g.t * (160 + g.wind * 90)) % 1040;
    const y = (hashNoise(i * 4.1) * 720 + g.t * 560) % 720;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4 - g.wind * 5, y + 15);
  }
  ctx.stroke();
  // Rain rings on the surface.
  ctx.strokeStyle = 'rgba(220,236,250,0.35)';
  for (let i = 0; i < 22; i++) {
    const x = hashNoise(i * 13.7 + Math.floor(g.t * 3)) * 990;
    const y = 360 + hashNoise(i * 9.2 + Math.floor(g.t * 3)) * 300;
    const r = 3 + ((g.t * 26 + i * 7) % 11);
    ctx.globalAlpha = 0.5 - r / 26;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function addRipple(g, x, y, strength = 1) {
  g.ripples.push({ x, y, age: 0, strength });
}

export function drawRipples(ctx, g) {
  for (const r of g.ripples) {
    for (let k = 0; k < 3; k++) {
      const rad = 6 + r.age * 46 * r.strength + k * 13;
      ctx.globalAlpha = Math.max(0, 0.55 - r.age * 0.5 - k * 0.14);
      ctx.strokeStyle = '#eaf4fb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.30, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawSplashes(ctx, g) {
  for (const s of g.splashes) {
    for (const drop of s.drops) {
      const age = s.age;
      const x = s.x + drop.vx * age;
      const y = s.y + drop.vy * age + 340 * age * age;
      if (y > s.y + 4) continue;
      ctx.globalAlpha = clamp(1 - age * 1.6, 0, 1);
      ctx.fillStyle = '#eaf6fd';
      ctx.beginPath(); ctx.arc(x, y, drop.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function addSplash(g, x, y, power = 1) {
  const drops = [];
  const n = Math.round(16 * power);
  for (let i = 0; i < n; i++) {
    drops.push({
      vx: (hashNoise(i * 3.1 + x) - 0.5) * 190 * power,
      vy: -(70 + hashNoise(i * 7.7 + y) * 170) * power,
      r: 1.4 + hashNoise(i * 5.9) * 2.6,
    });
  }
  g.splashes.push({ x, y, age: 0, drops });
}
