// Aurora Sorties — 3D renderer on a plain 2D canvas.
// The world is projected by hand: translate to the aircraft, rotate by
// heading / pitch / roll, divide by depth. Terrain is a heightfield mesh
// painted far-to-near with distance fog; the city, runway, gates, clouds
// and weather are layered on top in the same projection, so the cockpit,
// chase camera and screenshots all show one consistent world.

import { WEATHERS, WORLD } from './data.js';
import { heightAt, terrainColor, BUILDINGS, TREES, CLOUDS, STARS, runwayFrame } from './world.js';
import { currentObjective, clamp } from './flight.js';

const heightCache = new Map();
function cachedHeight(ix, iz, step) {
  const key = ix + ',' + iz;
  let h = heightCache.get(key);
  if (h === undefined) {
    h = heightAt(ix * step, iz * step);
    if (heightCache.size > 60000) heightCache.clear();
    heightCache.set(key, h);
  }
  return h;
}

// Sky palettes across the day: [top, horizon, fog, sunGlow]
const SKY_STOPS = [
  { t: 0.0, top: [8, 12, 38], hor: [38, 48, 92], fog: [30, 40, 74], glow: [120, 140, 220] },
  { t: 0.3, top: [52, 96, 168], hor: [248, 176, 112], fog: [196, 168, 150], glow: [255, 190, 110] },
  { t: 0.5, top: [64, 132, 205], hor: [190, 224, 242], fog: [178, 205, 226], glow: [255, 244, 200] },
  { t: 0.72, top: [44, 58, 128], hor: [252, 138, 92], fog: [188, 138, 130], glow: [255, 150, 90] },
  { t: 0.88, top: [10, 16, 48], hor: [74, 62, 118], fog: [44, 48, 88], glow: [190, 160, 255] },
  { t: 1.0, top: [8, 12, 38], hor: [38, 48, 92], fog: [30, 40, 74], glow: [120, 140, 220] },
];
function skyAt(tod) {
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    const a = SKY_STOPS[i], b = SKY_STOPS[i + 1];
    if (tod >= a.t && tod <= b.t) {
      const t = (tod - a.t) / (b.t - a.t);
      const mix = (u, v) => u.map((c, k) => Math.round(c + (v[k] - c) * t));
      return { top: mix(a.top, b.top), hor: mix(a.hor, b.hor), fog: mix(a.fog, b.fog), glow: mix(a.glow, b.glow) };
    }
  }
  return SKY_STOPS[0];
}
const rgb = (c, a = 1) => `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
function fogMix(color, fog, dist, density) {
  const t = 1 - Math.exp(-dist * density);
  return [color[0] + (fog[0] - color[0]) * t, color[1] + (fog[1] - color[1]) * t, color[2] + (fog[2] - color[2]) * t];
}

export function makeCamera(f, W, H) {
  const shakeX = f.shake ? (Math.sin(f.time * 47) * f.shake * 3) : 0;
  const shakeY = f.shake ? (Math.cos(f.time * 39) * f.shake * 2.4) : 0;
  const camBack = f.camera === 'chase' ? 46 : 0;
  const camUp = f.camera === 'chase' ? 13 : 2;
  return {
    x: f.x - Math.sin(f.heading) * camBack,
    y: f.y + camUp,
    z: f.z - Math.cos(f.heading) * camBack,
    heading: f.heading, pitch: f.pitch * 0.92, roll: f.roll,
    focal: H * 0.98, cx: W / 2 + shakeX, cy: H * 0.46 + shakeY, W, H,
  };
}

// World point in camera space (cx right, cy up, cz ahead), before division.
export function toCamera(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  let cx = dx * ch - dz * sh;
  let cz = dx * sh + dz * ch;
  let cy = dy;
  const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  const cy2 = cy * cp - cz * sp;
  const cz2 = cy * sp + cz * cp;
  cy = cy2; cz = cz2;
  const sr = Math.sin(cam.roll), cr = Math.cos(cam.roll);
  const cx2 = cx * cr - cy * sr;
  const cy3 = cx * sr + cy * cr;
  return { cx: cx2, cy: cy3, cz };
}
function screenPoint(cam, p) {
  return {
    x: cam.cx + (p.cx / p.cz) * cam.focal,
    y: cam.cy - (p.cy / p.cz) * cam.focal,
    depth: p.cz, scale: cam.focal / p.cz,
  };
}
// Project a world point. Returns {x, y, depth, scale} or null behind camera.
export function project(cam, x, y, z) {
  const p = toCamera(cam, x, y, z);
  if (p.cz < 4) return null;
  return screenPoint(cam, p);
}
// Clip a camera-space polygon against the near plane, then project it.
// Terrain quads under the aircraft straddle the camera; without real
// clipping they smear into a flat sheet across the bottom of the frame.
export function projectClipped(cam, worldPts) {
  let pts = worldPts.map(([x, y, z]) => toCamera(cam, x, y, z));
  const NEAR = 14;
  const clipped = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (a.cz >= NEAR) clipped.push(a);
    if ((a.cz >= NEAR) !== (b.cz >= NEAR)) {
      const t = (NEAR - a.cz) / (b.cz - a.cz);
      clipped.push({
        cx: a.cx + (b.cx - a.cx) * t,
        cy: a.cy + (b.cy - a.cy) * t,
        cz: NEAR,
      });
    }
  }
  pts = clipped;
  if (pts.length < 3) return null;
  return pts.map((p) => screenPoint(cam, p));
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function renderScene(ctx, W, H, f, tod) {
  const cam = makeCamera(f, W, H);
  const sky = skyAt(tod);
  const wx = WEATHERS[f.weather];
  const night = tod > 0.8 || tod < 0.18 ? 1 : tod > 0.68 ? (tod - 0.68) / 0.12 : 0;

  drawSky(ctx, W, H, cam, sky, tod, night, f);
  drawTerrain(ctx, cam, sky, wx, night, f);
  drawRunway(ctx, cam, night, f);
  drawCity(ctx, cam, sky, wx, night);
  drawTrees(ctx, cam, sky, wx);
  drawLandmarks(ctx, cam, night, f);
  drawClouds(ctx, cam, wx, f);
  drawObjectives(ctx, cam, f);
  if (f.escort) drawEscortPlane(ctx, cam, f);
  if (f.camera === 'chase') drawOwnPlane(ctx, W, H, f);
  else drawCockpitFrame(ctx, W, H, f);
  drawWeatherFx(ctx, W, H, wx, f);
  if (f.photoFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${f.photoFlash * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }
  return cam;
}

function drawSky(ctx, W, H, cam, sky, tod, night, f) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, rgb(sky.top));
  g.addColorStop(0.42, rgb(sky.hor));
  g.addColorStop(0.62, rgb(sky.fog));
  g.addColorStop(1, rgb(sky.fog));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Sun by day, moon by night, both on the same arc.
  const sunAz = 0.8 + tod * 4.2, sunEl = Math.sin(tod * Math.PI) * 0.85 + 0.06;
  const sunDir = {
    x: cam.x + Math.sin(sunAz) * Math.cos(sunEl) * 9000,
    y: cam.y + Math.sin(sunEl) * 9000,
    z: cam.z + Math.cos(sunAz) * Math.cos(sunEl) * 9000,
  };
  const sp = project(cam, sunDir.x, sunDir.y, sunDir.z);
  if (sp && night < 0.6) {
    const glow = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 260);
    glow.addColorStop(0, rgb(sky.glow, 0.95));
    glow.addColorStop(0.18, rgb(sky.glow, 0.45));
    glow.addColorStop(1, rgb(sky.glow, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - 260, sp.y - 260, 520, 520);
    ctx.beginPath(); ctx.arc(sp.x, sp.y, 30, 0, 6.29);
    ctx.fillStyle = 'rgba(255,248,225,0.98)'; ctx.fill();
  }
  if (night > 0.25) {
    for (const s of STARS) {
      const p = project(cam,
        cam.x + Math.sin(s.az) * Math.cos(s.el) * 9000,
        cam.y + Math.sin(s.el) * 9000,
        cam.z + Math.cos(s.az) * Math.cos(s.el) * 9000);
      if (!p) continue;
      const tw = 0.55 + 0.45 * Math.sin(f.time * 2 + s.tw);
      ctx.fillStyle = `rgba(230,240,255,${night * tw * 0.9})`;
      ctx.fillRect(p.x, p.y, s.s, s.s);
    }
    // Moon
    const mp = project(cam, cam.x + Math.sin(3.9) * 8200, cam.y + 4200, cam.z + Math.cos(3.9) * 8200);
    if (mp) {
      ctx.beginPath(); ctx.arc(mp.x, mp.y, 24, 0, 6.29);
      ctx.fillStyle = `rgba(238,244,255,${0.92 * night})`; ctx.fill();
      ctx.beginPath(); ctx.arc(mp.x - 9, mp.y - 5, 20, 0, 6.29);
      ctx.fillStyle = rgb(sky.top, 0.55 * night); ctx.fill();
    }
    drawAurora(ctx, W, H, cam, f, night);
  }
}

// Aurora ribbons: glowing sine curtains stroked across the northern sky,
// each band a few soft strokes so it reads as light, not landscape.
function drawAurora(ctx, W, H, cam, f, night) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let band = 0; band < 3; band++) {
    const baseY = H * (0.13 + band * 0.055);
    const hue = band === 2 ? '168,110,255' : '64,255,178';
    for (let stroke = 0; stroke < 4; stroke++) {
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 24) {
        const y = baseY + stroke * 13
          + Math.sin(x / 215 + f.time * 0.22 + band * 1.7) * 26
          + Math.sin(x / 71 - f.time * 0.13 + stroke) * 8;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${hue},${(0.16 - stroke * 0.032) * night})`;
      ctx.lineWidth = 15 - stroke * 2.5;
      ctx.shadowColor = `rgba(${hue},0.8)`;
      ctx.shadowBlur = 18;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTerrain(ctx, cam, sky, wx, night, f) {
  const step = 240, radius = 36;
  const ci = Math.round(cam.x / step), cj = Math.round(cam.z / step);
  const quads = [];
  for (let i = ci - radius; i < ci + radius; i++) {
    for (let j = cj - radius; j < cj + radius; j++) {
      const x0 = i * step, z0 = j * step;
      const h00 = cachedHeight(i, j, step), h10 = cachedHeight(i + 1, j, step);
      const h11 = cachedHeight(i + 1, j + 1, step), h01 = cachedHeight(i, j + 1, step);
      const cxw = x0 + step / 2, czw = z0 + step / 2;
      const dist = Math.hypot(cxw - cam.x, czw - cam.z);
      if (dist > 13500) continue;
      // Back-face cull: skip quads well behind the camera before projecting.
      const ahead = (cxw - cam.x) * Math.sin(cam.heading) + (czw - cam.z) * Math.cos(cam.heading);
      if (ahead < -700) continue;
      const pts = projectClipped(cam, [
        [x0, Math.max(h00, 0), z0],
        [x0 + step, Math.max(h10, 0), z0],
        [x0 + step, Math.max(h11, 0), z0 + step],
        [x0, Math.max(h01, 0), z0 + step],
      ]);
      if (!pts) continue;
      if (pts.every((p) => p.x < -260 || p.x > cam.W + 260) || pts.every((p) => p.y < -200 || p.y > cam.H + 200)) continue;
      const hAvg = (h00 + h10 + h11 + h01) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / step;
      let col = terrainColor(hAvg, slope, cxw, czw);
      // Slope shading: faces tilted toward the light read brighter.
      const shade = clamp(1 + ((h00 - h11) / step) * 0.34, 0.78, 1.18);
      col = col.map((c) => c * shade * (1 - night * 0.42));
      // Field patchwork on low ground so the plain reads as farmland, and
      // a sky reflection tint on the water so dusk sits on the sea too.
      if (hAvg >= 9 && hAvg < 120) {
        const patch = Math.sin(Math.floor(cxw / 620) * 12.9898 + Math.floor(czw / 620) * 78.233) * 43758.5453;
        const t = patch - Math.floor(patch);
        col = [col[0] * (0.68 + t * 0.75), col[1] * (0.82 + t * 0.45), col[2] * (0.75 + t * 0.35)];
      }
      if (hAvg < 1.5) {
        col = col.map((c, k) => c * 0.72 + sky.hor[k] * 0.28);
      }
      // Water sparkle / whitecaps near the shore.
      if (hAvg < 1.5) {
        const sparkle = Math.sin(cxw / 90 + f.time * 1.6) * Math.sin(czw / 70 - f.time);
        col = col.map((c, k) => c + (k === 2 ? sparkle * 9 : sparkle * 4));
      }
      const grain = 0.9 + ((Math.sin(cxw * 0.021 + czw * 0.017) * 43758.5453) % 1 + 1) % 1 * 0.2;
      col = col.map((c) => c * grain);
      col = fogMix(col, sky.fog, dist, wx.fog);
      quads.push({ pts, dist, fill: rgb(col) });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) poly(ctx, q.pts, q.fill);
}

function drawRunway(ctx, cam, night, f) {
  const fr = runwayFrame();
  const corner = (along, across, lift = 0.6) => project(cam,
    fr.x + fr.fx * along + fr.rx * across, fr.elev + lift,
    fr.z + fr.fz * along + fr.rz * across);
  const L = fr.length, Wd = fr.width / 2;
  const slab = [corner(0, -Wd), corner(0, Wd), corner(L, Wd), corner(L, -Wd)];
  if (slab.some((p) => !p)) return;
  poly(ctx, slab, night > 0.4 ? '#454e63' : '#4a5160');
  // Bright edge lines so the strip reads from a mile out at dusk.
  ctx.strokeStyle = 'rgba(240,248,255,0.95)';
  for (const side of [-1, 1]) {
    const p1 = corner(0, side * Wd, 0.9), p2 = corner(L, side * Wd, 0.9);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1.4, 2.6 * p1.scale * 0.14);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  // Centreline dashes
  ctx.strokeStyle = 'rgba(245,248,255,0.92)';
  for (let a = 70; a < L - 60; a += 130) {
    const p1 = corner(a, 0, 0.9), p2 = corner(a + 62, 0, 0.9);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1, 3.2 * p1.scale * 0.14);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  // Threshold piano keys
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const p1 = corner(14, k * 11, 0.9), p2 = corner(96, k * 11, 0.9);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1, 5 * p1.scale * 0.14);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  // Edge lights, brighter at night; PAPI-style glideslope lights by threshold.
  for (let a = 0; a <= L; a += 150) {
    for (const side of [-1, 1]) {
      const p = corner(a, side * (Wd + 7), 2.2);
      if (!p) continue;
      const r = clamp(3.4 * p.scale * 0.16, 1.6, 6.5);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29);
      ctx.fillStyle = `rgba(255,214,120,${0.55 + night * 0.45})`; ctx.fill();
    }
  }
  // Hangar + tower beside the apron, simple lit boxes.
  drawBox(ctx, cam, fr.x - fr.rx * 190 + fr.fx * 240, fr.elev, fr.z - fr.rz * 190 + fr.fz * 240, 120, 34, '#5a6b82', night);
  drawBox(ctx, cam, fr.x - fr.rx * 230 + fr.fx * 430, fr.elev, fr.z - fr.rz * 230 + fr.fz * 430, 34, 74, '#7c8aa0', night);
}

