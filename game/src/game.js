// game.js — Chrono Atlas: a time-repair spot-the-difference game.
// Twelve places, each painted in two eras (THEN on the left, NOW on the
// right). Every difference you find fires a repair ripple and stamps the
// collection atlas: 12 scenes x 10 differences = 120 stamps, three modes
// (Story Atlas, Lightning 90, Master), stars, combos, hints, a magnifier
// and 18 achievements. Static files only, offline, zero network requests.

import { THEMES, MODES, DIFFS_PER_SCENE, TOTAL_DIFFS } from './themes.js';
import { generateDiffs, paintScene } from './paint.js';
import { ACHIEVEMENTS, loadSave, storeSave, grant, freshSave } from './state.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { INK, DIM, GOLD, panel, roundRect, text, button, starsRow, drawStar, drawStamp, progressBar } from './ui.js';
import { clamp, formatTime, makeRng } from './rng.js';

const W = 1280;
const H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const PANEL_L = { x: 16, y: 78, w: 462, h: 528 };
const PANEL_R = { x: 492, y: 78, w: 462, h: 528 };
const SIDE = { x: 970, y: 78, w: 294, h: 528 };

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

let save = loadSave();
if (SHOT) save = demoSave();
setMuted(save.muted);

function demoSave() {
  // A mid-journey player, used only for ?shot= screenshot states.
  const s = freshSave();
  s.stars = [3, 2, 3, 2, 1, 2, 0, 0, 0, 0, 0, 0];
  s.unlocked = 7;
  s.scenesWon = 6;
  s.lifetimeScore = 18450;
  s.best = { story: 3260, lightning: 2140, master: 0 };
  s.achievements = ACHIEVEMENTS.slice(0, 9).map((a) => a.id);
  for (let scene = 0; scene < 5; scene++) {
    const theme = THEMES[scene];
    const n = scene < 4 ? 10 : 7;
    for (let i = 0; i < n; i++) s.stamps.push(`${theme.id}-${i}`);
  }
  return s;
}

const G = {
  screen: 'map', // map | play | atlas | achievements
  overlay: null, // null | help | pause | win | lose | lightning-end
  mode: MODES[0],
  scene: 0,
  diffs: [],
  found: 0,
  score: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  timeLeft: 240,
  timeTotal: 240,
  elapsed: 0,
  lightningFinds: 0,
  lightningScenes: 0,
  hintId: null,
  hintUntil: 0,
  magnifier: false,
  mouse: { x: -100, y: -100 },
  ripples: [],
  floaters: [],
  flyStamps: [],
  shakeUntil: 0,
  toast: null,
  lastTickSecond: -1,
  winStars: 0,
  panels: { then: null, now: null },
  thumbs: new Map(),
  buttons: [],
};

function theme() { return THEMES[G.scene]; }
function remaining() { return DIFFS_PER_SCENE - G.found; }

function toast(title, sub) {
  G.toast = { title, sub, until: performance.now() + 3400 };
}

function unlock(id) {
  const got = grant(save, id);
  if (got) {
    toast(`Achievement — ${got.name}`, got.desc);
    sfx.stamp();
  }
  return got;
}

function persist() {
  if (!SHOT) storeSave(save);
}

// ---------- scene setup ----------

function renderPanels() {
  for (const era of ['then', 'now']) {
    const c = document.createElement('canvas');
    c.width = PANEL_L.w;
    c.height = PANEL_L.h;
    paintScene(c.getContext('2d'), theme(), { x: 0, y: 0, w: PANEL_L.w, h: PANEL_L.h }, era, G.diffs);
    G.panels[era] = c;
  }
}

function thumb(sceneIndex, w, h) {
  const key = `${sceneIndex}:${w}x${h}`;
  if (!G.thumbs.has(key)) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const t = THEMES[sceneIndex];
    paintScene(c.getContext('2d'), t, { x: 0, y: 0, w, h }, 'now', generateDiffs(t, sceneIndex));
    G.thumbs.set(key, c);
  }
  return G.thumbs.get(key);
}

function startScene(sceneIndex, mode, keepClock = false) {
  G.scene = sceneIndex;
  G.mode = mode;
  G.diffs = generateDiffs(theme(), sceneIndex);
  G.found = 0;
  G.combo = 0;
  G.mistakes = 0;
  G.hintsUsed = 0;
  G.hintsLeft = mode.hints;
  G.hintId = null;
  G.magnifier = false;
  G.ripples = [];
  G.floaters = [];
  G.elapsed = 0;
  if (!keepClock) {
    G.timeLeft = mode.time;
    G.timeTotal = mode.time;
    G.score = 0;
    G.bestCombo = 0;
    G.lightningFinds = 0;
    G.lightningScenes = 0;
  }
  G.overlay = null;
  G.screen = 'play';
  renderPanels();
}

function sceneStamps(sceneIndex) {
  const prefix = `${THEMES[sceneIndex].id}-`;
  return save.stamps.filter((s) => s.startsWith(prefix)).length;
}

// ---------- background ----------

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b2138');
  grad.addColorStop(1, '#12162a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // faint atlas grid and compass rose
  ctx.strokeStyle = 'rgba(140,150,200,0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.save();
  ctx.translate(W - 90, 84);
  ctx.strokeStyle = 'rgba(255,209,102,0.16)';
  for (const r of [26, 44, 62]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
    ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 62);
    ctx.stroke();
  }
  ctx.restore();
}

function header(title, sub) {
  text(ctx, '✦ CHRONO ATLAS 时光图鉴', 24, 34, { size: 27, weight: 'bold', color: GOLD });
  text(ctx, sub, 26, 58, { size: 14.5, color: DIM });
  if (title) text(ctx, title, W - 24, 34, { size: 19, weight: 'bold', align: 'right' });
}

// ---------- map screen ----------

