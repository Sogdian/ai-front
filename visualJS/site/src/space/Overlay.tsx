import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { cancelFlights } from '../kit/flight';
import { log } from '../kit/log';
import { scaled } from '../kit/speed';
import { exhibits } from './exhibits';
import type { HallApi } from './Hall';

/** Где окно, если сжать его в точку p. */
function shrinkTo(el: HTMLElement, p: { x: number; y: number }): string {
  const r = el.getBoundingClientRect();
  return `translate(${p.x - (r.left + r.width / 2)}px, ${p.y - (r.top + r.height / 2)}px) scale(0.04)`;
}

/**
 * Раскрытый предмет на весь экран: окно примера вырастает из бутона.
 * Клик мимо окна или Esc — окно сворачивается обратно в бутон, потом onClosed.
 */
export function Overlay({
  id,
  hallApi,
  closeRef,
  onClosed,
}: {
  id: string;
  hallApi: RefObject<HallApi | null>;
  closeRef: RefObject<(() => void) | null>;
  onClosed: () => void;
}) {
  const ex = exhibits.find((e) => e.id === id);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const played = useRef(false);
  const closing = useRef(false);
  const downOnBg = useRef(false);
  const closedRef = useRef(onClosed);
  useLayoutEffect(() => {
    closedRef.current = onClosed;
  });

  const frameEl = () => boxRef.current?.querySelector<HTMLElement>('.frame') ?? null;

  useLayoutEffect(() => {
    if (played.current) return;
    played.current = true;
    bgRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: scaled(320), easing: 'ease-out' });
    const el = frameEl();
    const p = hallApi.current?.pointOf(id);
    if (!el || !p) return;
    el.animate(
      [
        { transform: shrinkTo(el, p), opacity: 0, borderRadius: '50%' },
        { opacity: 1, offset: 0.3 },
        { transform: 'none', opacity: 1, borderRadius: '4px' },
      ],
      { duration: scaled(560), easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
  }, [id, hallApi]);

  useEffect(() => {
    const close = () => {
      if (closing.current) return;
      closing.current = true;
      cancelFlights();
      const done = () => closedRef.current();
      bgRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: scaled(380), fill: 'forwards' });
      const el = frameEl();
      const p = hallApi.current?.pointOf(id);
      if (!el || !p) {
        done();
        return;
      }
      el.animate([{ transform: 'none', opacity: 1 }, { transform: shrinkTo(el, p), opacity: 0, borderRadius: '50%' }], {
        duration: scaled(400),
        easing: 'cubic-bezier(.5,0,.8,.4)',
        fill: 'forwards',
      }).finished.then(done, done);
    };
    closeRef.current = close;

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      log('exhibit', { action: 'close', id });
      close();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (closeRef.current === close) closeRef.current = null;
    };
  }, [id, hallApi, closeRef]);

  if (!ex) return null;
  const Scene = ex.Scene;
  return (
    <div
      className="overlay"
      ref={boxRef}
      onPointerDown={(e) => {
        downOnBg.current = e.target === bgRef.current;
      }}
    >
      <div
        className="overlay-bg"
        ref={bgRef}
        data-id="overlay:bg"
        onClick={(e) => {
          // Нажал в окне, отпустил снаружи (например, тянул уголок) — это не клик мимо.
          const ok = downOnBg.current || !e.isTrusted;
          downOnBg.current = false;
          if (ok) closeRef.current?.();
        }}
      />
      <Scene />
      <p className="overlay-help">Свернуть — клик мимо окна или Esc</p>
    </div>
  );
}
