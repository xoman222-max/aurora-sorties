// Aurora Sorties — career save, flight model and mission engine.
// The model is arcade-honest: throttle and pitch trade speed for height,
// bank makes the turn, stalls mush and drop the nose, fuel burns, hull
// remembers every hard arrival. Weather pushes back through wind and
// turbulence, so a sortie is a chain of small decisions, not a cutscene.

import { PLANES, SORTIES, UPGRADES, WEATHERS, WEATHER_CYCLE, RANKS, WORLD } from './data.js';
import { heightAt, onRunway, runwayLocal } from './world.js';

const SAVE_KEY = 'aurora-sorties-career-v1';

export function freshCareer() {
  return {
    credits: 650, xp: 0, sortiesFlown: 0, sortiesDone: 0, landings: 0,
    ownedPlanes: ['kestrel'], upgrades: [], completed: {}, bestTimes: {},
    achievements: [], totalFlightTime: 0, ringsThreaded: 0,
  };
}
export function loadCareer() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...freshCareer(), ...JSON.parse(raw) };
  } catch (e) { /* private mode etc: fly on memory */ }
  return freshCareer();
}
export function saveCareer(career) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(career)); } catch (e) { /* ignore */ }
}
export function levelOf(career) { return Math.min(RANKS.length, 1 + Math.floor(Math.sqrt(career.xp / 90))); }
export function rankOf(career) { return RANKS[levelOf(career) - 1]; }
export function xpForNextLevel(career) {
  const lvl = levelOf(career);
  return lvl >= RANKS.length ? null : lvl * lvl * 90;
}

// Fold owned upgrades into a plane's numbers. Every upgrade in data.js has
// a real effect here; nothing is cosmetic except the livery (which is
// honestly labelled as paint).
export function applyUpgrades(plane, career) {
  const p = { ...plane };
  const has = (id) => career.upgrades.includes(id);
  p.burnRate = 1; p.brakePower = 1; p.landingForgiveness = 1; p.glass = false; p.radar = false;
  if (has('engine1')) { p.topSpeed *= 1.12; p.accel *= 1.18; }
  if (has('engine2')) { p.climb *= 1.10; p.accel *= 1.08; }
  if (has('wing1')) { p.turn *= 1.12; p.stall *= 0.88; }
  if (has('wing2')) { p.turn *= 1.15; }
  if (has('tank')) { p.fuel *= 1.45; }
  if (has('sipper')) { p.burnRate = 0.7; }
  if (has('hull')) { p.hull += 40; p.landingForgiveness = 1.6; }
  if (has('gear')) { p.brakePower = 1.7; p.stall *= 0.94; }
  if (has('glass')) { p.glass = true; }
  if (has('radar')) { p.radar = true; }
  if (has('lights')) { p.paint = '#37e0c8'; p.paint2 = '#7c3aed'; }
  if (has('prop')) { p.cruise *= 1.06; p.topSpeed *= 1.04; }
  return p;
}

export function newFlight(sortie, plane, career) {
  const rw = WORLD.runway;
  const fx = Math.sin(rw.heading), fz = Math.cos(rw.heading);
  const stats = applyUpgrades(plane, career);
  return {
    sortie, plane, stats,
    // Start on the threshold, lined up, engine idling.
    x: rw.x + fx * 60, y: rw.elev + 3, z: rw.z + fz * 60,
    heading: rw.heading, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vy: 0,
    fuel: stats.fuel, hull: stats.hull, gearDown: true, brake: false,
    airborne: false, crashed: false, finished: false, paused: false,
    objectiveIndex: 0, time: 0, score: 0, events: [],
    weather: sortie.weather, weatherTimer: 42, weatherIndex: Math.max(0, WEATHER_CYCLE.indexOf(sortie.weather)),
    windDir: 2.4, escort: null, escortTimer: 0, escortNearTime: 0,
    dropCooldown: 0, photoFlash: 0, message: '', messageTimer: 0,
    landingSink: null, maxAltitude: 0, distanceFlown: 0,
    camera: 'chase', shake: 0,
  };
}

function say(f, text) { f.message = text; f.messageTimer = 3.2; f.events.push({ type: 'say', text }); }
export function currentObjective(f) { return f.sortie.objectives[f.objectiveIndex] || null; }

function completeObjective(f, bonusText) {
  const obj = currentObjective(f);
  f.score += 100;
  f.events.push({ type: 'objective', label: obj ? obj.label : '' });
  say(f, bonusText || 'Objective complete');
  f.objectiveIndex++;
  f.escort = null; f.escortTimer = 0; f.escortNearTime = 0;
  const next = currentObjective(f);
  if (next && next.kind === 'escort') spawnEscort(f);
  if (!next && !f.finished) finishSortie(f, true);
}

