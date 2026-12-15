import { isPaused } from './run';
import { getSpeed } from './speed';

// Механическая рука: основание у слова кода, кисть тянется к ячейке памяти, берёт бирку и переносит её.
// Координаты берутся заново каждый кадр: холст сдвинули — рука едет вместе с ним.
// На паузе замирает, смена скорости действует сразу.

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface Pt {
  x: number;
  y: number;
}

/** Точка, которая считается каждый кадр (элемент мог сдвинуться). null — элемента нет. */
export type PtFn = () => Pt | null;

export interface Arm {
  /** Довести кисть до точки to за ms (при обычной скорости). */
  reach: (to: PtFn, ms: number) => Promise<void>;
  /** Сложить руку у основания. */
  home: (ms: number) => Promise<void>;
  /** Взять бирку с текстом: она висит на кисти. */
  hold: (text: string) => void;
  /** Отпустить бирку. */
  release: () => void;
  remove: () => void;
}

/** Руки, которые сейчас на экране, по предметам. */
const arms = new Map<string, Set<Arm>>();

/** Убрать руки предмета (при остановке и сбросе). */
export function cancelArms(scope: string): void {
  for (const arm of [...(arms.get(scope) ?? [])]) arm.remove();
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Локоть двухзвенной руки: звенья одной длины, локоть поднят вверх. */
function elbowOf(b: Pt, t: Pt, len: number): Pt {
  const dx = t.x - b.x;
  const dy = t.y - b.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const h = Math.sqrt(Math.max(0, len * len - (d / 2) ** 2));
  // Перпендикуляр к отрезку, смотрящий вверх.
  let nx = -dy / d;
  let ny = dx / d;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { x: b.x + dx / 2 + nx * h, y: b.y + dy / 2 + ny * h };
}

/** Рука с основанием в точке base. В покое кисть сложена рядом с основанием. */
export function createArm(scope: string, base: PtFn): Arm {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'arm');
  const upper = document.createElementNS(SVG_NS, 'line');
  const lower = document.createElementNS(SVG_NS, 'line');
  upper.setAttribute('class', 'arm-link');
  lower.setAttribute('class', 'arm-link');
  const joints = [0, 1, 2].map(() => {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('class', 'arm-joint');
    c.setAttribute('r', '4');
    return c;
  });
  joints[0].setAttribute('r', '6');
  svg.append(upper, lower, ...joints);
  document.body.appendChild(svg);

  const tag = document.createElement('div');
  tag.className = 'flyer flyer-name arm-tag';
  tag.hidden = true;
  document.body.appendChild(tag);

  const rest: PtFn = () => {
    const b = base();
    return b && { x: b.x + 26, y: b.y - 34 };
  };
  let from: PtFn = rest;
  let to: PtFn = rest;
  let progress = 1;
  let duration = 1;
  let done: (() => void) | null = null;
  let last = performance.now();
  let frame = 0;
  let removed = false;

  const set = (el: Element, attrs: Record<string, number>) => {
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  };

  const draw = (now: number) => {
    const dt = now - last;
    last = now;
    if (progress < 1 && !isPaused(scope)) {
      progress = Math.min(1, progress + (dt * getSpeed()) / duration);
    }
    const b = base();
    const p = from();
    const q = to();
    if (b && p && q) {
      const k = ease(progress);
      const tip = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
      const len = Math.max(48, Math.hypot(tip.x - b.x, tip.y - b.y) * 0.62);
      const e = elbowOf(b, tip, len);
      set(upper, { x1: b.x, y1: b.y, x2: e.x, y2: e.y });
      set(lower, { x1: e.x, y1: e.y, x2: tip.x, y2: tip.y });
      set(joints[0], { cx: b.x, cy: b.y });
      set(joints[1], { cx: e.x, cy: e.y });
      set(joints[2], { cx: tip.x, cy: tip.y });
      tag.style.transform = `translate(${tip.x - tag.offsetWidth / 2}px, ${tip.y + 4}px)`;
    }
    if (progress >= 1 && done) {
      const d = done;
      done = null;
      d();
    }
    if (!removed) frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  const arm: Arm = {
    reach: (target, ms) =>
      new Promise((resolve) => {
        if (removed) return resolve();
        // Новое движение начинается оттуда, где кисть сейчас.
        const p0 = from();
        const q0 = to();
        const k = ease(progress);
        const now = p0 && q0 ? { x: p0.x + (q0.x - p0.x) * k, y: p0.y + (q0.y - p0.y) * k } : null;
        const startFn = progress >= 1 ? to : () => now;
        from = startFn;
        to = target;
        progress = 0;
        duration = Math.max(1, ms);
        done = resolve;
      }),
    home: (ms) => arm.reach(rest, ms),
    hold: (text) => {
      tag.textContent = text;
      tag.hidden = false;
    },
    release: () => {
      tag.hidden = true;
    },
    remove: () => {
      if (removed) return;
      removed = true;
      cancelAnimationFrame(frame);
      svg.remove();
      tag.remove();
      arms.get(scope)?.delete(arm);
      const d = done;
      done = null;
      d?.();
    },
  };
  if (!arms.has(scope)) arms.set(scope, new Set());
  arms.get(scope)?.add(arm);
  return arm;
}

/** Центр элемента. */
export const centerOf = (r: DOMRect): Pt => ({
  x: r.left + r.width / 2,
  y: r.top + r.height / 2,
});