function addButton(id, x, y, w, h, label, action) {
  const b = { id, x, y, w, h, label, action };
  G.buttons.push(b);
  return b;
}

function hovered(b) {
  return G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
}

function drawMap() {
  header('', '12 PLACES × 10 DIFFERENCES = 120 TIME REPAIRS · 3 MODES · 18 ACHIEVEMENTS · FIND WHAT TIME CHANGED');
  // mode selector
  MODES.forEach((mode, i) => {
    const x = 24 + i * 300;
    const b = addButton(`mode-${mode.id}`, x, 76, 288, 58, '', () => {
      G.mode = mode;
      sfx.click();
      if (mode.id === 'lightning') {
        const rng = makeRng(`lightning:${Date.now()}`);
        startScene(rng.int(0, 11), mode);
      }
    });
    const active = G.mode.id === mode.id;
    roundRect(ctx, b.x, b.y, b.w, b.h, 11);
    ctx.fillStyle = active ? '#4a3a14' : 'rgba(24,28,48,0.92)';
    ctx.fill();
    ctx.strokeStyle = active ? GOLD : (hovered(b) ? '#8a93b8' : '#4a5278');
    ctx.lineWidth = active ? 2.4 : 1.5;
    ctx.stroke();
    text(ctx, `${mode.name} ${mode.cn}`, b.x + 16, b.y + 20, { size: 18, weight: 'bold', color: active ? GOLD : INK });
    text(ctx, mode.desc, b.x + 16, b.y + 42, { size: 13.5, color: DIM });
    if (mode.id === 'lightning') {
      text(ctx, '▶ START', b.x + b.w - 14, b.y + 29, { size: 15, weight: 'bold', color: GOLD, align: 'right' });
    }
  });
  // atlas summary card
  panel(ctx, 936, 76, 320, 58);
  drawStamp(ctx, 968, 105, 19, true, '✦');
  text(ctx, `Atlas stamps ${save.stamps.length}/${TOTAL_DIFFS}`, 998, 94, { size: 17, weight: 'bold' });
  progressBar(ctx, 998, 112, 226, 9, save.stamps.length / TOTAL_DIFFS);
  text(ctx, `★ ${save.stars.reduce((a, b) => a + b, 0)}/36`, 1224, 94, { size: 15, color: GOLD, align: 'right', weight: 'bold' });

  // scene cards 4 x 3
  THEMES.forEach((t, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 24 + col * 312;
    const y = 148 + row * 162;
    const w = 300;
    const h = 150;
    const locked = G.mode.id === 'story' && i >= save.unlocked;
    const b = addButton(`level-${i}`, x, y, w, h, '', () => {
      if (locked) { toast('Still locked', 'Repair the previous place to open this page.'); sfx.miss(); return; }
      sfx.click();
      startScene(i, G.mode);
    });
    ctx.save();
    roundRect(ctx, x, y, w, h, 12);
    ctx.clip();
    ctx.drawImage(thumb(i, 300, 104), x, y);
    const shade = ctx.createLinearGradient(0, y + 58, 0, y + h);
    shade.addColorStop(0, 'rgba(10,12,24,0)');
    shade.addColorStop(1, 'rgba(10,12,24,0.94)');
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    roundRect(ctx, x, y, w, h, 12);
    ctx.strokeStyle = hovered(b) && !locked ? GOLD : '#4a5278';
    ctx.lineWidth = hovered(b) && !locked ? 2.4 : 1.5;
    ctx.stroke();
    // era chips
    for (const [label, cx] of [[`THEN ${t.then}`, x + 10], [`NOW ${t.now}`, x + w - 86]]) {
      roundRect(ctx, cx, y + 9, 76, 21, 10);
      ctx.fillStyle = 'rgba(10,12,24,0.72)';
      ctx.fill();
      text(ctx, label, cx + 38, y + 20, { size: 11.5, align: 'center', color: GOLD, weight: 'bold' });
    }
    text(ctx, `${i + 1}. ${t.name} ${t.cn}`, x + 14, y + 118, { size: 17.5, weight: 'bold' });
    starsRow(ctx, x + 22, y + 139, save.stars[i], 8, 22);
    text(ctx, `stamps ${sceneStamps(i)}/10`, x + 92, y + 140, { size: 13, color: DIM });
    text(ctx, '10 differences', x + w - 14, y + 140, { size: 13, color: GOLD, align: 'right', weight: 'bold' });
    if (locked) {
      ctx.fillStyle = 'rgba(10,12,24,0.62)';
      roundRect(ctx, x, y, w, h, 12);
      ctx.fill();
      text(ctx, '🔒', x + w / 2, y + 62, { size: 30, align: 'center' });
      text(ctx, 'Repair the previous place to unlock', x + w / 2, y + 94, { size: 13.5, align: 'center', color: DIM });
    }
  });

  // footer buttons
  const foot = [
    ['atlas', `🗂 Collection Atlas ${save.stamps.length}/120`, () => { G.screen = 'atlas'; sfx.click(); }],
    ['achievements', `🏆 Achievements ${save.achievements.length}/18`, () => { G.screen = 'achievements'; sfx.click(); }],
    ['help', '? How to play', () => { G.overlay = 'help'; sfx.click(); }],
    ['sound', isMuted() ? '🔇 Sound off' : '🔊 Sound on', toggleSound],
  ];
  foot.forEach(([id, label, action], i) => {
    const b = addButton(id, 24 + i * 312, 640, 300, 52, label, action);
    button(ctx, b, hovered(b), { size: 16.5 });
  });
  text(ctx, 'Click a place to begin · left picture is THEN, right picture is NOW · every find repairs time and stamps your atlas',
    W / 2, 708, { size: 13.5, color: DIM, align: 'center' });
}

