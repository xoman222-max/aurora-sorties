// Aurora Sorties v2 — main.js
// Game loop, input, career persistence and the four screenshot scenes.
// 252 seeded sorties across 14 mission kinds, 8 aircraft, 48 part swaps
// and 24 faults and weather events — counted from the catalog, flown
// for real, and saved between visits in localStorage.

import { AIRCRAFT, PARTS, PART_SLOTS, ACHIEVEMENTS, RANK_XP } from './catalog.js';
import { SORTIE_POOL, sortiesOfKind, sortieById } from './generator.js';
import { newFlight, stepFlight, tryCompleteLeg, currentObjective } from './flight.js';
import { drawSky, drawIslands, drawRunway, drawObjectiveRing, drawAircraftChase, drawWeatherFx } from './world.js';
import { drawPanel, drawHud, drawStatsBar } from './instruments.js';
import { drawMenu, drawBoard, drawHangar, drawResult } from './screens.js';
import { ensureAudio, setEngine, silenceEngine, chime, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function defaultCareer() {
  return {
    credits: 900, xp: 0, completed: 0, nightDone: 0, stormDone: 0, faultLandings: 0,
    ownedAircraft: new Set(['kestrel']),
    ownedParts: new Set(PARTS.filter((p) => p.cost === 0).map((p) => p.name)),
    kindsDone: new Set(), achievements: new Set(), bestTimes: {},
  };
}

function loadCareer() {
  const c = defaultCareer();
  try {
    const raw = JSON.parse(localStorage.getItem('aurora-sorties-v2') || 'null');
    if (!raw) return c;
    Object.assign(c, raw);
    c.ownedAircraft = new Set(raw.ownedAircraft);
    c.ownedParts = new Set(raw.ownedParts);
    c.kindsDone = new Set(raw.kindsDone);
    c.achievements = new Set(raw.achievements);
  } catch { /* a fresh career is fine */ }
  return c;
}

function saveCareer() {
  try {
    localStorage.setItem('aurora-sorties-v2', JSON.stringify({
      ...career,
      ownedAircraft: [...career.ownedAircraft],
      ownedParts: [...career.ownedParts],
      kindsDone: [...career.kindsDone],
      achievements: [...career.achievements],
    }));
  } catch { /* private mode: fly anyway */ }
}

const career = loadCareer();
const state = {
  screen: 'menu', // menu | board | hangar | flight | result
  kindIndex: 0, variantIndex: 0,
  aircraftIndex: 0, slotIndex: 0, partIndex: 0,
  fitted: PART_SLOTS.map((slot) => PARTS.find((p) => p.slot === slot && p.cost === 0).name),
  flight: null, camera: 'chase', paused: false,
  newAchievements: [], keys: new Set(), mouse: null, t: 0,
};

function fittedParts() {
  return state.fitted.map((name) => PARTS.find((p) => p.name === name));
}

function startSortie(sortie) {
  const aircraft = AIRCRAFT[state.aircraftIndex];
  state.flight = newFlight(sortie, aircraft, fittedParts());
  state.screen = 'flight';
  state.paused = false;
  ensureAudio();
}

function settleFlight() {
  const f = state.flight;
  state.newAchievements = [];
  if (f.success) {
    career.credits += f.score;
    career.xp += f.sortie.xp;
    career.completed += 1;
    career.kindsDone.add(f.sortie.kind.id);
    if (f.sortie.time === 'Night') career.nightDone += 1;
    if (f.sortie.weather === 'Storm') career.stormDone += 1;
    if (f.fault) career.faultLandings += 1;
    const best = career.bestTimes[f.sortie.id];
    if (!best || f.elapsed < best) career.bestTimes[f.sortie.id] = Math.round(f.elapsed);
    chime(true);
  } else {
    career.credits = Math.max(0, career.credits - 120); // salvage bill
    chime(false);
  }
  for (const a of ACHIEVEMENTS) {
    if (!career.achievements.has(a.id) && a.test(career)) {
      career.achievements.add(a.id);
      state.newAchievements.push(a);
    }
  }
  saveCareer();
  silenceEngine();
  state.screen = 'result';
}

function buyOrFit() {
  const slot = PART_SLOTS[state.slotIndex];
  const part = PARTS.filter((p) => p.slot === slot)[state.partIndex];
  if (!career.ownedParts.has(part.name)) {
    if (career.credits < part.cost) { chime(false); return; }
    career.credits -= part.cost;
    career.ownedParts.add(part.name);
  }
  state.fitted[state.slotIndex] = part.name;
  saveCareer();
  chime(true);
}

function buyOrSelectAircraft() {
  const a = AIRCRAFT[state.aircraftIndex];
  if (!career.ownedAircraft.has(a.id)) {
    if (career.credits < a.price) { chime(false); return; }
    career.credits -= a.price;
    career.ownedAircraft.add(a.id);
    saveCareer();
  }
  chime(true);
}

addEventListener('keydown', (ev) => {
  ensureAudio();
  const k = ev.key.toLowerCase();
  state.keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  if (k === 'm') { toggleMute(); return; }

  if (state.screen === 'menu') {
    if (k === 'enter') state.screen = 'board';
    else if (k === 'h') state.screen = 'hangar';
    else if (k === 'arrowleft') state.aircraftIndex = (state.aircraftIndex + AIRCRAFT.length - 1) % AIRCRAFT.length;
    else if (k === 'arrowright') state.aircraftIndex = (state.aircraftIndex + 1) % AIRCRAFT.length;
  } else if (state.screen === 'board') {
    const kind = sortiesOfKind(SORTIE_POOL[state.kindIndex * 18].kind.id);
    if (k === 'escape') state.screen = 'menu';
    else if (k === 'arrowleft') { state.kindIndex = (state.kindIndex + 13) % 14; state.variantIndex = 0; }
    else if (k === 'arrowright') { state.kindIndex = (state.kindIndex + 1) % 14; state.variantIndex = 0; }
    else if (k === 'arrowup') state.variantIndex = (state.variantIndex + 17) % 18;
    else if (k === 'arrowdown') state.variantIndex = (state.variantIndex + 1) % 18;
    else if (k === 'enter') {
      if (!career.ownedAircraft.has(AIRCRAFT[state.aircraftIndex].id)) state.screen = 'hangar';
      else startSortie(kind[state.variantIndex]);
    }
  } else if (state.screen === 'hangar') {
    if (k === 'escape') state.screen = 'menu';
    else if (k === 'arrowleft') state.aircraftIndex = (state.aircraftIndex + AIRCRAFT.length - 1) % AIRCRAFT.length;
    else if (k === 'arrowright') state.aircraftIndex = (state.aircraftIndex + 1) % AIRCRAFT.length;
    else if (k === 'arrowup') state.slotIndex = (state.slotIndex + PART_SLOTS.length - 1) % PART_SLOTS.length;
    else if (k === 'arrowdown') state.slotIndex = (state.slotIndex + 1) % PART_SLOTS.length;
    else if (k === ',') state.partIndex = (state.partIndex + 7) % 8;
    else if (k === '.') state.partIndex = (state.partIndex + 1) % 8;
    else if (k === 'enter') { buyOrSelectAircraft(); buyOrFit(); }
    else if (k === 'b') state.screen = 'board';
  } else if (state.screen === 'flight') {
    const f = state.flight;
    if (k === 'c') state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    else if (k === 'p') state.paused = !state.paused;
    else if (k === 'g') { f.gearDown = !f.gearDown; chime(true); }
    else if (k === 'f') { if (tryCompleteLeg(f, true)) chime(true); }
    else if (k === 'escape') { silenceEngine(); state.screen = 'menu'; }
  } else if (state.screen === 'result') {
    if (k === 'enter') state.screen = 'board';
    else if (k === 'escape') state.screen = 'menu';
  }
});
addEventListener('keyup', (ev) => state.keys.delete(ev.key.toLowerCase()));
canvas.addEventListener('pointerdown', (ev) => { ensureAudio(); state.mouse = pointerPos(ev); });
canvas.addEventListener('pointermove', (ev) => { if (state.mouse) state.mouse = pointerPos(ev); });
addEventListener('pointerup', () => { state.mouse = null; });
function pointerPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) / rect.width, y: (ev.clientY - rect.top) / rect.height };
}

