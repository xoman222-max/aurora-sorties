// Aurora Sorties — hangar, career and debrief screens.
// Drawn over a live render of the archipelago at dusk, so the menu itself
// shows the world you are about to fly. Each draw returns its clickable
// buttons; main.js owns the state and the click handling.

import { PLANES, SORTIES, UPGRADES, WEATHERS, ACHIEVEMENTS } from './data.js';
import { levelOf, rankOf, xpForNextLevel, formatTime, clamp } from './flight.js';
import { roundRect } from './render.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const INK = '#eaf4ff', DIM = '#a9c6de', ACCENT = '#39e6c3', GOLD = '#ffd97a';

function panel(ctx, x, y, w, h, fill = 'rgba(7,16,34,0.88)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.35)';
  ctx.lineWidth = 1.5; ctx.stroke();
}
function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const active = !!opts.active;
  ctx.fillStyle = active ? 'rgba(57,230,195,0.9)' : opts.primary ? 'rgba(255,180,58,0.95)' : 'rgba(24,44,74,0.92)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = active || opts.primary ? 'rgba(255,255,255,0.65)' : 'rgba(130,190,240,0.45)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = active || opts.primary ? '#07231c' : INK;
  ctx.font = '800 ' + (opts.font || 19) + 'px ' + FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  buttons.push({ id, x, y, w, h });
}
function text(ctx, str, x, y, size, color = INK, weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
function statBar(ctx, x, y, w, label, frac) {
  text(ctx, label, x, y + 4, 13, DIM, 700);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 74, y - 6, w, 10, 5); ctx.fill();
  ctx.fillStyle = ACCENT;
  roundRect(ctx, x + 74, y - 6, w * clamp(frac, 0, 1), 10, 5); ctx.fill();
}

export function drawHangar(ctx, W, H, ui, career) {
  const buttons = [];
  ctx.fillStyle = 'rgba(4,9,22,0.42)';
  ctx.fillRect(0, 0, W, H);

  // Title block
  text(ctx, 'AURORA SORTIES', 44, 66, 46, '#ffffff', 900);
  text(ctx, 'Ten sorties over one archipelago — gates, rescues, fires, night mail.', 46, 96, 18, DIM, 600);
  // Career chip, top-right
  panel(ctx, W - 372, 26, 328, 78);
  text(ctx, rankOf(career) + '  ·  Lv ' + levelOf(career), W - 348, 58, 21, GOLD, 800);
  text(ctx, '⬢ ' + career.credits + ' credits    XP ' + career.xp +
       '    Sorties ' + career.sortiesDone + '/' + career.sortiesFlown, W - 348, 86, 16, INK, 700);

  const tabs = [['sorties', '✈ SORTIES (10)'], ['aircraft', '🛩 AIRCRAFT (4)'],
                ['upgrades', '🔧 UPGRADES (12)'], ['career', '🏅 CAREER']];
  tabs.forEach(([id, label], i) => {
    button(ctx, buttons, 'tab:' + id, 44 + i * 252, 116, 238, 46, label,
           { active: ui.tab === id, font: 18 });
  });

  panel(ctx, 44, 176, W - 88, H - 176 - 96);
  if (ui.tab === 'sorties') drawSorties(ctx, W, ui, career, buttons);
  else if (ui.tab === 'aircraft') drawAircraft(ctx, W, ui, career, buttons);
  else if (ui.tab === 'upgrades') drawUpgrades(ctx, W, ui, career, buttons);
  else drawCareer(ctx, W, H, career);

  const sortie = SORTIES[ui.selSortie];
  const plane = PLANES[ui.selPlane];
  const canFly = career.ownedPlanes.includes(plane.id);
  text(ctx, 'Selected: ' + sortie.name + '  ·  ' + plane.name + '  ·  weather ' +
       WEATHERS[sortie.weather].name, 46, H - 52, 18, INK, 700);
  text(ctx, 'Arrows/WASD fly · Shift/Ctrl throttle · G gear · B brake · F action · C camera',
       46, H - 24, 15, DIM, 600);
  button(ctx, buttons, 'fly', W - 316, H - 84, 272, 62,
         canFly ? '▶  FLY THIS SORTIE' : 'BUY THE AIRCRAFT FIRST',
         { primary: canFly, font: 21 });
  return buttons;
}