function toggleSound() {
  save.muted = !save.muted;
  setMuted(save.muted);
  persist();
  if (!save.muted) sfx.click();
}

// ---------- atlas & achievements screens ----------

function drawAtlas() {
  header('Collection Atlas', 'EVERY REPAIRED DIFFERENCE STAMPS ITS PAGE — 120 STAMPS TO COMPLETE THE ATLAS');
  panel(ctx, 24, 84, 1232, 540);
  THEMES.forEach((t, i) => {
    const y = 116 + i * 42;
    text(ctx, `${i + 1}. ${t.name}`, 48, y, { size: 16, weight: 'bold' });
    text(ctx, t.cn, 300, y, { size: 14, color: DIM });
    for (let k = 0; k < DIFFS_PER_SCENE; k++) {
      const lit = save.stamps.includes(`${t.id}-${k}`);
      drawStamp(ctx, 430 + k * 62, y, 17, lit, lit ? '✦' : `${k + 1}`);
    }
    text(ctx, `${sceneStamps(i)}/10`, 1090, y, { size: 15, color: GOLD, weight: 'bold' });
    starsRow(ctx, 1140, y, save.stars[i], 8, 22);
  });
  const b = addButton('back', 24, 640, 300, 52, '← Back to map', () => { G.screen = 'map'; sfx.click(); });
  button(ctx, b, hovered(b), { size: 16.5 });
  text(ctx, `${save.stamps.length} of ${TOTAL_DIFFS} stamps collected`, 1240, 666, { size: 17, color: GOLD, align: 'right', weight: 'bold' });
}

function drawAchievements() {
  header('Achievements', '18 HONOURS FOR SHARP EYES — COMBOS, FLAWLESS PAGES, LIGHTNING RUNS AND THE COMPLETE ATLAS');
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 24 + col * 624;
    const y = 84 + row * 60;
    const got = save.achievements.includes(a.id);
    panel(ctx, x, y, 608, 52);
    drawStamp(ctx, x + 34, y + 26, 18, got, got ? a.icon : '?');
    text(ctx, a.name, x + 66, y + 17, { size: 16.5, weight: 'bold', color: got ? GOLD : DIM });
    text(ctx, a.desc, x + 66, y + 37, { size: 13.5, color: DIM });
    text(ctx, got ? 'UNLOCKED' : 'locked', x + 592, y + 26, {
      size: 12.5, align: 'right', weight: 'bold', color: got ? '#7bf1c8' : 'rgba(185,179,160,0.6)',
    });
  });
  const b = addButton('back', 24, 640, 300, 52, '← Back to map', () => { G.screen = 'map'; sfx.click(); });
  button(ctx, b, hovered(b), { size: 16.5 });
  text(ctx, `${save.achievements.length} of 18 unlocked`, 1240, 666, { size: 17, color: GOLD, align: 'right', weight: 'bold' });
}

// ---------- play screen ----------

function diffCenter(d, panelRect, era) {
  const desc = era === 'then' ? d.then : d.now;
  return {
    x: panelRect.x + (d.x + desc.dx) * panelRect.w,
    y: panelRect.y + d.y * panelRect.h,
  };
}