function readInput() {
  const k = state.keys;
  const input = { pitch: 0, roll: 0, throttleDelta: 0, brake: k.has('b') };
  if (k.has('arrowup') || k.has('w')) input.pitch += 1;
  if (k.has('arrowdown') || k.has('s')) input.pitch -= 1;
  if (k.has('arrowleft') || k.has('a')) input.roll -= 1;
  if (k.has('arrowright') || k.has('d')) input.roll += 1;
  if (k.has('shift')) input.throttleDelta += 1;
  if (k.has('control')) input.throttleDelta -= 1;
  if (state.mouse && state.screen === 'flight') {
    input.roll += (state.mouse.x - 0.5) * 2.4;
    input.pitch += (0.5 - state.mouse.y) * 2.2;
  }
  return input;
}

function drawCockpitFrame(f) {
  // Canopy pillars, glareshield and a gunsight-style centre mark: the
  // world is seen over the nose, instruments lit below.
  ctx.save();
  ctx.fillStyle = '#10161f';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(60, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 60, H); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 34);
  ctx.strokeStyle = 'rgba(160,220,255,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.44, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 44, H * 0.44); ctx.lineTo(W / 2 - 14, H * 0.44);
  ctx.moveTo(W / 2 + 14, H * 0.44); ctx.lineTo(W / 2 + 44, H * 0.44);
  ctx.stroke();
  // Nose and prop arc at the bottom centre.
  ctx.fillStyle = f.aircraft.accent;
  ctx.beginPath();
  ctx.ellipse(W / 2, H - 150, 120, 66, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,235,250,0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(W / 2, H - 196, 150, 30, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
}

function drawFlight(f, t) {
  ctx.save();
  if (f.shake > 0) {
    ctx.translate(Math.sin(t * 47) * f.shake * 3, Math.cos(t * 53) * f.shake * 3);
  }
  drawSky(ctx, f, W, H, t);
  drawIslands(ctx, f, W, H, t);
  drawRunway(ctx, f, W, H);
  const objective = currentObjective(f);
  drawObjectiveRing(ctx, f, objective, W, H, t);
  // Remaining legs as faint rings so the route reads at a glance.
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let i = f.legIndex + 1; i < f.sortie.route.length; i++) {
    drawObjectiveRing(ctx, f, { ...f.sortie.route[i], final: false }, W, H, t);
  }
  ctx.restore();
  drawWeatherFx(ctx, f, W, H, t);
  if (state.camera === 'chase') drawAircraftChase(ctx, f, W, H, t);
  else drawCockpitFrame(f);
  ctx.restore();
  drawStatsBar(ctx, W, 0);
  drawHud(ctx, f, W, H);
  drawPanel(ctx, f, W, H, state.camera === 'cockpit');
  if (state.paused) {
    ctx.fillStyle = 'rgba(4,8,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 52px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', W / 2, H / 2);
  }
}

