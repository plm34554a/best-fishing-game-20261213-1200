// render.js — everything the player sees that water.js and fish.js do not
// paint: pier and angler, rod and line, HUD, the day-log panel, shop,
// help, catch card and the end-of-day summary.

import { QUESTS, SHOP, SPOTS, VIEW, clockText, dayPhase } from './data.js';
import { drawFish, fishPixels } from './fish.js';
import { handPos, requiredPower, rodTip, surfaceY } from './cast.js';
import { landedPose } from './reel.js';
import { gearStats, shopItemState } from './state.js';
import { drawForeground, drawLantern, drawRipples, drawSkyAndWater, drawSplashes, paletteAt } from './water.js';
import { clamp } from './rng.js';

const INK = '#f4ecd8';
const DIM = 'rgba(244,236,216,0.62)';
const GOLD = '#ffd76e';

export function drawScene(ctx, g) {
  g.buttons = [];
  ctx.save();
  if (g.shake > 0.2) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawSkyAndWater(ctx, g);
  drawShadowFish(ctx, g);
  drawForeground(ctx, g);
  drawRipples(ctx, g);
  drawPier(ctx, g);
  drawAngler(ctx, g);
  drawLineAndBobber(ctx, g);
  drawFightFish(ctx, g);
  drawLandedFish(ctx, g);
  drawSplashes(ctx, g);
  drawAim(ctx, g);
  ctx.restore();

  drawTopBar(ctx, g);
  drawLogPanel(ctx, g);
  drawTensionMeter(ctx, g);
  drawMessage(ctx, g);
  drawFloaters(ctx, g);
  if (g.phase === 'title') drawTitle(ctx, g);
  if (g.overlay === 'shop') drawShop(ctx, g);
  if (g.overlay === 'help') drawHelp(ctx, g);
  if (g.overlay === 'log') drawFullLog(ctx, g);
  if (g.phase === 'landed' && g.landed && g.landed.t > 0.8) drawCatchCard(ctx, g);
  if (g.phase === 'summary') drawSummary(ctx, g);
  if (g.paused) drawPaused(ctx);
}

// ---------- pier, angler, rod, line ----------

