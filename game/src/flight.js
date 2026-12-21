// Aurora Sorties v2 — flight.js
// The flight model and the mission logic. Aircraft stats, the six fitted
// parts, the active fault and the active weather event are folded into one
// set of effective numbers, so a part swap or a magneto drop is something
// the pilot feels in the stick, not a line in a menu.

import { FAULTS } from './catalog.js';
import { rngFromSeed } from './generator.js';

export function effectiveStats(aircraft, fittedParts) {
  const s = {
    top: aircraft.top, accel: aircraft.accel, turn: aircraft.turn,
    climb: aircraft.climb, fuelCap: aircraft.fuel, hullCap: aircraft.hull,
    cargo: aircraft.cargo, thrust: 1, drag: 1, fuelUse: 1, gear: 1,
    gaugeErr: 4, faultResist: 0,
  };
  for (const p of fittedParts) {
    const m = p.mods;
    if (m.thrust) s.thrust *= m.thrust;
    if (m.drag) s.drag *= m.drag;
    if (m.turn) s.turn *= m.turn;
    if (m.climb) s.climb *= m.climb;
    if (m.accel) s.accel *= m.accel;
    if (m.fuel) s.fuelCap *= m.fuel;
    if (m.fuelUse) s.fuelUse *= m.fuelUse;
    if (m.hull) s.hullCap += m.hull;
    if (m.cargo) s.cargo += m.cargo;
    if (m.gear) s.gear *= m.gear;
    if (m.gaugeErr) s.gaugeErr += m.gaugeErr;
    if (m.faultResist) s.faultResist = Math.min(0.9, s.faultResist + m.faultResist);
  }
  s.gaugeErr = Math.max(0, s.gaugeErr);
  return s;
}

export function newFlight(sortie, aircraft, fittedParts) {
  const stats = effectiveStats(aircraft, fittedParts);
  return {
    sortie, aircraft, stats,
    x: 0, z: 600, alt: 260, heading: 0, pitch: 0, roll: 0,
    speed: stats.top * 0.55, throttle: 0.62, gearDown: false,
    fuel: stats.fuelCap, hull: stats.hullCap,
    legIndex: 0, legTimer: 0, elapsed: 0, actionCooldown: 0,
    fault: null, faultAt: -1, weatherEvent: null, weatherAt: -1,
    banner: '', bannerTimer: 0, shake: 0, visibility: 1,
    finished: false, success: false, failReason: '', score: 0,
    rnd: rngFromSeed(sortie.seed ^ 0x9e3779b9),
    escortPhase: 0,
  };
}

function applyEffect(f, effect) {
  // Returns the combined multipliers for this frame. Fault and weather
  // stack: a fuel leak in a storm is exactly as bad as it sounds.
  const e = { thrust: 1, drag: 1, turn: 1, climb: 1, gear: 1, wind: 0, lift: 0,
    rollBias: 0, yawBias: 0, fuelLeak: 0, hullDrain: 0, gaugeErr: 0, shake: 0, visibility: 1 };
  for (const src of [f.fault?.effect, f.weatherEvent?.effect, effect]) {
    if (!src) continue;
    for (const k of Object.keys(e)) {
      if (src[k] === undefined) continue;
      if (['wind', 'lift', 'rollBias', 'yawBias', 'fuelLeak', 'hullDrain', 'gaugeErr', 'shake'].includes(k)) e[k] += src[k];
      else e[k] *= src[k];
    }
  }
  e.visibility = Math.max(0.18, e.visibility);
  return e;
}

export function currentObjective(f) {
  if (f.legIndex < f.sortie.route.length) {
    const leg = f.sortie.route[f.legIndex];
    return { ...leg, label: `${f.sortie.kind.name}: ${leg.place}`, final: false };
  }
  return { x: 0, z: 0, alt: 0, radius: 320, place: 'Home Runway', label: 'Return and land', final: true };
}

export function distanceToObjective(f) {
  const o = currentObjective(f);
  return Math.hypot(o.x - f.x, o.z - f.z);
}

