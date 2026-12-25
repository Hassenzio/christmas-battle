// Sintesi Web Audio API leggera: zero file esterni, zero licenze.

let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('cb_muted') === '1';
} catch {
  muted = false;
}

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

export function unlockAudio(): void {
  const c = getCtx();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    g.gain.value = 0.0001;
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.01);
  } catch {
    /* ignore */
  }
}

export function isMuted(): boolean {
  return muted;
}

export function toggleMute(): boolean {
  muted = !muted;
  try {
    localStorage.setItem('cb_muted', muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.14, delay = 0, slideTo?: number) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, now);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(now);
  o.stop(now + dur + 0.02);
}

export const sfx = {
  tap: () => tone(520, 0.06, 'triangle', 0.09, 0, 660),
  hop: () => tone(260, 0.11, 'sine', 0.11, 0, 520),
  tick: (urgent = false) => tone(urgent ? 980 : 680, 0.065, urgent ? 'square' : 'triangle', urgent ? 0.08 : 0.05),
  correct: () => {
    tone(523.25, 0.14, 'triangle', 0.14, 0);
    tone(659.25, 0.14, 'triangle', 0.14, 0.08);
    tone(783.99, 0.25, 'triangle', 0.15, 0.16);
  },
  wrong: () => {
    tone(220, 0.18, 'sawtooth', 0.1, 0, 150);
    tone(160, 0.26, 'sawtooth', 0.1, 0.12, 110);
  },
  drumroll: () => {
    for (let i = 0; i < 10; i++) {
      tone(110 + (i % 2) * 18, 0.045, 'square', 0.035, i * 0.065);
    }
  },
  reveal: () => {
    tone(392, 0.12, 'triangle', 0.13, 0);
    tone(523.25, 0.22, 'triangle', 0.15, 0.09);
  },
  fanfare: () => {
    tone(523.25, 0.16, 'triangle', 0.15, 0);
    tone(659.25, 0.16, 'triangle', 0.15, 0.12);
    tone(783.99, 0.18, 'triangle', 0.16, 0.24);
    tone(1046.5, 0.55, 'triangle', 0.18, 0.36);
    tone(783.99, 0.55, 'sine', 0.1, 0.36);
  },
  powerCharge: () => {
    tone(180, 0.55, 'sawtooth', 0.08, 0, 720);
    tone(270, 0.55, 'triangle', 0.09, 0.06, 1080);
  },
  impact: () => {
    tone(150, 0.32, 'sawtooth', 0.22, 0, 38);
    tone(95, 0.4, 'sine', 0.2, 0.02, 28);
  },
  whoosh: () => tone(240, 0.24, 'triangle', 0.09, 0, 920),
};