function drawPier(ctx, g) {
  const { pierY } = VIEW;
  ctx.fillStyle = '#5d4630';
  for (let i = 0; i < 9; i++) ctx.fillRect(-6 + i * 36, pierY, 33, 12);
  ctx.fillStyle = 'rgba(255,220,170,0.20)';
  ctx.fillRect(0, pierY, 318, 3);
  ctx.fillStyle = '#46331f';
  for (const px of [26, 128, 232, 300]) ctx.fillRect(px, pierY + 10, 15, 150);
  ctx.strokeStyle = 'rgba(30,20,12,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(140, pierY + 16); ctx.lineTo(240, pierY + 74); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(240, pierY + 16); ctx.lineTo(140, pierY + 74); ctx.stroke();
  // Tackle box, bucket and the pier lantern post.
  ctx.fillStyle = '#7a3b2e';
  roundRect(ctx, 62, pierY - 26, 52, 26, 4); ctx.fill();
  ctx.fillStyle = '#93503e'; ctx.fillRect(62, pierY - 26, 52, 7);
  ctx.fillStyle = '#8a929c';
  ctx.beginPath();
  ctx.moveTo(252, pierY - 30); ctx.lineTo(286, pierY - 30); ctx.lineTo(281, pierY); ctx.lineTo(257, pierY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(120,180,210,0.8)';
  ctx.beginPath(); ctx.ellipse(269, pierY - 29, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  if (g.caught > 0) { // a tail flops out of the bucket
    ctx.fillStyle = '#c96a2e';
    ctx.beginPath();
    ctx.moveTo(269, pierY - 30);
    ctx.lineTo(258 + Math.sin(g.t * 6) * 3, pierY - 48);
    ctx.lineTo(278 + Math.sin(g.t * 6) * 3, pierY - 46);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#33291c';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(312, pierY); ctx.lineTo(312, pierY - 92); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(312, pierY - 92); ctx.lineTo(292, pierY - 92); ctx.stroke();
  const pal = paletteAt(g.hours);
  const lit = g.gear.lantern ? 1 : clamp(pal.darkness * 1.6, 0, 1);
  drawLantern(ctx, 292, pierY - 76, 11, lit, g.t);
}

function drawAngler(ctx, g) {
  const x = VIEW.anglerX, feet = VIEW.pierY;
  const lean = g.phase === 'fight' ? -6 : g.aim.charging ? -g.aim.power * 7 : Math.sin(g.t * 1.4) * 1.2;
  ctx.save();
  ctx.translate(x, feet);
  // Legs and boots.
  ctx.strokeStyle = '#3c4454'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-13, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -52); ctx.lineTo(17, -4); ctx.stroke();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(-24, -7, 20, 7); ctx.fillRect(8, -7, 21, 7);
  // Coat.
  const coat = ctx.createLinearGradient(0, -118, 0, -46);
  coat.addColorStop(0, '#2e6b62'); coat.addColorStop(1, '#1f4a44');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17 + lean * 0.4, -48);
  ctx.quadraticCurveTo(-21 + lean, -92, -9 + lean, -114);
  ctx.lineTo(15 + lean, -114);
  ctx.quadraticCurveTo(24 + lean, -86, 19, -48);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(4 + lean * 0.8, -100 + i * 17, 2.4, 0, Math.PI * 2); ctx.fill(); }
  // Scarf.
  ctx.fillStyle = '#c95f2e';
  ctx.beginPath(); ctx.ellipse(3 + lean, -112, 15, 7, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8 + lean, -108);
  ctx.quadraticCurveTo(-26 + Math.sin(g.t * 3) * 4, -92, -20 + Math.sin(g.t * 3 + 1) * 5, -72);
  ctx.lineTo(-9, -76); ctx.closePath(); ctx.fill();
  // Head and hat.
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(4 + lean, -128, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath(); ctx.ellipse(4 + lean, -138, 24, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11 + lean, -138);
  ctx.quadraticCurveTo(2 + lean, -160, 17 + lean, -138);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c95f2e'; ctx.fillRect(-11 + lean, -142, 28, 5);
  ctx.fillStyle = '#26303c';
  ctx.beginPath(); ctx.arc(12 + lean, -127, 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,40,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(11 + lean, -120, 5, 0.2, 1.5); ctx.stroke();
  // Arms to the rod grip.
  const hand = handPos();
  ctx.strokeStyle = '#26554e'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(8 + lean, -104); ctx.lineTo(hand.x - x - 12, hand.y - feet + 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 + lean, -98); ctx.lineTo(hand.x - x + 4, hand.y - feet); ctx.stroke();
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(hand.x - x + 4, hand.y - feet, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod with a bend that deepens under tension.
  const tip = rodTip(g);
  const bend = g.phase === 'fight' && g.fight ? clamp(g.fight.tension / 130, 0, 1) * 34 : g.aim.charging ? g.aim.power * 16 : 4;
  ctx.strokeStyle = g.gear.rod === 2 ? '#3a3f52' : g.gear.rod === 1 ? '#7a5a34' : '#9a7a48';
  ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hand.x - 16, hand.y + 12);
  ctx.quadraticCurveTo(
    hand.x + (tip.x - hand.x) * 0.55, hand.y + (tip.y - hand.y) * 0.55 + bend,
    tip.x, tip.y + bend * 0.55,
  );
  ctx.stroke();
  if (g.gear.rod === 2) { // lantern rod's glowing tip
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(tip.x, tip.y + bend * 0.55, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Reel spool.
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 13, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6a7280';
  ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 13, 3.4, 0, Math.PI * 2); ctx.fill();
  g._tipDrawn = { x: tip.x, y: tip.y + bend * 0.55 };
}

function lineTo(ctx, g, x, y, taut) {
  const tip = g._tipDrawn || rodTip(g);
  const sag = taut ? 4 : Math.max(18, (x - tip.x) * 0.16);
  ctx.strokeStyle = taut ? 'rgba(255,246,220,0.95)' : 'rgba(240,244,248,0.75)';
  ctx.lineWidth = taut ? 2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + x) / 2, Math.max(tip.y, y) + sag * 0.4, x, y);
  ctx.stroke();
}

function drawLineAndBobber(ctx, g) {
  if (g.phase === 'casting' && g.cast) {
    lineTo(ctx, g, g.cast.x, g.cast.y, false);
    drawBobber(ctx, g.cast.x, g.cast.y, 0);
  }
  if (g.phase === 'waiting' && g.bobber) {
    const b = g.bobber;
    lineTo(ctx, g, b.x, b.y - 6, b.state === 'bite');
    drawBobber(ctx, b.x, b.y, b.dip);
    if (b.state === 'bite') {
      const pulse = 1 + Math.sin(g.t * 18) * 0.16;
      ctx.save();
      ctx.translate(b.x, b.y - 52);
      ctx.scale(pulse, pulse);
      ctx.font = '900 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(40,16,8,0.85)';
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#ffcf4d';
      ctx.fillText('!', 0, 0);
      ctx.restore();
      ctx.font = '700 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = INK;
      ctx.fillText('STRIKE!  Click / Space', b.x, b.y - 78);
    } else if (b.state === 'nibble') {
      ctx.font = 'italic 600 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(244,236,216,0.85)';
      ctx.fillText('nibble…', b.x, b.y - 34);
    }
  }
}

function drawBobber(ctx, x, y, dip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#d84a30';
  ctx.beginPath(); ctx.arc(0, 0, 7, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f4ecd8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -16 - dip * 0.2); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(0, -17 - dip * 0.2, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShadowFish(ctx, g) {
  if (g.phase !== 'waiting') return;
  for (const s of g.shadows) {
    drawFish(ctx, s.species, s.x, s.y, 62 * s.species.body.len + 26, Math.sin(g.t * 2 + s.angle) * 0.08,
      s.heading < 0, { shadow: true, wiggle: g.t * 7 + s.angle * 4, alpha: 0.85 });
  }
}

function drawFightFish(ctx, g) {
  if (g.phase !== 'fight' || !g.fight) return;
  const f = g.fight;
  const len = fishPixels(f.species, f.kg);
  const angle = f.jumpT > 0 ? (f.jumpAngle || 0) : Math.sin(g.t * 4) * 0.14 * f.heading;
  lineTo(ctx, g, f.x + Math.cos(angle) * len * 0.42 * f.heading, f.y - 4, f.tension > 26);
  drawFish(ctx, f.species, f.x, f.y, len, angle, f.heading < 0,
    { wiggle: f.wiggle, alpha: f.jumpT > 0 ? 1 : 0.94 });
  if (f.state === 'surge') {
    ctx.font = '800 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a5e';
    ctx.fillText('SURGE — ease off!', clamp(f.x, 180, 900), surfaceY(f.x) - 44);
  }
}

function drawLandedFish(ctx, g) {
  if (g.phase !== 'landed' || !g.landed) return;
  const pose = landedPose(g);
  lineTo(ctx, g, pose.x, pose.y - 6, false);
  drawFish(ctx, g.landed.species, pose.x, pose.y, pose.len, pose.angle, false,
    { wiggle: g.t * 11 });
  // The net waiting under it.
  const netX = VIEW.anglerX + 96, netY = VIEW.pierY - 52;
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(VIEW.anglerX + 40, VIEW.pierY - 8); ctx.lineTo(netX, netY); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,228,236,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(netX, netY, 34, 13, -0.2, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,228,236,0.4)';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(netX + i * 13, netY - 10); ctx.lineTo(netX + i * 9, netY + 22); ctx.stroke();
  }
}

// ---------- aim & power ----------

function drawAim(ctx, g) {
  if (g.phase !== 'aim' || g.overlay) return;
  const spot = SPOTS[g.spotIndex];
  const x = g.aim.x, y = surfaceY(x);
  const pulse = 1 + Math.sin(g.t * 4.4) * 0.12;
  ctx.strokeStyle = 'rgba(255,215,110,0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(x, y, 26 * pulse, 8.5 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, 11, 3.8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  // Dotted preview arc from rod tip toward the marker.
  const tip = g._tipDrawn || rodTip(g);
  ctx.fillStyle = 'rgba(255,240,200,0.55)';
  for (let i = 1; i < 12; i++) {
    const k = i / 12;
    const px = tip.x + (x - tip.x) * k;
    const py = tip.y + (y - tip.y) * k - Math.sin(k * Math.PI) * (110 + requiredPower(g) * 120);
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = '600 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(`${spot.name} — ${spot.depth.toFixed(1)} m`, clamp(x, 150, 920), y + 34);
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText(spot.hint, clamp(x, 230, 850), y + 54);

  // Power meter with the sweet notch for this aim.
  const mx = 356, my = 652, mw = 380, mh = 17;
  panel(ctx, mx - 14, my - 34, mw + 28, 76, 0.72);
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText(g.aim.charging ? 'RELEASE IN THE GOLD!' : 'HOLD mouse / Space to charge the cast', mx, my - 14);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, mx, my, mw, mh, 8); ctx.fill();
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#5f9e8a'); grad.addColorStop(0.65, GOLD); grad.addColorStop(1, '#e05a30');
  ctx.fillStyle = grad;
  if (g.aim.power > 0.01) { roundRect(ctx, mx, my, mw * g.aim.power, mh, 8); ctx.fill(); }
  const notch = mx + mw * requiredPower(g);
  ctx.fillStyle = 'rgba(255,215,110,0.35)';
  ctx.fillRect(notch - 13, my - 4, 26, mh + 8);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  ctx.strokeRect(notch - 13, my - 4, 26, mh + 8);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('1-4 spot · ←/→ aim · B shop · L log · H help', mx, my + mh + 20);
}

// ---------- HUD ----------

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(16,20,34,${alpha})`;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,110,0.28)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTopBar(ctx, g) {
  panel(ctx, 14, 12, 984, 54, 0.78);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 23px Georgia, serif';
  ctx.fillText('🏮 Lanternmere', 30, 47);
  ctx.font = '600 16px Georgia, serif';
  ctx.fillStyle = INK;
  const sunIcon = g.hours < 7.5 ? '🌅' : g.hours < 17.5 ? '☀' : g.hours < 19.5 ? '🌇' : '🌙';
  ctx.fillText(`${sunIcon} ${clockText(g.hours)} · ${dayPhase(g.hours)}`, 252, 47);
  ctx.fillText(`${g.weather.icon} ${g.weather.name}${g.wind ? `  wind ${g.wind > 0 ? '→' : '←'}${Math.abs(g.wind) > 0.65 ? ' strong' : ''}` : ''}`, 452, 47);
  ctx.fillStyle = GOLD;
  ctx.font = '800 19px Georgia, serif';
  ctx.fillText(`🪙 ${g.coins}`, 700, 47);
  ctx.fillStyle = INK;
  ctx.fillText(`🐟 caught ${g.caught}`, 798, 47);
  button(ctx, g, 'shop', 906, 22, 76, 34, '🛒 Shop');
}

function button(ctx, g, id, x, y, w, h, label, opts = {}) {
  const hover = g.mouse && g.mouse.x >= x && g.mouse.x <= x + w && g.mouse.y >= y && g.mouse.y <= y + h;
  ctx.fillStyle = opts.primary ? (hover ? '#e8a83e' : '#d8942e') : hover ? 'rgba(255,215,110,0.30)' : 'rgba(255,215,110,0.14)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,110,0.55)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = opts.primary ? '#2c1c08' : INK;
  ctx.font = `700 ${opts.font || 15}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5.5);
  g.buttons.push({ id, x, y, w, h });
}

