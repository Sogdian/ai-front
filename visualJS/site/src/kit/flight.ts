import { cancelArms } from './arm';
import { samplePath } from './routes';
import { track } from './run';
import { scaled } from './speed';
import { getZoom } from './zoom';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Полёты, которые идут прямо сейчас, и предмет, которому каждый принадлежит. */
const running = new Map<Animation, string>();

/** Оборвать полёты предмета scope: его летящие копии, огоньки и руки исчезают сразу. Другие предметы не трогаются. */
export function cancelFlights(scope: string): void {
  for (const [animation, owner] of [...running]) {
    if (owner === scope) animation.cancel();
  }
  cancelArms(scope);
}

/**
 * Летящее едет вместе с холстом: холст сдвинули (например, на паузе) — копия сдвигается следом.
 * Мир после каждого сдвига шлёт событие resize.
 */
function followCanvas(scope: string, els: (HTMLElement | SVGElement)[]): () => void {
  const host = document.querySelector(`[data-scope="${CSS.escape(scope)}"]`);
  if (!host) return () => undefined;
  const r0 = host.getBoundingClientRect();
  const onMove = () => {
    const r = host.getBoundingClientRect();
    const shift = `${r.left - r0.left}px ${r.top - r0.top}px`;
    for (const el of els) el.style.translate = shift;
  };
  window.addEventListener('resize', onMove);
  return () => window.removeEventListener('resize', onMove);
}

/** Цвет летящего: значения оранжевые, имена (например, имя свойства) синие. */
export type Tone = 'value' | 'name';

/** Копия значения едет по пути d (путь прокладывает сцена — по свободным местам). */
export function flyAlong({
  scope,
  d,
  text,
  duration = 750,
  tone = 'value',
}: {
  /** Предмет, которому принадлежит полёт: cancelFlights(scope) обрывает только его полёты. */
  scope: string;
  d: string;
  text: string;
  duration?: number;
  tone?: Tone;
}): Promise<void> {
  if (!d) return Promise.resolve();

  const el = document.createElement('div');
  el.className = tone === 'name' ? 'flyer flyer-name' : 'flyer';
  el.textContent = text;
  document.body.appendChild(el);
  const w = el.offsetWidth;
  const h = el.offsetHeight;

  const points = samplePath(d, 40);
  const zoom = getZoom();
  const frames: Keyframe[] = points.map(([x, y], i) => {
    const t = i / (points.length - 1);
    const scale = zoom * (1 + 0.12 * Math.sin(Math.PI * t));
    return {
      transform: `translate(${x - w / 2}px, ${y - h / 2}px) scale(${scale})`,
      opacity: Math.min(1, 0.5 + t * 6),
    };
  });

  const animation = el.animate(frames, { duration: scaled(duration), easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
  running.set(animation, scope);
  track(animation, scope);
  const unfollow = followCanvas(scope, [el]);
  const remove = () => {
    running.delete(animation);
    unfollow();
    el.remove();
  };
  return animation.finished.then(remove, remove);
}

/** Огонёк бежит по проводу d; сам провод на это время подсвечивается. */
export function pulseAlong({
  scope,
  d,
  reverse = false,
  duration = 560,
  tone = 'value',
}: {
  scope: string;
  d: string;
  reverse?: boolean;
  duration?: number;
  tone?: Tone;
}): Promise<void> {
  if (!d) return Promise.resolve();

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'flight-layer');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('class', tone === 'name' ? 'pulse-path pulse-name' : 'pulse-path');
  svg.appendChild(path);
  document.body.appendChild(svg);

  const dot = document.createElement('div');
  dot.className = tone === 'name' ? 'pulse-dot pulse-name' : 'pulse-dot';
  document.body.appendChild(dot);

  const points = samplePath(d, 40);
  if (reverse) points.reverse();
  const frames: Keyframe[] = points.map(([x, y]) => ({ transform: `translate(${x - 5}px, ${y - 5}px)` }));

  const glow = path.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], {
    duration: scaled(duration + 200),
    fill: 'forwards',
  });
  track(glow, scope);
  const animation = dot.animate(frames, { duration: scaled(duration), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
  running.set(animation, scope);
  track(animation, scope);
  const unfollow = followCanvas(scope, [dot, svg]);
  const remove = () => {
    running.delete(animation);
    unfollow();
    dot.remove();
    setTimeout(() => svg.remove(), scaled(220));
  };
  return animation.finished.then(remove, remove);
}