function drawPanelPicture(rect, era, label) {
  const shake = performance.now() < G.shakeUntil ? Math.sin(performance.now() / 18) * 4 : 0;
  ctx.save();
  ctx.translate(shake, 0);
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.clip();
  ctx.drawImage(G.panels[era], rect.x, rect.y);
  ctx.restore();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.strokeStyle = era === 'then' ? '#a8793a' : '#4ecdc4';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // era ribbon
  roundRect(ctx, rect.x + 12, rect.y + 12, 150, 30, 15);
  ctx.fillStyle = era === 'then' ? 'rgba(92,61,5,0.88)' : 'rgba(8,74,74,0.88)';
  ctx.fill();
  ctx.strokeStyle = era === 'then' ? GOLD : '#4ecdc4';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, label, rect.x + 87, rect.y + 28, { size: 15.5, align: 'center', weight: 'bold', color: '#fff8e6' });

  const nowMs = performance.now();
  for (const d of G.diffs) {
    const c = diffCenter(d, rect, era);
    if (d.found) {
      // repaired: gold ring + tick, identical on both eras
      ctx.beginPath(); ctx.arc(c.x, c.y, 30, 0, Math.PI * 2);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(c.x, c.y, 35, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x + 24, c.y - 24, 11, 0, Math.PI * 2);
      ctx.fillStyle = GOLD; ctx.fill();
      text(ctx, '✓', c.x + 24, c.y - 23, { size: 14, align: 'center', weight: 'bold', color: '#5c3d05' });
    } else if (G.hintId === d.id && nowMs < G.hintUntil) {
      const pulse = 30 + Math.sin(nowMs / 130) * 9;
      ctx.beginPath(); ctx.arc(c.x, c.y, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff8fab'; ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'HINT', c.x, c.y - pulse - 14, { size: 13, align: 'center', weight: 'bold', color: '#ff8fab' });
    }
  }
  // repair ripples
  for (const r of G.ripples) {
    if (r.era !== era) continue;
    const t = (nowMs - r.start) / 750;
    if (t > 1) continue;
    for (let k = 0; k < 3; k++) {
      const rr = 12 + t * 74 + k * 16;
      ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,209,102,${(1 - t) * (0.85 - k * 0.22)})`;
      ctx.lineWidth = 3.4 - k * 0.8;
      ctx.stroke();
    }
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + t * 2.2;
      const dist = 16 + t * 62;
      drawStar(ctx, r.x + Math.cos(a) * dist, r.y + Math.sin(a) * dist, 5.5 * (1 - t * 0.5), true);
    }
  }
  ctx.restore();
}

function drawSidebar() {
  panel(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h);
  const t = theme();
  let y = SIDE.y + 26;
  text(ctx, `PLACE ${G.scene + 1} / 12`, SIDE.x + 18, y, { size: 12.5, color: DIM, weight: 'bold' });
  text(ctx, G.mode.name.toUpperCase(), SIDE.x + SIDE.w - 18, y, { size: 12.5, color: GOLD, align: 'right', weight: 'bold' });
  y += 24;
  text(ctx, `${t.name}`, SIDE.x + 18, y, { size: 21, weight: 'bold' });
  y += 20;
  text(ctx, `${t.cn} · ${t.then} → ${t.now}`, SIDE.x + 18, y, { size: 13.5, color: DIM });

  // remaining counter — the heart of the HUD
  y += 28;
  roundRect(ctx, SIDE.x + 14, y - 24, SIDE.w - 28, 56, 11);
  ctx.fillStyle = '#3a2c10';
  ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
  text(ctx, `${remaining()}`, SIDE.x + 44, y + 5, { size: 38, weight: 'bold', color: GOLD, align: 'center' });
  text(ctx, 'DIFFERENCES LEFT', SIDE.x + 78, y - 4, { size: 14.5, weight: 'bold' });
  text(ctx, `${G.found} of 10 repaired`, SIDE.x + 78, y + 17, { size: 13, color: DIM });
  text(ctx, '120 in atlas', SIDE.x + SIDE.w - 26, y + 17, { size: 12.5, color: GOLD, align: 'right', weight: 'bold' });

  y += 56;
  // timer
  const frac = clamp(G.timeLeft / G.timeTotal, 0, 1);
  const urgent = G.timeLeft <= 15 && !G.overlay;
  text(ctx, '⏱ TIME', SIDE.x + 18, y, { size: 13, color: DIM, weight: 'bold' });
  text(ctx, formatTime(G.timeLeft), SIDE.x + SIDE.w - 18, y, {
    size: 21, weight: 'bold', align: 'right', color: urgent ? '#ff5964' : INK,
  });
  progressBar(ctx, SIDE.x + 18, y + 14, SIDE.w - 36, 10, frac, urgent ? '#ff5964' : '#4ecdc4');

  y += 44;
  text(ctx, `SCORE ${G.score}`, SIDE.x + 18, y, { size: 17, weight: 'bold' });
  if (G.combo >= 2) {
    text(ctx, `COMBO ×${G.combo} 🔥`, SIDE.x + SIDE.w - 18, y, { size: 16, weight: 'bold', color: '#ffb347', align: 'right' });
  } else {
    text(ctx, `best ×${Math.max(G.bestCombo, G.combo)}`, SIDE.x + SIDE.w - 18, y, { size: 13.5, color: DIM, align: 'right' });
  }
  y += 24;
  const hearts = G.mode.id === 'lightning' ? '∞' : '♥'.repeat(Math.max(0, G.mode.mistakes - G.mistakes)) + '♡'.repeat(Math.min(G.mistakes, G.mode.mistakes));
  text(ctx, `Mistakes ${hearts}`, SIDE.x + 18, y, { size: 14.5, color: '#ff8fab' });
  text(ctx, `Hints ${'💡'.repeat(G.hintsLeft) || '—'}`, SIDE.x + SIDE.w - 18, y, { size: 14.5, align: 'right' });

  // action buttons
  y += 16;
  const actions = [
    ['hint', `💡 Hint (H)`, useHint],
    ['lens', G.magnifier ? '🔍 Lens ON (M)' : '🔍 Lens (M)', () => { G.magnifier = !G.magnifier; sfx.click(); }],
    ['pause', '⏸ Pause (P)', () => { G.overlay = 'pause'; sfx.click(); }],
    ['map', '🗺 Map', () => { G.screen = 'map'; G.overlay = null; sfx.click(); }],
  ];
  actions.forEach(([id, label, action], i) => {
    const bx = SIDE.x + 14 + (i % 2) * 136;
    const by = y + Math.floor(i / 2) * 42;
    const b = addButton(id, bx, by, 130, 37, label, action);
    button(ctx, b, hovered(b), { size: 14.5, fill: id === 'lens' && G.magnifier ? '#4a3a14' : '#2c3357' });
  });

  // mini atlas map: all 12 places at a glance
  y += 94;
  text(ctx, 'ATLAS MAP · 12 PLACES', SIDE.x + 18, y, { size: 12.5, color: DIM, weight: 'bold' });
  text(ctx, `★ ${save.stars.reduce((a, b) => a + b, 0)}/36`, SIDE.x + SIDE.w - 18, y, { size: 13, color: GOLD, align: 'right', weight: 'bold' });
  y += 10;
  THEMES.forEach((th, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const mx = SIDE.x + 14 + col * 68;
    const my = y + row * 40;
    ctx.save();
    roundRect(ctx, mx, my, 62, 35, 6);
    ctx.clip();
    ctx.drawImage(thumb(i, 62, 35), mx, my);
    if (i >= save.unlocked && G.mode.id === 'story') {
      ctx.fillStyle = 'rgba(10,12,24,0.55)';
      ctx.fillRect(mx, my, 62, 35);
    }
    ctx.restore();
    roundRect(ctx, mx, my, 62, 35, 6);
    ctx.strokeStyle = i === G.scene ? GOLD : 'rgba(140,150,200,0.4)';
    ctx.lineWidth = i === G.scene ? 2.6 : 1;
    ctx.stroke();
    text(ctx, `${i + 1}`, mx + 8, my + 10, { size: 11, weight: 'bold', color: '#fff8e6' });
    if (save.stars[i] > 0) text(ctx, '★'.repeat(save.stars[i]), mx + 56, my + 28, { size: 10, color: GOLD, align: 'right' });
  });

  // collection + achievements strip
  y += 3 * 40 + 16;
  drawStamp(ctx, SIDE.x + 32, y + 6, 16, true, '✦');
  text(ctx, `Stamps ${save.stamps.length}/120`, SIDE.x + 58, y, { size: 15.5, weight: 'bold' });
  text(ctx, `🏆 ${save.achievements.length}/18`, SIDE.x + SIDE.w - 18, y, { size: 15, align: 'right', weight: 'bold', color: GOLD });
  progressBar(ctx, SIDE.x + 58, y + 14, SIDE.w - 76, 8, save.stamps.length / TOTAL_DIFFS);
  y += 34;
  text(ctx, '3 MODES: Story · Lightning 90 · Master', SIDE.x + SIDE.w / 2, y, { size: 12.5, color: DIM, align: 'center' });
}

function drawPlay() {
  const t = theme();
  header(`${t.name} ${t.cn}`, 'LEFT = THEN · RIGHT = NOW · CLICK A DIFFERENCE ON EITHER PICTURE TO REPAIR TIME');
  drawPanelPicture(PANEL_L, 'then', `THEN · ${t.then}`);
  drawPanelPicture(PANEL_R, 'now', `NOW · ${t.now}`);
  // centre seam medallion
  ctx.beginPath(); ctx.arc(485, 342, 21, 0, Math.PI * 2);
  ctx.fillStyle = '#2c3357'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '⇄', 485, 343, { size: 19, align: 'center', color: GOLD, weight: 'bold' });
  drawSidebar();

  // bottom strip: last repaired + controls
  panel(ctx, 16, 620, 1248, 84);
  const last = [...G.diffs].reverse().find((d) => d.found);
  text(ctx, last ? `✦ Repaired: ${last.label} — stamp added to your atlas` : `✦ ${t.blurb}`,
    36, 646, { size: 16.5, weight: 'bold', color: last ? GOLD : INK });
  text(ctx, 'Click either picture · H hint · M magnifier lens · P pause · wrong clicks cost time and a heart · combos multiply your score',
    36, 676, { size: 14, color: DIM });
  text(ctx, `${remaining()} left`, 1244, 662, { size: 26, weight: 'bold', color: GOLD, align: 'right' });

  drawMagnifier();
  drawFloaters();
}

function drawMagnifier() {
  if (!G.magnifier || G.overlay) return;
  const { x: mx, y: my } = G.mouse;
  for (const [rect, era] of [[PANEL_L, 'then'], [PANEL_R, 'now']]) {
    if (mx < rect.x || mx > rect.x + rect.w || my < rect.y || my > rect.y + rect.h) continue;
    const R = 88;
    const zoom = 1.9;
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(G.panels[era],
      mx - rect.x - R / zoom, my - rect.y - R / zoom, (R * 2) / zoom, (R * 2) / zoom,
      mx - R, my - R, R * 2, R * 2);
    // found rings inside the lens too
    for (const d of G.diffs) {
      if (!d.found) continue;
      const c = diffCenter(d, rect, era);
      ctx.beginPath();
      ctx.arc(mx + (c.x - mx) * zoom, my + (c.y - my) * zoom, 30 * zoom, 0, Math.PI * 2);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#8a5a13'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx + R * 0.72, my + R * 0.72);
    ctx.lineTo(mx + R * 1.18, my + R * 1.18);
    ctx.stroke();
  }
}

function drawFloaters() {
  const nowMs = performance.now();
  for (const f of G.floaters) {
    const t = (nowMs - f.start) / 1300;
    if (t > 1) continue;
    ctx.globalAlpha = 1 - t;
    text(ctx, f.str, f.x, f.y - t * 54, { size: f.size, weight: 'bold', color: f.color, align: 'center' });
    ctx.globalAlpha = 1;
  }
  for (const s of G.flyStamps) {
    const t = clamp((nowMs - s.start) / 800, 0, 1);
    const x = s.x + (SIDE.x + 32 - s.x) * t;
    const y = s.y + (SIDE.y + 462 - s.y) * t - Math.sin(t * Math.PI) * 90;
    drawStamp(ctx, x, y, 15, true, '✦');
  }
}

// ---------- overlays ----------

function dimScreen() {
  ctx.fillStyle = 'rgba(8,10,20,0.72)';
  ctx.fillRect(0, 0, W, H);
}

function overlayButtons(specs, cx, y) {
  const totalW = specs.length * 210 + (specs.length - 1) * 18;
  specs.forEach(([id, label, action], i) => {
    const b = addButton(id, cx - totalW / 2 + i * 228, y, 210, 52, label, action);
    button(ctx, b, hovered(b), { size: 16.5, fill: i === 0 ? '#4a3a14' : '#2c3357', edge: i === 0 ? GOLD : '#4a5278' });
  });
}

function drawHelp() {
  dimScreen();
  panel(ctx, 290, 96, 700, 528);
  text(ctx, 'How to play 时光图鉴', W / 2, 140, { size: 30, weight: 'bold', color: GOLD, align: 'center' });
  const lines = [
    ['The two eras', 'Left is THEN, right is NOW — the same place, years apart.'],
    ['Repair time', 'Click any of the 10 differences on either picture. A repair'],
    ['', 'ripple restores the spot and stamps your collection atlas.'],
    ['What changes', 'Colour, vanished or new objects, size, mirror images,'],
    ['', 'counts, rewritten signs, stripes, lamplight, moved objects.'],
    ['Combos', 'Finds in a row multiply your score. A wrong click breaks'],
    ['', 'the combo, costs 5 seconds and one heart.'],
    ['Tools', 'H — hint ring · M — magnifier lens · P — pause.'],
    ['Modes', 'Story Atlas: 12 places, stars, unlock the map.'],
    ['', 'Lightning 90: chain scenes, +2s per find, beat the clock.'],
    ['', 'Master: no hints, 2 hearts, tighter clicks, score ×2.'],
    ['The atlas', '120 stamps, 36 stars, 18 achievements to complete.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 188 + i * 31;
    if (head) text(ctx, head, 340, y, { size: 16, weight: 'bold', color: GOLD });
    text(ctx, body, 520, y, { size: 15.5 });
  });
  overlayButtons([['close-help', 'Start repairing ✦', () => { G.overlay = null; sfx.click(); }]], W / 2, 556);
}

function drawPause() {
  dimScreen();
  panel(ctx, 440, 210, 400, 300);
  text(ctx, '⏸ Paused', W / 2, 272, { size: 34, weight: 'bold', color: GOLD, align: 'center' });
  text(ctx, `${theme().name} · ${remaining()} differences left · ${formatTime(G.timeLeft)}`, W / 2, 314,
    { size: 16, color: DIM, align: 'center' });
  overlayButtons([
    ['resume', '▶ Resume', () => { G.overlay = null; sfx.click(); }],
    ['quit-map', '🗺 Map', () => { G.overlay = null; G.screen = 'map'; sfx.click(); }],
  ], W / 2, 372);
  text(ctx, 'P or Esc to resume', W / 2, 462, { size: 13.5, color: DIM, align: 'center' });
}

function drawWin() {
  dimScreen();
  panel(ctx, 340, 118, 600, 484);
  const t = theme();
  text(ctx, '✦ TIME REPAIRED ✦', W / 2, 172, { size: 36, weight: 'bold', color: GOLD, align: 'center' });
  text(ctx, `${t.name} ${t.cn} · ${t.then} ⇄ ${t.now} are one again`, W / 2, 208, { size: 16.5, color: DIM, align: 'center' });
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, W / 2 - 64 + i * 64, 262, 30, i < G.winStars);
  }
  // the ten stamps of this page, all lit
  for (let k = 0; k < DIFFS_PER_SCENE; k++) {
    drawStamp(ctx, W / 2 - 243 + k * 54, 326, 20, true, '✦');
  }
  const rows = [
    ['Score', `${G.score}`],
    ['Time left', formatTime(G.timeLeft)],
    ['Best combo', `×${G.bestCombo}`],
    ['Mistakes', `${G.mistakes}`],
    ['Atlas', `${save.stamps.length}/120 stamps`],
  ];
  rows.forEach(([k, v], i) => {
    const x = 452 + (i % 2) * 268;
    const y = 384 + Math.floor(i / 2) * 40;
    if (i === 4) { text(ctx, `${k}: ${v}`, W / 2, y, { size: 17, align: 'center', color: GOLD, weight: 'bold' }); return; }
    text(ctx, k, x, y, { size: 16, color: DIM });
    text(ctx, v, x + 196, y, { size: 17, weight: 'bold', align: 'right' });
  });
  const next = G.scene + 1;
  overlayButtons([
    next < 12
      ? ['next', `▶ Next: ${THEMES[next].name}`, () => { sfx.click(); startScene(next, G.mode); }]
      : ['atlas-open', '🗂 Open the atlas', () => { G.overlay = null; G.screen = 'atlas'; sfx.click(); }],
    ['replay', '↻ Replay', () => { sfx.click(); startScene(G.scene, G.mode); }],
    ['win-map', '🗺 Map', () => { G.overlay = null; G.screen = 'map'; sfx.click(); }],
  ], W / 2, 522);
}

function drawLose() {
  dimScreen();
  panel(ctx, 370, 168, 540, 384);
  text(ctx, '⌛ The eras drift apart…', W / 2, 232, { size: 32, weight: 'bold', color: '#ff8fab', align: 'center' });
  text(ctx, `${theme().name} still hides ${remaining()} difference${remaining() === 1 ? '' : 's'}.`, W / 2, 274,
    { size: 17, color: DIM, align: 'center' });
  for (let k = 0; k < DIFFS_PER_SCENE; k++) {
    drawStamp(ctx, W / 2 - 216 + k * 48, 332, 18, k < G.found, k < G.found ? '✦' : `${k + 1}`);
  }
  text(ctx, `Score ${G.score} · best combo ×${G.bestCombo} · atlas ${save.stamps.length}/120`,
    W / 2, 386, { size: 16.5, align: 'center' });
  overlayButtons([
    ['retry', '↻ Try again', () => { sfx.click(); startScene(G.scene, G.mode); }],
    ['lose-map', '🗺 Map', () => { G.overlay = null; G.screen = 'map'; sfx.click(); }],
  ], W / 2, 440);
}

function drawLightningEnd() {
  dimScreen();
  panel(ctx, 370, 150, 540, 420);
  text(ctx, '⚡ LIGHTNING OVER ⚡', W / 2, 216, { size: 34, weight: 'bold', color: GOLD, align: 'center' });
  const rows = [
    ['Differences found', `${G.lightningFinds}`],
    ['Scenes chained', `${G.lightningScenes + 1}`],
    ['Best combo', `×${G.bestCombo}`],
    ['Score', `${G.score}`],
    ['Best Lightning score', `${save.best.lightning}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 278 + i * 42;
    text(ctx, k, 470, y, { size: 16.5, color: DIM });
    text(ctx, v, 810, y, { size: 18, weight: 'bold', align: 'right', color: i === 3 ? GOLD : INK });
  });
  overlayButtons([
    ['again', '⚡ Run it again', () => { sfx.click(); startScene(makeRng(`l:${Date.now()}`).int(0, 11), G.mode); }],
    ['end-map', '🗺 Map', () => { G.overlay = null; G.screen = 'map'; sfx.click(); }],
  ], W / 2, 492);
}

