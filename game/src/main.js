// Aurora Sorties — entry point: game state, input, main loop, shot presets.
// States: hangar (menus over a live dusk render) -> flying -> debrief.
// The ?shot= presets place the aircraft in named scenes for screenshots;
// without them the game simply opens in the hangar like any player sees.

import { PLANES, SORTIES, UPGRADES, WORLD } from './data.js';
import {
  loadCareer, saveCareer, newFlight, stepFlight, settleSortie, levelOf, clamp,
} from './flight.js';
import { renderScene } from './render.js';
import { drawHud, drawPanel } from './instruments.js';
import { drawHangar, drawDebrief } from './screens.js';
import { initAudio, updateAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hintEl = document.getElementById('hint');
const W = canvas.width, H = canvas.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let career = loadCareer();
const ui = { tab: 'sorties', selSortie: 0, selPlane: 0 };
let mode = 'hangar';           // hangar | flying | debrief
let flight = null;             // active sortie flight
let backdrop = null;           // scenic autopilot flight behind the hangar
let buttons = [];
let settleResult = null;
let stallBeepTimer = 0;
let shotFrozen = false;        // screenshot presets freeze physics, no overlay

const keys = new Set();
let actionQueued = false;
let mouseSteer = null;

function makeBackdrop() {
  const f = newFlight(SORTIES[7], PLANES[2], career); // Night Mail, Falcon
  f.x = -1500; f.y = 620; f.z = 1500;
  f.heading = 0.9; f.speed = 78; f.throttle = 0.72;
  f.airborne = true; f.gearDown = false; f.time = 30;
  return f;
}
backdrop = makeBackdrop();

function startSortie(sortieIdx, planeIdx) {
  flight = newFlight(SORTIES[sortieIdx], PLANES[planeIdx], career);
  settleResult = null;
  mode = 'flying';
  initAudio();
  sfx('click');
}

function handleFlightEvents() {
  for (const ev of flight.events) {
    if (ev.type === 'objective') sfx('objective');
    else if (ev.type === 'damage') sfx('damage');
    else if (ev.type === 'touchdown') sfx('touchdown');
    else if (ev.type === 'drop') sfx('drop');
    else if (ev.type === 'finish') {
      settleResult = settleSortie(flight, career);
      mode = 'debrief';
      if (ev.success) sfx('fanfare');
    }
  }
  flight.events.length = 0;
  if (flight.photoFlash > 0.85) sfx('shutter');
}

function readInput(dt) {
  const input = { pitch: 0, roll: 0, throttleDelta: 0, brake: false, actionPressed: actionQueued };
  actionQueued = false;
  if (keys.has('arrowup') || keys.has('w')) input.pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) input.pitch -= 1;
  if (keys.has('arrowleft') || keys.has('a')) input.roll -= 1;
  if (keys.has('arrowright') || keys.has('d')) input.roll += 1;
  if (keys.has('shift') || keys.has('pageup') || keys.has('=')) input.throttleDelta += 1;
  if (keys.has('control') || keys.has('pagedown') || keys.has('-')) input.throttleDelta -= 1;
  if (keys.has('b') || keys.has(' ')) input.brake = keys.has('b');
  if (mouseSteer) {
    input.roll = clamp(mouseSteer.dx / 130, -1, 1);
    input.pitch = clamp(-mouseSteer.dy / 130, -1, 1);
  }
  return input;
}

