// ui.js — shared canvas drawing helpers: parchment panels, brass buttons,
// star ratings and the atlas stamp. Everything is vector-drawn at runtime.

export const INK = '#f2ead2';
export const DIM = '#b9b3a0';
export const GOLD = '#ffd166';
export const PANEL = 'rgba(24,28,48,0.92)';
export const EDGE = '#4a5278';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, r = 12) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function text(ctx, str, x, y, { size = 16, color = INK, align = 'left', weight = 'normal', font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function button(ctx, b, hover, { fill = '#2c3357', edge = EDGE, color = INK, size = 16 } = {}) {
  roundRect(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.fillStyle = hover ? '#3d4670' : fill;
  ctx.fill();
  ctx.strokeStyle = hover ? GOLD : edge;
  ctx.lineWidth = hover ? 2 : 1.5;
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size, color, align: 'center', weight: 'bold' });
}

export function drawStar(ctx, x, y, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? GOLD : 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#b8860b' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function starsRow(ctx, x, y, count, r = 9, gap = 24) {
  for (let i = 0; i < 3; i++) drawStar(ctx, x + i * gap, y, r, i < count);
}

// The collection stamp: a perforated gold seal that lights up in the atlas
// when its difference has been repaired.
export function drawStamp(ctx, x, y, r, lit, label = '') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = lit ? '#8a5a13' : 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = lit ? GOLD : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = lit ? GOLD : 'rgba(255,255,255,0.1)';
  ctx.fill();
  if (label) {
    text(ctx, label, x, y + 1, {
      size: Math.max(9, r * 0.72), align: 'center', weight: 'bold',
      color: lit ? '#5c3d05' : 'rgba(255,255,255,0.45)',
    });
  }
  ctx.restore();
}

export function progressBar(ctx, x, y, w, h, frac, color = GOLD) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}