function drawToast() {
  if (!G.toast || performance.now() > G.toast.until) return;
  const w = 460;
  panel(ctx, W / 2 - w / 2, 648, w, 56);
  drawStamp(ctx, W / 2 - w / 2 + 36, 676, 18, true, '🏆');
  text(ctx, G.toast.title, W / 2 - w / 2 + 66, 664, { size: 16, weight: 'bold', color: GOLD });
  text(ctx, G.toast.sub, W / 2 - w / 2 + 66, 688, { size: 13.5, color: DIM });
}

// ---------- gameplay ----------

function useHint() {
  if (G.screen !== 'play' || G.overlay) return;
  if (G.hintsLeft <= 0) {
    toast(G.mode.id === 'master' ? 'Master mode: no hints' : 'No hints left', 'Trust your eyes — the lens (M) still works.');
    sfx.miss();
    return;
  }
  const unfound = G.diffs.filter((d) => !d.found);
  if (!unfound.length) return;
  G.hintsLeft--;
  G.hintsUsed++;
  const pick = unfound[Math.floor(Math.random() * unfound.length)];
  G.hintId = pick.id;
  G.hintUntil = performance.now() + 3200;
  sfx.hint();
}

function onFind(d, clickX, clickY) {
  d.found = true;
  G.found++;
  G.combo++;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  if (G.hintId === d.id) G.hintId = null;
  const points = Math.round((100 + (G.combo - 1) * 25) * G.mode.mult);
  G.score += points;
  save.lifetimeScore += points;
  const nowMs = performance.now();
  for (const [rect, era] of [[PANEL_L, 'then'], [PANEL_R, 'now']]) {
    const c = diffCenter(d, rect, era);
    G.ripples.push({ x: c.x, y: c.y, era, start: nowMs });
  }
  G.floaters.push({ str: `+${points}`, x: clickX, y: clickY - 34, start: nowMs, size: 24, color: GOLD });
  if (G.combo >= 3) {
    G.floaters.push({ str: `COMBO ×${G.combo}`, x: clickX, y: clickY - 66, start: nowMs, size: 18, color: '#ffb347' });
  }
  G.flyStamps.push({ x: clickX, y: clickY, start: nowMs });
  sfx.find(G.combo);
  sfx.repair();

  if (!save.stamps.includes(d.id)) save.stamps.push(d.id);
  unlock('first-repair');
  if (G.combo >= 5) unlock('combo-5');
  if (G.combo >= 10) unlock('combo-10');
  if (G.magnifier) unlock('magnifier');
  if (save.stamps.length >= 30) unlock('stamps-30');
  if (save.stamps.length >= 60) unlock('stamps-60');
  if (save.stamps.length >= TOTAL_DIFFS) unlock('stamps-120');
  if (save.lifetimeScore >= 10000) unlock('score-10000');

  if (G.mode.id === 'lightning') {
    G.lightningFinds++;
    G.timeLeft += 2;
    G.floaters.push({ str: '+2s', x: SIDE.x + SIDE.w / 2, y: 250, start: nowMs, size: 20, color: '#4ecdc4' });
    if (G.lightningFinds >= 20) unlock('lightning-20');
  }
  persist();

  if (G.found >= DIFFS_PER_SCENE) onSceneComplete();
}

