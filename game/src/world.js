// Aurora Sorties v2 — world.js
// The archipelago and how it is drawn: sky by time of day, aurora, islands,
// harbour city, lighthouse, glacier, runway and objective rings, all
// projected from the aircraft's position and heading on a 2D canvas.

import { clamp } from './flight.js';

export const SKIES = {
  Dawn:      { top: '#2b3a67', mid: '#7a5a7d', low: '#e8a06a', sea: '#274b63', sun: 0.72, aurora: 0.25, stars: 0.3 },
  Morning:   { top: '#3a6ea8', mid: '#7fb2d9', low: '#cfe6ef', sea: '#2e6b7a', sun: 0.35, aurora: 0,    stars: 0 },
  Midday:    { top: '#2f6fb4', mid: '#79b5dd', low: '#dceef2', sea: '#2a7285', sun: 0.18, aurora: 0,    stars: 0 },
  Afternoon: { top: '#3d639b', mid: '#8fb0cf', low: '#f0d9ae', sea: '#2c5f73', sun: 0.55, aurora: 0,    stars: 0 },
  Dusk:      { top: '#1d2547', mid: '#5d4470', low: '#e07b4a', sea: '#1e3d55', sun: 0.8,  aurora: 0.55, stars: 0.6 },
  Night:     { top: '#05081c', mid: '#101a3d', low: '#24365e', sea: '#0d2438', sun: 0.95, aurora: 1,    stars: 1 },
};

// Fixed landmarks scattered over the archipelago (world metres).
export const ISLANDS = [
  { x: -1400, z: -900, r: 620, h: 150, name: 'Pine Ridge' },
  { x: 1500, z: -1600, r: 760, h: 190, name: 'Beacon Hill' },
  { x: -2300, z: -2800, r: 900, h: 240, name: 'Glacier Front' },
  { x: 2400, z: -3400, r: 820, h: 170, name: 'North Island' },
  { x: -600, z: -4200, r: 700, h: 130, name: 'Kelpie Bay' },
  { x: 900, z: 1500, r: 560, h: 110, name: 'South Shoal' },
  { x: -1900, z: 900, r: 640, h: 140, name: 'Old Fort' },
  { x: 3200, z: -600, r: 580, h: 120, name: 'Wind Farm' },
];
export const LIGHTHOUSE = { x: -950, z: -1350 };
export const CITY = { x: 650, z: -750 };

export function project(f, wx, wz, walt, W, H) {
  const dx = wx - f.x;
  const dz = wz - f.z;
  const sin = Math.sin(-f.heading);
  const cos = Math.cos(-f.heading);
  const ahead = -(dx * sin + dz * cos) * -1; // forward distance
  const right = dx * cos - dz * sin;
  const forward = -ahead;
  if (forward < 30) return null;
  const scale = 620 / forward;
  return {
    x: W / 2 + right * scale,
    y: H * 0.52 - (walt - f.alt) * scale + f.pitch * 260,
    scale,
    forward,
  };
}

function horizonY(f, H) {
  return H * 0.52 + f.pitch * 260 + clamp((f.alt - 260) * 0.05, -40, 90);
}

