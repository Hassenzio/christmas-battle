// Motore Web Audio API per smartphone (iOS Safari + Android Chrome):
// zero file esterni, volume compresso e nitido, sblocco affidabile al primo gesto,
// SFX arcade anni '90 + loop natalizio chiptune opzionale.

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let muted = false;
let bgTimer: number | null = null;
let bgStep = 0;

try {
  muted = localStorage.getItem('cb_muted') === '1';
} catch {
  muted = false;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.72;
    masterGain.connect(comp);
    comp.connect(ctx.destination);
  }
  return ctx;
}

function getActiveCtx(): AudioContext | null {
  if (muted) return null;
  const c = ensureContext();
  if (!c) return null;
  if (c.state === 'suspended') {
    void c.resume().catch(() => undefined);
  }
  return c;
}

export function isAudioRunning(): boolean {
  return Boolean(ctx && ctx.state === 'running');
}

export function unlockAudio(): boolean {
  const c = ensureContext();
  if (!c) return false;
  if (c.state !== 'running') {
    void c.resume().catch(() => undefined);
  }
  try {
    // Silent 1-sample buffer unlock required by iOS Safari
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* ignore */
  }
  return c.state === 'running';
}

export function isMuted(): boolean {
  return muted;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'triangle',
  gain = 0.24,
  delay = 0,
  slideTo?: number,
) {
  const c = getActiveCtx();
  if (!c || !masterGain) return;
  try {
    const now = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + dur + 0.03);
  } catch {
    /* ignore */
  }
}

// Subtle festive Jingle-style chiptune ambience (very gentle, pauses when hidden/muted)
const BG_NOTES = [
  659.25, 659.25, 659.25, 0,
  659.25, 659.25, 659.25, 0,
  659.25, 783.99, 523.25, 587.33,
  659.25, 0, 0, 0,
  698.46, 698.46, 698.46, 698.46,
  698.46, 659.25, 659.25, 659.25,
  659.25, 587.33, 587.33, 659.25,
  587.33, 0, 783.99, 0,
];

export function startBgMusic(): void {
  if (muted || typeof window === 'undefined' || bgTimer !== null) return;
  bgTimer = window.setInterval(() => {
    if (muted || document.visibilityState === 'hidden') return;
    const c = ensureContext();
    if (!c || c.state !== 'running') return;
    const f = BG_NOTES[bgStep % BG_NOTES.length];
    bgStep += 1;
    if (f > 0) {
      tone(f, 0.16, 'sine', 0.045, 0);
    }
  }, 280);
}

export function stopBgMusic(): void {
  if (bgTimer !== null) {
    window.clearInterval(bgTimer);
    bgTimer = null;
  }
}

export function toggleMute(): boolean {
  muted = !muted;
  try {
    localStorage.setItem('cb_muted', muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  const c = ensureContext();
  if (masterGain && c) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, c.currentTime, 0.02);
  }
  if (muted) {
    stopBgMusic();
  } else {
    unlockAudio();
    sfx.audioOn();
    startBgMusic();
  }
  return muted;
}