let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;
  buttons = [];
  if (hintEl) hintEl.style.display = mode === 'hangar' ? '' : 'none';

  if (mode === 'hangar') {
    // Slow scenic orbit behind the menus: the archipelago at aurora dusk.
    backdrop.time += dt;
    backdrop.heading += dt * 0.045;
    backdrop.roll = 0.32;
    backdrop.x += Math.sin(backdrop.heading) * backdrop.speed * dt;
    backdrop.z += Math.cos(backdrop.heading) * backdrop.speed * dt;
    backdrop.y = 620 + Math.sin(backdrop.time * 0.24) * 46;
    renderScene(ctx, W, H, backdrop, 0.84);
    buttons = drawHangar(ctx, W, H, ui, career);
    updateAudio(backdrop, false);
  } else {
    const f = flight;
    if (mode === 'flying' && !f.paused && !shotFrozen) {
      stepFlight(f, readInput(dt), dt);
      handleFlightEvents();
      if (f.airborne && f.speed < f.stats.stall) {
        stallBeepTimer -= dt;
        if (stallBeepTimer <= 0) { sfx('stall'); stallBeepTimer = 0.85; }
      }
    }
    renderScene(ctx, W, H, f, f.sortie.timeOfDay);
    drawHud(ctx, W, H, f);
    drawPanel(ctx, W, H, f);
    if (f.paused && mode === 'flying') drawPause(f);
    if (mode === 'debrief' && settleResult) {
      buttons = drawDebrief(ctx, W, H, f, settleResult, career);
    }
    updateAudio(f, mode === 'flying' && !f.paused);
  }
  requestAnimationFrame(frame);
}

function drawPause(f) {
  ctx.fillStyle = 'rgba(4,9,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, H / 2 - 30);
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#b9d6ee';
  ctx.fillText('P resume · C camera · G gear · F action · M mute · Esc hangar', W / 2, H / 2 + 14);
  ctx.fillText(f.sortie.name + ' — ' + f.plane.name, W / 2, H / 2 + 50);
}

// --- Input wiring ----------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  initAudio();
  if (e.repeat) { keys.add(key); return; }
  keys.add(key);
  if (mode === 'flying') {
    if (key === 'f') actionQueued = true;
    if (key === 'g') { flight.gearDown = !flight.gearDown; sfx('click'); }
    if (key === 'c') { flight.camera = flight.camera === 'chase' ? 'cockpit' : 'chase'; sfx('click'); }
    if (key === 'p') flight.paused = !flight.paused;
    if (key === 'm') toggleMute();
    if (key === 'escape') { mode = 'hangar'; flight = null; }
  } else if (mode === 'hangar') {
    if (key === 'enter') startSortie(ui.selSortie, ui.selPlane);
    if (key === '1') ui.tab = 'sorties';
    if (key === '2') ui.tab = 'aircraft';
    if (key === '3') ui.tab = 'upgrades';
    if (key === '4') ui.tab = 'career';
  } else if (mode === 'debrief') {
    if (key === 'enter' || key === 'escape') mode = 'hangar';
    if (key === 'r') startSortie(ui.selSortie, ui.selPlane);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * W / rect.width,
    y: (e.clientY - rect.top) * H / rect.height,
  };
}
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const pos = canvasPos(e);
  const hit = buttons.find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (hit) { handleButton(hit.id); return; }
  if (mode === 'flying') mouseSteer = { startX: pos.x, startY: pos.y, dx: 0, dy: 0 };
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouseSteer) return;
  const pos = canvasPos(e);
  mouseSteer.dx = pos.x - mouseSteer.startX;
  mouseSteer.dy = pos.y - mouseSteer.startY;
});
window.addEventListener('pointerup', () => { mouseSteer = null; });

function handleButton(id) {
  sfx('click');
  if (id.startsWith('tab:')) ui.tab = id.slice(4);
  else if (id.startsWith('sortie:')) ui.selSortie = Number(id.slice(7));
  else if (id.startsWith('plane:')) {
    const idx = Number(id.slice(6));
    const plane = PLANES[idx];
    if (career.ownedPlanes.includes(plane.id)) ui.selPlane = idx;
    else if (levelOf(career) >= plane.unlockLevel && career.credits >= plane.price) {
      career.credits -= plane.price;
      career.ownedPlanes.push(plane.id);
      ui.selPlane = idx;
      saveCareer(career);
      sfx('buy');
    } else sfx('deny');
  } else if (id.startsWith('upgrade:')) {
    const up = UPGRADES.find((u) => u.id === id.slice(8));
    if (up && !career.upgrades.includes(up.id) && career.credits >= up.price) {
      career.credits -= up.price;
      career.upgrades.push(up.id);
      saveCareer(career);
      sfx('buy');
    } else if (up && !career.upgrades.includes(up.id)) sfx('deny');
  } else if (id === 'fly') {
    if (career.ownedPlanes.includes(PLANES[ui.selPlane].id)) startSortie(ui.selSortie, ui.selPlane);
    else sfx('deny');
  } else if (id === 'again') startSortie(ui.selSortie, ui.selPlane);
  else if (id === 'hangar') mode = 'hangar';
}