function drawBackdrop(t) {
  // Menu screens sit over a slow aurora flypast of the home field.
  const demo = state.demoFlight;
  drawSky(ctx, demo, W, H, t);
  drawIslands(ctx, demo, W, H, t);
  drawRunway(ctx, demo, W, H);
  drawWeatherFx(ctx, demo, W, H, t);
  ctx.fillStyle = 'rgba(4,8,18,0.42)';
  ctx.fillRect(0, 0, W, H);
}

// A parked demo flight gives the menus their living backdrop and the
// screenshot scenes their deterministic starting points.
state.demoFlight = newFlight(sortieById('gates-7'), AIRCRAFT[2], fittedParts());
Object.assign(state.demoFlight, { alt: 420, speed: 88, heading: 0.24, roll: 0.3, pitch: 0.05 });

function setupShot(name) {
  if (name === 'cover') {
    // Banking through the aurora toward the gate, rain on the canopy,
    // instruments lit: the whole game in one frame.
    const sortie = { ...sortieById('gates-12'), time: 'Night', weather: 'Rain' };
    state.aircraftIndex = 2; // Dart Gate Racer, red over the aurora
    startSortie(sortie);
    Object.assign(state.flight, {
      x: 0, z: 500, alt: 380, heading: 0.1, roll: 0.52, pitch: 0.06,
      speed: 96, throttle: 0.82, elapsed: 74, legIndex: 1,
    });
    state.flight.route = undefined;
    state.flight.sortie = {
      ...sortie,
      route: [
        { x: 150, z: -520, alt: 395, radius: 175, place: 'Aurora Gate' },
        { x: 520, z: -1700, alt: 460, radius: 175, place: 'Harbour Gate' },
        { x: -240, z: -2900, alt: 410, radius: 175, place: 'Lighthouse Gate' },
      ],
    };
    state.flight.legIndex = 0;
    state.camera = 'chase';
  } else if (name === 'cockpit') {
    const sortie = { ...sortieById('mail-5'), time: 'Dusk', weather: 'Rain' };
    state.aircraftIndex = 5; // Heron Amphibian on harbour work
    startSortie(sortie);
    Object.assign(state.flight, {
      x: -80, z: 900, alt: 300, heading: 0.05, roll: -0.14, pitch: 0.02,
      speed: 74, throttle: 0.68, elapsed: 132, gearDown: true,
    });
    state.flight.sortie = {
      ...sortie,
      route: [{ x: 60, z: -420, alt: 300, radius: 180, place: 'Harbour Pier' }],
    };
    state.flight.legIndex = 0;
    state.camera = 'cockpit';
  } else if (name === 'hangar') {
    career.credits = 6850;
    career.ownedAircraft = new Set(AIRCRAFT.slice(0, 5).map((a) => a.id));
    career.ownedParts = new Set(PARTS.filter((p, i) => i % 2 === 0 || p.cost === 0).map((p) => p.name));
    state.aircraftIndex = 2;
    state.slotIndex = 0;
    state.partIndex = 2;
    state.screen = 'hangar';
  } else if (name === 'landing') {
    const sortie = { ...sortieById('nightmail-9'), time: 'Night', weather: 'Clear' };
    state.aircraftIndex = 7; // Osprey Night Mail coming home
    startSortie(sortie);
    Object.assign(state.flight, {
      x: -270, z: 860, alt: 112, heading: 0.17, roll: 0.12, pitch: -0.06,
      speed: 52, throttle: 0.4, elapsed: 286, gearDown: true,
    });
    state.flight.sortie = { ...sortie, route: [] };
    state.flight.legIndex = 0;
    state.camera = 'chase';
  }
  state.shotFrozen = true;
}
if (shot) setupShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.t += dt;
  const t = state.t;

  if (state.screen === 'flight' && state.flight) {
    const f = state.flight;
    if (!state.paused && !state.shotFrozen) {
      stepFlight(f, readInput(), dt);
      if (tryCompleteLeg(f, false)) chime(true);
      setEngine(f.throttle, f.speed, f.fault?.id === 'rough');
      if (f.finished) settleFlight();
    }
    if (state.screen === 'flight') drawFlight(f, shot ? 3.7 : t);
  } else {
    drawBackdrop(shot ? 3.7 : t);
    if (state.screen === 'menu') drawMenu(ctx, W, H, career, RANK_XP, t);
    else if (state.screen === 'board') drawBoard(ctx, W, H, career, state.kindIndex, state.variantIndex);
    else if (state.screen === 'hangar') {
      drawHangar(ctx, W, H, career, state.aircraftIndex, state.slotIndex, state.partIndex, state.fitted);
    } else if (state.screen === 'result') {
      drawResult(ctx, W, H, state.flight, career, state.newAchievements);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