function spawnEscort(f) {
  // The surveyor flies a lazy circuit ahead of you; keep it in sight.
  f.escort = { x: f.x + Math.sin(f.heading) * 500, y: f.y + 60, z: f.z + Math.cos(f.heading) * 500, heading: f.heading, speed: 46, turnPhase: 0 };
}

function finishSortie(f, success) {
  f.finished = true;
  f.success = success;
  f.events.push({ type: 'finish', success });
}

// input: { pitch:-1..1, roll:-1..1, throttleDelta, brake, actionPressed }
export function stepFlight(f, input, dt) {
  if (f.finished || f.paused || dt <= 0) return;
  const s = f.stats;
  const wx = WEATHERS[f.weather];
  f.time += dt;
  f.messageTimer = Math.max(0, f.messageTimer - dt);
  f.photoFlash = Math.max(0, f.photoFlash - dt * 2.2);
  f.dropCooldown = Math.max(0, f.dropCooldown - dt);

  // Weather front rolls through on a timer; radar owners see it coming.
  f.weatherTimer -= dt;
  if (f.weatherTimer <= 0) {
    f.weatherIndex = (f.weatherIndex + 1) % WEATHER_CYCLE.length;
    f.weather = WEATHER_CYCLE[f.weatherIndex];
    f.weatherTimer = 48;
    f.windDir += 0.7;
    say(f, 'Weather shifting: ' + WEATHERS[f.weather].name);
    f.events.push({ type: 'weather', weather: f.weather });
  }

  // --- Controls -----------------------------------------------------------
  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const authority = clamp(f.speed / Math.max(18, s.cruise), 0.25, 1.15);
  const targetRoll = input.roll * 1.05;
  f.roll += (targetRoll - f.roll) * Math.min(1, dt * 3.2 * authority);
  if (f.airborne) {
    f.pitch = clamp(f.pitch + input.pitch * dt * 0.62 * authority, -0.62, 0.58);
    if (input.pitch === 0) f.pitch += (0 - f.pitch) * dt * 0.35; // gentle self-level
  } else {
    f.pitch = clamp(f.pitch + input.pitch * dt * 0.5, -0.05, 0.34);
    if (f.speed < s.stall * 0.9) f.pitch = Math.min(f.pitch, 0.06); // no rotation before flying speed
  }
  f.brake = !!input.brake;

  // --- Speed: thrust vs drag vs gravity along the flight path ------------
  const thrust = f.throttle * s.accel * (f.fuel > 0 ? 1 : 0);
  const drag = 0.011 * f.speed * Math.abs(f.speed) / Math.max(30, s.topSpeed) * 10;
  const gravityAlongPath = -Math.sin(f.pitch) * 9.8 * 0.82;
  let accel = thrust - drag * 0.16 + gravityAlongPath;
  if (!f.airborne) {
    accel -= f.brake ? 9 * s.brakePower : 0.7;            // rolling resistance / brakes
    if (f.speed <= 0 && accel < 0) accel = 0;
  }
  if (f.gearDown && f.airborne) accel -= f.speed * 0.012; // gear drag
  f.speed = clamp(f.speed + accel * dt, 0, s.topSpeed * 1.22);
  f.fuel = Math.max(0, f.fuel - f.throttle * dt * 0.32 * s.burnRate * (46 / s.fuel) * 2.2);
  if (f.fuel <= 0 && f.throttle > 0) { f.throttle = 0; say(f, 'Fuel exhausted — glide her home'); }

  // --- Heading & vertical speed ------------------------------------------
  const stalled = f.airborne && f.speed < s.stall;
  if (f.airborne) {
    const turnRate = Math.tan(clamp(f.roll, -1.1, 1.1)) * 9.8 / Math.max(24, f.speed) * s.turn * 1.55;
    f.heading += turnRate * dt;
    let targetVy = Math.sin(f.pitch) * f.speed * (s.climb / 12) - (stalled ? 7.5 : 0);
    if (stalled) f.pitch += (-0.28 - f.pitch) * dt * 1.4; // nose drops in the stall
    f.vy += (targetVy - f.vy) * Math.min(1, dt * 2.1);
  } else {
    f.heading += input.roll * dt * 0.35 * clamp(f.speed / 20, 0, 1); // nose-wheel steering
    f.vy = 0;
  }

  // --- Move, with wind drift and turbulence ------------------------------
  const windX = Math.sin(f.windDir) * wx.wind, windZ = Math.cos(f.windDir) * wx.wind;
  const turb = wx.turb * (f.airborne ? 1 : 0.15);
  const gust = Math.sin(f.time * 2.7) * Math.sin(f.time * 1.31 + 2) * turb;
  const vx = Math.sin(f.heading) * f.speed + (f.airborne ? windX * 0.55 : 0);
  const vz = Math.cos(f.heading) * f.speed + (f.airborne ? windZ * 0.55 : 0);
  f.x += vx * dt; f.z += vz * dt;
  f.y += (f.vy + gust * 2.4) * dt;
  f.roll += gust * dt * 0.35;
  f.shake = turb * clamp(f.speed / 70, 0, 1.4) + (stalled ? 0.5 : 0);
  f.distanceFlown += f.speed * dt;
  f.maxAltitude = Math.max(f.maxAltitude, f.y);

  // World edge: a polite headwind wall turns you back toward the islands.
  const edge = Math.hypot(f.x, f.z);
  if (edge > WORLD.size / 2) {
    f.x *= (WORLD.size / 2) / edge; f.z *= (WORLD.size / 2) / edge;
    say(f, 'Edge of the chart — turn back');
  }

  // --- Ground contact: landing, rolling, or crashing ---------------------
  const ground = Math.max(heightAt(f.x, f.z), 0);
  const gearHeight = 3;
  if (f.y <= ground + gearHeight) {
    const sink = -f.vy;
    const overRunway = onRunway(f.x, f.z, 6);
    if (f.airborne) {
      f.landingSink = sink;
      const gentle = sink < 3.4 * s.landingForgiveness;
      const slowEnough = f.speed < s.stall * 1.9;
      if (!f.gearDown) {
        damage(f, 46, 'Belly landing! Gear was up');
      } else if (ground <= 0.5 && !overRunway) {
        damage(f, f.plane.id === 'heron' ? 4 : 30, f.plane.id === 'heron' ? 'Splashed down on the floats' : 'Ditched in the sea');
        if (f.plane.id !== 'heron') f.speed *= 0.4;
      } else if (!gentle || !slowEnough) {
        damage(f, Math.min(70, 14 + sink * 7), 'Hard arrival — hull groaning');
      } else {
        say(f, sink < 1.5 ? 'Greased it. Beautiful.' : 'Touchdown');
        f.events.push({ type: 'touchdown', sink, runway: overRunway });
      }
      f.airborne = false;
    }
    f.y = ground + gearHeight;
    f.vy = 0;
    if (f.speed > s.stall * 1.02 && f.pitch > 0.1 && f.gearDown) {
      f.airborne = true; // rotate and lift off again
      f.vy = 2.5;
      f.events.push({ type: 'liftoff' });
    }
  } else if (!f.airborne && f.y > ground + gearHeight + 1) {
    f.airborne = true;
  }
  if (f.hull <= 0 && !f.crashed) {
    f.crashed = true;
    say(f, 'Airframe written off. The coast guard sends a boat.');
    finishSortie(f, false);
    return;
  }

  updateObjectives(f, input, dt);
  updateEscort(f, dt);
}