// --- Screenshot presets ----------------------------------------------------
// ?shot=cover|cockpit|hangar|landing places the game in a named scene with
// a seasoned career, so screenshots show the game at its most complete.
// Physics is frozen in shot mode; rendering is the real game code.
function applyShotPreset(name) {
  career = {
    credits: 3850, xp: 640, sortiesFlown: 23, sortiesDone: 19, landings: 21,
    ownedPlanes: PLANES.map((p) => p.id),
    upgrades: ['engine1', 'wing1', 'tank', 'glass', 'lights', 'prop'],
    completed: { 'first-light': 3, 'harbour-run': 2, 'gate-dash': 4, 'mayday': 2, 'night-mail': 3 },
    bestTimes: { 'gate-dash': 104, 'first-light': 121 },
    achievements: ['first', 'greased', 'nightowl', 'rich', 'fleet'],
    totalFlightTime: 4180, ringsThreaded: 87,
  };
  backdrop = makeBackdrop();

  if (name === 'hangar') {
    mode = 'hangar';
    ui.tab = 'sorties';
    ui.selSortie = 2; ui.selPlane = 2;
    backdrop.time = 42;
    return;
  }
  const presets = {
    // Aurora dusk, Falcon threading a glowing gate over the coast.
    cover: () => {
      const f = newFlight(SORTIES[7], PLANES[2], career); // Night Mail
      f.objectiveIndex = 1; // the aurora gate, high over the island spine
      f.x = 300; f.y = 822; f.z = 520;
      f.heading = Math.atan2(700 - f.x, 900 - f.z);
      f.pitch = -0.04; f.roll = 0.2; f.speed = 88; f.throttle = 0.8;
      f.airborne = true; f.gearDown = false; f.time = 96; f.score = 380;
      f.message = 'City gate threaded  +40'; f.messageTimer = 3;
      return f;
    },
    // Rainy cockpit, instruments lit, search gate ahead over grey sea.
    cockpit: () => {
      const f = newFlight(SORTIES[3], PLANES[1], career);
      f.x = 10; f.y = 405; f.z = -2560;
      f.heading = Math.atan2(600 - f.x, -1900 - f.z);
      f.pitch = -0.02; f.roll = -0.18; f.speed = 54; f.throttle = 0.66;
      f.airborne = true; f.gearDown = false; f.time = 63; f.score = 100;
      f.camera = 'cockpit';
      return f;
    },
    // Dusk final approach: runway lights, city glow, gear down.
    landing: () => {
      const f = newFlight(SORTIES[7], PLANES[0], career);
      const rw = WORLD.runway;
      f.objectiveIndex = f.sortie.objectives.length - 1;
      f.x = rw.x - Math.sin(rw.heading) * 680 + Math.cos(rw.heading) * 330;
      f.z = rw.z - Math.cos(rw.heading) * 680 - Math.sin(rw.heading) * 330;
      f.y = rw.elev + 112;
      f.heading = Math.atan2(rw.x + Math.sin(rw.heading) * 520 - f.x,
                             rw.z + Math.cos(rw.heading) * 520 - f.z);
      f.pitch = -0.06; f.roll = 0.1; f.speed = 34; f.throttle = 0.34;
      f.airborne = true; f.gearDown = true; f.time = 168; f.score = 620;
      f.message = 'Home gate threaded  +40'; f.messageTimer = 3;
      return f;
    },
  };
  if (presets[name]) {
    flight = presets[name]();
    shotFrozen = true; // frozen for the camera; the scene is the real render
    mode = 'flying';
  }
}
if (shot) applyShotPreset(shot);

requestAnimationFrame(frame);