// One physics step. `input` is {pitch, roll, throttleDelta, brake} in -1..1.
export function stepFlight(f, input, dt) {
  if (f.finished) return;
  f.elapsed += dt;
  f.actionCooldown = Math.max(0, f.actionCooldown - dt);
  f.contactCooldown = Math.max(0, (f.contactCooldown || 0) - dt);
  if (f.bannerTimer > 0) f.bannerTimer -= dt;

  // Mid-sortie events: the weather event always arrives; the fault rolls
  // against the sortie's risk, softened by fault-resistant parts.
  const totalLegs = f.sortie.route.length + 1;
  if (!f.weatherEvent && f.legIndex >= Math.floor(totalLegs / 2)) {
    f.weatherEvent = f.sortie.weatherEvent;
    f.banner = `WEATHER: ${f.weatherEvent.name} — ${f.weatherEvent.tell}`;
    f.bannerTimer = 6;
  }
  if (!f.fault && f.faultAt < 0 && f.legIndex >= 1) {
    f.faultAt = f.elapsed;
    const chance = f.sortie.faultRisk * (1 - f.stats.faultResist);
    if (f.rnd() < chance) {
      f.fault = FAULTS[Math.floor(f.rnd() * FAULTS.length)];
      f.banner = `FAULT: ${f.fault.name} — ${f.fault.tell}`;
      f.bannerTimer = 7;
    }
  }

  const e = applyEffect(f);
  f.shake = e.shake;
  f.visibility = e.visibility;
  f.gaugeErrNow = f.stats.gaugeErr + e.gaugeErr;

  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const targetSpeed = f.stats.top * f.throttle * e.thrust / e.drag;
  const accel = f.stats.accel * (targetSpeed > f.speed ? 1 : 1.6);
  f.speed += clamp(targetSpeed - f.speed, -accel * dt, accel * dt);
  if (input.brake) f.speed = Math.max(18, f.speed - 26 * dt);

  f.roll = clamp(f.roll + (input.roll * 1.9 - f.roll * 2.4) * dt + e.rollBias * dt, -1.15, 1.15);
  f.pitch = clamp(f.pitch + (input.pitch * 0.85 - f.pitch * 1.7) * dt, -0.62, 0.62);
  const turnRate = f.roll * 0.88 * f.stats.turn * e.turn * clamp(f.speed / 55, 0.35, 1.25);
  f.heading += (turnRate + e.yawBias) * dt;

  // Stall: slow and nose-high stops being flight and becomes falling.
  const stallSpeed = 30 / Math.sqrt(f.stats.climb);
  const stalled = f.speed < stallSpeed && f.alt > 4;
  const climbRate = Math.sin(f.pitch) * f.speed * 0.62 * f.stats.climb * e.climb
    + e.lift - (stalled ? 14 : 0) - Math.max(0, 34 - f.speed) * 0.12;
  f.alt += climbRate * dt;
  f.climbRate = climbRate;
  f.stalled = stalled;

  const windPush = (f.sortie.wind + e.wind) * dt;
  f.x += Math.sin(f.heading) * f.speed * dt + windPush * 0.6;
  f.z -= Math.cos(f.heading) * f.speed * dt;

  f.fuel -= dt * (0.07 + f.throttle * 0.24) * f.stats.fuelUse + dt * e.fuelLeak;
  f.hull -= dt * e.hullDrain;
  if (f.fuel <= 0) { f.fuel = 0; f.throttle = 0; }
  if (f.hull <= 0) return finish(f, false, 'The airframe gave up.');

  // Ground and water: a landing, a belly scrape, or a crash.
  if (f.alt <= 2) {
    f.alt = 2;
    const o = currentObjective(f);
    const nearRunway = Math.hypot(f.x, f.z) < 680;
    const gentle = f.speed < 74 * f.stats.gear * e.gear && Math.abs(f.pitch) < 0.42 && Math.abs(f.roll) < 0.6;
    if (o.final && nearRunway && f.gearDown && gentle) {
      const parBonus = Math.max(0, f.sortie.parSeconds - f.elapsed);
      f.score = Math.round(f.sortie.pay + parBonus * 2 + f.hull * 1.5 + f.fuel);
      return finish(f, true, f.fault ? `Down safe with a ${f.fault.name.toLowerCase()}.` : 'A clean arrival.');
    }
    if (gentle && f.gearDown && nearRunway) {
      f.speed = Math.max(0, f.speed - 30 * dt);
      f.pitch *= 0.9;
      if (f.speed < 4 && o.final) return finish(f, true, 'Rolled to a stop on the strip.');
      return; // rolling on the runway, still flying the sortie
    }
    if ((f.contactCooldown || 0) <= 0) {
      f.hull -= Math.min(24, Math.max(6, (f.speed - 30) * 0.55 + 10));
      f.contactCooldown = 2.5;
    }
    if (f.hull <= 0 || f.speed > 96) return finish(f, false, nearRunway ? 'Hard arrival. The strip wins.' : 'Ditched away from home.');
    f.speed *= 0.62;
    f.alt = 42;
    f.pitch = Math.max(f.pitch, 0.08);
    f.banner = 'HARD CONTACT — hull damaged, climb away!';
    f.bannerTimer = 4;
  }
  f.alt = Math.min(f.alt, 2400);
}

function finish(f, success, reason) {
  f.finished = true;
  f.success = success;
  f.failReason = reason;
  if (success && !f.score) f.score = f.sortie.pay;
}

// Try to complete the current leg. Called every frame for pass/hover kinds
// and on the F key for action kinds. Returns true when a leg completes.
export function tryCompleteLeg(f, pressedAction) {
  if (f.finished) return false;
  const o = currentObjective(f);
  if (o.final) return false;
  const dist = Math.hypot(o.x - f.x, o.z - f.z);
  const altOk = Math.abs(f.alt - o.alt) < 270;
  if (dist > o.radius || !altOk) return false;
  const verb = f.sortie.kind.verb;
  if (verb === 'action' && !pressedAction) return false;
  if (verb === 'hover' && f.speed > 52) {
    if (f.bannerTimer <= 0) { f.banner = 'Too fast — slow below 52 to work the winch.'; f.bannerTimer = 2.5; }
    return false;
  }
  if (verb === 'action' && f.actionCooldown > 0) return false;
  f.actionCooldown = 1.2;
  f.legIndex += 1;
  f.score += 60;
  f.banner = f.legIndex >= f.sortie.route.length
    ? 'All objectives done — bring her home and land.'
    : `${o.place} done. Next: ${currentObjective(f).place}.`;
  f.bannerTimer = 4;
  return true;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
