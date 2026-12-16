import { pausableSleep } from './run';
import { scaled } from './speed';

/** Пауза между шагами; длина зависит от скорости движений. С scope — стоит, пока предмет на паузе. */
export const sleep = (ms: number, scope?: string) =>
  scope ? pausableSleep(scope, scaled(ms)) : new Promise<void>((resolve) => setTimeout(resolve, scaled(ms)));

/** Резиновое сопротивление: чем дальше тянешь, тем меньше прибавляется сдвиг (не больше max). */
export function rubber(distance: number, max = 26): number {
  const k = Math.abs(distance) / max;
  return Math.sign(distance) * max * (1 - 1 / (k * 0.7 + 1));
}

/** Пружина: элемент возвращается на место с затухающими колебаниями. */
export function springBack(el: HTMLElement, x0: number, y0: number): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const k = Math.exp(-t * 6) * Math.cos(t * 40);
      el.style.transform = `translate(${x0 * k}px, ${y0 * k}px)`;
      if (t < 0.85) {
        requestAnimationFrame(frame);
      } else {
        el.style.transform = '';
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

/** Тряска по горизонтали с затуханием: «нельзя». */
export function shake(el: HTMLElement | undefined, amp = 7, duration = 460): void {
  if (!el) return;
  const steps = 10;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = i === steps ? 0 : (i % 2 === 0 ? 1 : -1) * amp * (1 - i / steps);
    frames.push({ transform: `translateX(${x}px)` });
  }
  el.animate(frames, { duration, easing: 'linear' });
}

/** Мелкая частая дрожь. */
export function vibrate(el: HTMLElement | undefined, amp = 1.8, duration = 340): void {
  if (!el) return;
  const steps = 14;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = i === steps ? 0 : amp;
    const x = (Math.random() - 0.5) * 2 * a;
    const y = (Math.random() - 0.5) * 2 * a;
    frames.push({ transform: `translate(${x}px, ${y}px)` });
  }
  el.animate(frames, { duration, easing: 'linear' });
}

/** Вспышка цветом и свечением. */
export function flash(el: HTMLElement | undefined, colorOrVar: string, duration = 600): void {
  if (!el) return;
  // var(--name) → цвет текущей темы: в кадрах анимации переменные не везде раскрываются.
  const m = /^var\((--[\w-]+)\)$/.exec(colorOrVar);
  const color = m ? getComputedStyle(el).getPropertyValue(m[1]).trim() || colorOrVar : colorOrVar;
  el.animate(
    [
      { color, filter: `drop-shadow(0 0 0 ${color})` },
      { color, filter: `drop-shadow(0 0 10px ${color})`, offset: 0.25 },
      { filter: 'drop-shadow(0 0 0 transparent)' },
    ],
    { duration, easing: 'ease-out' },
  );
}