function drawLogPanel(ctx, g) {
  const x = VIEW.panelX;
  const grad = ctx.createLinearGradient(x, 0, VIEW.W, 0);
  grad.addColorStop(0, '#1a2036'); grad.addColorStop(1, '#12172a');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, VIEW.W - x, VIEW.H);
  ctx.strokeStyle = 'rgba(255,215,110,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 1, 0); ctx.lineTo(x + 1, VIEW.H); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText('📖 Day Log', x + 20, 40);
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(`Caught ${g.caught} fish · earned ${g.earned} 🪙`, x + 20, 64);
  ctx.fillStyle = DIM;
  ctx.font = '13px Georgia, serif';
  const best = g.log.reduce((m, e) => Math.max(m, e.value), 0);
  ctx.fillText(best ? `Best catch so far: ${best} 🪙` : 'The lake is waiting…', x + 20, 84);

  // Latest catches, newest first.
  let y = 112;
  const recent = [...g.log].slice(-7).reverse();
  if (!recent.length) {
    ctx.fillStyle = DIM;
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('No fish yet. First cast', x + 20, y + 8);
    ctx.fillText('is the hardest.', x + 20, y + 28);
    y += 56;
  }
  for (const e of recent) {
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    roundRect(ctx, x + 14, y, VIEW.W - x - 28, 40, 8); ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 14.5px Georgia, serif';
    ctx.fillText(`${e.name} ${'★'.repeat(e.stars)}`, x + 24, y + 17);
    ctx.fillStyle = DIM;
    ctx.font = '12.5px Georgia, serif';
    ctx.fillText(`${e.kg.toFixed(2)} kg · ${clockText(e.clock)} · ${e.spot}`, x + 24, y + 33);
    ctx.fillStyle = GOLD;
    ctx.font = '800 15px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${e.value}🪙`, VIEW.W - 24, y + 25);
    ctx.textAlign = 'left';
    y += 47;
  }

  // Quests.
  y = Math.max(y + 8, 452);
  ctx.fillStyle = GOLD;
  ctx.font = '800 16px Georgia, serif';
  ctx.fillText('🎯 Today\'s quests', x + 20, y);
  y += 12;
  for (const q of QUESTS) {
    const done = g.questsDone.has(q.id);
    const now = Math.min(q.of(g), q.target);
    y += 24;
    ctx.fillStyle = done ? '#8fd89a' : INK;
    ctx.font = '13.5px Georgia, serif';
    ctx.fillText(`${done ? '✔' : '○'} ${q.text}`, x + 20, y);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    roundRect(ctx, x + 20, y + 6, 168, 7, 4); ctx.fill();
    ctx.fillStyle = done ? '#8fd89a' : GOLD;
    if (now > 0) { roundRect(ctx, x + 20, y + 6, 168 * (now / q.target), 7, 4); ctx.fill(); }
    ctx.fillStyle = DIM;
    ctx.font = '12px Georgia, serif';
    ctx.fillText(`${now}/${q.target}`, x + 196, y + 13);
    y += 16;
  }

  // Gear summary + panel buttons.
  y += 16;
  ctx.fillStyle = DIM;
  ctx.font = '13px Georgia, serif';
  const lureName = { fly: 'Feather Fly', spoon: 'Brass Spoon', moth: 'Glow Moth' }[g.gear.lure];
  ctx.fillText(`Rod ${['Bamboo', 'Willow', 'Lantern'][g.gear.rod]} · Line ${['Twine', 'Braided', 'Silksteel'][g.gear.line]}`, x + 20, y);
  ctx.fillText(`Lure: ${lureName} · Bait ×${g.gear.bait}${g.gear.lantern ? ' · 🏮 lit' : ''}`, x + 20, y + 19);
  button(ctx, g, 'help', x + 20, VIEW.H - 52, 108, 36, '❓ Help');
  button(ctx, g, 'mute', x + 140, VIEW.H - 52, 108, 36, g.muted ? '🔇 Muted' : '🔊 Sound');
}

