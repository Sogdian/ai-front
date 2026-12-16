import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { log } from './log';
import { useScope } from './scope';
import { getZoom } from './zoom';

/** Размер окна хранится отдельно для каждого предмета мира. */
const storageKey = (scope: string) => `jsplaybook.frame.${scope}`;
const MIN_W = 720;
const MIN_H = 480;

/** Что считается нажимаемым: клик мимо всего этого снимает выделение. */
const CLICKABLE = '.tok-click, .cell-click, .resist, .scrub, button, input, label, .frame-grip, .side-split';

interface Size {
  w: number;
  h: number;
}

function loadSize(key: string): Size | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (v && typeof v === 'object' && 'w' in v && 'h' in v && typeof v.w === 'number' && typeof v.h === 'number') {
      return { w: v.w, h: v.h };
    }
  } catch {
    // испорченная запись: берём размер по умолчанию
  }
  return null;
}

interface DragState {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Окно сцены: по размеру содержимого, код виден целиком. Уголком справа внизу окно можно увеличить,
 * размер хранится в localStorage.
 * Клик по пустому месту страницы вызывает onEmptyClick (сцена снимает выделение).
 */
export function Frame({ children, onEmptyClick }: { children: ReactNode; onEmptyClick: () => void }) {
  const scope = useScope();
  const ref = useRef<HTMLElement | null>(null);
  const [size, setSize] = useState<Size | null>(() => loadSize(storageKey(scope.id)));
  const sizeRef = useRef(size);
  const drag = useRef<DragState | null>(null);
  const emptyRef = useRef(onEmptyClick);
  useLayoutEffect(() => {
    emptyRef.current = onEmptyClick;
  });

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(CLICKABLE)) return;
      emptyRef.current();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // Провода и подсказки пересчитываются по событию resize окна браузера: при смене размера сцены — тоже.
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('resize'));
  }, [size]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // Холст может быть уменьшен или увеличен: экранные пиксели переводятся в размер окна.
    const z = getZoom();
    const next = {
      w: Math.max(MIN_W, Math.round((d.w + e.clientX - d.x) / z)),
      h: Math.max(MIN_H, Math.round((d.h + e.clientY - d.y) / z)),
    };
    sizeRef.current = next;
    setSize(next);
  };

  const finish = () => {
    if (!drag.current) return;
    drag.current = null;
    const s = sizeRef.current;
    if (!s) return;
    localStorage.setItem(storageKey(scope.id), JSON.stringify(s));
    log('frame', { scope: scope.id, w: s.w, h: s.h });
  };

  return (
    <main
      ref={ref}
      className="frame"
      // Размер уголком — только «не меньше»: код и память всегда видны целиком, без прокрутки.
      style={size ? { minWidth: size.w, minHeight: size.h, flex: 'none' } : undefined}
    >
      {children}
      <div
        className="frame-grip"
        data-id="frame:grip"
        title="Потяни: размер окна"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
    </main>
  );
}
