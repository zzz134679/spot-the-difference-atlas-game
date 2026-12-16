// audio.js — every sound is synthesized with WebAudio: no audio files, no
// network. A find rings a pentatonic chime that climbs with the combo, a
// mistake thuds, and a repaired scene plays a small fanfare.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.16, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export const sfx = {
  click() { tone(660, { type: 'triangle', dur: 0.08, gain: 0.08 }); },
  find(combo = 1) {
    const base = PENTA[Math.min(PENTA.length - 1, combo - 1)];
    tone(base, { dur: 0.35, gain: 0.18 });
    tone(base * 1.5, { dur: 0.4, gain: 0.12, delay: 0.06 });
    tone(base * 2, { type: 'triangle', dur: 0.45, gain: 0.1, delay: 0.12 });
  },
  repair() {
    tone(392, { type: 'triangle', dur: 0.5, gain: 0.1, slide: 392 });
    tone(1568, { dur: 0.5, gain: 0.06, delay: 0.1 });
  },
  miss() { tone(160, { type: 'square', dur: 0.18, gain: 0.07, slide: -60 }); },
  hint() { tone(1046.5, { dur: 0.3, gain: 0.1 }); tone(1568, { dur: 0.35, gain: 0.08, delay: 0.09 }); },
  tick() { tone(880, { type: 'square', dur: 0.05, gain: 0.045 }); },
  stamp() { tone(220, { type: 'triangle', dur: 0.15, gain: 0.16, slide: -80 }); tone(1318.5, { dur: 0.3, gain: 0.08, delay: 0.05 }); },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.55, gain: 0.14, delay: i * 0.11 }));
  },
  lose() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.5, gain: 0.12, delay: i * 0.16 }));
  },
};