export function drawSky(ctx, f, W, H, t) {
  const sky = SKIES[f.sortie.time] || SKIES.Dusk;
  const hy = horizonY(f, H);
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(hy, 1));
  g.addColorStop(0, sky.top);
  g.addColorStop(0.62, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, hy + 2);
  if (sky.stars > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.75 * sky.stars})`;
    for (let i = 0; i < 130; i++) {
      const sx = ((i * 173.3 - f.heading * 420) % W + W) % W;
      const sy = (i * 97.7) % Math.max(60, hy * 0.8);
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.3, i % 7 === 0 ? 2.4 : 1.3);
    }
  }
  if (sky.aurora > 0) drawAurora(ctx, f, W, hy, t, sky.aurora);
  if (sky.sun < 0.9) {
    const sx = W * 0.78 - Math.sin(f.heading) * 180;
    const sy = hy * sky.sun;
    const rg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
    rg.addColorStop(0, 'rgba(255,230,170,0.95)');
    rg.addColorStop(0.25, 'rgba(255,190,110,0.45)');
    rg.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
  }
  // Sea
  const sg = ctx.createLinearGradient(0, hy, 0, H);
  sg.addColorStop(0, sky.low);
  sg.addColorStop(0.12, sky.sea);
  sg.addColorStop(1, '#081826');
  ctx.fillStyle = sg;
  ctx.fillRect(0, hy, W, H - hy);
  // Whitecaps drifting past give the speed away.
  ctx.strokeStyle = 'rgba(220,240,250,0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const lane = (i % 6) / 6;
    const y = hy + 14 + lane * (H - hy) * 0.9;
    const x = ((i * 311.7 - f.elapsed * (30 + lane * 160) - f.x * 0.4) % (W + 160) + W + 160) % (W + 160) - 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26 + lane * 60, y);
    ctx.stroke();
  }
  return hy;
}

function drawAurora(ctx, f, W, hy, t, strength) {
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = 36 + band * 34 + Math.sin(x * 0.006 + t * 0.35 + band * 1.7 - f.heading) * 26
        + Math.sin(x * 0.017 - t * 0.22) * 10;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 24) {
      const y = 110 + band * 34 + Math.sin(x * 0.006 + t * 0.35 + band * 1.7 - f.heading) * 30;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 20, 0, 190);
    g.addColorStop(0, `rgba(90,255,190,${0.46 * strength})`);
    g.addColorStop(0.6, `rgba(70,190,255,${0.26 * strength})`);
    g.addColorStop(1, 'rgba(160,90,255,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
}

export function drawIslands(ctx, f, W, H, t) {
  const night = f.sortie.time === 'Night' || f.sortie.time === 'Dusk';
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - f.x, b.z - f.z) - Math.hypot(a.x - f.x, a.z - f.z));
  for (const isl of sorted) {
    const p = project(f, isl.x, isl.z, 0, W, H);
    if (!p || p.x < -500 || p.x > W + 500) continue;
    const w = isl.r * p.scale * 1.7;
    const h = isl.h * p.scale * 1.15;
    if (w < 8) continue;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y);
    ctx.quadraticCurveTo(p.x - w * 0.45, p.y - h * 0.85, p.x - w * 0.12, p.y - h);
    ctx.quadraticCurveTo(p.x + w * 0.3, p.y - h * 0.8, p.x + w, p.y);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, p.y - h, 0, p.y);
    g.addColorStop(0, isl.name === 'Glacier Front' ? '#dceef4' : (night ? '#1c2f3a' : '#3d6b4f'));
    g.addColorStop(1, night ? '#0e1c26' : '#274b38');
    ctx.fillStyle = g;
    ctx.fill();
    // Pine speckle and a snow cap on the high ones.
    ctx.fillStyle = night ? 'rgba(10,24,20,0.8)' : 'rgba(18,52,34,0.75)';
    for (let i = 0; i < 14; i++) {
      const tx = p.x - w * 0.7 + ((i * 137.5) % Math.max(10, w * 1.4));
      const ty = p.y - h * (0.25 + ((i * 53.3) % 60) / 100);
      const s = Math.max(2, h * 0.09);
      ctx.beginPath();
      ctx.moveTo(tx, ty - s);
      ctx.lineTo(tx - s * 0.45, ty);
      ctx.lineTo(tx + s * 0.45, ty);
      ctx.closePath();
      ctx.fill();
    }
    if (isl.name === 'Glacier Front') {
      ctx.fillStyle = 'rgba(240,248,252,0.9)';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.24, p.y - h * 0.86);
      ctx.quadraticCurveTo(p.x, p.y - h * 1.04, p.x + w * 0.22, p.y - h * 0.84);
      ctx.quadraticCurveTo(p.x, p.y - h * 0.74, p.x - w * 0.24, p.y - h * 0.86);
      ctx.fill();
    }
  }
  drawCity(ctx, f, W, H, night);
  drawLighthouse(ctx, f, W, H, t, night);
}

function drawCity(ctx, f, W, H, night) {
  const p = project(f, CITY.x, CITY.z, 0, W, H);
  if (!p || p.x < -300 || p.x > W + 300) return;
  for (let i = 0; i < 22; i++) {
    const bx = p.x + (i - 11) * 13 * p.scale * 2.2;
    const bh = (26 + ((i * 47) % 70)) * p.scale * 2.2;
    const bw = 10 * p.scale * 2.2;
    ctx.fillStyle = night ? '#2a3a56' : '#5a6b7d';
    ctx.fillRect(bx, p.y - bh, bw, bh);
    if (night || f.sortie.time === 'Dawn') {
      ctx.fillStyle = 'rgba(255,205,110,0.95)';
      for (let wy = 0; wy < 5; wy++) {
        if ((i * 7 + wy * 3) % 3 !== 0) ctx.fillRect(bx + 2, p.y - bh + 4 + wy * bh / 5.5, 2.4, 3);
      }
    }
  }
}

function drawLighthouse(ctx, f, W, H, t, night) {
  const p = project(f, LIGHTHOUSE.x, LIGHTHOUSE.z, 0, W, H);
  if (!p || p.x < -200 || p.x > W + 200) return;
  const h = 120 * p.scale * 2;
  const w = Math.max(4, 15 * p.scale * 2);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#c33d2e' : '#eef2f0';
    const segH = h / 4;
    ctx.fillRect(p.x - w / 2 + i * w * 0.06, p.y - segH * (i + 1), w - i * w * 0.12, segH);
  }
  if (night) {
    const sweep = Math.sin(t * 0.7) * 0.9;
    const g = ctx.createLinearGradient(p.x, p.y - h, p.x + Math.sin(sweep) * 420, p.y - h + 60);
    g.addColorStop(0, 'rgba(255,240,180,0.55)');
    g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h);
    ctx.lineTo(p.x + Math.sin(sweep) * 460, p.y - h - 26);
    ctx.lineTo(p.x + Math.sin(sweep) * 460, p.y - h + 96);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(p.x, p.y - h - 4, Math.max(2.5, w * 0.34), 0, Math.PI * 2);
  ctx.fill();
}

export function drawRunway(ctx, f, W, H) {
  const near = project(f, 0, 260, 0, W, H);
  const far = project(f, 0, -520, 0, W, H);
  if (!near || !far) return;
  const nw = 68 * near.scale;
  const fw = 68 * far.scale;
  ctx.beginPath();
  ctx.moveTo(near.x - nw, near.y);
  ctx.lineTo(near.x + nw, near.y);
  ctx.lineTo(far.x + fw, far.y);
  ctx.lineTo(far.x - fw, far.y);
  ctx.closePath();
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,245,250,0.9)';
  ctx.lineWidth = Math.max(1.5, 3.4 * near.scale);
  ctx.beginPath();
  ctx.moveTo(near.x - nw, near.y);
  ctx.lineTo(far.x - fw, far.y);
  ctx.moveTo(near.x + nw, near.y);
  ctx.lineTo(far.x + fw, far.y);
  ctx.stroke();
  // Approach light bar reaching out toward the arriving aircraft.
  for (let i = 1; i <= 5; i++) {
    const p = project(f, 0, 260 + i * 150, 0, W, H);
    if (!p) continue;
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ffd94f';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(6 * p.scale, 2, 7), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.strokeStyle = 'rgba(240,245,250,0.85)';
  ctx.lineWidth = Math.max(1.5, 3 * near.scale);
  ctx.beginPath();
  ctx.moveTo(near.x, near.y);
  ctx.lineTo(far.x, far.y);
  ctx.setLineDash([16, 14]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Threshold and edge lights: the way home after dark.
  for (let i = 0; i <= 8; i++) {
    const zz = 260 - i * 97;
    for (const side of [-1, 1]) {
      const p = project(f, side * 68, zz, 0, W, H);
      if (!p) continue;
      ctx.fillStyle = i === 0 ? '#7dff9a' : '#ffd97a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(5 * p.scale, 1.6, 6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawObjectiveRing(ctx, f, objective, W, H, t) {
  const p = project(f, objective.x, objective.z, objective.alt, W, H);
  if (!p) return null;
  const r = clamp(objective.radius * p.scale, 16, 185);
  const pulse = 1 + Math.sin(t * 3.2) * 0.05;
  ctx.save();
  ctx.strokeStyle = objective.final ? '#7dff9a' : '#ffd94f';
  ctx.lineWidth = clamp(7 * p.scale, 3, 11);
  ctx.shadowColor = objective.final ? '#7dff9a' : '#ffb52e';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  return { ...p, r };
}

// The aircraft from behind and slightly above: fuselage, wings that bank
// with the roll, tail, prop disc and navigation lights.
export function drawAircraftChase(ctx, f, W, H, t) {
  const cx = W / 2;
  const cy = H * 0.60 + Math.sin(t * 2.1) * 4;
  const paint = f.aircraft.paint;
  const accent = f.aircraft.accent;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * 0.82);
  const wingSpan = 356;
  const droop = 18 + Math.abs(f.roll) * 26;
  // Wings: swept, with a real chord so the aircraft reads as built.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -18);
    ctx.lineTo(side * wingSpan / 2, droop - 6);
    ctx.lineTo(side * wingSpan / 2, droop + 16);
    ctx.lineTo(side * 16, 30);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -10, 0, 46);
    g.addColorStop(0, paint);
    g.addColorStop(1, accent);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,24,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Nav light
    ctx.fillStyle = side < 0 ? '#ff4d4d' : '#4dff7a';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(side * wingSpan / 2, droop + 10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Tailplane and fin
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-72, 58);
  ctx.lineTo(72, 58);
  ctx.lineTo(58, 76);
  ctx.lineTo(-58, 76);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 62);
  ctx.lineTo(0, 6);
  ctx.lineTo(9, 62);
  ctx.closePath();
  ctx.fillStyle = paint;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,24,0.5)';
  ctx.stroke();
  // Fuselage: tapered nose to tail, seen from behind and above.
  const fg = ctx.createLinearGradient(-26, 0, 26, 0);
  fg.addColorStop(0, accent);
  fg.addColorStop(0.5, paint);
  fg.addColorStop(1, accent);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(24, -34, 25, 2);
  ctx.quadraticCurveTo(24, 44, 9, 72);
  ctx.lineTo(-9, 72);
  ctx.quadraticCurveTo(-24, 44, -25, 2);
  ctx.quadraticCurveTo(-24, -34, 0, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Engine cowling and exhausts at the nose.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(0, -38, 15, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Canopy glint
  ctx.fillStyle = 'rgba(170,225,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, -8, 13, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(-5, -16, 5, 9, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Spine stripe running to the tail.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, 66);
  ctx.stroke();
  if (f.gearDown) {
    ctx.strokeStyle = '#1a222e';
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 20, 66);
      ctx.lineTo(side * 34, 96);
      ctx.stroke();
      ctx.fillStyle = '#10151d';
      ctx.beginPath();
      ctx.ellipse(side * 36, 102, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawWeatherFx(ctx, f, W, H, t) {
  const w = f.sortie.weather;
  const eventId = f.weatherEvent?.id;
  const raining = w === 'Rain' || w === 'Storm' || eventId === 'squall' || eventId === 'stormcell';
  if (raining) {
    ctx.strokeStyle = 'rgba(190,220,245,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 110; i++) {
      const x = ((i * 149.3 + t * 620) % (W + 120)) - 60;
      const y = (i * 211.7 + t * 980) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 30);
    }
    ctx.stroke();
  }
  if (w === 'Broken Cloud' || w === 'Storm' || w === 'Rain') {
    const dark = f.sortie.time === 'Night' || f.sortie.time === 'Dusk' || f.sortie.time === 'Dawn';
    ctx.fillStyle = w === 'Storm' ? 'rgba(34,40,54,0.8)'
      : dark ? 'rgba(52,64,88,0.72)' : 'rgba(235,242,248,0.5)';
    for (let i = 0; i < 9; i++) {
      const cx = ((i * 263.7 - f.heading * 300 - t * 9) % (W + 420) + W + 420) % (W + 420) - 210;
      const cy = 44 + (i % 3) * 52;
      for (const [ox, oy, r] of [[0, 0, 74], [62, 12, 54], [-62, 14, 50], [22, -20, 46]]) {
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy, r, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const fog = w === 'Sea Fog' || eventId === 'fogbank' ? 0.55
    : (f.visibility < 0.75 ? (0.75 - f.visibility) : 0);
  if (fog > 0) {
    const g = ctx.createLinearGradient(0, H * 0.25, 0, H);
    g.addColorStop(0, `rgba(205,218,228,${fog * 0.55})`);
    g.addColorStop(1, `rgba(205,218,228,${fog})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (eventId === 'stormcell' && Math.sin(t * 7.3) > 0.93) {
    ctx.fillStyle = 'rgba(220,230,255,0.35)';
    ctx.fillRect(0, 0, W, H);
  }
}
