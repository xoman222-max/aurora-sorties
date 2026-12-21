// Aurora Sorties v2 — screens.js
// Menu, sortie board, hangar and briefing. The scale of the game is on
// these screens in plain sight: the 252-sortie pool by kind, all 8
// aircraft, the 48-part swap grid and the 24 faults and weather events.

import { AIRCRAFT, PARTS, PART_SLOTS, FAULTS, WEATHER_EVENTS, MISSION_KINDS, RANKS } from './catalog.js';
import { SORTIE_POOL, sortiesOfKind } from './generator.js';
import { drawStatsBar } from './instruments.js';

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(8,15,30,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,180,230,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  if (title) {
    ctx.fillStyle = '#ffd94f';
    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 18, y + 26);
  }
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function rankName(xp, rankXp) {
  let i = 0;
  rankXp.forEach((need, idx) => { if (xp >= need) i = idx; });
  return RANKS[i];
}

export function drawMenu(ctx, W, H, career, rankXp, t) {
  drawStatsBar(ctx, W, 0);
  text(ctx, 'AURORA SORTIES', W / 2, 108, 72, '#ffffff', 'center', 800);
  text(ctx, 'A coastal flight career under the northern lights', W / 2, 156, 25, '#bfe0f5', 'center');
  text(ctx,
    `${SORTIE_POOL.length} seeded sorties · ${MISSION_KINDS.length} mission kinds · ${AIRCRAFT.length} aircraft · ` +
    `${PARTS.length} part swaps · ${FAULTS.length} faults + ${WEATHER_EVENTS.length} weather events`,
    W / 2, 196, 22, '#ffd94f', 'center', 700);

  panel(ctx, 70, 238, 520, 330, 'MISSION KINDS — PICK YOUR WORK');
  MISSION_KINDS.forEach((kind, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 96 + col * 262;
    const y = 292 + row * 38;
    const done = career.kindsDone.has(kind.id);
    text(ctx, `${done ? '✓' : '·'} ${kind.name}`, x, y, 19, done ? '#7dff9a' : '#eaf5ff');
    text(ctx, `×${sortiesOfKind(kind.id).length}`, x + 232, y, 17, '#8fb6d4', 'right');
  });

  panel(ctx, 630, 238, 580, 330, 'YOUR CAREER');
  const lines = [
    [`Pilot rank`, rankName(career.xp, rankXp)],
    [`Credits`, `${career.credits} cr`],
    [`Experience`, `${career.xp} XP`],
    [`Sorties completed`, `${career.completed} / ${SORTIE_POOL.length}`],
    [`Aircraft owned`, `${career.ownedAircraft.size} / ${AIRCRAFT.length}`],
    [`Parts owned`, `${career.ownedParts.size} / ${PARTS.length}`],
    [`Achievements`, `${career.achievements.size} / 12`],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, 662, 296 + i * 38, 21, '#8fb6d4');
    text(ctx, v, 1178, 296 + i * 38, 21, '#ffffff', 'right', 700);
  });

  const blink = Math.sin(t * 2.6) > -0.35;
  if (blink) text(ctx, 'ENTER — sortie board      H — hangar      ←/→ — aircraft', W / 2, 622, 26, '#ffffff', 'center', 800);
  text(ctx, 'Arrows/WASD fly · Shift/Ctrl throttle · F action · G gear · B brake · C camera · P pause · M mute',
    W / 2, 664, 19, '#9fd8ff', 'center');
}

