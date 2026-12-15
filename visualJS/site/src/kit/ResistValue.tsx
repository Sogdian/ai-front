import { useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { anchor, useAnchors } from './anchors';
import { cx } from './cx';
import { rubber, springBack } from './motion';
import { hoverHandlers, useScene, type HintContent } from './scene';

interface ResistValueProps {
  id: string;
  /** Строка кода: на ней краснеет напряжение (CSS-переменная --strain). */
  lineId: string;
  entity?: string;
  hint?: HintContent;
  lit?: boolean;
  /** Отпустили или просто нажали: попытка изменить не удалась. */
  onResist: () => void;
  children: ReactNode;
}

interface DragState {
  x: number;
  y: number;
  dx: number;
  dy: number;
  ox: number;
  oy: number;
  raf: number;
}

/** Значение константы: тянется туго, дрожит и пружиной возвращается назад. */
export function ResistValue({ id, lineId, entity, hint, lit, onResist, children }: ResistValueProps) {
  const at = useAnchors();
  const scene = useScene();
  const el = useRef<HTMLSpanElement | null>(null);
  const drag = useRef<DragState | null>(null);

  const setRef = useCallback(
    (node: HTMLSpanElement | null) => {
      el.current = node;
      const release = anchor(id)(node);
      return () => {
        el.current = null;
        release?.();
      };
    },
    [id],
  );

  useEffect(
    () => () => {
      if (drag.current) cancelAnimationFrame(drag.current.raf);
    },
    [],
  );

  // Каждый кадр, пока держат: сдвиг с сопротивлением и дрожь тем сильнее, чем дальше тянут.
  const render = () => {
    const d = drag.current;
    const node = el.current;
    if (!d || !node) return;
    const strain = Math.min(1, Math.hypot(d.dx, d.dy) / 140);
    const jitter = strain * 2.4;
    d.ox = rubber(d.dx) + (Math.random() - 0.5) * jitter;
    d.oy = rubber(d.dy, 16) + (Math.random() - 0.5) * jitter;
    node.style.transform = `translate(${d.ox}px, ${d.oy}px)`;
    at.getAnchor(lineId)?.style.setProperty('--strain', strain.toFixed(3));
    d.raf = requestAnimationFrame(render);
  };

  const onPointerDown = (e: PointerEvent<HTMLSpanElement>) => {
    if (scene.busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    scene.hover(null);
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, ox: 0, oy: 0, raf: 0 };
    drag.current.raf = requestAnimationFrame(render);
  };

  const onPointerMove = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
  };

  const finish = () => {
    const d = drag.current;
    const node = el.current;
    drag.current = null;
    if (!d || !node) return;
    cancelAnimationFrame(d.raf);
    at.getAnchor(lineId)?.style.setProperty('--strain', '0');
    void springBack(node, d.ox, d.oy);
    onResist();
  };

  return (
    <span
      ref={setRef}
      data-id={id}
      className={cx('tok t-val resist', lit && 'tok-lit', scene.busy && 'tok-wait')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      {...hoverHandlers(scene, hint, entity)}
    >
      {children}
    </span>
  );
}