function drawTensionMeter(ctx, g) {
  if (g.phase !== 'fight' || !g.fight) return;
  const f = g.fight;
  const cap = gearStats(g).tensionCap;
  const mx = 300, my = 634, mw = 440, mh = 20;
  panel(ctx, mx - 16, my - 40, mw + 32, 104, 0.8);
  ctx.textAlign = 'left';
  ctx.font = '800 15px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(`${f.species.name} · ${f.kg.toFixed(2)} kg · ${f.distance.toFixed(0)} m out`, mx, my - 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = f.state === 'surge' ? '#ff9a5e' : DIM;
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText(f.reelHeld ? 'REELING…' : 'hold mouse / Space to reel', mx + mw, my - 18);
  ctx.textAlign = 'left';
  // Zones: slack (blue), sweet (green), danger (red past 86% of cap).
  const zones = [[0, 0.14, '#5a7fae'], [0.14, 0.86, '#4f9e62'], [0.86, 1.0, '#c94a30']];
  for (const [a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(mx + mw * a, my, mw * (b - a), mh);
  }
  ctx.globalAlpha = 1;
  const tx = mx + mw * clamp(f.tension / cap, 0, 1);
  ctx.fillStyle = '#fff6dc';
  ctx.beginPath();
  ctx.moveTo(tx, my - 7); ctx.lineTo(tx - 7, my - 17); ctx.lineTo(tx + 7, my - 17);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(tx - 2, my - 4, 4, mh + 8);
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, mx, my + mh + 9, mw, 9, 5); ctx.fill();
  ctx.fillStyle = '#7fc4e8';
  if (f.stamina > 0.01) { roundRect(ctx, mx, my + mh + 9, mw * f.stamina, 9, 5); ctx.fill(); }
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('line tension — snap in the red, slack loses the hook', mx, my + mh + 34);
  ctx.textAlign = 'right';
  ctx.fillText('fish stamina', mx + mw, my + mh + 34);
  ctx.textAlign = 'left';
}