function damage(f, amount, why) {
  f.hull = Math.max(0, f.hull - amount);
  f.shake = 1.2;
  say(f, why + '  (−' + Math.round(amount) + ' hull)');
  f.events.push({ type: 'damage', amount });
}

function updateObjectives(f, input, dt) {
  const obj = currentObjective(f);
  if (!obj || f.finished) return;
  const dist3 = (o) => Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z);

  if (obj.kind === 'ring') {
    if (f.airborne && dist3(obj) < obj.r) {
      f.score += 40;
      completeObjective(f, 'Gate threaded  +40');
    }
  } else if (obj.kind === 'photo') {
    if (input.actionPressed && dist3(obj) < obj.r) {
      f.photoFlash = 1;
      f.score += Math.round(60 * (1 - dist3(obj) / obj.r) + 30);
      completeObjective(f, 'Photograph taken');
    } else if (input.actionPressed) {
      say(f, 'Too far — get within ' + obj.r + ' m to photograph');
    }
  } else if (obj.kind === 'drop') {
    if (input.actionPressed && f.dropCooldown <= 0) {
      f.dropCooldown = 2.5;
      const d = Math.hypot(f.x - obj.x, f.z - obj.z);
      f.events.push({ type: 'drop', x: f.x, y: f.y, z: f.z, accuracy: d });
      if (d < obj.r) {
        f.score += Math.round(90 * (1 - d / obj.r) + 30);
        completeObjective(f, d < 60 ? 'Bullseye drop!' : 'Drop on target');
      } else {
        say(f, 'Drop missed by ' + Math.round(d) + ' m — circle back');
      }
    }
  } else if (obj.kind === 'pickup') {
    const d = Math.hypot(f.x - obj.x, f.z - obj.z);
    const lowEnough = f.y - obj.y < 130;
    const slowEnough = f.speed < f.stats.stall * 1.65;
    if (f.airborne && d < obj.r && lowEnough && slowEnough) {
      f.score += 80;
      completeObjective(f, 'Survivor winched aboard');
    } else if (f.airborne && d < obj.r && !slowEnough) {
      say(f, 'Too fast for the winch — slow down');
    }
  } else if (obj.kind === 'land') {
    const l = runwayLocal(f.x, f.z);
    if (!f.airborne && onRunway(f.x, f.z, 10) && f.speed < 4 && f.time > 20) {
      f.score += 120;
      if (f.landingSink !== null && f.landingSink < 1.5) f.score += 60;
      completeObjective(f, 'Home and stopped');
    } else if (!f.airborne && f.speed < 4 && f.time > 20 && Math.abs(l.across) > 200) {
      say(f, 'Stopped off-field — taxi or take off and land on runway 36');
    }
  }
}