function drawSorties(ctx, W, ui, career, buttons) {
  const x0 = 68, y0 = 196, cardW = (W - 136 - 16) / 2, cardH = 72;
  SORTIES.forEach((s, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = x0 + col * (cardW + 16), y = y0 + row * (cardH + 9);
    const sel = ui.selSortie === i;
    ctx.fillStyle = sel ? 'rgba(57,230,195,0.20)' : 'rgba(20,38,66,0.85)';
    roundRect(ctx, x, y, cardW, cardH, 11); ctx.fill();
    ctx.strokeStyle = sel ? ACCENT : 'rgba(130,190,240,0.35)';
    ctx.lineWidth = sel ? 2.6 : 1.3; ctx.stroke();
    const done = career.completed[s.id] || 0;
    text(ctx, s.name, x + 16, y + 28, 20, '#ffffff', 800);
    text(ctx, (done ? '✓×' + done + '  ' : '') + s.kind + ' · ' + WEATHERS[s.weather].name +
         ' · par ' + formatTime(s.par) + ' · ⬢' + s.reward +
         (career.bestTimes[s.id] ? ' · best ' + formatTime(career.bestTimes[s.id]) : ''),
         x + 16, y + 54, 15, sel ? '#c9fff2' : DIM, 700);
    buttons.push({ id: 'sortie:' + i, x, y, w: cardW, h: cardH });
  });
  const s = SORTIES[ui.selSortie];
  text(ctx, '“' + s.brief + '”   Objectives: ' + s.objectives.map((o) => o.kind).join(' → '),
       68, y0 + 5 * (cardH + 9) + 26, 17, GOLD, 700);
}

function drawAircraft(ctx, W, ui, career, buttons) {
  const x0 = 68, y0 = 200, cardW = (W - 136 - 36) / 4, cardH = 356;
  PLANES.forEach((p, i) => {
    const x = x0 + i * (cardW + 12);
    const owned = career.ownedPlanes.includes(p.id);
    const sel = ui.selPlane === i;
    ctx.fillStyle = sel ? 'rgba(57,230,195,0.18)' : 'rgba(20,38,66,0.85)';
    roundRect(ctx, x, y0, cardW, cardH, 12); ctx.fill();
    ctx.strokeStyle = sel ? ACCENT : 'rgba(130,190,240,0.35)';
    ctx.lineWidth = sel ? 2.6 : 1.3; ctx.stroke();
    drawPlanePortrait(ctx, x + cardW / 2, y0 + 74, p);
    text(ctx, p.name, x + cardW / 2, y0 + 140, 19, '#ffffff', 800, 'center');
    text(ctx, p.role, x + cardW / 2, y0 + 164, 15, GOLD, 700, 'center');
    wrapText(ctx, p.blurb, x + 16, y0 + 190, cardW - 32, 15, DIM);
    statBar(ctx, x + 16, y0 + 248, cardW - 112, 'SPEED', p.topSpeed / 125);
    statBar(ctx, x + 16, y0 + 272, cardW - 112, 'TURN', p.turn / 1.35);
    statBar(ctx, x + 16, y0 + 296, cardW - 112, 'CLIMB', p.climb / 22);
    statBar(ctx, x + 16, y0 + 320, cardW - 112, 'HULL', p.hull / 200);
    const label = owned ? (sel ? '✓ SELECTED' : 'SELECT') :
      (levelOf(career) >= p.unlockLevel ? 'BUY ⬢' + p.price : 'Lv ' + p.unlockLevel + ' · ⬢' + p.price);
    button(ctx, buttons, 'plane:' + i, x + 16, y0 + cardH - 52, cardW - 32, 40, label,
           { active: sel && owned, font: 16 });
  });
}

// Side-profile portrait of each aircraft in its own paint.
function drawPlanePortrait(ctx, cx, cy, p) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = p.paint;
  ctx.beginPath();
  ctx.moveTo(-92, 12);
  ctx.quadraticCurveTo(-96, -8, -62, -14);
  ctx.lineTo(38, -16);
  ctx.quadraticCurveTo(88, -12, 96, 2);
  ctx.quadraticCurveTo(88, 14, 40, 16);
  ctx.lineTo(-58, 16);
  ctx.quadraticCurveTo(-88, 16, -92, 12);
  ctx.fill();
  ctx.fillStyle = p.paint2;
  ctx.beginPath(); // tail fin
  ctx.moveTo(-92, -10); ctx.lineTo(-104, -44); ctx.lineTo(-78, -42); ctx.lineTo(-66, -14);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); // wing
  ctx.moveTo(-6, 10); ctx.lineTo(26, 10); ctx.lineTo(48, 40); ctx.lineTo(12, 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = p.canopy;
  ctx.beginPath();
  ctx.ellipse(26, -17, 26, 10, -0.08, 0, 6.29); ctx.fill();
  if (p.id === 'heron') { // floats
    ctx.fillStyle = p.paint2;
    roundRect(ctx, -46, 34, 118, 11, 5); ctx.fill();
  } else if (p.id === 'falcon') {
    ctx.fillStyle = 'rgba(140,230,255,0.85)';
    ctx.beginPath(); ctx.arc(-96, 2, 8, 0, 6.29); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(230,240,250,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(98, -30); ctx.lineTo(98, 34); ctx.stroke();
  }
  ctx.restore();
}

function drawUpgrades(ctx, W, ui, career, buttons) {
  const x0 = 68, y0 = 196, cardW = (W - 136 - 24) / 3, cardH = 86;
  UPGRADES.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = x0 + col * (cardW + 12), y = y0 + row * (cardH + 10);
    const owned = career.upgrades.includes(u.id);
    const afford = career.credits >= u.price;
    ctx.fillStyle = owned ? 'rgba(57,230,195,0.16)' : 'rgba(20,38,66,0.85)';
    roundRect(ctx, x, y, cardW, cardH, 11); ctx.fill();
    ctx.strokeStyle = owned ? ACCENT : 'rgba(130,190,240,0.35)';
    ctx.lineWidth = owned ? 2.2 : 1.3; ctx.stroke();
    text(ctx, u.cat.toUpperCase(), x + 14, y + 24, 13, GOLD, 800);
    text(ctx, u.name, x + 14, y + 48, 19, '#ffffff', 800);
    text(ctx, u.desc, x + 14, y + 72, 14, DIM, 600);
    const label = owned ? '✓ FITTED' : '⬢ ' + u.price;
    button(ctx, buttons, 'upgrade:' + u.id, x + cardW - 118, y + 14, 104, 38, label,
           { active: owned, primary: !owned && afford, font: 16 });
  });
  text(ctx, 'Upgrades apply to every aircraft you fly and change real flight numbers.',
       68, y0 + 4 * (cardH + 10) + 28, 16, DIM, 600);
}

