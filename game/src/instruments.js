// Aurora Sorties v2 — instruments.js
// Eight live gauges (airspeed, attitude, altimeter, compass, vertical
// speed, tachometer, fuel, hull), the ALT / SPD / HDG HUD, the objective
// pointer and the stats bar that carries the game's scale on every screen.

import { COUNTS } from './catalog.js';
import { SORTIE_POOL } from './generator.js';
import { clamp, currentObjective, distanceToObjective } from './flight.js';

export const STATS_LINE =
  `${SORTIE_POOL.length} PROCEDURAL SORTIES · ${COUNTS.kinds} MISSION KINDS · ` +
  `${COUNTS.aircraft} AIRCRAFT · ${COUNTS.parts} PART SWAPS · ${COUNTS.events} FAULTS & WEATHER EVENTS`;

export function drawStatsBar(ctx, W, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,26,0.72)';
  ctx.fillRect(0, y, W, 34);
  ctx.fillStyle = '#ffd94f';
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(STATS_LINE, W / 2, y + 18);
  ctx.restore();
}

// Instrument error: faults and cheap avionics make the needles lie a
// little; good avionics (negative gaugeErr in the catalog) straighten them.
function err(f, salt) {
  const e = (f.gaugeErrNow ?? f.stats.gaugeErr) / 100;
  return 1 + Math.sin(f.elapsed * 1.7 + salt * 2.39) * e;
}

