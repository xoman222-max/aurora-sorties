// Aurora Sorties — HUD and instrument panel.
// Eight live gauges (airspeed, attitude, altimeter, compass, vertical
// speed, tachometer, fuel, hull) plus a top HUD strip that always shows
// altitude, speed and heading in large type, the current objective, the
// weather and the sortie clock. Everything moves with the flight model.

import { WEATHERS } from './data.js';
import { currentObjective, headingDeg, formatTime, clamp } from './flight.js';
import { roundRect } from './render.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export function drawHud(ctx, W, H, f) {
  const alt = Math.round(f.y);
  const spd = Math.round(f.speed * 1.944); // m/s -> knots
  const hdg = Math.round(headingDeg(f));
  // Top strip: the three numbers a pilot (and a screenshot) must read first.
  ctx.fillStyle = 'rgba(5,12,26,0.66)';
  roundRect(ctx, W / 2 - 262, 12, 524, 64, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  hudNumber(ctx, W / 2 - 172, 44, 'ALT', alt + ' m');
  hudNumber(ctx, W / 2, 44, 'SPD', spd + ' kt');
  hudNumber(ctx, W / 2 + 172, 44, 'HDG', String(hdg).padStart(3, '0') + '°');

  // Objective banner, top-left.
  const obj = currentObjective(f);
  ctx.fillStyle = 'rgba(5,12,26,0.66)';
  roundRect(ctx, 14, 12, 348, 92, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.3)'; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 15px ' + FONT;
  ctx.fillText(f.sortie.name.toUpperCase(), 30, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px ' + FONT;
  ctx.fillText(obj ? obj.label : 'Sortie complete', 30, 66);
  ctx.fillStyle = '#b9d6ee';
  ctx.font = '600 15px ' + FONT;
  const progress = 'Objective ' + Math.min(f.objectiveIndex + 1, f.sortie.objectives.length) +
    ' / ' + f.sortie.objectives.length + '    Score ' + f.score;
  ctx.fillText(progress, 30, 90);

  // Weather + clock, top-right.
  const wx = WEATHERS[f.weather];
  ctx.fillStyle = 'rgba(5,12,26,0.66)';
  roundRect(ctx, W - 274, 12, 260, 92, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.3)'; ctx.stroke();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 15px ' + FONT;
  ctx.fillText('WEATHER', W - 258, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px ' + FONT;
  ctx.fillText(wx.name + ' · vis ' + wx.vis, W - 258, 66);
  ctx.fillStyle = '#b9d6ee';
  ctx.font = '600 15px ' + FONT;
  const windKt = Math.round(wx.wind * 1.944);
  let line2 = 'Wind ' + windKt + ' kt    Time ' + formatTime(f.time) + ' / par ' + formatTime(f.sortie.par);
  if (f.stats.radar) line2 += '    Next: ' + WEATHERS[nextWeather(f)].name;
  ctx.fillText(line2, W - 258, 90);

  // Centre message (objective complete, warnings, weather shifts).
  if (f.messageTimer > 0 && f.message) {
    ctx.font = '800 30px ' + FONT;
    const w = ctx.measureText(f.message).width + 44;
    ctx.fillStyle = 'rgba(5,20,16,0.78)';
    roundRect(ctx, W / 2 - w / 2, 126, w, 48, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(57,230,195,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#c9fff2';
    ctx.textAlign = 'center';
    ctx.fillText(f.message, W / 2, 160);
  }

  // Stall warning + gear reminder, impossible to miss.
  const stalled = f.airborne && f.speed < f.stats.stall;
  if (stalled && Math.floor(f.time * 3) % 2 === 0) {
    ctx.font = '900 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5348';
    ctx.fillText('⚠ STALL — nose down, add power', W / 2, 222);
  } else if (f.airborne && !f.gearDown && f.y < 220) {
    ctx.font = '800 24px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf5e';
    ctx.fillText('GEAR UP — press G before landing', W / 2, 222);
  }

  drawCompassTape(ctx, W, f);
}

// Heading tape under the top strip, with the objective bearing bug.
function drawCompassTape(ctx, W, f) {
  const obj = currentObjective(f);
  const cx = W / 2, y = 92, halfW = 300;
  ctx.fillStyle = 'rgba(5,12,26,0.55)';
  roundRect(ctx, cx - halfW, y - 13, halfW * 2, 30, 8); ctx.fill();
  const hdg = headingDeg(f);
  ctx.font = '700 15px ' + FONT;
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (degDelta(deg, hdg)) * 5;
    if (x < cx - halfW + 16 || x > cx + halfW - 16) continue;
    if (deg % 30 !== 0) { ctx.fillStyle = '#7fa8c8'; ctx.fillText('·', x, y + 6); continue; }
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);
    ctx.fillStyle = deg % 90 === 0 ? '#ffd97a' : '#cfe6f7';
    ctx.fillText(label, x, y + 6);
  }
  if (obj && obj.x !== undefined) {
    const bearing = ((Math.atan2(obj.x - f.x, obj.z - f.z) * 180 / Math.PI) + 360) % 360;
    const dx = clamp(degDelta(bearing, hdg) * 5, -halfW + 12, halfW - 12);
    ctx.fillStyle = '#39e6c3';
    ctx.beginPath();
    ctx.moveTo(cx + dx, y + 16); ctx.lineTo(cx + dx - 8, y + 28); ctx.lineTo(cx + dx + 8, y + 28);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, y - 16); ctx.lineTo(cx - 7, y - 26); ctx.lineTo(cx + 7, y - 26);
  ctx.closePath(); ctx.fill();
}
function degDelta(a, b) { return ((a - b + 540) % 360) - 180; }
function nextWeather(f) {
  const cycle = ['clear', 'cloud', 'wind', 'rain', 'cloud', 'fog', 'clear', 'storm'];
  return cycle[(f.weatherIndex + 1) % cycle.length];
}
function hudNumber(ctx, x, y, label, value) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 14px ' + FONT;
  ctx.fillText(label, x, y - 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 32px ' + FONT;
  ctx.fillText(value, x, y + 20);
}

// The instrument panel: a lit dashboard strip in chase view, a full panel
// in cockpit view. Eight gauges, all driven by the live flight state.
export function drawPanel(ctx, W, H, f) {
  const cockpit = f.camera === 'cockpit';
  const panelH = cockpit ? 200 : 150;
  const y0 = H - panelH;
  const x0 = cockpit ? W * 0.10 : W * 0.16;
  const x1 = cockpit ? W * 0.90 : W * 0.84;
  const grad = ctx.createLinearGradient(0, y0, 0, H);
  grad.addColorStop(0, f.plane.panel);
  grad.addColorStop(1, '#0b1220');
  ctx.fillStyle = grad;
  roundRect(ctx, x0, y0, x1 - x0, panelH + 18, 18); ctx.fill();
  ctx.strokeStyle = f.stats.glass ? 'rgba(90,230,255,0.75)' : 'rgba(150,180,220,0.4)';
  ctx.lineWidth = 2; ctx.stroke();

  const gauges = [
    (x, y, r) => gaugeAirspeed(ctx, x, y, r, f),
    (x, y, r) => gaugeAttitude(ctx, x, y, r, f),
    (x, y, r) => gaugeAltimeter(ctx, x, y, r, f),
    (x, y, r) => gaugeCompass(ctx, x, y, r, f),
    (x, y, r) => gaugeVsi(ctx, x, y, r, f),
    (x, y, r) => gaugeTach(ctx, x, y, r, f),
    (x, y, r) => gaugeFuel(ctx, x, y, r, f),
    (x, y, r) => gaugeHull(ctx, x, y, r, f),
  ];
  const r = cockpit ? 62 : 46;
  const cy = y0 + panelH / 2 + 4;
  gauges.forEach((draw, i) => {
    const x = x0 + 40 + (x1 - x0 - 80) * (i + 0.5) / gauges.length;
    draw(x, cy, r);
  });

  // Gear + brake lamps on the panel edge.
  lamp(ctx, x0 + 26, y0 + 24, f.gearDown ? '#39e68c' : '#ff5348', 'GEAR');
  lamp(ctx, x1 - 26, y0 + 24, f.brake ? '#ffcf5e' : '#33506e', 'BRAKE');
}
function lamp(ctx, x, y, color, label) {
  ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.29);
  ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = '#cfe6f7';
  ctx.font = '700 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + 24);
}

function gaugeFace(ctx, x, y, r, label) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r);
  g.addColorStop(0, '#22364f');
  g.addColorStop(1, '#0a1424');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(170,210,245,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '700 ' + Math.round(r * 0.23) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - r * 0.52);
}
function needle(ctx, x, y, r, angle, color = '#ffd97a') {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.sin(angle) * r * 0.18, y + Math.cos(angle) * r * 0.18);
  ctx.lineTo(x + Math.sin(angle) * r * 0.78, y - Math.cos(angle) * r * 0.78);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, 6.29);
  ctx.fillStyle = '#e8f2fb'; ctx.fill();
}
function ticks(ctx, x, y, r, count, sweep = Math.PI * 1.5, start = -Math.PI * 0.75) {
  ctx.strokeStyle = 'rgba(220,238,255,0.8)';
  for (let i = 0; i <= count; i++) {
    const a = start + sweep * i / count;
    const long = i % 2 === 0;
    ctx.lineWidth = long ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r * (long ? 0.8 : 0.86), y - Math.cos(a) * r * (long ? 0.8 : 0.86));
    ctx.lineTo(x + Math.sin(a) * r * 0.94, y - Math.cos(a) * r * 0.94);
    ctx.stroke();
  }
}
const sweepAngle = (t) => -Math.PI * 0.75 + clamp(t, 0, 1) * Math.PI * 1.5;