export function drawBoard(ctx, W, H, career, kindIndex, selected) {
  drawStatsBar(ctx, W, 0);
  const kind = MISSION_KINDS[kindIndex];
  text(ctx, `SORTIE BOARD — ${SORTIE_POOL.length} SEEDED SORTIES`, W / 2, 70, 34, '#ffffff', 'center', 800);
  text(ctx, `←/→ mission kind (${kindIndex + 1}/${MISSION_KINDS.length}) · ↑/↓ variant · ENTER brief · ESC menu`,
    W / 2, 106, 20, '#9fd8ff', 'center');
  panel(ctx, 60, 132, 470, 520, `${kind.name.toUpperCase()} — 18 VARIANTS`);
  text(ctx, kind.brief, 82, 182, 18, '#bfe0f5');
  sortiesOfKind(kind.id).forEach((s, i) => {
    const y = 218 + i * 24;
    if (i === selected) {
      ctx.fillStyle = 'rgba(255,217,79,0.2)';
      ctx.fillRect(76, y - 11, 438, 22);
    }
    const done = career.bestTimes[s.id];
    text(ctx, `${s.code}  ${s.time} · ${s.weather}`, 88, y, 17, i === selected ? '#ffd94f' : '#eaf5ff', 'left', i === selected ? 800 : 600);
    text(ctx, done ? `✓ ${Math.floor(done / 60)}:${String(done % 60).padStart(2, '0')}` : `${s.pay} cr`, 500, y, 17, done ? '#7dff9a' : '#8fb6d4', 'right');
  });
  const s = sortiesOfKind(kind.id)[selected];
  panel(ctx, 560, 132, 660, 520, `BRIEFING — ${s.code}`);
  const rows = [
    ['Mission', `${kind.name} #${s.variant} of 18`],
    ['Route', `${s.legs} objective legs + landing · ${s.routeKm} km`],
    ['Stops', s.route.map((l) => l.place).join(' → ')],
    ['Time / weather', `${s.time} · ${s.weather} · wind ${s.wind}`],
    ['Weather event due', s.weatherEvent.name],
    ['Fault risk', `${Math.round(s.faultRisk * 100)}% (parts can lower it)`],
    ['Par time', `${Math.floor(s.parSeconds / 60)}:${String(s.parSeconds % 60).padStart(2, '0')}`],
    ['Pay / XP', `${s.pay} credits · ${s.xp} XP`],
    ['Objective', kind.brief],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 592, 196 + i * 44, 20, '#8fb6d4');
    const wrapped = v.length > 44 ? `${v.slice(0, 44)}…` : v;
    text(ctx, wrapped, 1188, 196 + i * 44, 20, '#ffffff', 'right', 700);
  });
  text(ctx, 'ENTER — take off', 890, 612, 26, '#7dff9a', 'center', 800);
}