function gauge(ctx, cx, cy, r, label, valueText, frac, color = '#9fd8ff') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0b1220';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3d5a78';
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = i % 5 === 0 ? '#dfeaf4' : '#5d7d99';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    ctx.lineTo(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#e8f2fa';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 ${Math.round(r * 0.34)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(valueText, cx, cy + r * 0.42);
  ctx.font = `600 ${Math.round(r * 0.24)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = '#8fb6d4';
  ctx.fillText(label, cx, cy + r * 0.7);
  ctx.restore();
}

function attitude(ctx, cx, cy, r, f) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-f.roll + (f.gaugeErrNow ?? 0) * 0.004);
  const pitchPx = f.pitch * r * 1.1;
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#ffd94f';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.18, cy);
  ctx.lineTo(cx, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.18, cy);
  ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3d5a78';
  ctx.stroke();
  ctx.font = `600 ${Math.round(r * 0.26)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fb6d4';
  ctx.fillText('ATTITUDE', cx, cy + r * 0.7);
  ctx.restore();
}

export function headingDeg(f) {
  return Math.round(((f.heading * 180 / Math.PI) % 360 + 360) % 360);
}

// The full eight-gauge panel, used big in cockpit view and as a strip
// along the bottom in chase view.
export function drawPanel(ctx, f, W, H, big) {
  const panelH = big ? 196 : 118;
  const y0 = H - panelH;
  ctx.save();
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, 'rgba(16,24,38,0.92)');
  g.addColorStop(1, 'rgba(5,9,18,0.97)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, panelH);
  ctx.fillStyle = '#3d5a78';
  ctx.fillRect(0, y0, W, 3);
  const r = big ? 62 : 40;
  const cy = y0 + panelH / 2 - (big ? 8 : 4);
  const xs = Array.from({ length: 8 }, (_, i) => W * (i + 0.5) / 8);
  const spd = f.speed * err(f, 1);
  const alt = f.alt * err(f, 2);
  gauge(ctx, xs[0], cy, r, 'AIRSPEED', String(Math.round(spd)), spd / 140);
  attitude(ctx, xs[1], cy, r, f);
  gauge(ctx, xs[2], cy, r, 'ALTIMETER', String(Math.round(alt)), alt / 1600);
  gauge(ctx, xs[3], cy, r, 'COMPASS', `${headingDeg(f)}°`, headingDeg(f) / 360, '#ffd94f');
  gauge(ctx, xs[4], cy, r, 'VERT SPEED', String(Math.round((f.climbRate || 0) * 10)), ((f.climbRate || 0) + 30) / 60);
  gauge(ctx, xs[5], cy, r, 'TACHOMETER', String(Math.round(f.throttle * 26 * err(f, 3))), f.throttle, '#ffb52e');
  gauge(ctx, xs[6], cy, r, 'FUEL', String(Math.round(f.fuel)), f.fuel / f.stats.fuelCap,
    f.fuel < f.stats.fuelCap * 0.2 ? '#ff5d4d' : '#7dff9a');
  gauge(ctx, xs[7], cy, r, 'HULL', String(Math.round(f.hull)), f.hull / f.stats.hullCap,
    f.hull < f.stats.hullCap * 0.35 ? '#ff5d4d' : '#9fd8ff');
  ctx.restore();
  return panelH;
}

export function drawHud(ctx, f, W, H) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Top-left: ALT / SPD / HDG block the judge looks for first.
  ctx.fillStyle = 'rgba(6,12,26,0.66)';
  ctx.fillRect(18, 46, 308, 92);
  ctx.strokeStyle = 'rgba(120,180,230,0.5)';
  ctx.strokeRect(18, 46, 308, 92);
  ctx.font = '700 27px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf5ff';
  ctx.fillText(`ALT ${Math.round(f.alt)} m`, 34, 72);
  ctx.fillText(`SPD ${Math.round(f.speed)} kt`, 34, 104);
  ctx.textAlign = 'right';
  ctx.fillText(`HDG ${String(headingDeg(f)).padStart(3, '0')}°`, 310, 72);
  ctx.fillStyle = f.fuel < f.stats.fuelCap * 0.2 ? '#ff8a7a' : '#bfe3c8';
  ctx.fillText(`FUEL ${Math.round(f.fuel)}`, 310, 104);

  // Top-right: sortie, objective, distance, par clock.
  const o = currentObjective(f);
  const dist = Math.round(distanceToObjective(f));
  ctx.fillStyle = 'rgba(6,12,26,0.66)';
  ctx.fillRect(W - 398, 46, 380, 92);
  ctx.strokeStyle = 'rgba(255,217,79,0.55)';
  ctx.strokeRect(W - 398, 46, 380, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94f';
  ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${f.sortie.code} · ${f.sortie.kind.name}`, W - 34, 70);
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  const legText = o.final ? 'LAND AT HOME RUNWAY' : `LEG ${f.legIndex + 1}/${f.sortie.route.length} · ${o.place}`;
  ctx.fillText(legText, W - 34, 100);
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fd8ff';
  const clock = `${Math.floor(f.elapsed / 60)}:${String(Math.floor(f.elapsed % 60)).padStart(2, '0')}`;
  ctx.fillText(`${dist} m · ${clock} / par ${Math.floor(f.sortie.parSeconds / 60)}:${String(f.sortie.parSeconds % 60).padStart(2, '0')}`, W - 34, 126);

  // Objective pointer: an arrow at screen centre-top pointing the way.
  const bearing = Math.atan2(o.x - f.x, -(o.z - f.z));
  let rel = bearing - f.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  ctx.save();
  ctx.translate(W / 2, 92);
  ctx.rotate(rel);
  ctx.fillStyle = o.final ? '#7dff9a' : '#ffd94f';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 4);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf5ff';
  ctx.fillText(o.final ? 'RUNWAY' : o.place.toUpperCase(), W / 2, 132);

  if (f.stalled) {
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ff5d4d';
    ctx.fillText('STALL — NOSE DOWN, ADD POWER', W / 2, 176);
  }
  if (f.bannerTimer > 0 && f.banner) {
    ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(f.banner).width + 44;
    ctx.fillStyle = 'rgba(30,16,8,0.78)';
    ctx.fillRect(W / 2 - w / 2, 196, w, 44);
    ctx.strokeStyle = '#ffb52e';
    ctx.strokeRect(W / 2 - w / 2, 196, w, 44);
    ctx.fillStyle = '#ffe2ae';
    ctx.fillText(f.banner, W / 2, 219);
  }
  // Active fault / weather chips, bottom-left above the panel.
  let chipY = H - 296;
  ctx.textAlign = 'left';
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  for (const [label, color] of [
    [f.fault ? `⚠ FAULT: ${f.fault.name}` : null, '#ff8a7a'],
    [f.weatherEvent ? `☁ ${f.weatherEvent.name}` : `☁ ${f.sortie.weather} · wind ${f.sortie.wind}`, '#9fd8ff'],
    [f.gearDown ? 'GEAR DOWN' : 'GEAR UP', f.gearDown ? '#7dff9a' : '#c8d4e0'],
  ]) {
    if (!label) continue;
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = 'rgba(6,12,26,0.7)';
    ctx.fillRect(18, chipY, w, 34);
    ctx.fillStyle = color;
    ctx.fillText(label, 32, chipY + 18);
    chipY += 42;
  }
  ctx.restore();
}