function drawBox(ctx, cam, x, baseY, z, w, h, color, night = 0) {
  const hw = w / 2;
  const corners = [
    [x - hw, z - hw], [x + hw, z - hw], [x + hw, z + hw], [x - hw, z + hw],
  ].map(([cx, cz]) => ({ b: project(cam, cx, baseY, cz), t: project(cam, cx, baseY + h, cz) }));
  if (corners.some((c) => !c.b || !c.t)) return;
  const order = corners.map((c, i) => ({ c, i, d: c.b.depth })).sort((a, b) => b.d - a.d);
  for (const { c, i } of order.slice(0, 2)) {
    const n = corners[(i + 1) % 4];
    poly(ctx, [c.b, n.b, n.t, c.t], shadeHex(color, 0.72 - night * 0.2));
  }
  poly(ctx, corners.map((c) => c.t), shadeHex(color, 1.08 - night * 0.25));
}
function shadeHex(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * k, 0, 255), g = clamp(((n >> 8) & 255) * k, 0, 255), b = clamp((n & 255) * k, 0, 255);
  return `rgb(${r|0},${g|0},${b|0})`;
}

function drawCity(ctx, cam, sky, wx, night) {
  const items = [];
  for (const b of BUILDINGS) {
    const dist = Math.hypot(b.x - cam.x, b.z - cam.z);
    if (dist > 9000) continue;
    items.push({ b, dist });
  }
  items.sort((a, b2) => b2.dist - a.dist);
  for (const { b, dist } of items) {
    const base = Math.max(heightAt(b.x, b.z), 20);
    const tone = 140 + b.seed * 72;
    let col = [tone, tone + 10, tone + 30];
    col = col.map((c) => c * (1 - night * 0.34));
    col = fogMix(col, sky.fog, dist, wx.fog);
    drawBox(ctx, cam, b.x, base, b.z, b.w, b.h, rgbToHex(col), night);
    // Lit windows: a few warm dots on the camera side, denser at night.
    if (night > 0.15 && dist < 5200) {
      const rows = 5 + Math.floor(b.seed * 6);
      for (let rI = 0; rI < rows; rI++) {
        const wy = base + b.h * (0.18 + 0.72 * (rI / rows));
        const wxOff = (Math.sin(b.seed * 91 + rI * 37) * 0.5) * b.w * 0.7;
        const p = project(cam, b.x + wxOff, wy, b.z);
        if (!p) continue;
        ctx.fillStyle = `rgba(255,205,110,${0.35 + night * 0.6})`;
        const s = clamp(p.scale * 3.4, 1.4, 6);
        ctx.fillRect(p.x, p.y, s, s * 1.3);
      }
    }
  }
}
function rgbToHex(c) {
  return '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}

function drawTrees(ctx, cam, sky, wx) {
  const items = [];
  for (const t of TREES) {
    const dist = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (dist < 3200) items.push({ t, dist });
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const { t, dist } of items) {
    const base = project(cam, t.x, t.h, t.z);
    const tip = project(cam, t.x, t.h + 27 * t.s, t.z);
    if (!base || !tip) continue;
    const wHalf = clamp(10 * t.s * base.scale, 0.8, 34);
    let col = fogMix([30, 74, 44], sky.fog, dist, wx.fog);
    poly(ctx, [{ x: base.x - wHalf, y: base.y }, { x: base.x + wHalf, y: base.y }, tip], rgb(col));
  }
}

function drawLandmarks(ctx, cam, night, f) {
  // Lighthouse with a sweeping beam.
  const lh = WORLD.lighthouse;
  const lhBase = Math.max(heightAt(lh.x, lh.z), 4);
  drawBox(ctx, cam, lh.x, lhBase, lh.z, 22, 86, '#e8e2d4', night);
  const lamp = project(cam, lh.x, lhBase + 92, lh.z);
  if (lamp) {
    const beamAngle = f.time * 0.55;
    const bx = lh.x + Math.sin(beamAngle) * 1500, bz = lh.z + Math.cos(beamAngle) * 1500;
    const bp = project(cam, bx, lhBase + 40, bz);
    if (bp && night > 0.1) {
      ctx.beginPath();
      ctx.moveTo(lamp.x, lamp.y); ctx.lineTo(bp.x, bp.y - 26); ctx.lineTo(bp.x, bp.y + 26);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,240,180,${0.16 * night})`;
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, clamp(4 * lamp.scale, 2, 9), 0, 6.29);
    ctx.fillStyle = '#ffe9a8'; ctx.fill();
  }
  // Harbour cranes + moored boats (simple hulls with masts).
  const hb = WORLD.harbour;
  drawBox(ctx, cam, hb.x + 160, 6, hb.z - 120, 18, 120, '#c75b39', night);
  drawBox(ctx, cam, hb.x + 320, 6, hb.z + 60, 18, 96, '#c75b39', night);
  for (let i = 0; i < 5; i++) {
    const bx = hb.x - 220 + i * 130, bz = hb.z + 190 + Math.sin(i * 2.4) * 60;
    const p = project(cam, bx, 4, bz), mast = project(cam, bx, 52, bz);
    if (!p || !mast) continue;
    const wHalf = clamp(26 * p.scale, 2, 60);
    poly(ctx, [{ x: p.x - wHalf, y: p.y }, { x: p.x + wHalf, y: p.y }, { x: p.x + wHalf * 0.6, y: p.y + wHalf * 0.32 }, { x: p.x - wHalf * 0.6, y: p.y + wHalf * 0.32 }], '#31445e');
    ctx.strokeStyle = 'rgba(230,238,248,0.85)'; ctx.lineWidth = Math.max(1, p.scale);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mast.x, mast.y); ctx.stroke();
  }
}

function drawClouds(ctx, cam, wx, f) {
  if (wx.cloud < 0.05) return;
  const drift = f.time * wx.wind * 1.4;
  const items = [];
  for (const c of CLOUDS) {
    if (c.seed > wx.cloud) continue;
    const x = c.x + Math.sin(f.windDir) * drift % 3000;
    const dist = Math.hypot(x - cam.x, c.z - cam.z);
    if (dist > 11000) continue;
    items.push({ c, x, dist });
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const { c, x } of items) {
    const p = project(cam, x, c.y, c.z);
    if (!p) continue;
    const r = clamp(c.r * p.scale, 8, 420);
    const alpha = clamp(0.16 + wx.cloud * 0.3, 0, 0.5);
    for (let k = 0; k < 4; k++) {
      const ox = Math.sin(c.seed * 40 + k * 2.1) * r * 0.55;
      const oy = Math.cos(c.seed * 31 + k * 1.7) * r * 0.16;
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy, 2, p.x + ox, p.y + oy, r * (0.55 + k * 0.12));
      g.addColorStop(0, `rgba(240,246,255,${alpha})`);
      g.addColorStop(1, 'rgba(240,246,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, r * (0.7 + k * 0.14), r * 0.34, 0, 0, 6.29); ctx.fill();
    }
  }
}

// Objective markers: the gate you must thread, beacons for the rest.
function drawObjectives(ctx, cam, f) {
  const obj = currentObjective(f);
  // Later objectives as faint beacons so the route reads ahead.
  f.sortie.objectives.forEach((o, i) => {
    if (i <= f.objectiveIndex || o.kind === 'land' || o.kind === 'escort') return;
    const p = project(cam, o.x, o.y, o.z);
    if (!p) return;
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(7 * p.scale, 2, 10), 0, 6.29);
    ctx.strokeStyle = 'rgba(160,220,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  });
  if (!obj) return;

  if (obj.kind === 'ring') {
    const p = project(cam, obj.x, obj.y, obj.z);
    if (p) {
      const r = clamp(obj.r * p.scale, 12, 620);
      const pulse = 1 + Math.sin(f.time * 3.2) * 0.03;
      ctx.save();
      ctx.shadowColor = '#39e6c3'; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 6.29);
      ctx.strokeStyle = '#39e6c3'; ctx.lineWidth = clamp(r * 0.075, 3, 17); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, 0, 6.29);
      ctx.strokeStyle = 'rgba(190,255,238,0.9)'; ctx.lineWidth = clamp(r * 0.03, 1.5, 7); ctx.stroke();
      ctx.restore();
      // Rotating chevrons on the rim sell the "thread me" read.
      for (let k = 0; k < 8; k++) {
        const a = f.time * 0.9 + k * Math.PI / 4;
        const cxp = p.x + Math.cos(a) * r * pulse, cyp = p.y + Math.sin(a) * r * pulse;
        ctx.beginPath(); ctx.arc(cxp, cyp, clamp(r * 0.05, 2, 10), 0, 6.29);
        ctx.fillStyle = '#eafff8'; ctx.fill();
      }
      markerLabel(ctx, p.x, p.y - r - 16, obj.label, distanceTo(f, obj));
    }
  } else if (obj.kind === 'land') {
    const fr = runwayFrame();
    const p = project(cam, fr.x + fr.fx * 300, fr.elev + 60, fr.z + fr.fz * 300);
    if (p) markerLabel(ctx, p.x, p.y, '▼ RUNWAY 36 — land & stop', Math.hypot(f.x - fr.x, f.z - fr.z));
  } else if (obj.kind !== 'escort') {
    const p = project(cam, obj.x, obj.y + 26, obj.z);
    if (p) {
      // Light pillar so the site is findable in fog and rain.
      const top = project(cam, obj.x, obj.y + 420, obj.z);
      if (top) {
        const grad = ctx.createLinearGradient(p.x, p.y, top.x, top.y);
        grad.addColorStop(0, 'rgba(255,190,80,0.5)');
        grad.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = clamp(9 * p.scale, 2, 20);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      }
      const pulse = 1 + Math.sin(f.time * 4) * 0.18;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(13 * p.scale, 5, 30) * pulse, 0, 6.29);
      ctx.strokeStyle = '#ffbe50'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.29);
      ctx.fillStyle = '#ffe2a8'; ctx.fill();
      if (obj.kind === 'drop') drawFireAndSmoke(ctx, cam, obj, f);
      if (obj.kind === 'pickup') drawRescueSite(ctx, cam, obj, f);
      markerLabel(ctx, p.x, p.y - 44, obj.label, distanceTo(f, obj));
    }
  }
}
function distanceTo(f, o) { return Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z); }
function markerLabel(ctx, x, y, text, dist) {
  const label = text + '   ' + (dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m');
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = 'rgba(6,14,28,0.72)';
  roundRect(ctx, x - w / 2, y - 17, w, 32, 8); ctx.fill();
  ctx.fillStyle = '#dff4ff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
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

function drawFireAndSmoke(ctx, cam, obj, f) {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, rad = 30 + (i % 3) * 42;
    const fx = obj.x + Math.cos(a) * rad, fz = obj.z + Math.sin(a) * rad;
    const fy = Math.max(heightAt(fx, fz), 0);
    const p = project(cam, fx, fy + 8, fz);
    if (!p) continue;
    const flicker = 0.75 + Math.sin(f.time * 9 + i * 3) * 0.25;
    const r = clamp(26 * p.scale * flicker, 2, 90);
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r);
    g.addColorStop(0, 'rgba(255,220,130,0.95)');
    g.addColorStop(0.45, 'rgba(255,120,40,0.8)');
    g.addColorStop(1, 'rgba(200,50,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.fill();
    // Smoke column leaning with the wind.
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const sp = project(cam, fx + sIdx * 26, fy + 60 + sIdx * 62, fz + sIdx * 10);
      if (!sp) continue;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, clamp((20 + sIdx * 15) * sp.scale, 2, 80), 0, 6.29);
      ctx.fillStyle = `rgba(52,52,60,${0.34 - sIdx * 0.06})`;
      ctx.fill();
    }
  }
}

function drawRescueSite(ctx, cam, obj, f) {
  // A boat (or a tent on the peak) with a waving flare.
  const gy = Math.max(heightAt(obj.x, obj.z), 0);
  const p = project(cam, obj.x, gy + 6, obj.z);
  if (!p) return;
  const wHalf = clamp(34 * p.scale, 3, 90);
  poly(ctx, [
    { x: p.x - wHalf, y: p.y }, { x: p.x + wHalf, y: p.y },
    { x: p.x + wHalf * 0.62, y: p.y + wHalf * 0.4 }, { x: p.x - wHalf * 0.62, y: p.y + wHalf * 0.4 },
  ], '#e8eef4');
  const flareY = p.y - clamp(46 * p.scale, 6, 90);
  const glow = ctx.createRadialGradient(p.x, flareY, 1, p.x, flareY, 44);
  glow.addColorStop(0, `rgba(255,90,70,${0.75 + Math.sin(f.time * 6) * 0.2})`);
  glow.addColorStop(1, 'rgba(255,90,70,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, flareY, 44, 0, 6.29); ctx.fill();
}

// A friendly aircraft drawn as a small 3D-ish silhouette at its position.
function drawEscortPlane(ctx, cam, f) {
  const e = f.escort;
  const p = project(cam, e.x, e.y, e.z);
  if (!p) return;
  const s = clamp(15 * p.scale, 4, 120);
  const rel = e.heading - f.heading;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(rel) * 0.5);
  ctx.fillStyle = '#f2c14e';
  poly(ctx, [{ x: -s * 1.5, y: s * 0.25 }, { x: s * 1.5, y: s * 0.25 }, { x: s * 0.3, y: -s * 0.1 }, { x: -s * 0.3, y: -s * 0.1 }], '#d9a83c');
  poly(ctx, [{ x: -s * 0.28, y: s * 0.3 }, { x: s * 0.28, y: s * 0.3 }, { x: s * 0.16, y: -s * 1.15 }, { x: -s * 0.16, y: -s * 1.15 }], '#f2c14e');
  ctx.restore();
  markerLabel(ctx, p.x, p.y - s - 24, 'SURVEYOR — stay close', Math.hypot(f.x - e.x, f.y - e.y, f.z - e.z));
}

// The player's aircraft in chase view: wings, tail, canopy, prop blur or
// exhaust glow, blinking nav lights, floats on the seaplane, gear when down.
function drawOwnPlane(ctx, W, H, f) {
  const p = f.plane;
  const cx = W / 2, cy = H * 0.625 + f.pitch * 60;
  const bank = -f.roll * 0.82;
  const span = p.id === 'condor' ? 430 : p.id === 'falcon' ? 330 : 380;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.scale(0.84, 0.84);
  // Soft shadow blob is skipped in the air; the airframe carries the frame.
  const wingY = 6, wingTipY = -16 - Math.abs(f.roll) * 8;
  // Main wing (two halves so the fuselage overlaps the roots)
  poly(ctx, [{ x: -span / 2, y: wingTipY }, { x: -34, y: wingY - 16 }, { x: -30, y: wingY + 22 }, { x: -span / 2 + 26, y: wingTipY + 30 }], shadeHex(p.paint, 0.92));
  poly(ctx, [{ x: span / 2, y: wingTipY }, { x: 34, y: wingY - 16 }, { x: 30, y: wingY + 22 }, { x: span / 2 - 26, y: wingTipY + 30 }], shadeHex(p.paint, 1.02));
  // Wing stripes in the secondary paint
  poly(ctx, [{ x: -span / 2 + 8, y: wingTipY + 4 }, { x: -span / 2 + 74, y: wingTipY + 2 }, { x: -span / 2 + 78, y: wingTipY + 26 }, { x: -span / 2 + 30, y: wingTipY + 29 }], p.paint2);
  poly(ctx, [{ x: span / 2 - 8, y: wingTipY + 4 }, { x: span / 2 - 74, y: wingTipY + 2 }, { x: span / 2 - 78, y: wingTipY + 26 }, { x: span / 2 - 30, y: wingTipY + 29 }], p.paint2);
  // Tailplane + fin
  poly(ctx, [{ x: -108, y: 88 }, { x: 108, y: 88 }, { x: 84, y: 112 }, { x: -84, y: 112 }], shadeHex(p.paint, 0.88));
  poly(ctx, [{ x: -9, y: 96 }, { x: 9, y: 96 }, { x: 5, y: 34 }, { x: -5, y: 34 }], p.paint2);
  // Fuselage, nose away from camera
  const body = ctx.createLinearGradient(-36, 0, 36, 0);
  body.addColorStop(0, shadeHex(p.paint, 0.78));
  body.addColorStop(0.5, shadeHex(p.paint, 1.14));
  body.addColorStop(1, shadeHex(p.paint, 0.82));
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(30, -96, 38, -30, 34, 34);
  ctx.bezierCurveTo(30, 84, 16, 108, 0, 112);
  ctx.bezierCurveTo(-16, 108, -30, 84, -34, 34);
  ctx.bezierCurveTo(-38, -30, -30, -96, 0, -118);
  ctx.fillStyle = body; ctx.fill();
  // Canopy glass with a sky reflection streak
  ctx.beginPath();
  ctx.ellipse(0, -44, 19, 40, 0, 0, 6.29);
  const glass = ctx.createLinearGradient(-18, -84, 18, -6);
  glass.addColorStop(0, p.canopy);
  glass.addColorStop(0.55, '#3d6f9e');
  glass.addColorStop(1, '#16283e');
  ctx.fillStyle = glass; ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-6, -58, 6, 24, 0.25, 0, 6.29);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  // Propeller blur disc at the nose (racers get an exhaust glow instead)
  if (p.id === 'falcon') {
    const glow = ctx.createRadialGradient(0, -116, 2, 0, -116, 44);
    glow.addColorStop(0, `rgba(140,230,255,${0.35 + f.throttle * 0.55})`);
    glow.addColorStop(1, 'rgba(140,230,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -116, 44, 0, 6.29); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -112, 74, 13, 0, 0, 6.29);
    ctx.fillStyle = `rgba(220,232,245,${0.10 + f.throttle * 0.16})`; ctx.fill();
    ctx.strokeStyle = `rgba(240,248,255,${0.25 + f.throttle * 0.4})`;
    ctx.lineWidth = 2; ctx.stroke();
  }
  // Floats for the seaplane, wheels when the gear is down
  if (p.id === 'heron') {
    for (const side of [-1, 1]) {
      poly(ctx, [{ x: side * 52, y: -52 }, { x: side * 66, y: -40 }, { x: side * 66, y: 66 }, { x: side * 50, y: 78 }], shadeHex(p.paint2, 0.95));
    }
  } else if (f.gearDown) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#2c3442'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(side * 30, 26); ctx.lineTo(side * 44, 58); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(side * 46, 66, 9, 14, 0, 0, 6.29);
      ctx.fillStyle = '#171c26'; ctx.fill();
    }
  }
  // Nav lights: red left, green right, white strobe on the tail
  const blink = (f.time % 1.1) < 0.09;
  const light = (x, y, color, r = 6) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.29); ctx.fill();
  };
  light(-span / 2 + 6, wingTipY + 12, 'rgba(255,70,60,0.95)');
  light(span / 2 - 6, wingTipY + 12, 'rgba(70,255,140,0.95)');
  if (blink) light(0, 110, 'rgba(255,255,255,1)', 7);
  ctx.restore();
}

// Cockpit framing: canopy pillars, glareshield and the nose ahead; the
// instrument panel itself is drawn by instruments.js over the bottom.
function drawCockpitFrame(ctx, W, H, f) {
  const p = f.plane;
  const horizonShift = f.pitch * 90;
  // Nose cowling
  ctx.beginPath();
  ctx.moveTo(W * 0.40, H * 0.78);
  ctx.quadraticCurveTo(W * 0.5, H * 0.60 + horizonShift * 0.3, W * 0.60, H * 0.78);
  ctx.lineTo(W * 0.60, H * 0.86); ctx.lineTo(W * 0.40, H * 0.86);
  ctx.closePath();
  const cowl = ctx.createLinearGradient(W * 0.4, 0, W * 0.6, 0);
  cowl.addColorStop(0, shadeHex(p.paint, 0.7));
  cowl.addColorStop(0.5, shadeHex(p.paint, 1.1));
  cowl.addColorStop(1, shadeHex(p.paint, 0.74));
  ctx.fillStyle = cowl; ctx.fill();
  if (p.id !== 'falcon') {
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.655 + horizonShift * 0.3, 120, 17, 0, 0, 6.29);
    ctx.fillStyle = `rgba(225,238,250,${0.08 + f.throttle * 0.14})`; ctx.fill();
  }
  // Canopy pillars and top arch
  ctx.fillStyle = shadeHex(p.panel, 0.85);
  poly(ctx, [{ x: 0, y: H }, { x: 0, y: H * 0.34 }, { x: W * 0.045, y: H * 0.54 }, { x: W * 0.075, y: H }], shadeHex(p.panel, 0.8));
  poly(ctx, [{ x: W, y: H }, { x: W, y: H * 0.34 }, { x: W * 0.955, y: H * 0.54 }, { x: W * 0.925, y: H }], shadeHex(p.panel, 0.8));
  ctx.beginPath();
  ctx.moveTo(0, H * 0.30);
  ctx.quadraticCurveTo(W / 2, -H * 0.10, W, H * 0.30);
  ctx.lineTo(W, H * 0.20);
  ctx.quadraticCurveTo(W / 2, -H * 0.20, 0, H * 0.20);
  ctx.closePath();
  ctx.fillStyle = shadeHex(p.panel, 0.92); ctx.fill();
  // Glareshield lip above the panel
  ctx.fillStyle = shadeHex(p.panel, 0.65);
  ctx.fillRect(W * 0.10, H * 0.745, W * 0.80, 14);
}

function drawWeatherFx(ctx, W, H, wx, f) {
  if (wx.rain > 0) {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const drops = Math.floor(150 * wx.rain);
    for (let i = 0; i < drops; i++) {
      const seedX = ((i * 137.5) % W);
      const speed = 620 + (i % 7) * 90;
      const y = ((i * 89.3 + f.time * speed) % (H + 60)) - 30;
      const slant = wx.wind * 0.9 + f.roll * 60;
      ctx.moveTo(seedX + slant * 0.06, y);
      ctx.lineTo(seedX, y + 17);
    }
    ctx.stroke();
  }
  if (f.weather === 'fog') {
    const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    g.addColorStop(0, 'rgba(205,218,232,0.18)');
    g.addColorStop(1, 'rgba(205,218,232,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (f.weather === 'storm' && (f.time % 7.3) < 0.09) {
    ctx.fillStyle = 'rgba(235,242,255,0.34)';
    ctx.fillRect(0, 0, W, H);
  }
}
