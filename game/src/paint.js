// paint.js — procedural scene painting and the difference engine.
// Every place is painted from its theme with a seeded brush, twice: THEN and
// NOW. The two paintings share every seeded stroke; only the ten difference
// descriptors change between eras, so what the player clicks is exactly what
// the data describes — colour swaps, vanished or new objects, size, mirror,
// count, sign letter, stripes, lamplight and moved objects.

import { makeRng } from './rng.js';
import { DIFFS_PER_SCENE } from './themes.js';

const PALETTE = ['#ff5964', '#ffd166', '#4ecdc4', '#8ecae6', '#ef6f9c', '#a7c957', '#f4845f', '#c8b6ff'];
const MUTATIONS = ['color', 'missing', 'extra', 'size', 'flip', 'count', 'letter', 'stripes', 'glow', 'moved'];
const ASYMMETRIC = ['flag', 'kite', 'anchor', 'key', 'book', 'shell'];
const SLOT_GRID = [
  [0.12, 0.20], [0.31, 0.15], [0.50, 0.21], [0.69, 0.15], [0.88, 0.22],
  [0.15, 0.43], [0.36, 0.38], [0.58, 0.43], [0.81, 0.38],
  [0.10, 0.66], [0.29, 0.62], [0.49, 0.68], [0.68, 0.62], [0.89, 0.66],
  [0.20, 0.87], [0.55, 0.88], [0.85, 0.87],
];
const LETTER_PAIRS = [['茶', '酒'], ['星', '月'], ['港', '桥'], ['花', '雪'], ['书', '画'], ['灯', '塔']];

const MUTATION_LABEL = {
  color: 'changed colour', missing: 'vanished over the years', extra: 'appeared in the present',
  size: 'grew with time', flip: 'mirrored', count: 'multiplied', letter: 'sign rewritten',
  stripes: 'gained stripes', glow: 'lit up', moved: 'moved house',
};

export function generateDiffs(theme, sceneIndex) {
  const rng = makeRng(`chrono-atlas:${theme.id}`);
  const slots = rng.shuffle(SLOT_GRID).slice(0, DIFFS_PER_SCENE)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const mutations = rng.shuffle(MUTATIONS);
  const kinds = rng.shuffle(theme.props);
  return slots.map(([x, y], i) => {
    const mutation = mutations[i];
    let kind = kinds[i % kinds.length];
    if (mutation === 'flip' && !ASYMMETRIC.includes(kind)) kind = rng.pick(ASYMMETRIC);
    if (mutation === 'letter') kind = 'sign';
    const c1 = rng.pick(PALETTE);
    let c2 = rng.pick(PALETTE);
    if (c2 === c1) c2 = PALETTE[(PALETTE.indexOf(c1) + 3) % PALETTE.length];
    const base = {
      present: true, color: c1, scale: 1, flip: false, stripes: false,
      lit: true, letter: '茶', count: 1, dx: 0,
    };
    const then = { ...base };
    const now = { ...base };
    if (mutation === 'color') now.color = c2;
    if (mutation === 'missing') now.present = false;
    if (mutation === 'extra') then.present = false;
    if (mutation === 'size') now.scale = rng.chance(0.5) ? 1.6 : 0.58;
    if (mutation === 'flip') now.flip = true;
    if (mutation === 'count') now.count = 3;
    if (mutation === 'letter') {
      const [a, b] = LETTER_PAIRS[sceneIndex % LETTER_PAIRS.length];
      then.letter = a; now.letter = b;
    }
    if (mutation === 'stripes') now.stripes = true;
    if (mutation === 'glow') { then.lit = false; now.lit = true; }
    if (mutation === 'moved') now.dx = x > 0.6 ? -0.085 : 0.085;
    return {
      id: `${theme.id}-${i}`, scene: sceneIndex, index: i, x, y, kind, mutation,
      then, now, found: false,
      label: `${kind[0].toUpperCase()}${kind.slice(1)} ${MUTATION_LABEL[mutation]}`,
    };
  });
}

// ---------- prop icons (drawn, never emoji) ----------