function drawCareer(ctx, W, H, career) {
  const x = 84, y = 226;
  text(ctx, rankOf(career), x, y + 16, 38, '#ffffff', 900);
  const next = xpForNextLevel(career);
  const lvl = levelOf(career);
  const curBase = (lvl - 1) * (lvl - 1) * 90;
  const frac = next ? (career.xp - curBase) / (next - curBase) : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 34, 520, 16, 8); ctx.fill();
  ctx.fillStyle = ACCENT;
  roundRect(ctx, x, y + 34, 520 * clamp(frac, 0, 1), 16, 8); ctx.fill();
  text(ctx, next ? 'XP ' + career.xp + ' / ' + next + ' to next rank' : 'Top rank reached',
       x, y + 76, 16, DIM, 700);
  const stats = [
    ['Credits', '⬢ ' + career.credits],
    ['Sorties completed', career.sortiesDone + ' of ' + career.sortiesFlown + ' flown'],
    ['Landings', String(career.landings)],
    ['Flight time', formatTime(career.totalFlightTime)],
    ['Aircraft owned', career.ownedPlanes.length + ' / ' + PLANES.length],
    ['Upgrades fitted', career.upgrades.length + ' / ' + UPGRADES.length],
    ['Sortie types cleared', Object.keys(career.completed).length + ' / ' + SORTIES.length],
  ];
  stats.forEach(([k, v], i) => {
    text(ctx, k, x, y + 122 + i * 34, 18, DIM, 700);
    text(ctx, v, x + 300, y + 122 + i * 34, 18, INK, 800);
  });
  text(ctx, 'ACHIEVEMENTS', W / 2 + 60, y + 16, 20, GOLD, 800);
  ACHIEVEMENTS.forEach((a, i) => {
    const ay = y + 52 + i * 42;
    const got = career.achievements.includes(a.id);
    text(ctx, (got ? '🏅 ' : '○ ') + a.name, W / 2 + 60, ay, 18, got ? '#ffffff' : DIM, 800);
    text(ctx, a.desc, W / 2 + 60, ay + 20, 14, DIM, 600);
  });
}

export function drawDebrief(ctx, W, H, f, result, career) {
  const buttons = [];
  ctx.fillStyle = 'rgba(4,9,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 640, h = 470, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 'rgba(7,16,34,0.94)');
  const title = f.success ? 'SORTIE COMPLETE' : 'SORTIE LOST';
  text(ctx, title, W / 2, y + 64, 40, f.success ? ACCENT : '#ff7a6e', 900, 'center');
  text(ctx, f.sortie.name + ' · ' + f.plane.name, W / 2, y + 98, 19, DIM, 700, 'center');
  const rows = [
    ['Time', formatTime(f.time) + '  (par ' + formatTime(f.sortie.par) + (result.underPar ? ' — under par!)' : ')')],
    ['Score', String(f.score)],
    ['Objectives', f.objectiveIndex + ' / ' + f.sortie.objectives.length],
    ['Max altitude', Math.round(f.maxAltitude) + ' m'],
    ['Distance flown', (f.distanceFlown / 1000).toFixed(1) + ' km'],
    ['Hull remaining', Math.round(f.hull / f.stats.hull * 100) + '%'],
    ['Credits earned', '⬢ ' + result.credits],
    ['XP earned', '+' + result.xp + '   (' + rankOf(career) + ')'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 70, y + 146 + i * 34, 19, DIM, 700);
    text(ctx, v, x + w - 70, y + 146 + i * 34, 19, INK, 800, 'right');
  });
  if (result.newAchievements.length) {
    const names = result.newAchievements
      .map((id) => (ACHIEVEMENTS.find((a) => a.id === id) || {}).name).join(', ');
    text(ctx, '🏅 New achievement: ' + names, W / 2, y + h - 86, 18, GOLD, 800, 'center');
  }
  button(ctx, buttons, 'again', x + 70, y + h - 66, 230, 48, '↻ FLY AGAIN', { font: 18 });
  button(ctx, buttons, 'hangar', x + w - 300, y + h - 66, 230, 48, 'HANGAR', { primary: true, font: 18 });
  return buttons;
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = '600 ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, ly);
      line = word; ly += size + 5;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}
