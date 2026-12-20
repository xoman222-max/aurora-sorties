// Aurora Sorties — the archipelago itself.
// Terrain height is a pure function of (x, z): a big home island with a
// mountain spine, a glacier plateau, a city shelf and a scatter of islets,
// all ringed by sea. The renderer samples it; the flight model collides with
// the very same numbers, so what you see is exactly what you can hit.

import { WORLD } from './data.js';

// Deterministic value noise: hash the lattice, smooth-interpolate between it.
function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function smooth(t) { return t * t * (3 - 2 * t); }
export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = smooth(x - ix), fz = smooth(z - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
function fbm(x, z, octaves) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, z * freq);
    freq *= 2.13; amp *= 0.5;
  }
  return sum;
}

// Gaussian bumps that shape the named landforms.
const PEAKS = [
  { x: 2600, z: 1700, h: 880, r: 1900 },   // the great east peak (storm rescue)
  { x: 1500, z: 2600, h: 640, r: 1600 },   // glacier shoulder
  { x: 3300, z: 300, h: 520, r: 1300 },    // old fort hill
  { x: 900, z: -600, h: 430, r: 1500 },    // central hills
  { x: -600, z: 3300, h: 380, r: 1500 },   // north downs
  { x: -3200, z: -1400, h: 300, r: 1200 }, // west isle
  { x: 2400, z: -3100, h: 150, r: 700 },   // lighthouse rock
  { x: 1900, z: -2700, h: 26, r: 480 },    // gull rock shallows
  { x: -4200, z: 3200, h: 240, r: 1000 },  // far islet
  { x: 4300, z: -2200, h: 330, r: 1100 },  // far east isle
];

export function heightAt(x, z) {
  // Island falloff: land lives inside a soft ellipse, sea beyond it.
  const ex = x / 5600, ez = z / 5200;
  const fall = Math.max(0, 1 - (ex * ex + ez * ez));
  let h = -46 + fall * fall * 150;
  for (const p of PEAKS) {
    const dx = x - p.x, dz = z - p.z;
    const d2 = (dx * dx + dz * dz) / (p.r * p.r);
    if (d2 < 4) h += p.h * Math.exp(-d2 * 1.6);
  }
  h += (fbm(x / 1500 + 7, z / 1500 - 3, 4) - 0.5) * 190 * Math.min(1, fall * 2);
  h += (fbm(x / 340 + 21, z / 340 + 9, 3) - 0.5) * 46 * Math.min(1, Math.max(0, h) / 160 + 0.25);

  // Flatten the home airfield shelf so the runway sits on honest ground.
  const rw = WORLD.runway;
  const rd = Math.hypot(x - rw.x, z - rw.z);
  if (rd < 1500) {
    const t = smooth(Math.min(1, Math.max(0, (rd - 620) / 880)));
    h = rw.elev + (h - rw.elev) * t;
  }
  // Flatten the city shelf a little less aggressively.
  const cd = Math.hypot(x - WORLD.city.x, z - WORLD.city.z);
  if (cd < 1250) {
    const t = smooth(Math.min(1, Math.max(0, (cd - 700) / 550)));
    h = 34 + (h - 34) * (0.25 + 0.75 * t);
  }
  // Harbour basin stays water.
  const hd = Math.hypot(x - WORLD.harbour.x, z - WORLD.harbour.z);
  if (hd < 520) h = Math.min(h, -6 + hd / 60);
  return h;
}

export function isWater(x, z) { return heightAt(x, z) < 1.5; }

