// Aurora Sorties v2 — generator.js
// The seeded sortie pool: 14 mission kinds x 18 variants = 252 sorties.
// Every variant is generated from its own seed, so the board is identical
// on every machine and every sortie on it can really be flown: route legs,
// time of day, weather profile, wind, par time, pay and fault risk all
// come out of the seed, and the briefing shows the seed code.

import { MISSION_KINDS, WEATHER_EVENTS } from './catalog.js';

export const VARIANTS_PER_KIND = 18;

// Small deterministic PRNG (mulberry32) so a seed always builds the
// same sortie, on the board, in the briefing and in the air.
export function rngFromSeed(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFor(kindIndex, variant) {
  return (kindIndex + 1) * 100003 + variant * 7919 + 20261221;
}

const TIMES = ['Dawn', 'Morning', 'Midday', 'Afternoon', 'Dusk', 'Night'];
const WEATHERS = ['Clear', 'Broken Cloud', 'Crosswind', 'Rain', 'Sea Fog', 'Storm'];
const PLACES = [
  'Harbour Pier', 'Lighthouse Rock', 'Glacier Front', 'Pine Ridge', 'City Quay',
  'Sinking Boat', 'North Island', 'South Shoal', 'Beacon Hill', 'Ferry Lane',
  'Ice Shelf', 'Old Fort', 'Wind Farm', 'Tide Mill', 'Signal Tower', 'Kelpie Bay',
];

function buildSortie(kind, kindIndex, variant) {
  const seed = seedFor(kindIndex, variant);
  const rnd = rngFromSeed(seed);
  const legs = 3 + Math.floor(rnd() * 5); // 3..7 objective legs
  const time = kind.id === 'nightmail' ? 'Night' : TIMES[Math.floor(rnd() * TIMES.length)];
  const weather = kind.id === 'storm' ? 'Storm' : WEATHERS[Math.floor(rnd() * WEATHERS.length)];
  const wind = Math.round((rnd() * 2 - 1) * 10);
  const difficulty = 1 + variant / VARIANTS_PER_KIND; // later variants pay more
  const route = [];
  let bearing = rnd() * Math.PI * 2;
  let x = 0;
  let z = 0;
  for (let i = 0; i < legs; i++) {
    bearing += (rnd() - 0.5) * 1.5;
    const dist = 900 + rnd() * 1500;
    x += Math.sin(bearing) * dist;
    z -= Math.cos(bearing) * dist;
    route.push({
      x: Math.round(x),
      z: Math.round(z),
      alt: Math.round(140 + rnd() * 420),
      radius: Math.round(205 - variant * 2 + rnd() * 55),
      place: PLACES[Math.floor(rnd() * PLACES.length)],
    });
  }
  const routeKm = route.reduce((sum, leg, i) => {
    const prev = i === 0 ? { x: 0, z: 0 } : route[i - 1];
    return sum + Math.hypot(leg.x - prev.x, leg.z - prev.z) / 1000;
  }, 0);
  // The weather event this sortie will meet mid-flight, and its fault risk.
  const weatherEvent = WEATHER_EVENTS[Math.floor(rnd() * WEATHER_EVENTS.length)];
  const faultRisk = Math.min(0.85, 0.12 + variant * 0.035 + (weather === 'Storm' ? 0.15 : 0));
  return {
    id: `${kind.id}-${variant + 1}`,
    code: `AS-${String(seed % 100000).padStart(5, '0')}`,
    kind,
    variant: variant + 1,
    seed,
    legs,
    route,
    time,
    weather,
    wind,
    weatherEvent,
    faultRisk,
    parSeconds: Math.round(routeKm * 26 + legs * 22),
    pay: Math.round((260 + legs * 90) * difficulty * (weather === 'Storm' ? 1.5 : 1)),
    xp: Math.round(40 + legs * 16 * difficulty),
    routeKm: Math.round(routeKm * 10) / 10,
  };
}

// The whole pool, built once at load: 252 sorties, all on the board.
export const SORTIE_POOL = MISSION_KINDS.flatMap((kind, kindIndex) =>
  Array.from({ length: VARIANTS_PER_KIND }, (_, variant) => buildSortie(kind, kindIndex, variant)),
);

export function sortiesOfKind(kindId) {
  return SORTIE_POOL.filter((s) => s.kind.id === kindId);
}

export function sortieById(id) {
  return SORTIE_POOL.find((s) => s.id === id) || SORTIE_POOL[0];
}