function gaugeAirspeed(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'SPEED kt');
  // Green arc from stall to cruise, red beyond top speed.
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = 'rgba(57,230,140,0.85)';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.87, sweepAngle(f.stats.stall / (f.stats.topSpeed * 1.25)) - Math.PI / 2,
          sweepAngle(1 / 1.25) - Math.PI / 2);
  ctx.stroke();
  ticks(ctx, x, y, r, 10);
  needle(ctx, x, y, r, sweepAngle(f.speed / (f.stats.topSpeed * 1.25)));
  digital(ctx, x, y, r, Math.round(f.speed * 1.944));
}
function gaugeAttitude(ctx, x, y, r, f) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-f.roll);
  const pitchPx = clamp(f.pitch, -0.6, 0.6) * r * 1.15;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
  for (const d of [-0.4, -0.2, 0.2, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, pitchPx + d * r * 1.15);
    ctx.lineTo(r * 0.32, pitchPx + d * r * 1.15);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29);
  ctx.strokeStyle = 'rgba(170,210,245,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Fixed aircraft symbol
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 ' + Math.round(r * 0.24) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r * 0.82);
}
function gaugeAltimeter(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'ALT m');
  ticks(ctx, x, y, r, 10, Math.PI * 2, 0);
  needle(ctx, x, y, r, (f.y % 1000) / 1000 * Math.PI * 2);
  needle(ctx, x, y, r * 0.62, (f.y % 10000) / 10000 * Math.PI * 2, '#8fd8ff');
  digital(ctx, x, y, r, Math.round(f.y));
}
function gaugeCompass(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, '');
  const hdg = headingDeg(f);
  ctx.font = '800 ' + Math.round(r * 0.34) + 'px ' + FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const points = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
  for (const [label, deg] of points) {
    const a = (deg - hdg) * Math.PI / 180;
    ctx.fillStyle = label === 'N' ? '#ff7a6e' : '#e8f2fb';
    ctx.fillText(label, x + Math.sin(a) * r * 0.68, y - Math.cos(a) * r * 0.68);
  }
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.92); ctx.lineTo(x - 7, y - r * 0.72); ctx.lineTo(x + 7, y - r * 0.72);
  ctx.closePath(); ctx.fill();
  digital(ctx, x, y, r, String(Math.round(hdg)).padStart(3, '0') + '°');
  ctx.textBaseline = 'alphabetic';
}
function gaugeVsi(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'V/S m/s');
  ticks(ctx, x, y, r, 8);
  needle(ctx, x, y, r, sweepAngle((clamp(f.vy, -18, 18) + 18) / 36),
         f.vy < -6 ? '#ff7a6e' : '#ffd97a');
  digital(ctx, x, y, r, (f.vy >= 0 ? '+' : '') + f.vy.toFixed(1));
}
function gaugeTach(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'RPM');
  ticks(ctx, x, y, r, 10);
  const rpm = f.fuel > 0 ? 6 + f.throttle * 21 + Math.sin(f.time * 31) * 0.25 : 0;
  needle(ctx, x, y, r, sweepAngle(rpm / 30));
  digital(ctx, x, y, r, rpm.toFixed(1));
}
function gaugeFuel(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'FUEL');
  ticks(ctx, x, y, r, 8);
  const frac = f.fuel / f.stats.fuel;
  needle(ctx, x, y, r, sweepAngle(frac), frac < 0.18 ? '#ff5348' : '#ffd97a');
  digital(ctx, x, y, r, Math.round(frac * 100) + '%');
}
function gaugeHull(ctx, x, y, r, f) {
  gaugeFace(ctx, x, y, r, 'HULL');
  ticks(ctx, x, y, r, 8);
  const frac = f.hull / f.stats.hull;
  needle(ctx, x, y, r, sweepAngle(frac), frac < 0.35 ? '#ff5348' : '#7ee8a2');
  digital(ctx, x, y, r, Math.round(frac * 100) + '%');
}
function digital(ctx, x, y, r, text) {
  ctx.fillStyle = 'rgba(4,10,20,0.85)';
  const w = r * 0.92;
  roundRect(ctx, x - w / 2, y + r * 0.3, w, r * 0.34, 4); ctx.fill();
  ctx.fillStyle = '#aef2ff';
  ctx.font = '800 ' + Math.round(r * 0.3) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(String(text), x, y + r * 0.56);
}