function onSceneComplete() {
  if (G.mode.id === 'lightning') {
    G.lightningScenes++;
    G.timeLeft += 10;
    G.score += 500;
    toast('Scene repaired! +10s', 'The atlas flips to the next place…');
    sfx.win();
    const next = (G.scene + 1 + Math.floor(Math.random() * 11)) % 12;
    const keep = {
      score: G.score, timeLeft: G.timeLeft, timeTotal: G.timeTotal,
      finds: G.lightningFinds, scenes: G.lightningScenes, bestCombo: G.bestCombo,
    };
    startScene(next, G.mode, true);
    G.score = keep.score;
    G.timeLeft = keep.timeLeft;
    G.timeTotal = Math.max(keep.timeTotal, keep.timeLeft);
    G.lightningFinds = keep.finds;
    G.lightningScenes = keep.scenes;
    G.bestCombo = keep.bestCombo;
    return;
  }
  const timeBonus = Math.round(G.timeLeft) * 5;
  G.score += timeBonus;
  G.winStars = 1 + (G.mistakes <= 1 ? 1 : 0) + (G.mistakes === 0 || G.timeLeft > G.timeTotal * 0.3 ? 1 : 0);
  save.stars[G.scene] = Math.max(save.stars[G.scene], G.winStars);
  save.unlocked = Math.max(save.unlocked, Math.min(12, G.scene + 2));
  save.scenesWon++;
  save.best[G.mode.id] = Math.max(save.best[G.mode.id], G.score);
  unlock('scene-1');
  const wonScenes = save.stars.filter((s) => s > 0).length;
  if (wonScenes >= 3) unlock('scene-3');
  if (wonScenes >= 6) unlock('scene-6');
  if (wonScenes >= 12) unlock('scene-12');
  if (G.mistakes === 0) unlock('no-mistake');
  if (G.hintsUsed === 0 && G.mode.id !== 'master') unlock('no-hint');
  if (G.elapsed < 60) unlock('fast');
  if (G.mode.id === 'master') unlock('master-win');
  if (G.winStars >= 3) unlock('three-stars');
  persist();
  G.overlay = 'win';
  sfx.win();
}