export function drawHangar(ctx, W, H, career, aircraftIndex, slotIndex, partIndex, fitted) {
  drawStatsBar(ctx, W, 0);
  text(ctx, `HANGAR — ${AIRCRAFT.length} AIRCRAFT · ${PARTS.length} PART SWAPS · ${FAULTS.length + WEATHER_EVENTS.length} EVENTS`,
    W / 2, 66, 32, '#ffffff', 'center', 800);
  text(ctx, `Credits ${career.credits} cr · ←/→ aircraft · ↑/↓ slot · ,/. part · ENTER buy/fit · ESC menu`,
    W / 2, 100, 19, '#9fd8ff', 'center');

  // All eight aircraft, one card each.
  AIRCRAFT.forEach((a, i) => {
    const x = 36 + i * 154;
    const selected = i === aircraftIndex;
    ctx.fillStyle = selected ? 'rgba(255,217,79,0.18)' : 'rgba(8,15,30,0.85)';
    ctx.fillRect(x, 122, 144, 128);
    ctx.strokeStyle = selected ? '#ffd94f' : 'rgba(120,180,230,0.4)';
    ctx.lineWidth = selected ? 3 : 1.6;
    ctx.strokeRect(x, 122, 144, 128);
    // Mini plane silhouette in its paint.
    ctx.save();
    ctx.translate(x + 72, 168);
    ctx.fillStyle = a.paint;
    ctx.beginPath();
    ctx.moveTo(-56, 12); ctx.lineTo(0, -4); ctx.lineTo(56, 12); ctx.lineTo(40, 20); ctx.lineTo(0, 10); ctx.lineTo(-40, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = a.accent;
    ctx.beginPath();
    ctx.ellipse(0, 8, 11, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const short = a.name.split(' ').slice(0, 2).join(' ');
    text(ctx, short, x + 72, 208, 16, '#ffffff', 'center', 700);
    const owned = career.ownedAircraft.has(a.id);
    text(ctx, owned ? `${a.top} kt · owned` : `${a.top} kt · ${a.price} cr`, x + 72, 230, 15, owned ? '#7dff9a' : '#ffb52e', 'center');
  });

  // The 48-part grid: six slots, eight options each.
  panel(ctx, 36, 266, 800, 356, `PART SWAPS — ${PART_SLOTS.length} SLOTS × 8 = ${PARTS.length}`);
  PART_SLOTS.forEach((slot, si) => {
    const y = 326 + si * 48;
    text(ctx, slot, 58, y, 18, si === slotIndex ? '#ffd94f' : '#8fb6d4', 'left', 700);
    PARTS.filter((p) => p.slot === slot).forEach((p, pi) => {
      const x = 196 + pi * 78;
      const isFitted = fitted[si] === p.name;
      const isCursor = si === slotIndex && pi === partIndex;
      const owned = career.ownedParts.has(p.name);
      ctx.fillStyle = isFitted ? 'rgba(125,255,154,0.25)' : owned ? 'rgba(90,150,210,0.28)' : 'rgba(40,52,72,0.6)';
      ctx.fillRect(x, y - 17, 70, 34);
      ctx.strokeStyle = isCursor ? '#ffd94f' : 'rgba(140,180,220,0.35)';
      ctx.lineWidth = isCursor ? 3 : 1.2;
      ctx.strokeRect(x, y - 17, 70, 34);
      text(ctx, isFitted ? 'FITTED' : owned ? 'OWNED' : `${p.cost}`, x + 35, y, 13,
        isFitted ? '#7dff9a' : owned ? '#bfe0f5' : '#ffb52e', 'center', 700);
    });
  });
  const cursorPart = PARTS.filter((p) => p.slot === PART_SLOTS[slotIndex])[partIndex];
  text(ctx, `${cursorPart.name} — ${cursorPart.blurb}`, 436, 604, 19, '#ffffff', 'center', 700);

  // Faults and weather events the pilot must be ready for.
  panel(ctx, 856, 266, 388, 356, `${FAULTS.length} FAULTS + ${WEATHER_EVENTS.length} WEATHER`);
  FAULTS.forEach((fault, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    text(ctx, `⚠ ${fault.name}`, 876 + col * 192, 318 + row * 24, 14.5, '#ffb0a3');
  });
  WEATHER_EVENTS.forEach((ev, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    text(ctx, `☁ ${ev.name}`, 876 + col * 192, 512 + row * 23, 14.5, '#9fd8ff');
  });
  text(ctx, 'Faults change how she flies. Parts fight back.', 1050, 608, 15, '#bfe0f5', 'center');
}

export function drawResult(ctx, W, H, flight, career, newAchievements) {
  drawStatsBar(ctx, W, 0);
  const ok = flight.success;
  text(ctx, ok ? 'SORTIE COMPLETE' : 'SORTIE LOST', W / 2, 150, 58, ok ? '#7dff9a' : '#ff8a7a', 'center', 800);
  text(ctx, flight.failReason, W / 2, 204, 25, '#eaf5ff', 'center');
  panel(ctx, 390, 248, 500, 300, `${flight.sortie.code} — ${flight.sortie.kind.name}`);
  const rows = ok ? [
    ['Pay + bonuses', `${flight.score} credits`],
    ['XP earned', `${flight.sortie.xp} XP`],
    ['Time', `${Math.floor(flight.elapsed / 60)}:${String(Math.floor(flight.elapsed % 60)).padStart(2, '0')} (par ${Math.floor(flight.sortie.parSeconds / 60)}:${String(flight.sortie.parSeconds % 60).padStart(2, '0')})`],
    ['Hull remaining', `${Math.round(flight.hull)}`],
    ['Fault survived', flight.fault ? flight.fault.name : 'none'],
    ['Career', `${career.credits} cr · ${career.completed}/${SORTIE_POOL.length} sorties`],
  ] : [
    ['Legs completed', `${flight.legIndex} / ${flight.sortie.route.length}`],
    ['Fault', flight.fault ? flight.fault.name : 'none'],
    ['Weather', flight.weatherEvent ? flight.weatherEvent.name : flight.sortie.weather],
    ['Career', `${career.credits} cr · ${career.completed}/${SORTIE_POOL.length} sorties`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 424, 312 + i * 40, 21, '#8fb6d4');
    text(ctx, v, 856, 312 + i * 40, 21, '#ffffff', 'right', 700);
  });
  if (newAchievements.length) {
    text(ctx, `🏆 ${newAchievements.map((a) => a.name).join(' · ')}`, W / 2, 586, 23, '#ffd94f', 'center', 800);
  }
  text(ctx, 'ENTER — sortie board      ESC — menu', W / 2, 640, 25, '#ffffff', 'center', 800);
}