function drawMessage(ctx, g) {
  if (!g.message || g.messageT <= 0) return;
  ctx.font = '700 19px Georgia, serif';
  const w = ctx.measureText(g.message).width + 44;
  const x = (VIEW.panelX - w) / 2, y = 82;
  panel(ctx, x, y, w, 40, 0.85);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(g.message, VIEW.panelX / 2, y + 27);
}

function drawFloaters(ctx, g) {
  ctx.textAlign = 'center';
  for (const fl of g.floaters) {
    ctx.globalAlpha = clamp(1.4 - fl.age, 0, 1);
    ctx.font = '800 24px Georgia, serif';
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y - fl.age * 46);
  }
  ctx.globalAlpha = 1;
}

// ---------- overlays ----------

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(10,13,26,0.45)';
  ctx.fillRect(0, 0, VIEW.panelX, VIEW.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 64px Georgia, serif';
  ctx.fillText('Lanternmere', VIEW.panelX / 2, 196);
  ctx.fillStyle = INK;
  ctx.font = 'italic 600 23px Georgia, serif';
  ctx.fillText('— One Day on the Water —', VIEW.panelX / 2, 234);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = DIM;
  const lines = [
    'Dawn to dusk on a lantern-lit lake. Four spots, eight species,',
    'one rod, and a day log that remembers what it was all worth.',
    'Read the nibble. Respect the surge. Land the Lantern Koi.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.panelX / 2, 282 + i * 26));
  button(ctx, g, 'start', VIEW.panelX / 2 - 130, 386, 260, 56, '🎣  Cast off', { primary: true, font: 21 });
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Mouse aims · hold to charge · click on the bite · hold to reel', VIEW.panelX / 2, 482);
  ctx.fillText('Keys 1-4 spots · B shop · H help · P pause · M mute', VIEW.panelX / 2, 506);
}

function drawShop(ctx, g) {
  ctx.fillStyle = 'rgba(8,10,20,0.62)';
  ctx.fillRect(0, 0, VIEW.panelX, VIEW.H);
  const x = 96, y = 72, w = 820, h = 584;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 30px Georgia, serif';
  ctx.fillText('🛒 Tackle Shop', x + 30, y + 46);
  ctx.font = '700 18px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.fillText(`🪙 ${g.coins} coins`, x + w - 30, y + 46);
  ctx.textAlign = 'left';
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Gear changes the cast: better rods land truer, stronger line survives the surge.', x + 30, y + 72);

  let rowY = y + 92;
  for (const item of SHOP) {
    ctx.textAlign = 'left'; // button() leaves alignment centred
    const state = shopItemState(g, item);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 22, rowY, w - 44, 44, 9); ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 16.5px Georgia, serif';
    ctx.fillText(item.name, x + 38, rowY + 20);
    ctx.fillStyle = DIM;
    ctx.font = '13px Georgia, serif';
    ctx.fillText(item.desc, x + 38, rowY + 37);
    const label = state === 'owned' ? 'Owned ✔'
      : state === 'equipped' ? 'Equipped 🎣'
      : state === 'equip' ? 'Equip'
      : state === 'locked' ? 'Needs tier 1'
      : item.cost === 0 ? 'Free' : `Buy · ${item.cost}🪙`;
    const afford = state === 'buy' && g.coins < item.cost;
    button(ctx, g, `buy:${item.id}`, x + w - 176, rowY + 6, 140, 33, afford ? `${item.cost}🪙 — short` : label,
      { primary: state === 'buy' && !afford, font: 14 });
    rowY += 48;
  }
  button(ctx, g, 'close-shop', x + w / 2 - 110, y + h - 52, 220, 40, 'Back to the water', { primary: true });
}