function onMiss(x, y) {
  G.mistakes++;
  G.combo = 0;
  G.shakeUntil = performance.now() + 320;
  G.timeLeft = Math.max(0, G.timeLeft - 5);
  G.floaters.push({ str: '✗ −5s', x, y: y - 30, start: performance.now(), size: 21, color: '#ff5964' });
  sfx.miss();
  if (G.mode.id !== 'lightning' && G.mistakes >= G.mode.mistakes) {
    G.overlay = 'lose';
    sfx.lose();
  }
}

function onTimeUp() {
  if (G.mode.id === 'lightning') {
    save.best.lightning = Math.max(save.best.lightning, G.score);
    persist();
    G.overlay = 'lightning-end';
    sfx.win();
  } else {
    G.overlay = 'lose';
    sfx.lose();
  }
}

function clickPanel(x, y) {
  for (const [rect, era] of [[PANEL_L, 'then'], [PANEL_R, 'now']]) {
    if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) continue;
    let best = null;
    let bestDist = Infinity;
    for (const d of G.diffs) {
      if (d.found) continue;
      const c = diffCenter(d, rect, era);
      const dist = Math.hypot(c.x - x, c.y - y);
      if (dist < bestDist) { bestDist = dist; best = d; }
    }
    if (best && bestDist <= G.mode.radius) onFind(best, x, y);
    else onMiss(x, y);
    return;
  }
}