function updateEscort(f, dt) {
  const obj = currentObjective(f);
  if (!obj || obj.kind !== 'escort') return;
  if (!f.escort) spawnEscort(f);
  const e = f.escort;
  e.turnPhase += dt * 0.11;
  e.heading += Math.sin(e.turnPhase) * dt * 0.16;
  e.x += Math.sin(e.heading) * e.speed * dt;
  e.z += Math.cos(e.heading) * e.speed * dt;
  e.y += Math.sin(f.time * 0.4) * dt * 3;
  const d = Math.hypot(f.x - e.x, f.y - e.y, f.z - e.z);
  f.escortTimer += dt;
  if (d < 620) f.escortNearTime += dt;
  if (f.escortTimer >= obj.seconds) {
    if (f.escortNearTime > obj.seconds * 0.55) {
      f.score += 90;
      completeObjective(f, 'Escort complete — surveyor waves thanks');
    } else {
      f.escortTimer = 0; f.escortNearTime = 0;
      say(f, 'You lost the surveyor — leg restarted, stay within 620 m');
    }
  }
}

// Settle a finished sortie into the career: credits, xp, records, unlocks.
export function settleSortie(f, career) {
  const result = { credits: 0, xp: 0, newAchievements: [], underPar: false };
  career.sortiesFlown++;
  career.totalFlightTime += f.time;
  if (f.landingSink !== null) career.landings++;
  if (f.success) {
    career.sortiesDone++;
    const underPar = f.time <= f.sortie.par;
    result.underPar = underPar;
    result.credits = f.sortie.reward + Math.round(f.score * 0.6) + (underPar ? Math.round(f.sortie.reward * 0.35) : 0);
    result.xp = f.sortie.xp + (underPar ? 25 : 0);
    career.credits += result.credits;
    career.xp += result.xp;
    career.completed[f.sortie.id] = (career.completed[f.sortie.id] || 0) + 1;
    const prevBest = career.bestTimes[f.sortie.id];
    if (!prevBest || f.time < prevBest) career.bestTimes[f.sortie.id] = Math.round(f.time);
  }
  const grant = (id) => {
    if (!career.achievements.includes(id)) { career.achievements.push(id); result.newAchievements.push(id); }
  };
  if (career.sortiesDone >= 1) grant('first');
  if (f.landingSink !== null && f.landingSink < 1.5 && f.success) grant('greased');
  if (f.success && f.sortie.id === 'night-mail') grant('nightowl');
  if (f.success && f.sortie.id === 'storm-rescue') grant('stormrider');
  if (f.success && f.sortie.id === 'grand-tour') grant('tourist');
  if (career.upgrades.length >= 6) grant('rich');
  if (career.ownedPlanes.length >= PLANES.length) grant('fleet');
  saveCareer(career);
  return result;
}

export function planeById(id) { return PLANES.find((p) => p.id === id) || PLANES[0]; }
export function sortieById(id) { return SORTIES.find((s) => s.id === id) || SORTIES[0]; }
export function upgradeById(id) { return UPGRADES.find((u) => u.id === id); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function headingDeg(f) { return ((f.heading * 180 / Math.PI) % 360 + 360) % 360; }
export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}