// Terrain palette by height and slope; returns [r, g, b] 0..255.
export function terrainColor(hRaw, slope, x, z) {
  const n = noise2(x / 260, z / 260);
  // Dither the height bands with noise so snowline and treeline break up
  // naturally instead of checkerboarding across the mesh.
  const h = hRaw < 12 ? hRaw : hRaw + (n - 0.5) * 130;
  if (h < 1.5) { // sea floor shallows to deep water
    const t = Math.min(1, Math.max(0, (h + 46) / 48));
    return [16 + 26 * t, 58 + 62 * t, 104 + 60 * t];
  }
  if (h < 4) return [182, 168, 128];                                   // sand
  if (h < 90) return [74 + n * 30, 128 + n * 34, 66 + n * 18];         // meadow
  if (h < 300) return [44 + n * 22, 96 + n * 30, 58 + n * 14];         // pine forest
  if (h < 560) return slope > 0.55 ? [112, 104, 98] : [86, 104, 74];   // rock / scrub
  if (h < 720) return [128, 124, 122];                                 // bare rock
  return [232, 240, 248];                                              // snow & glacier
}

// City buildings: a deterministic grid of towers on the city shelf, taller
// toward the middle, each with a lit-window seed the renderer flickers.
export const BUILDINGS = (() => {
  const out = [];
  const c = WORLD.city;
  for (let gx = -7; gx <= 7; gx++) {
    for (let gz = -7; gz <= 7; gz++) {
      const x = c.x + gx * 118 + (hash2(gx * 3, gz * 7) - 0.5) * 40;
      const z = c.z + gz * 118 + (hash2(gx * 11, gz * 5) - 0.5) * 40;
      const d = Math.hypot(x - c.x, z - c.z);
      if (d > c.radius || hash2(gx, gz) < 0.22) continue;
      const h = 26 + Math.max(0, 1 - d / c.radius) * 150 * (0.45 + hash2(gx * 7, gz * 3));
      out.push({ x, z, w: 52 + hash2(gx, gz * 9) * 34, h, seed: hash2(gx * 13, gz * 17) });
    }
  }
  return out;
})();

// Pine trees sprinkled on forested slopes near the airfield and coast.
export const TREES = (() => {
  const out = [];
  for (let i = 0; i < 900; i++) {
    const x = (hash2(i, 41) - 0.5) * 10500;
    const z = (hash2(i, 97) - 0.5) * 9800;
    const h = heightAt(x, z);
    if (h > 14 && h < 330 && noise2(x / 700, z / 700) > 0.42) {
      out.push({ x, z, h, s: 0.7 + hash2(i, 7) * 0.9 });
    }
  }
  return out;
})();

// Clouds: soft billboards that drift with the wind, denser in bad weather.
export const CLOUDS = (() => {
  const out = [];
  for (let i = 0; i < 130; i++) {
    out.push({
      x: (hash2(i, 3) - 0.5) * 13000,
      y: 780 + hash2(i, 5) * 520,
      z: (hash2(i, 11) - 0.5) * 12000,
      r: 320 + hash2(i, 13) * 620,
      seed: hash2(i, 17),
    });
  }
  return out;
})();

// Stars for the night sky, fixed on a dome.
export const STARS = (() => {
  const out = [];
  for (let i = 0; i < 340; i++) {
    const az = hash2(i, 23) * Math.PI * 2;
    const el = Math.asin(hash2(i, 29) * 0.96);
    out.push({ az, el, s: 0.6 + hash2(i, 31) * 1.7, tw: hash2(i, 37) * 6.28 });
  }
  return out;
})();

// Runway geometry helpers, shared by physics (landing) and rendering.
export function runwayFrame() {
  const rw = WORLD.runway;
  const fx = Math.sin(rw.heading), fz = Math.cos(rw.heading);
  return { ...rw, fx, fz, rx: fz, rz: -fx };
}
// Where is (x,z) in runway coordinates? along: metres from threshold,
// across: metres right of centreline.
export function runwayLocal(x, z) {
  const f = runwayFrame();
  const dx = x - f.x, dz = z - f.z;
  return { along: dx * f.fx + dz * f.fz, across: dx * f.rx + dz * f.rz };
}
export function onRunway(x, z, margin = 0) {
  const l = runwayLocal(x, z);
  return l.along > -margin && l.along < WORLD.runway.length + margin &&
         Math.abs(l.across) < WORLD.runway.width / 2 + margin;
}
