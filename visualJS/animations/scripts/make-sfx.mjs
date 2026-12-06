// Синтез мягких звуков jsPlaybook: public/sfx/*.wav (моно, 44.1 кГц, 16 бит).
// Ничего не скачивается — каждый звук считается формулой.
// Запуск из visualJS/animations: node scripts/make-sfx.mjs
import fs from "node:fs";
import path from "node:path";

const SR = 44100;
const OUT = path.resolve("public/sfx");
fs.mkdirSync(OUT, { recursive: true });

// Детерминированный шум: звук одинаковый при каждой пересборке.
let seed = 20261206;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
};

const render = (dur, fn) => {
  const n = Math.round(dur * SR);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / SR);
  return a;
};
const lowpass = (a, hz) => {
  const k = Math.exp((-2 * Math.PI * hz) / SR);
  let y = 0;
  return a.map((v) => (y = (1 - k) * v + k * y));
};
const highpass = (a, hz) => {
  const lp = lowpass(a, hz);
  return a.map((v, i) => v - lp[i]);
};
const mix = (...parts) => {
  const n = Math.max(...parts.map(([a]) => a.length));
  const out = new Float32Array(n);
  for (const [a, g] of parts)
    for (let i = 0; i < a.length; i++) out[i] += a[i] * g;
  return out;
};
// Синус с меняющейся частотой (фаза накапливается — без щелчков).
const sweep = (dur, freq, env) => {
  let ph = 0;
  return render(dur, (t) => {
    ph += (2 * Math.PI * freq(t)) / SR;
    return Math.sin(ph) * env(t);
  });
};
const attack = (t, a) => 1 - Math.exp(-t / a);

const write = (name, data, gain) => {
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const k = peak > 0 ? gain / peak : 0;
  const fade = Math.round(0.006 * SR);
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + data.length * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) {
    const tail = Math.min(1, (data.length - i) / fade);
    const v = Math.max(-1, Math.min(1, data[i] * k * tail));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, `${name}.wav`), buf);
  console.log(`${name}.wav  ${(data.length / SR).toFixed(2)} s`);
};

// Глухой удар клавиши: низкое «тело» + мягкий щелчок.
const thock = (base, decay, clickAmp) =>
  mix(
    [
      sweep(
        0.2,
        (t) => base + base * 0.8 * Math.exp(-t / 0.012),
        (t) => Math.exp(-t / decay) * attack(t, 0.0008),
      ),
      1,
    ],
    [
      lowpass(
        render(0.05, (t) => noise() * Math.exp(-t / 0.003)),
        3200,
      ),
      clickAmp,
    ],
    [
      sweep(
        0.05,
        () => 2300,
        (t) => Math.exp(-t / 0.007),
      ),
      0.08,
    ],
  );

write("thock", thock(150, 0.035, 0.55), 0.85);
write("tap", thock(240, 0.022, 0.4), 0.6);

// Клавиша садится в гнездо: удар + короткий звонкий щелчок.
write(
  "snap",
  mix(
    [thock(170, 0.03, 0.5), 1],
    [
      highpass(
        render(0.03, (t) => noise() * Math.exp(-t / 0.0018)),
        2200,
      ),
      0.45,
    ],
    [
      sweep(
        0.12,
        () => 1650,
        (t) => Math.exp(-t / 0.022) * attack(t, 0.001),
      ),
      0.18,
    ],
  ),
  0.85,
);

// Копия выходит из клавиши: «пузырёк» вверх по частоте.
write(
  "pop",
  mix(
    [
      sweep(
        0.14,
        (t) => 330 + 520 * (1 - Math.exp(-t / 0.024)),
        (t) => Math.exp(-t / 0.038) * attack(t, 0.003),
      ),
      1,
    ],
    [
      sweep(
        0.14,
        (t) => 2 * (330 + 520 * (1 - Math.exp(-t / 0.024))),
        (t) => Math.exp(-t / 0.02) * attack(t, 0.003),
      ),
      0.18,
    ],
  ),
  0.5,
);

// Полёт: шум, ограниченный по частотам, нарастает и стихает.
write(
  "whoosh",
  highpass(
    lowpass(
      render(0.42, (t) => noise() * Math.sin((Math.PI * t) / 0.42) ** 2),
      1500,
    ),
    260,
  ),
  0.32,
);

// Строка появилась в консоли: две короткие ноты вверх.
const blip = (hz, delay) =>
  render(0.26, (t) => {
    const u = t - delay;
    if (u < 0) return 0;
    return (
      Math.sin(2 * Math.PI * hz * u) * Math.exp(-u / 0.05) * attack(u, 0.002)
    );
  });
write("print", mix([blip(880, 0), 0.6], [blip(1320, 0.05), 1]), 0.3);

// Переменная исчезла: тон вниз.
write(
  "vanish",
  sweep(
    0.26,
    (t) => 640 * Math.exp(-t / 0.12) + 160,
    (t) => Math.exp(-t / 0.1) * attack(t, 0.004),
  ),
  0.35,
);

// Финал: два мягких колокольчика (ми и си второй октавы).
const bell = (hz, delay) =>
  render(1.6, (t) => {
    const u = t - delay;
    if (u < 0) return 0;
    const e = Math.exp(-u / 0.55) * attack(u, 0.004);
    return (
      e *
      (Math.sin(2 * Math.PI * hz * u) +
        0.25 * Math.sin(2 * Math.PI * hz * 2.01 * u) * Math.exp(-u / 0.2))
    );
  });
write("chime", mix([bell(659.25, 0), 1], [bell(987.77, 0.09), 0.8]), 0.4);