function drawHelp(ctx, g) {
  ctx.fillStyle = 'rgba(8,10,20,0.62)';
  ctx.fillRect(0, 0, VIEW.panelX, VIEW.H);
  const x = 150, y = 96, w = 712, h = 528;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 29px Georgia, serif';
  ctx.fillText('How to fish Lanternmere', x + 32, y + 48);
  const rows = [
    ['1 · Pick a spot', 'Keys 1-4 or click a zone. Reeds wake early, the deep channel pays late. Species keep hours — check the clock.'],
    ['2 · Aim & cast', 'Mouse moves the marker. Hold mouse/Space to charge, release in the gold notch. Wind pushes the cast sideways.'],
    ['3 · Read the bobber', 'Shadow fish circle closer as interest grows. A nibble is a small dip — striking spooks them. A true bite plunges with a splash and a ! — strike then.'],
    ['4 · Fight on tension', 'Hold to reel, ease off on the surge. Red tension snaps the line; slack line throws the hook. Tire the fish, then land it.'],
    ['5 · Spend the day', 'Every catch is weighed, priced and logged. Buy rods, line, lures and bait in the shop (B). Finish the three quests before 20:30.'],
  ];
  let ry = y + 84;
  for (const [head, body] of rows) {
    ctx.fillStyle = INK;
    ctx.font = '800 17px Georgia, serif';
    ctx.fillText(head, x + 32, ry);
    ctx.fillStyle = DIM;
    ctx.font = '14.5px Georgia, serif';
    wrapText(ctx, body, x + 32, ry + 22, w - 64, 20);
    ry += 76;
  }
  ctx.fillStyle = DIM;
  ctx.font = '13.5px Georgia, serif';
  ctx.fillText('P pause · M mute · Esc closes panels · R restarts the day', x + 32, y + h - 66);
  button(ctx, g, 'close-help', x + w / 2 - 100, y + h - 54, 200, 40, 'Back', { primary: true });
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineH;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawCatchCard(ctx, g) {
  const l = g.landed;
  const x = 286, y = 150, w = 470, h = 356;
  panel(ctx, x, y, w, h, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText(`${l.species.name} ${'★'.repeat(l.stars)}`, x + w / 2, y + 44);
  drawFish(ctx, l.species, x + w / 2, y + 128, Math.min(300, fishPixels(l.species, l.kg) * 1.7),
    Math.sin(g.t * 2.4) * 0.05, false, { wiggle: g.t * 6 });
  ctx.fillStyle = INK;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`${l.kg.toFixed(2)} kg · ${l.spot} · ${clockText(g.hours)}`, x + w / 2, y + 208);
  ctx.fillStyle = DIM;
  ctx.font = 'italic 14.5px Georgia, serif';
  wrapTextCentered(ctx, l.species.note, x + w / 2, y + 234, w - 70, 20);
  ctx.fillStyle = GOLD;
  ctx.font = '900 30px Georgia, serif';
  ctx.fillText(`+${l.value} 🪙`, x + w / 2, y + 292);
  if (l.quests.length) {
    ctx.fillStyle = '#8fd89a';
    ctx.font = '800 16px Georgia, serif';
    ctx.fillText(`🎯 Quest done: ${l.quests.map((q) => q.text).join(' · ')}`, x + w / 2, y + 320);
  }
  button(ctx, g, 'continue', x + w / 2 - 120, y + h - 14, 240, 44, 'Keep fishing →', { primary: true, font: 17 });
}

function wrapTextCentered(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      ctx.fillText(line, cx, yy); line = word; yy += lineH;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawSummary(ctx, g) {
  ctx.fillStyle = 'rgba(8,10,22,0.66)';
  ctx.fillRect(0, 0, VIEW.panelX, VIEW.H);
  const x = 196, y = 96, w = 620, h = 520;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 36px Georgia, serif';
  ctx.fillText('🌙 The lanterns go out', x + w / 2, y + 56);
  const quests = g.questsDone.size;
  const rank = quests === 3 ? 'Keeper of Lanternmere 🏮'
    : g.earned >= 320 ? 'Master of the Deep Channel'
    : g.caught >= 9 ? 'Steady Hand of the Pier'
    : g.caught >= 4 ? 'Promising Angler' : 'Friend of the Minnows';
  ctx.fillStyle = INK;
  ctx.font = 'italic 600 20px Georgia, serif';
  ctx.fillText(rank, x + w / 2, y + 90);
  ctx.font = '17px Georgia, serif';
  const heaviest = g.log.reduce((m, e) => (e.kg > (m?.kg || 0) ? e : m), null);
  const lines = [
    `Fish landed: ${g.caught}   ·   Casts made: ${g.casts}`,
    `Earned from the lake: ${g.earned} 🪙   ·   Coins in pocket: ${g.coins} 🪙`,
    heaviest ? `Heaviest: ${heaviest.name}, ${heaviest.kg.toFixed(2)} kg (${heaviest.value} 🪙)` : 'Heaviest: the one that got away',
    `Quests finished: ${quests} of 3`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 132 + i * 30));
  let qy = y + 132 + lines.length * 30 + 14;
  ctx.font = '15px Georgia, serif';
  for (const q of QUESTS) {
    ctx.fillStyle = g.questsDone.has(q.id) ? '#8fd89a' : DIM;
    ctx.fillText(`${g.questsDone.has(q.id) ? '✔' : '○'} ${q.text} (${Math.min(q.of(g), q.target)}/${q.target})`, x + w / 2, qy);
    qy += 26;
  }
  // The day's catch, as a row of fish.
  const shown = g.log.slice(-8);
  shown.forEach((e, i) => {
    ctx.fillStyle = DIM;
    ctx.font = '13px Georgia, serif';
    ctx.fillText(`${e.name} ${e.kg.toFixed(1)}kg`, x + 84 + (i % 4) * 152, qy + 30 + Math.floor(i / 4) * 24);
  });
  button(ctx, g, 'restart', x + w / 2 - 130, y + h - 64, 260, 48, '🌅 Fish another day', { primary: true, font: 18 });
}

// The full day log (L): every catch, what it weighed, what it was worth.
function drawFullLog(ctx, g) {
  ctx.fillStyle = 'rgba(8,10,20,0.62)';
  ctx.fillRect(0, 0, VIEW.panelX, VIEW.H);
  const x = 216, y = 84, w = 580, h = 552;
  panel(ctx, x, y, w, h, 0.96);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 29px Georgia, serif';
  ctx.fillText('📖 The day so far', x + 32, y + 48);
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(`${g.caught} fish · ${g.earned} 🪙 earned · ${g.casts} casts`, x + 32, y + 76);
  let ry = y + 104;
  if (!g.log.length) {
    ctx.fillStyle = DIM;
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillText('Empty pages. The first cast writes the first line.', x + 32, ry + 10);
  }
  for (const e of g.log.slice(-11)) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 24, ry, w - 48, 34, 8); ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 15px Georgia, serif';
    ctx.fillText(`${clockText(e.clock)}  ${e.name} ${'★'.repeat(e.stars)}`, x + 38, ry + 22);
    ctx.fillStyle = DIM;
    ctx.font = '13.5px Georgia, serif';
    ctx.fillText(`${e.kg.toFixed(2)} kg · ${e.spot}`, x + 320, ry + 22);
    ctx.fillStyle = GOLD;
    ctx.font = '800 15px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${e.value} 🪙`, x + w - 38, ry + 22);
    ctx.textAlign = 'left';
    ry += 40;
  }
  button(ctx, g, 'close-log', x + w / 2 - 100, y + h - 56, 200, 40, 'Back', { primary: true });
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,10,20,0.5)';
  ctx.fillRect(0, 0, VIEW.panelX, VIEW.H);
  ctx.fillStyle = INK;
  ctx.font = '900 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused — P to resume', VIEW.panelX / 2, 360);
}