// ---------- input ----------

function toGameCoords(event) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - r.left) / r.width) * W,
    y: ((event.clientY - r.top) / r.height) * H,
  };
}

canvas.addEventListener('mousemove', (event) => {
  G.mouse = toGameCoords(event);
});

canvas.addEventListener('click', (event) => {
  const { x, y } = toGameCoords(event);
  G.mouse = { x, y };
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      b.action();
      return;
    }
  }
  if (G.screen === 'play' && !G.overlay) clickPanel(x, y);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') useHint();
  else if (key === 'm' && G.screen === 'play') { G.magnifier = !G.magnifier; sfx.click(); }
  else if (key === 'p' || key === 'escape') {
    if (G.overlay === 'pause' || G.overlay === 'help') G.overlay = null;
    else if (G.screen === 'play' && !G.overlay) G.overlay = 'pause';
  } else if (key === 'enter' && G.overlay === 'win' && G.scene < 11) {
    startScene(G.scene + 1, G.mode);
  } else if (['1', '2', '3'].includes(key) && G.screen === 'map') {
    G.mode = MODES[Number(key) - 1];
    sfx.click();
  }
});

// ---------- main loop ----------

let lastFrame = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;

  if (G.screen === 'play' && !G.overlay && !SHOT) {
    G.timeLeft -= dt;
    G.elapsed += dt;
    const whole = Math.ceil(G.timeLeft);
    if (whole <= 10 && whole > 0 && whole !== G.lastTickSecond) {
      G.lastTickSecond = whole;
      sfx.tick();
    }
    if (G.timeLeft <= 0) {
      G.timeLeft = 0;
      onTimeUp();
    }
  }
  G.ripples = G.ripples.filter((r) => nowMs - r.start < 800);
  G.floaters = G.floaters.filter((f) => nowMs - f.start < 1400);
  G.flyStamps = G.flyStamps.filter((s) => nowMs - s.start < 850);

  G.buttons = [];
  drawBackground();
  if (G.screen === 'map') drawMap();
  else if (G.screen === 'atlas') drawAtlas();
  else if (G.screen === 'achievements') drawAchievements();
  else drawPlay();

  if (G.overlay === 'help') drawHelp();
  else if (G.overlay === 'pause') drawPause();
  else if (G.overlay === 'win') drawWin();
  else if (G.overlay === 'lose') drawLose();
  else if (G.overlay === 'lightning-end') drawLightningEnd();
  drawToast();

  exposeState();
  requestAnimationFrame(frame);
}

function exposeState() {
  window.__atlas = {
    state: {
      screen: G.overlay ?? G.screen,
      scene: G.scene,
      mode: G.mode.id,
      remaining: remaining(),
      found: G.found,
      mistakes: G.mistakes,
      hints: G.hintsLeft,
      score: G.score,
      combo: G.combo,
      timeLeft: Math.round(G.timeLeft),
      stamps: save.stamps.length,
      diffs: G.diffs.map((d) => ({
        id: d.id, kind: d.kind, mutation: d.mutation, found: d.found,
        left: diffCenter(d, PANEL_L, 'then'),
        right: diffCenter(d, PANEL_R, 'now'),
      })),
      buttons: G.buttons.map((b) => ({ id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2 })),
    },
  };
}

// ---------- screenshot states (?shot=...) ----------

function applyShot() {
  if (!SHOT) return;
  if (SHOT === 'cover') {
    startScene(0, MODES[0]);
    G.score = 1450; G.combo = 4; G.bestCombo = 4; G.timeLeft = 168;
    G.diffs.slice(0, 4).forEach((d) => { d.found = true; });
    G.found = 4;
    const c = diffCenter(G.diffs[3], PANEL_R, 'now');
    G.ripples.push({ x: c.x, y: c.y, era: 'now', start: performance.now() - 260 });
    const cl = diffCenter(G.diffs[3], PANEL_L, 'then');
    G.ripples.push({ x: cl.x, y: cl.y, era: 'then', start: performance.now() - 260 });
  } else if (SHOT === 'reef') {
    startScene(3, MODES[0]);
    G.score = 980; G.combo = 3; G.bestCombo = 3; G.timeLeft = 141; G.hintsLeft = 2;
    G.diffs.slice(0, 3).forEach((d) => { d.found = true; });
    G.found = 3;
    G.hintId = G.diffs[5].id;
    G.hintUntil = performance.now() + 60000;
    G.magnifier = true;
    const c = diffCenter(G.diffs[4], PANEL_R, 'now');
    G.mouse = { x: c.x, y: c.y };
  } else if (SHOT === 'map') {
    G.screen = 'map';
    G.mode = MODES[0];
  } else if (SHOT === 'win') {
    startScene(11, MODES[0]);
    G.diffs.forEach((d) => { d.found = true; });
    G.found = 10;
    G.score = 3260; G.bestCombo = 10; G.combo = 10; G.timeLeft = 96; G.mistakes = 0;
    G.winStars = 3;
    G.overlay = 'win';
  } else if (SHOT === 'atlas') {
    G.screen = 'atlas';
  }
}

applyShot();
requestAnimationFrame(frame);
