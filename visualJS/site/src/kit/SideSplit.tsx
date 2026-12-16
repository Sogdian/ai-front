import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { log } from './log';
import { useScope } from './scope';
import { getZoom } from './zoom';

// Граница между кодом и памятью: тянешь — одна колонка шире, другая уже, окно того же размера.
// Колонка кода не бывает уже самого кода. Ширины хранятся в localStorage отдельно для каждого предмета.

const storageKey = (scope: string) => `jsplaybook.split.${scope}`;
const MIN_SIDE = 240;

interface Split {
  l: number;
  s: number;
}

function loadSplit(key: string): Split | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (v && typeof v === 'object' && 'l' in v && 's' in v && typeof v.l === 'number' && typeof v.s === 'number') {
      return { l: v.l, s: v.s };
    }
  } catch {
    // испорченная запись: ширины по умолчанию
  }
  return null;
}

const apply = (stage: HTMLElement, { l, s }: Split) => {
  stage.style.gridTemplateColumns = `minmax(max-content, ${l}px) minmax(${s}px, 1fr)`;
};

interface Drag {
  x: number;
  l: number;
  s: number;
  minL: number;
}

/** Ставится внутрь колонки кода (.left) — у её правого края. */
export function SideSplit() {
  const scope = useScope();
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const last = useRef<Split | null>(null);

  const stageOf = () => ref.current?.closest<HTMLElement>('.stage') ?? null;

  useLayoutEffect(() => {
    const stage = stageOf();
    const saved = loadSplit(storageKey(scope.id));
    if (stage && saved) {
      apply(stage, saved);
      window.dispatchEvent(new Event('resize'));
    }
    // Только при первом показе.
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const stage = stageOf();
    const left = stage?.children[0];
    const side = stage?.querySelector<HTMLElement>(':scope > .side');
    const code = stage?.querySelector<HTMLElement>('.code');
    if (!(left instanceof HTMLElement) || !side || !code) return;
    drag.current = {
      x: e.clientX,
      l: left.offsetWidth,
      s: side.offsetWidth,
      // Уже кода колонку не сжать: код всегда виден целиком.
      minL: code.scrollWidth + (left.offsetWidth - code.clientWidth),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const stage = stageOf();
    if (!d || !stage) return;
    const total = d.l + d.s;
    const l = Math.round(Math.min(Math.max(d.l + (e.clientX - d.x) / getZoom(), d.minL), total - MIN_SIDE));
    const next = { l, s: total - l };
    last.current = next;
    apply(stage, next);
    window.dispatchEvent(new Event('resize'));
  };

  const finish = () => {
    if (!drag.current) return;
    drag.current = null;
    const s = last.current;
    if (!s) return;
    localStorage.setItem(storageKey(scope.id), JSON.stringify(s));
    log('split', { scope: scope.id, ...s });
  };

  return (
    <div
      ref={ref}
      className="side-split"
      data-id="split:side"
      title="Потяни: ширина кода и памяти"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    />
  );
}
