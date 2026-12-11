// Звуки считаются на лету через Web Audio: файлов нет.
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function audio(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, duration: number, type: OscillatorType, volume: number, slideTo?: number): void {
  if (!enabled) return;
  const c = audio();
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export const sfx = {
  tick: () => tone(1400, 0.035, 'square', 0.02),
  step: () => tone(620, 0.09, 'triangle', 0.05),
  pop: () => tone(480, 0.12, 'sine', 0.07, 900),
  drop: () => tone(340, 0.16, 'sine', 0.06, 150),
  whoosh: () => tone(300, 0.3, 'sine', 0.03, 1100),
  stop: () => tone(520, 0.2, 'triangle', 0.05, 160),
  buzz: () => {
    tone(85, 0.32, 'sawtooth', 0.06, 62);
    tone(92, 0.32, 'square', 0.025, 70);
  },
  done: () => {
    tone(880, 0.12, 'sine', 0.05);
    setTimeout(() => tone(1320, 0.2, 'sine', 0.05), 90);
  },
};