export const sfx = {
  audioOn: () => {
    tone(523.25, 0.1, 'triangle', 0.28, 0);
    tone(659.25, 0.1, 'triangle', 0.28, 0.07);
    tone(1046.5, 0.22, 'sine', 0.3, 0.14);
  },
  tap: () => tone(560, 0.065, 'triangle', 0.22, 0, 760),
  selectHover: () => {
    tone(480, 0.055, 'square', 0.16, 0, 720);
    tone(880, 0.06, 'triangle', 0.18, 0.04);
  },
  fighterLock: () => {
    tone(392, 0.1, 'square', 0.18, 0);
    tone(523.25, 0.12, 'triangle', 0.26, 0.07);
    tone(659.25, 0.14, 'triangle', 0.28, 0.14);
    tone(783.99, 0.34, 'triangle', 0.32, 0.21);
    tone(1046.5, 0.4, 'sine', 0.2, 0.21);
  },
  roundStart: () => {
    tone(392, 0.1, 'square', 0.18, 0);
    tone(523.25, 0.1, 'square', 0.18, 0.11);
    tone(659.25, 0.12, 'triangle', 0.28, 0.22);
    tone(783.99, 0.36, 'triangle', 0.32, 0.34);
  },
  questionOpen: () => {
    tone(659.25, 0.11, 'triangle', 0.26, 0);
    tone(987.77, 0.2, 'sine', 0.28, 0.08);
  },
  hop: () => tone(280, 0.12, 'sine', 0.24, 0, 580),
  tick: (urgent = false) =>
    tone(urgent ? 1040 : 720, 0.07, urgent ? 'square' : 'triangle', urgent ? 0.2 : 0.14),
  correct: () => {
    tone(523.25, 0.13, 'triangle', 0.28, 0);
    tone(659.25, 0.13, 'triangle', 0.28, 0.08);
    tone(783.99, 0.18, 'triangle', 0.3, 0.16);
    tone(1046.5, 0.28, 'sine', 0.26, 0.24);
  },
  wrong: () => {
    tone(220, 0.18, 'sawtooth', 0.2, 0, 145);
    tone(155, 0.28, 'sawtooth', 0.2, 0.12, 95);
  },
  drumroll: () => {
    for (let i = 0; i < 10; i++) {
      tone(120 + (i % 2) * 22, 0.048, 'square', 0.09, i * 0.065);
    }
  },
  reveal: () => {
    tone(392, 0.12, 'triangle', 0.26, 0);
    tone(523.25, 0.24, 'triangle', 0.3, 0.09);
  },
  fanfare: () => {
    tone(523.25, 0.16, 'triangle', 0.28, 0);
    tone(659.25, 0.16, 'triangle', 0.28, 0.12);
    tone(783.99, 0.18, 'triangle', 0.3, 0.24);
    tone(1046.5, 0.58, 'triangle', 0.34, 0.36);
    tone(783.99, 0.58, 'sine', 0.22, 0.36);
  },
  powerCharge: () => {
    tone(180, 0.55, 'sawtooth', 0.18, 0, 740);
    tone(270, 0.55, 'triangle', 0.2, 0.06, 1100);
  },
  impact: () => {
    tone(150, 0.34, 'sawtooth', 0.34, 0, 38);
    tone(95, 0.42, 'sine', 0.32, 0.02, 28);
  },
  whoosh: () => tone(240, 0.24, 'triangle', 0.2, 0, 960),
  sleighLaunch: () => {
    // Festive sleigh bells + rising takeoff whoosh + bright major fanfare
    tone(1318.5, 0.09, 'sine', 0.2, 0);
    tone(1567.98, 0.09, 'sine', 0.2, 0.08);
    tone(1318.5, 0.09, 'sine', 0.2, 0.16);
    tone(220, 0.42, 'triangle', 0.22, 0.22, 1180);
    tone(523.25, 0.16, 'triangle', 0.28, 0.42);
    tone(659.25, 0.16, 'triangle', 0.28, 0.54);
    tone(783.99, 0.18, 'triangle', 0.3, 0.66);
    tone(1046.5, 0.52, 'triangle', 0.34, 0.78);
    tone(1318.5, 0.48, 'sine', 0.22, 0.78);
  },
  giftReverse: () => {
    // Festive Christmas bell fanfare + magic reverse swoosh
    tone(523.25, 0.12, 'triangle', 0.28, 0);
    tone(659.25, 0.12, 'triangle', 0.28, 0.08);
    tone(783.99, 0.14, 'triangle', 0.3, 0.16);
    tone(1046.5, 0.22, 'sine', 0.32, 0.24);
    tone(1318.5, 0.36, 'sine', 0.28, 0.34, 987.77);
    tone(880, 0.22, 'triangle', 0.24, 0.44, 1567.98);
    tone(1046.5, 0.48, 'triangle', 0.34, 0.56);
    tone(659.25, 0.45, 'sine', 0.22, 0.56);
  },
  powerSignature: (motif: 'fire' | 'koala' | 'arrow' | 'ribbon' | 'digital' | 'sun' | 'tropical' | 'alchemy' | 'cosmic') => {
    if (motif === 'fire') {
      tone(110, 0.55, 'sawtooth', 0.26, 0, 420);
      tone(220, 0.4, 'triangle', 0.22, 0.14, 880);
      tone(70, 0.5, 'sawtooth', 0.24, 0.28, 35);
    } else if (motif === 'koala') {
      tone(520, 0.22, 'sine', 0.26, 0, 260);
      tone(340, 0.45, 'triangle', 0.28, 0.14, 140);
      tone(780, 0.28, 'sine', 0.18, 0.32, 1180);
    } else if (motif === 'arrow') {
      tone(1280, 0.16, 'sawtooth', 0.2, 0, 180);
      tone(1480, 0.16, 'sawtooth', 0.22, 0.18, 160);
      tone(1680, 0.24, 'sawtooth', 0.26, 0.36, 95);
    } else if (motif === 'ribbon') {
      tone(660, 0.24, 'sine', 0.22, 0, 990);
      tone(880, 0.24, 'triangle', 0.2, 0.16, 520);
      tone(1046, 0.34, 'sine', 0.24, 0.3, 1320);
    } else if (motif === 'digital') {
      for (let i = 0; i < 6; i++) {
        tone(i % 2 === 0 ? 1120 : 440, 0.055, 'square', 0.16, i * 0.065, i % 2 === 0 ? 1760 : 220);
      }
      tone(240, 0.28, 'sawtooth', 0.2, 0.42, 80);
    } else if (motif === 'sun') {
      tone(220, 0.38, 'triangle', 0.28, 0, 560);
      tone(560, 0.52, 'sine', 0.28, 0.22, 310);
      tone(440, 0.35, 'triangle', 0.2, 0.45, 220);
    } else if (motif === 'alchemy') {
      tone(320, 0.16, 'sine', 0.24, 0, 740);
      tone(480, 0.18, 'triangle', 0.22, 0.12, 980);
      tone(720, 0.32, 'sine', 0.26, 0.24, 1420);
      tone(180, 0.28, 'sawtooth', 0.14, 0.36, 90);
    } else if (motif === 'cosmic') {
      tone(140, 0.48, 'sawtooth', 0.3, 0, 42);
      tone(880, 0.22, 'square', 0.2, 0.06, 180);
      tone(1320, 0.34, 'triangle', 0.24, 0.18, 220);
      tone(65, 0.52, 'sine', 0.34, 0.28, 28);
    } else {
      // tropical cha-cha-cha
      tone(392, 0.11, 'triangle', 0.26, 0);
      tone(493.88, 0.11, 'triangle', 0.26, 0.12);
      tone(587.33, 0.12, 'square', 0.2, 0.24);
      tone(659.25, 0.14, 'triangle', 0.28, 0.34);
      tone(783.99, 0.28, 'sine', 0.28, 0.46);
    }
  },
  manaThresholdReady: () => {
    // Bright heroic charge chime indicating MANAPOWER is unlocked!
    tone(440, 0.12, 'triangle', 0.28, 0);
    tone(554.37, 0.12, 'triangle', 0.28, 0.08);
    tone(659.25, 0.14, 'triangle', 0.3, 0.16);
    tone(880, 0.36, 'sine', 0.34, 0.24);
    tone(1318.5, 0.34, 'sine', 0.2, 0.26);
  },
  giftReverseTierReady: (tier: number) => {
    const base = tier >= 3 ? 659.25 : tier === 2 ? 587.33 : 523.25;
    tone(base, 0.11, 'square', 0.18, 0);
    tone(base * 1.25, 0.12, 'triangle', 0.28, 0.09);
    tone(base * 1.5, 0.15, 'triangle', 0.3, 0.18);
    tone(base * 2, 0.42, 'sine', 0.32, 0.27);
  },
  tabooBuzz: () => {
    // Classic loud Taboo game-show buzzer!
    tone(145, 0.45, 'sawtooth', 0.38, 0, 128);
    tone(152, 0.45, 'square', 0.28, 0, 134);
  },
  batonPass: () => {
    tone(587.33, 0.1, 'triangle', 0.26, 0);
    tone(880, 0.12, 'triangle', 0.28, 0.08);
    tone(1174.66, 0.28, 'sine', 0.32, 0.16);
  },
};