function drawPropShape(ctx, kind, s, color, opts) {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(20,16,8,0.55)';
  ctx.lineWidth = Math.max(1.2, s * 0.07);
  const P = (fn) => { ctx.beginPath(); fn(); ctx.fill(); ctx.stroke(); };
  switch (kind) {
    case 'lantern':
      P(() => ctx.ellipse(0, 0, s * 0.72, s * 0.92, 0, 0, Math.PI * 2));
      ctx.strokeStyle = 'rgba(90,40,10,0.6)';
      for (const k of [-0.45, 0, 0.45]) {
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.72 * Math.abs(k) + 1, s * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#5c3d05';
      ctx.fillRect(-s * 0.34, -s * 1.12, s * 0.68, s * 0.22);
      ctx.fillRect(-s * 0.34, s * 0.9, s * 0.68, s * 0.22);
      ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(0, s * 1.12); ctx.lineTo(0, s * 1.45); ctx.stroke();
      break;
    case 'flag':
      ctx.strokeStyle = '#e8e2cf'; ctx.lineWidth = s * 0.12;
      ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 1.1); ctx.lineTo(-s * 0.6, -s * 1.1); ctx.stroke();
      ctx.fillStyle = color;
      P(() => { ctx.moveTo(-s * 0.6, -s * 1.1); ctx.quadraticCurveTo(s * 0.2, -s * 0.85, s * 0.95, -s * 0.62); ctx.quadraticCurveTo(s * 0.2, -s * 0.38, -s * 0.6, -s * 0.22); ctx.closePath(); });
      break;
    case 'balloon':
      P(() => ctx.ellipse(0, -s * 0.35, s * 0.78, s * 0.95, 0, 0, Math.PI * 2));
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.7, s * 0.2, s * 0.34, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8e2cf'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, s * 0.62); ctx.quadraticCurveTo(s * 0.25, s * 0.95, 0, s * 1.3); ctx.stroke();
      break;
    case 'gem':
      P(() => { ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, -s * 0.25); ctx.lineTo(0, s * 1.05); ctx.lineTo(-s * 0.8, -s * 0.25); ctx.closePath(); });
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.25); ctx.lineTo(s * 0.8, -s * 0.25);
      ctx.moveTo(0, -s); ctx.lineTo(-s * 0.3, -s * 0.25); ctx.lineTo(0, s * 1.05);
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.3, -s * 0.25); ctx.lineTo(0, s * 1.05); ctx.stroke();
      break;
    case 'mushroom':
      P(() => ctx.arc(0, -s * 0.1, s * 0.95, Math.PI, 0));
      ctx.fillStyle = '#f2ead2';
      P(() => { ctx.moveTo(-s * 0.32, -s * 0.1); ctx.lineTo(s * 0.32, -s * 0.1); ctx.lineTo(s * 0.42, s * 0.95); ctx.lineTo(-s * 0.42, s * 0.95); ctx.closePath(); });
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [dx, dy, r] of [[-0.45, -0.55, 0.16], [0.1, -0.8, 0.2], [0.55, -0.45, 0.13]]) {
        ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'gear': {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.save(); ctx.rotate(a); ctx.rect(-s * 0.18, -s * 1.08, s * 0.36, s * 0.42); ctx.restore();
      }
      ctx.fill(); ctx.stroke();
      P(() => ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2));
      ctx.fillStyle = 'rgba(20,16,8,0.75)';
      ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'book':
      P(() => { ctx.moveTo(-s * 0.75, -s * 0.9); ctx.lineTo(s * 0.55, -s * 0.9); ctx.lineTo(s * 0.75, -s * 0.6); ctx.lineTo(s * 0.75, s * 0.95); ctx.lineTo(-s * 0.75, s * 0.95); ctx.closePath(); });
      ctx.fillStyle = '#f2ead2'; ctx.fillRect(-s * 0.55, -s * 0.65, s * 1.05, s * 1.35);
      ctx.strokeStyle = 'rgba(60,50,30,0.7)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.4 + i * s * 0.32); ctx.lineTo(s * 0.35, -s * 0.4 + i * s * 0.32); ctx.stroke();
      }
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.75, s * 0.16, 0, Math.PI * 2); ctx.fill();
      break;
    case 'shell':
      P(() => { ctx.moveTo(0, s * 0.85); ctx.arc(0, s * 0.85, s * 1.05, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath(); });
      ctx.strokeStyle = 'rgba(120,60,40,0.55)';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(0, s * 0.85);
        ctx.lineTo(Math.sin(i * 0.42) * s * 1.0, s * 0.85 - Math.cos(i * 0.42) * s * 1.0); ctx.stroke();
      }
      break;
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? s : s * 0.46;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'key':
      ctx.lineWidth = s * 0.2; ctx.strokeStyle = color;
      ctx.beginPath(); ctx.arc(-s * 0.45, -s * 0.45, s * 0.48, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.12, -s * 0.12); ctx.lineTo(s * 0.85, s * 0.85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.5); ctx.lineTo(s * 0.9, s * 0.28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.72, s * 0.72); ctx.lineTo(s * 1.05, s * 0.45); ctx.stroke();
      break;
    case 'flower':
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * s * 0.52, Math.sin(a) * s * 0.52 - s * 0.25, s * 0.42, s * 0.3, a, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, -s * 0.25, s * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#4a7c59'; ctx.lineWidth = s * 0.13;
      ctx.beginPath(); ctx.moveTo(0, s * 0.05); ctx.quadraticCurveTo(s * 0.15, s * 0.6, 0, s * 1.1); ctx.stroke();
      break;
    case 'bell':
      P(() => { ctx.moveTo(-s * 0.7, s * 0.55); ctx.quadraticCurveTo(-s * 0.62, -s * 0.75, 0, -s * 0.85); ctx.quadraticCurveTo(s * 0.62, -s * 0.75, s * 0.7, s * 0.55); ctx.closePath(); });
      ctx.fillRect(-s * 0.82, s * 0.55, s * 1.64, s * 0.2);
      ctx.beginPath(); ctx.arc(0, s * 0.95, s * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -s * 1.0, s * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'kite':
      P(() => { ctx.moveTo(0, -s * 1.05); ctx.lineTo(s * 0.72, -s * 0.1); ctx.lineTo(0, s * 0.85); ctx.lineTo(-s * 0.72, -s * 0.1); ctx.closePath(); });
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.moveTo(0, -s * 1.05); ctx.lineTo(0, s * 0.85); ctx.moveTo(-s * 0.72, -s * 0.1); ctx.lineTo(s * 0.72, -s * 0.1); ctx.stroke();
      ctx.strokeStyle = '#e8e2cf'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, s * 0.85); ctx.quadraticCurveTo(-s * 0.3, s * 1.15, s * 0.1, s * 1.45); ctx.stroke();
      break;
    case 'anchor':
      ctx.strokeStyle = color; ctx.lineWidth = s * 0.18; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -s * 0.78, s * 0.26, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.52); ctx.lineTo(0, s * 0.85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.25); ctx.lineTo(s * 0.55, -s * 0.25); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, s * 0.05, s * 0.85, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      ctx.fillStyle = color;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * s * 0.82, s * 0.32); ctx.lineTo(dir * s * 0.55, s * 0.05); ctx.lineTo(dir * s * 1.02, -s * 0.02);
        ctx.closePath(); ctx.fill();
      }
      break;
    case 'snowflake':
      ctx.strokeStyle = color; ctx.lineWidth = s * 0.14; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const ex = Math.cos(a) * s, ey = Math.sin(a) * s;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
        for (const t of [0.55, 0.8]) {
          const bx = Math.cos(a) * s * t, by = Math.sin(a) * s * t;
          for (const da of [-0.7, 0.7]) {
            ctx.beginPath(); ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a + da) * s * 0.28, by + Math.sin(a + da) * s * 0.28); ctx.stroke();
          }
        }
      }
      break;
    case 'grape':
      ctx.strokeStyle = '#4a7c59'; ctx.lineWidth = s * 0.12;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.55); ctx.quadraticCurveTo(s * 0.2, -s * 0.95, s * 0.45, -s * 1.05); ctx.stroke();
      ctx.fillStyle = '#6a994e';
      ctx.beginPath(); ctx.ellipse(s * 0.42, -s * 0.82, s * 0.42, s * 0.22, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      for (const [dx, dy] of [[-0.42, -0.3], [0, -0.38], [0.42, -0.3], [-0.3, 0.12], [0.12, 0.08], [0.5, 0.14], [-0.12, 0.52], [0.3, 0.55], [0.08, 0.92]]) {
        ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      break;
    case 'sign':
      ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-s * 0.09, s * 0.35, s * 0.18, s * 0.85);
      ctx.fillStyle = color;
      P(() => { ctx.rect(-s * 0.85, -s * 0.95, s * 1.7, s * 1.35); });
      ctx.fillStyle = '#fff8e6';
      ctx.font = `bold ${s * 1.05}px Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(opts.letter || '茶', 0, -s * 0.24);
      break;
    default:
      P(() => ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2));
  }
}

export function drawProp(ctx, kind, x, y, s, desc) {
  if (!desc.present) return;
  ctx.save();
  ctx.translate(x, y);
  if (desc.flip) ctx.scale(-1, 1);
  if (desc.lit) {
    const glow = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 2.1);
    glow.addColorStop(0, 'rgba(255,214,120,0.4)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, s * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  // soft ground shadow so props sit in the scene
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, s * 1.18, s * 0.85, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  const size = s * desc.scale;
  if (desc.count > 1) {
    drawPropShape(ctx, kind, size * 0.72, desc.color, desc);
    ctx.save(); ctx.translate(-size * 0.95, size * 0.35); drawPropShape(ctx, kind, size * 0.55, desc.color, desc); ctx.restore();
    ctx.save(); ctx.translate(size * 0.95, size * 0.35); drawPropShape(ctx, kind, size * 0.55, desc.color, desc); ctx.restore();
  } else {
    drawPropShape(ctx, kind, size, desc.color, desc);
  }
  if (desc.stripes) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, size * 1.02, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(-size * 1.1, i * size * 0.42 - size * 0.1, size * 2.2, size * 0.2);
    ctx.restore();
  }
  ctx.restore();
}

// ---------- skyline silhouettes ----------

function windows(ctx, rng, x, y, w, h, color) {
  const cols = Math.max(1, Math.floor(w / 16));
  const rows = Math.max(1, Math.floor(h / 20));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if (!rng.chance(0.55)) continue;
    ctx.fillStyle = rng.chance(0.75) ? 'rgba(255,209,102,0.9)' : color;
    ctx.fillRect(x + 5 + i * 16, y + 7 + j * 20, 7, 10);
  }
}

function buildingRow(ctx, rng, theme, x, y, w, h, color, roofs = true) {
  let cx = x;
  while (cx < x + w - 24) {
    const bw = rng.range(38, 74);
    const bh = h * rng.range(0.55, 1);
    ctx.fillStyle = color;
    ctx.fillRect(cx, y + h - bh, bw, bh);
    if (roofs) {
      ctx.beginPath();
      ctx.moveTo(cx - 4, y + h - bh);
      ctx.lineTo(cx + bw / 2, y + h - bh - rng.range(12, 26));
      ctx.lineTo(cx + bw + 4, y + h - bh);
      ctx.closePath(); ctx.fill();
    }
    windows(ctx, rng, cx, y + h - bh, bw, bh, theme.accent2);
    cx += bw + rng.range(2, 10);
  }
}

function treeRow(ctx, rng, x, y, w, h, color, accent) {
  for (let i = 0; i < Math.floor(w / 34); i++) {
    const tx = x + i * 34 + rng.range(-6, 6);
    const th = h * rng.range(0.6, 1.05);
    ctx.strokeStyle = color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tx, y + h); ctx.lineTo(tx, y + h - th * 0.45); ctx.stroke();
    ctx.fillStyle = color;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(tx + rng.range(-10, 10), y + h - th * (0.55 + k * 0.18), th * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    if (rng.chance(0.5)) {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(tx + rng.range(-12, 12), y + h - th * 0.7, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function paintSkyline(ctx, theme, rect, rng) {
  const { x, y, w, h } = rect;
  const horizon = y + h * 0.72;
  const farY = y + h * 0.34;
  // distant ridge / dunes / waves behind everything
  ctx.fillStyle = theme.far;
  ctx.beginPath();
  ctx.moveTo(x, horizon);
  for (let i = 0; i <= 8; i++) {
    const px = x + (w / 8) * i;
    const py = farY + Math.sin(i * 1.7 + rng.range(0, 1)) * h * 0.05 + (i % 2) * h * 0.03;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, horizon);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = theme.mid;
  switch (theme.skyline) {
    case 'harbor': {
      buildingRow(ctx, rng, theme, x, y + h * 0.4, w, h * 0.32, theme.mid);
      // boats with masts on the water line
      for (let i = 0; i < 3; i++) {
        const bx = x + w * (0.18 + i * 0.32) + rng.range(-14, 14);
        const by = horizon + h * 0.05;
        ctx.fillStyle = theme.mid;
        ctx.beginPath();
        ctx.moveTo(bx - 42, by); ctx.lineTo(bx + 42, by); ctx.lineTo(bx + 26, by + 16); ctx.lineTo(bx - 26, by + 16);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = theme.mid; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 62); ctx.stroke();
        ctx.fillStyle = 'rgba(242,234,210,0.85)';
        ctx.beginPath(); ctx.moveTo(bx + 3, by - 60); ctx.lineTo(bx + 3, by - 6); ctx.lineTo(bx + 34, by - 6); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'bamboo': {
      for (let i = 0; i < 26; i++) {
        const bx = x + (w / 26) * i + rng.range(-5, 5);
        const bh = h * rng.range(0.42, 0.66);
        ctx.strokeStyle = theme.mid; ctx.lineWidth = rng.range(4, 7);
        ctx.beginPath(); ctx.moveTo(bx, horizon); ctx.quadraticCurveTo(bx + rng.range(-8, 8), horizon - bh / 2, bx + rng.range(-14, 14), horizon - bh); ctx.stroke();
        ctx.fillStyle = theme.mid;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.ellipse(bx + rng.range(-16, 16), horizon - bh + k * 16, 16, 5, rng.range(-0.7, 0.7), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // observatory dome
      const dx = x + w * 0.72, dy = horizon;
      ctx.fillRect(dx - 34, dy - 74, 68, 74);
      ctx.beginPath(); ctx.arc(dx, dy - 74, 38, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = theme.accent; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(dx, dy - 92); ctx.lineTo(dx + 52, dy - 132); ctx.stroke();
      windows(ctx, rng, dx - 34, dy - 70, 68, 66, theme.accent);
      break;
    }
    case 'dunes': {
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = layer === 2 ? theme.mid : theme.far;
        ctx.beginPath();
        ctx.moveTo(x, horizon);
        for (let i = 0; i <= 6; i++) {
          ctx.quadraticCurveTo(
            x + (w / 6) * (i + 0.5), y + h * (0.44 + layer * 0.09) + Math.sin(i * 2.1 + layer) * 14,
            x + (w / 6) * (i + 1), y + h * (0.52 + layer * 0.08));
        }
        ctx.lineTo(x + w, horizon); ctx.closePath(); ctx.fill();
      }
      // tents and a camel silhouette
      for (let i = 0; i < 3; i++) {
        const tx = x + w * (0.2 + i * 0.3), ty = horizon - 4;
        ctx.fillStyle = theme.mid;
        ctx.beginPath(); ctx.moveTo(tx - 40, ty); ctx.lineTo(tx, ty - 48); ctx.lineTo(tx + 40, ty); ctx.closePath(); ctx.fill();
        ctx.fillStyle = theme.accent;
        ctx.beginPath(); ctx.moveTo(tx - 9, ty); ctx.lineTo(tx, ty - 26); ctx.lineTo(tx + 9, ty); ctx.closePath(); ctx.fill();
      }
      const cx = x + w * 0.55, cy = horizon - 8;
      ctx.fillStyle = theme.mid;
      ctx.beginPath(); ctx.ellipse(cx, cy - 30, 34, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - 8, cy - 46, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 14, cy - 46, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = theme.mid; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(cx + 30, cy - 36); ctx.quadraticCurveTo(cx + 46, cy - 58, cx + 56, cy - 62); ctx.stroke();
      ctx.lineWidth = 5;
      for (const lx of [-24, -12, 16, 28]) { ctx.beginPath(); ctx.moveTo(cx + lx, cy - 20); ctx.lineTo(cx + lx, cy + 6); ctx.stroke(); }
      break;
    }
    case 'coral': {
      // rock arches and coral fans
      for (let i = 0; i < 5; i++) {
        const bx = x + (w / 5) * i + rng.range(0, 30);
        const bh = h * rng.range(0.2, 0.42);
        ctx.fillStyle = theme.mid;
        ctx.beginPath();
        ctx.moveTo(bx, horizon); ctx.quadraticCurveTo(bx + 16, horizon - bh, bx + 42, horizon - bh * 0.8);
        ctx.quadraticCurveTo(bx + 62, horizon - bh * 0.4, bx + 58, horizon);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = theme.accent; ctx.lineWidth = 4;
        for (let k = 0; k < 4; k++) {
          const sx = bx + 12 + k * 12;
          ctx.beginPath(); ctx.moveTo(sx, horizon - bh * 0.55);
          ctx.quadraticCurveTo(sx + rng.range(-12, 12), horizon - bh * 0.85, sx + rng.range(-16, 16), horizon - bh - rng.range(0, 22));
          ctx.stroke();
        }
      }
      // fish silhouettes and bubbles
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 14; i++) {
        ctx.beginPath(); ctx.arc(x + rng.range(0, w), y + rng.range(h * 0.08, h * 0.6), rng.range(1.5, 4.5), 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 6; i++) {
        const fx = x + rng.range(w * 0.08, w * 0.92), fy = y + rng.range(h * 0.14, h * 0.45);
        ctx.fillStyle = theme.accent2;
        ctx.beginPath(); ctx.ellipse(fx, fy, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(fx - 12, fy); ctx.lineTo(fx - 22, fy - 7); ctx.lineTo(fx - 22, fy + 7); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'station': {
      buildingRow(ctx, rng, theme, x, y + h * 0.36, w * 0.62, h * 0.36, theme.mid);
      // clock tower
      const tx = x + w * 0.78;
      ctx.fillStyle = theme.mid;
      ctx.fillRect(tx - 22, y + h * 0.24, 44, h * 0.48);
      ctx.beginPath(); ctx.moveTo(tx - 30, y + h * 0.24); ctx.lineTo(tx, y + h * 0.1); ctx.lineTo(tx + 30, y + h * 0.24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2ead2';
      ctx.beginPath(); ctx.arc(tx, y + h * 0.33, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#33415e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx, y + h * 0.33); ctx.lineTo(tx, y + h * 0.33 - 11);
      ctx.moveTo(tx, y + h * 0.33); ctx.lineTo(tx + 8, y + h * 0.33 + 4); ctx.stroke();
      // train
      const ty = horizon - 6;
      ctx.fillStyle = theme.accent;
      ctx.fillRect(x + w * 0.06, ty - 44, w * 0.52, 36);
      ctx.fillStyle = theme.mid;
      for (let i = 0; i < 6; i++) ctx.fillRect(x + w * 0.09 + i * w * 0.082, ty - 36, w * 0.055, 18);
      ctx.fillStyle = '#22283f';
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x + w * 0.1 + i * w * 0.075, ty - 2, 9, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'greenhouse': {
      // glass dome with ribs
      const dx = x + w / 2, dy = horizon;
      ctx.fillStyle = 'rgba(191,227,192,0.28)';
      ctx.beginPath(); ctx.arc(dx, dy, w * 0.4, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = theme.mid; ctx.lineWidth = 4;
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        ctx.beginPath(); ctx.moveTo(dx, dy);
        ctx.lineTo(dx + Math.cos(a) * w * 0.4, dy + Math.sin(a) * w * 0.4); ctx.stroke();
      }
      for (const rr of [0.16, 0.27, 0.4]) {
        ctx.beginPath(); ctx.arc(dx, dy, w * rr, Math.PI, 0); ctx.stroke();
      }
      treeRow(ctx, rng, x, horizon - h * 0.3, w, h * 0.3, theme.mid, theme.accent2);
      break;
    }
    case 'vineyard': {
      treeRow(ctx, rng, x, y + h * 0.34, w, h * 0.3, theme.far, theme.accent);
      // trellis rows converging
      ctx.strokeStyle = theme.mid; ctx.lineWidth = 4;
      for (let i = 0; i < 7; i++) {
        const px = x + (w / 6) * i;
        ctx.beginPath(); ctx.moveTo(px, horizon); ctx.lineTo(x + w / 2 + (px - x - w / 2) * 0.35, y + h * 0.52); ctx.stroke();
      }
      for (const t of [0.58, 0.66]) {
        ctx.beginPath(); ctx.moveTo(x, y + h * t); ctx.lineTo(x + w, y + h * t); ctx.stroke();
      }
      ctx.fillStyle = theme.mid;
      for (let i = 0; i < 42; i++) {
        ctx.beginPath();
        ctx.arc(x + rng.range(0, w), y + h * rng.range(0.52, 0.7), rng.range(7, 15), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'volcano': {
      const vx = x + w * 0.62;
      ctx.fillStyle = theme.mid;
      ctx.beginPath();
      ctx.moveTo(vx - w * 0.34, horizon); ctx.lineTo(vx - 34, y + h * 0.16);
      ctx.lineTo(vx + 34, y + h * 0.16); ctx.lineTo(vx + w * 0.34, horizon);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7b33';
      ctx.beginPath(); ctx.ellipse(vx, y + h * 0.17, 36, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff7b33'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const off of [-52, -14, 30, 66]) {
        ctx.beginPath(); ctx.moveTo(vx + off * 0.4, y + h * 0.2);
        ctx.quadraticCurveTo(vx + off, y + h * 0.42, vx + off * 1.5, horizon - 6); ctx.stroke();
      }
      // smoke
      ctx.fillStyle = 'rgba(220,210,200,0.35)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(vx + Math.sin(i * 1.4) * 22 + i * 9, y + h * 0.13 - i * 20, 15 + i * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      buildingRow(ctx, rng, theme, x, y + h * 0.48, w * 0.42, h * 0.24, theme.mid);
      break;
    }
    case 'library': {
      for (let i = 0; i < 4; i++) {
        const ix = x + w * (0.14 + i * 0.25) + rng.range(-10, 10);
        const iy = y + h * (0.34 + (i % 2) * 0.14);
        ctx.fillStyle = theme.mid;
        ctx.beginPath();
        ctx.moveTo(ix - 58, iy); ctx.lineTo(ix + 58, iy); ctx.lineTo(ix + 18, iy + 52); ctx.lineTo(ix - 14, iy + 52);
        ctx.closePath(); ctx.fill();
        ctx.fillRect(ix - 30, iy - 62, 60, 62);
        ctx.beginPath(); ctx.moveTo(ix - 38, iy - 62); ctx.lineTo(ix, iy - 92); ctx.lineTo(ix + 38, iy - 62); ctx.closePath(); ctx.fill();
        windows(ctx, rng, ix - 30, iy - 58, 60, 56, theme.accent);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 8; i++) {
        const cxp = x + rng.range(0, w), cyp = y + h * rng.range(0.62, 0.78);
        ctx.beginPath(); ctx.ellipse(cxp, cyp, rng.range(34, 64), 13, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'iceport': {
      // aurora ribbons
      for (let band = 0; band < 3; band++) {
        ctx.strokeStyle = `rgba(123,241,200,${0.34 - band * 0.09})`;
        ctx.lineWidth = 15 - band * 4;
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const px = x + (w / 20) * i;
          const py = y + h * 0.14 + Math.sin(i * 0.7 + band * 1.3) * 22 + band * 20;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // icebergs and a ship
      for (let i = 0; i < 4; i++) {
        const bx = x + (w / 4) * i + rng.range(0, 26);
        const bh = h * rng.range(0.16, 0.3);
        ctx.fillStyle = i % 2 ? '#a8c8dc' : '#c4dde9';
        ctx.beginPath();
        ctx.moveTo(bx, horizon); ctx.lineTo(bx + 30, horizon - bh); ctx.lineTo(bx + 66, horizon - bh * 0.55);
        ctx.lineTo(bx + 92, horizon); ctx.closePath(); ctx.fill();
      }
      const sx = x + w * 0.5, sy = horizon + 4;
      ctx.fillStyle = theme.mid;
      ctx.beginPath(); ctx.moveTo(sx - 70, sy); ctx.lineTo(sx + 70, sy); ctx.lineTo(sx + 48, sy + 22); ctx.lineTo(sx - 48, sy + 22); ctx.closePath(); ctx.fill();
      ctx.fillRect(sx - 40, sy - 34, 80, 34);
      windows(ctx, rng, sx - 40, sy - 32, 80, 30, theme.accent);
      break;
    }
    case 'temple': {
      // stepped pagoda
      const px = x + w * 0.5;
      let tw = w * 0.44;
      for (let tier = 0; tier < 4; tier++) {
        const ty = horizon - tier * h * 0.13;
        ctx.fillStyle = theme.mid;
        ctx.fillRect(px - tw / 2 + 16, ty - h * 0.1, tw - 32, h * 0.1);
        ctx.beginPath();
        ctx.moveTo(px - tw / 2, ty - h * 0.1);
        ctx.quadraticCurveTo(px, ty - h * 0.19, px + tw / 2, ty - h * 0.1);
        ctx.quadraticCurveTo(px, ty - h * 0.13, px - tw / 2, ty - h * 0.1);
        ctx.fill();
        windows(ctx, rng, px - tw / 2 + 20, ty - h * 0.09, tw - 40, h * 0.08, theme.accent);
        tw *= 0.76;
      }
      ctx.strokeStyle = theme.accent; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px, horizon - h * 0.52); ctx.lineTo(px, horizon - h * 0.62); ctx.stroke();
      treeRow(ctx, rng, x, horizon - h * 0.26, w * 0.3, h * 0.26, theme.mid, theme.accent2);
      treeRow(ctx, rng, x + w * 0.7, horizon - h * 0.26, w * 0.3, h * 0.26, theme.mid, theme.accent2);
      break;
    }
    case 'carnival': {
      // ferris wheel
      const fx = x + w * 0.68, fy = y + h * 0.42, fr = h * 0.3;
      ctx.strokeStyle = theme.mid; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(fx, fy, fr * 0.62, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        const gx = fx + Math.cos(a) * fr, gy = fy + Math.sin(a) * fr;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.fillStyle = i % 2 ? theme.accent : theme.accent2;
        ctx.fillRect(gx - 11, gy - 2, 22, 17);
      }
      ctx.strokeStyle = theme.mid; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 44, horizon); ctx.moveTo(fx, fy); ctx.lineTo(fx + 44, horizon); ctx.stroke();
      // striped tents
      for (let i = 0; i < 2; i++) {
        const tx = x + w * (0.16 + i * 0.24), ty = horizon;
        for (let sIdx = 0; sIdx < 6; sIdx++) {
          ctx.fillStyle = sIdx % 2 ? '#f2ead2' : theme.accent2;
          ctx.beginPath();
          ctx.moveTo(tx, ty - 74);
          ctx.lineTo(tx - 52 + sIdx * 17.3, ty);
          ctx.lineTo(tx - 52 + (sIdx + 1) * 17.3, ty);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = theme.mid;
        ctx.beginPath(); ctx.moveTo(tx - 12, ty); ctx.lineTo(tx, ty - 34); ctx.lineTo(tx + 12, ty); ctx.closePath(); ctx.fill();
      }
      break;
    }
    default:
      buildingRow(ctx, rng, theme, x, y + h * 0.4, w, h * 0.32, theme.mid);
      treeRow(ctx, rng, x, horizon - h * 0.24, w, h * 0.24, theme.mid, theme.accent);
  }
}

// ---------- full scene ----------

export function paintScene(ctx, theme, rect, era, diffs) {
  const { x, y, w, h } = rect;
  const rng = makeRng(`paint:${theme.id}`);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(0.72, theme.sky[1]);
  sky.addColorStop(1, theme.ground);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // stars / sparkles
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 46; i++) {
    const sx = x + rng.range(0, w), sy = y + rng.range(0, h * 0.42);
    ctx.globalAlpha = rng.range(0.25, 0.9);
    ctx.beginPath(); ctx.arc(sx, sy, rng.range(0.8, 2), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // moon with halo (same in both eras)
  const mx = x + w * 0.84, my = y + h * 0.15;
  const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 64);
  halo.addColorStop(0, 'rgba(255,240,200,0.55)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(mx, my, 64, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf3d0';
  ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200,180,140,0.5)';
  for (const [dx, dy, r] of [[-7, -4, 4], [6, 7, 3], [9, -8, 2.4]]) {
    ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2); ctx.fill();
  }

  // clouds and birds
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  for (let i = 0; i < 5; i++) {
    const cxp = x + rng.range(w * 0.05, w * 0.95), cyp = y + rng.range(h * 0.05, h * 0.3);
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(cxp + k * 22 - 30, cyp + rng.range(-4, 4), rng.range(20, 34), rng.range(8, 13), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,30,50,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const bx = x + rng.range(w * 0.08, w * 0.8), by = y + rng.range(h * 0.08, h * 0.32);
    ctx.beginPath();
    ctx.moveTo(bx - 8, by); ctx.quadraticCurveTo(bx - 2, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 5, bx + 8, by);
    ctx.stroke();
  }

  paintSkyline(ctx, theme, rect, rng);

  // ground with a winding path and texture
  const horizon = y + h * 0.72;
  ctx.fillStyle = theme.ground;
  ctx.fillRect(x, horizon, w, h * 0.28);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.42, horizon);
  ctx.quadraticCurveTo(x + w * 0.52, y + h * 0.86, x + w * 0.38, y + h);
  ctx.lineTo(x + w * 0.66, y + h);
  ctx.quadraticCurveTo(x + w * 0.6, y + h * 0.86, x + w * 0.58, horizon);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(x + rng.range(0, w), horizon + rng.range(2, h * 0.27), rng.range(2, 7), rng.range(1, 2.6), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // water / light reflections on the ground band
  ctx.strokeStyle = 'rgba(255,240,200,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const ry = horizon + rng.range(6, h * 0.24);
    const rx = x + rng.range(0, w * 0.9);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + rng.range(18, 52), ry); ctx.stroke();
  }

  // festoon string lights across the top (identical in both eras)
  for (const [yOff, sag] of [[0.05, 0.075], [0.13, 0.06]]) {
    ctx.strokeStyle = 'rgba(20,18,30,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + h * yOff);
    ctx.quadraticCurveTo(x + w / 2, y + h * (yOff + sag), x + w + 4, y + h * yOff);
    ctx.stroke();
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      const px = x + w * t;
      const py = y + h * yOff + Math.sin(t * Math.PI) * h * sag * 0.92;
      ctx.fillStyle = i % 2 ? theme.accent : theme.accent2;
      ctx.beginPath(); ctx.arc(px, py + 5, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.35)';
      ctx.beginPath(); ctx.arc(px, py + 5, 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  // foreground dressing: a fence line, lamp posts and crates along the
  // bottom edge, identical in both eras, so the ground band feels inhabited
  ctx.fillStyle = 'rgba(12,12,24,0.55)';
  ctx.fillRect(x, y + h - 26, w, 26);
  ctx.fillRect(x, y + h - 40, w, 5);
  for (let i = 0; i < 18; i++) {
    ctx.fillRect(x + (w / 18) * i + 6, y + h - 44, 5, 44);
  }
  for (const fx of [0.08, 0.5, 0.92]) {
    const lx = x + w * fx;
    ctx.strokeStyle = 'rgba(12,12,24,0.8)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(lx, y + h); ctx.lineTo(lx, y + h * 0.8); ctx.stroke();
    const lampGlow = ctx.createRadialGradient(lx, y + h * 0.78, 2, lx, y + h * 0.78, 42);
    lampGlow.addColorStop(0, 'rgba(255,214,120,0.75)');
    lampGlow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath(); ctx.arc(lx, y + h * 0.78, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.beginPath(); ctx.arc(lx, y + h * 0.78, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(12,12,24,0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(lx, y + h * 0.78, 11, 0, Math.PI * 2); ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const cxp = x + rng.range(w * 0.04, w * 0.9);
    const cs = rng.range(20, 34);
    ctx.fillStyle = 'rgba(70,48,28,0.85)';
    ctx.fillRect(cxp, y + h - 26 - cs, cs, cs);
    ctx.strokeStyle = 'rgba(30,20,10,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cxp, y + h - 26 - cs, cs, cs);
    ctx.beginPath();
    ctx.moveTo(cxp, y + h - 26 - cs); ctx.lineTo(cxp + cs, y + h - 26);
    ctx.moveTo(cxp + cs, y + h - 26 - cs); ctx.lineTo(cxp, y + h - 26);
    ctx.stroke();
  }

  // decoy props: same in both eras, kept clear of the difference slots
  const decoyRng = makeRng(`decoys:${theme.id}`);
  let placed = 0;
  for (let tries = 0; tries < 120 && placed < 19; tries++) {
    const px = decoyRng.range(0.06, 0.94);
    const py = decoyRng.range(0.14, 0.92);
    if (diffs.some((d) => Math.hypot(d.x - px, (d.y - py) * 1.4) < 0.13)) continue;
    const kind = decoyRng.pick(theme.props);
    drawProp(ctx, kind, x + px * w, y + py * h, w * decoyRng.range(0.026, 0.038), {
      present: true, color: decoyRng.pick(['#e8e2cf', theme.accent, theme.accent2, '#b9b3a0']),
      scale: 1, flip: decoyRng.chance(0.4), stripes: false, lit: false, count: 1, letter: theme.sign,
    });
    placed++;
  }

  // the ten differences themselves
  const baseSize = w * 0.047;
  for (const d of diffs) {
    const desc = era === 'then' ? d.then : d.now;
    drawProp(ctx, d.kind, x + (d.x + desc.dx) * w, y + d.y * h, baseSize, desc);
  }

  // era treatment: THEN is sepia-worn, NOW is vivid
  if (era === 'then') {
    ctx.fillStyle = 'rgba(146,104,52,0.34)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(80,54,26,0.16)';
    for (let i = 0; i < 130; i++) {
      ctx.fillRect(x + rng.range(0, w), y + rng.range(0, h), rng.range(1, 3), rng.range(1, 3));
    }
  } else {
    ctx.fillStyle = 'rgba(90,160,255,0.06)';
    ctx.fillRect(x, y, w, h);
  }
  const vig = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.42, x + w / 2, y + h / 2, h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}
