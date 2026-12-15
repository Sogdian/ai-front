import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { anchor } from './anchors';
import { cx } from './cx';
import { hoverHandlers, useScene, type HintContent } from './scene';

interface ScrubValueProps {
  id: string;
  entity?: string;
  hint?: HintContent;
  lit?: boolean;
  value: number;
  min: number;
  max: number;
  /** Сколько пикселей тянуть на одну единицу. */
  pxPerStep?: number;
  /** Тянут: значение меняется на лету. */
  onScrub: (value: number) => void;
  onScrubEnd: (value: number) => void;
  /** Нажали, не потянув. */
  onTap: () => void;
}

interface DragState {
  x: number;
  start: number;
  last: number;
  moved: boolean;
}

/** Число, которое можно тянуть влево-вправо. Новое значение падает сверху, старое выпадает. */
export function ScrubValue(props: ScrubValueProps) {
  const { id, entity, hint, lit, value, min, max, pxPerStep = 22, onScrub, onScrubEnd, onTap } = props;
  const scene = useScene();
  const drag = useRef<DragState | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [ghost, setGhost] = useState<{ value: number; key: number } | null>(null);
  const prev = useRef(value);

  useEffect(() => {
    if (prev.current !== value && !scrubbing) setGhost({ value: prev.current, key: performance.now() });
    prev.current = value;
  }, [value, scrubbing]);

  const onPointerDown = (e: PointerEvent<HTMLSpanElement>) => {
    if (scene.busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    scene.hover(null);
    drag.current = { x: e.clientX, start: value, last: value, moved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true;
      setScrubbing(true);
    }
    if (!d.moved) return;
    const next = Math.max(min, Math.min(max, d.start + Math.round(dx / pxPerStep)));
    if (next !== d.last) {
      d.last = next;
      onScrub(next);
    }
  };

  const finish = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      setScrubbing(false);
      onScrubEnd(d.last);
    } else {
      onTap();
    }
  };

  return (
    <span
      ref={anchor(id)}
      data-id={id}
      className={cx('tok t-val scrub', scrubbing && 'scrubbing', lit && 'tok-lit', scene.busy && 'tok-wait')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      {...hoverHandlers(scene, hint, entity)}
    >
      <span key={value} className={scrubbing ? 'flip' : 'drop-in'}>
        {value}
      </span>
      {ghost && (
        <span key={ghost.key} className="ghost" onAnimationEnd={() => setGhost(null)}>
          {ghost.value}
        </span>
      )}
    </span>
  );
}
