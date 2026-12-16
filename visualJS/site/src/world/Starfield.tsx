import { useEffect, useRef } from 'react';

// Звёздное небо за шаром: звёзды и туманности лежат на далёкой небесной сфере. Когда шар вращают, небо
// поворачивается медленнее, когда мир двигают — сдвигается чуть-чуть: так видно глубину. Звёзды мерцают.

const DEG = Math.PI / 180;
/** Во сколько раз небо поворачивается медленнее шара. */
const SKY_TURN = 0.3;
/** Какую долю сдвига мира проходит небо. */
const SKY_PAN = 0.08;

interface Star {
  x: number;
  y: number;
  z: number;
  /** Радиус, px. */
  r: number;
  color: string;
  /** Скорость и сдвиг мерцания. */
  tw: number;
  ph: number;
  a: number;
}

interface Glow {
  x: number;
  y: number;
  z: number;
  /** Угловой радиус, рад. */
  size: number;
  rgb: string;
  a: number;
}

/** Одинаковое небо при каждом заходе. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLORS = ['#ffffff', '#ffffff', '#dfe8ff', '#bcd2ff', '#9fc0ff', '#fff2dc', '#ffd9b0', '#ffc2a0'];

function makeSky() {
  const rnd = seeded(42);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const stars: Star[] = [];
  const add = (x: number, y: number, z: number, small: boolean) => {
    const len = Math.hypot(x, y, z);
    const bright = !small && rnd() < 0.035;
    stars.push({
      x: x / len,
      y: y / len,
      z: z / len,
      r: bright ? 1.1 + rnd() * 1.3 : small ? 0.3 + rnd() * 0.5 : 0.35 + rnd() * 0.8,
      color: COLORS[Math.floor(rnd() * COLORS.length)],
      tw: 0.4 + rnd() * 2.2,
      ph: rnd() * Math.PI * 2,
      a: bright ? 0.9 : 0.35 + rnd() * 0.6,
    });
  };
  // Звёзды по всему небу.
  for (let i = 0; i < 6000; i++) {
    const u = rnd() * 2 - 1;
    const t = rnd() * Math.PI * 2;
    const k = Math.sqrt(1 - u * u);
    add(k * Math.cos(t), u, k * Math.sin(t), false);
  }
  // Млечный Путь: густая полоса мелких звёзд вдоль наклонного большого круга.
  const tilt = 28 * DEG;
  const band = (t: number, off: number): [number, number, number] => {
    const x = Math.cos(t);
    const z = Math.sin(t);
    const y = off;
    return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), z];
  };
  for (let i = 0; i < 5000; i++) add(...band(rnd() * Math.PI * 2, gauss() * 0.09), true);
  // Туманности: цветные облака света, больше всего — вдоль полосы.
  const glows: Glow[] = [];
  const tints = ['120, 80, 210', '70, 110, 230', '200, 90, 160', '90, 60, 180', '40, 140, 200'];
  for (let i = 0; i < 26; i++) {
    const [x, y, z] = band(rnd() * Math.PI * 2, gauss() * 0.12);
    glows.push({ x, y, z, size: 0.12 + rnd() * 0.28, rgb: tints[i % tints.length], a: 0.05 + rnd() * 0.07 });
  }
  for (let i = 0; i < 8; i++) {
    const u = rnd() * 2 - 1;
    const t = rnd() * Math.PI * 2;
    const k = Math.sqrt(1 - u * u);
    glows.push({ x: k * Math.cos(t), y: u, z: k * Math.sin(t), size: 0.2 + rnd() * 0.3, rgb: tints[(i + 2) % tints.length], a: 0.03 + rnd() * 0.04 });
  }
  return { stars, glows };
}

const sky = makeSky();

export function Starfield({ getTurn }: { getTurn: () => { x: number; y: number; rx: number; ry: number } }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const fit = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    const resizer = new ResizeObserver(fit);
    resizer.observe(canvas);
    fit();

    let frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const { x: panX, y: panY, rx, ry } = getTurn();
      const ax = rx * SKY_TURN * DEG;
      const ay = ry * SKY_TURN * DEG;
      const sx = Math.sin(ax);
      const cxr = Math.cos(ax);
      const sy = Math.sin(ay);
      const cyr = Math.cos(ay);
      // Поворот, как у шара: rotateX(ax) rotateY(ay).
      const turn = (x: number, y: number, z: number): [number, number, number] => {
        const x1 = x * cyr + z * sy;
        const z1 = -x * sy + z * cyr;
        return [x1, y * cxr - z1 * sx, y * sx + z1 * cxr];
      };
      const f = Math.max(w, h) * 0.5;
      const cx = w / 2 + panX * SKY_PAN;
      const cy = h / 2 + panY * SKY_PAN;
      const t = now / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      for (const g of sky.glows) {
        const [x, y, z] = turn(g.x, g.y, g.z);
        if (z < 0.1) continue;
        const px = cx + (f * x) / z;
        const py = cy + (f * y) / z;
        const r = (f * g.size) / z;
        if (px < -r || px > w + r || py < -r || py > h + r) continue;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
        grad.addColorStop(0, `rgba(${g.rgb}, ${g.a})`);
        grad.addColorStop(0.5, `rgba(${g.rgb}, ${g.a * 0.4})`);
        grad.addColorStop(1, `rgba(${g.rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
      }

      for (const s of sky.stars) {
        const [x, y, z] = turn(s.x, s.y, s.z);
        if (z < 0.05) continue;
        const px = cx + (f * x) / z;
        const py = cy + (f * y) / z;
        if (px < -4 || px > w + 4 || py < -4 || py > h + 4) continue;
        const a = still ? s.a : s.a * (0.6 + 0.4 * Math.sin(t * s.tw + s.ph));
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        if (s.r < 0.9) {
          ctx.fillRect(px - s.r, py - s.r, s.r * 2, s.r * 2);
        } else {
          // Яркая звезда: ореол и лучи.
          ctx.globalAlpha = a * 0.18;
          ctx.beginPath();
          ctx.arc(px, py, s.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = a * 0.35;
          ctx.fillRect(px - s.r * 4, py - 0.35, s.r * 8, 0.7);
          ctx.fillRect(px - 0.35, py - s.r * 4, 0.7, s.r * 8);
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(px, py, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
    };
    // getTurn читает камеру через ref.
  }, []);

  return <canvas className="starfield" ref={ref} />;
}
