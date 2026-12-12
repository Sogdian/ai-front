import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type WheelEvent } from 'react';
import { setActiveScope } from '../kit/anchors';
import { cx } from '../kit/cx';
import { log, registerReplay } from '../kit/log';
import { ScopeContext } from '../kit/scope';
import { allItems, zones, type Exhibit } from './exhibits';

// Плоский мир: разделы учебника — области на полу, в них предметы-функции, всегда раскрытые.
// Предмет перед зрителем стоит ровно и работает; остальные развёрнуты к нему, как объёмные плиты.
// Двигаться: тянуть фон, колесо, ← → (A D) — к соседнему предмету, клик по предмету — подойти.

const FOCUS_KEY = 'jsplaybook.world.focus';
/** Пока центр предмета в этой доле его размера от центра экрана, предмет стоит ровно. */
const DEAD = 0.3;
/** На каком расстоянии (в размерах предмета) поворот доходит до предела. */
const RANGE = 0.9;
const MAX_Y = 38;
const MAX_X = 18;
const SHRINK = 0.14;
/** Насколько развёрнутый предмет подтягивается к центру (в его размерах): соседи видны по краям. */
const PULL = 0.3;
const DIM = 0.45;
const TOPBAR = 60;

interface Size {
  w: number;
  h: number;
}

/** Размер предмета по умолчанию: по экрану, чтобы по бокам были видны соседи. */
function itemSize(): Size {
  const vw = window.innerWidth;
  const vh = window.innerHeight - TOPBAR;
  return {
    w: Math.round(Math.min(1180, Math.max(760, vw - 560))),
    h: Math.round(Math.min(760, Math.max(460, vh - 210))),
  };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && t.closest('input, textarea') !== null;

interface Drag {
  id: number;
  x: number;
  y: number;
  left: number;
  top: number;
  moved: boolean;
}

export function World() {
  const worldRef = useRef<HTMLDivElement | null>(null);
  const items = useRef(new Map<string, HTMLDivElement>());
  const bodies = useRef(new Map<string, HTMLDivElement>());
  const [size, setSize] = useState<Size>(itemSize);
  const [active, setActive] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const glide = useRef(0);
  const frame = useRef(0);

  /** Повернуть предметы по их месту на экране и решить, какой стоит перед зрителем. */
  const layout = () => {
    const world = worldRef.current;
    if (!world) return;
    const vx = world.scrollLeft + world.clientWidth / 2;
    const vy = world.scrollTop + world.clientHeight / 2;
    let best: string | null = null;
    let bestDist = Infinity;
    for (const ex of allItems) {
      const el = items.current.get(ex.id);
      const body = bodies.current.get(ex.id);
      if (!el || !body) continue;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const dx = el.offsetLeft + w / 2 - vx;
      const dy = el.offsetTop + h / 2 - vy;
      const tx = clamp((Math.abs(dx) - w * DEAD) / (w * RANGE), 0, 1);
      const ty = clamp((Math.abs(dy) - h * DEAD) / (h * RANGE), 0, 1);
      const t = Math.min(1, Math.hypot(tx, ty));
      if (t === 0) {
        // Ровно, без transform: координаты слов и ячеек внутри точные.
        body.style.transform = '';
        body.style.filter = '';
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          best = ex.id;
        }
      } else {
        body.style.transform =
          `perspective(1600px) translate(${-Math.sign(dx) * tx * w * PULL}px, ${-Math.sign(dy) * ty * h * PULL}px) ` +
          `rotateY(${-Math.sign(dx) * tx * MAX_Y}deg) rotateX(${Math.sign(dy) * ty * MAX_X}deg) scale(${1 - SHRINK * t})`;
        body.style.filter = `brightness(${1 - DIM * t})`;
      }
    }
    if (best !== activeRef.current) {
      activeRef.current = best;
      setActiveScope(best ?? '');
      setActive(best);
      if (best) {
        localStorage.setItem(FOCUS_KEY, best);
        log('focus', { id: best });
      }
    }
  };

  const scheduleLayout = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      layout();
    });
  };

  const logMove = () => {
    const world = worldRef.current;
    if (world) log('move', { x: Math.round(world.scrollLeft), y: Math.round(world.scrollTop) });
  };

  /** Встать перед предметом: плавно или сразу. */
  const goTo = (id: string, smooth = true) => {
    const world = worldRef.current;
    const el = items.current.get(id);
    if (!world || !el) return;
    cancelAnimationFrame(glide.current);
    const toX = el.offsetLeft + el.offsetWidth / 2 - world.clientWidth / 2;
    const toY = el.offsetTop + el.offsetHeight / 2 - world.clientHeight / 2;
    if (!smooth) {
      world.scrollLeft = toX;
      world.scrollTop = toY;
      layout();
      return;
    }
    const fromX = world.scrollLeft;
    const fromY = world.scrollTop;
    const t0 = performance.now();
    const duration = clamp(Math.hypot(toX - fromX, toY - fromY) * 0.45, 260, 700);
    const step = (now: number) => {
      const e = easeInOut(Math.min(1, (now - t0) / duration));
      world.scrollLeft = fromX + (toX - fromX) * e;
      world.scrollTop = fromY + (toY - fromY) * e;
      if (e < 1) glide.current = requestAnimationFrame(step);
      else logMove();
    };
    glide.current = requestAnimationFrame(step);
  };

  /** Ближайший к центру экрана предмет и насколько он далеко (в своих размерах). */
  const nearest = (): { id: string; far: number } | null => {
    const world = worldRef.current;
    if (!world) return null;
    const vx = world.scrollLeft + world.clientWidth / 2;
    const vy = world.scrollTop + world.clientHeight / 2;
    let best: { id: string; far: number } | null = null;
    for (const ex of allItems) {
      const el = items.current.get(ex.id);
      if (!el) continue;
      const fx = Math.abs(el.offsetLeft + el.offsetWidth / 2 - vx) / el.offsetWidth;
      const fy = Math.abs(el.offsetTop + el.offsetHeight / 2 - vy) / el.offsetHeight;
      const far = Math.max(fx, fy);
      if (!best || far < best.far) best = { id: ex.id, far };
    }
    return best;
  };

  const goNeighbor = (dir: 1 | -1) => {
    const from = activeRef.current ?? nearest()?.id;
    const i = allItems.findIndex((ex) => ex.id === from);
    const next = allItems[clamp(i + dir, 0, allItems.length - 1)];
    if (next) goTo(next.id);
  };

  // Первый показ: встать перед предметом, у которого стоял в прошлый раз.
  useLayoutEffect(() => {
    const saved = localStorage.getItem(FOCUS_KEY);
    const first = allItems.find((ex) => ex.id === saved) ?? allItems[0];
    goTo(first.id, false);
    // Только при первом показе.
  }, []);

  // Окно браузера поменяло размер: предметы тоже, предмет перед зрителем остаётся в центре.
  useEffect(() => {
    const onResize = () => setSize(itemSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useLayoutEffect(() => {
    if (activeRef.current) goTo(activeRef.current, false);
    else layout();
    // Только при смене размера предметов.
  }, [size]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.repeat) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') goNeighbor(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') goNeighbor(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    const unregister = registerReplay('move', (rec) => {
      const world = worldRef.current;
      if (!world || typeof rec.x !== 'number' || typeof rec.y !== 'number') return;
      cancelAnimationFrame(glide.current);
      world.scrollLeft = rec.x;
      world.scrollTop = rec.y;
      layout();
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unregister();
      cancelAnimationFrame(glide.current);
      cancelAnimationFrame(frame.current);
    };
    // Обработчики читают всё через ref.
  }, []);

  // ---------- тянуть фон ----------

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target instanceof Element ? e.target : null;
    // Внутри предмета перед зрителем — работа с примером, а не ходьба.
    if (target?.closest('.item-on, button, input')) return;
    const world = worldRef.current;
    if (!world) return;
    cancelAnimationFrame(glide.current);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: world.scrollLeft, top: world.scrollTop, moved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const world = worldRef.current;
    if (!d || !world) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.moved = true;
      world.setPointerCapture(d.id);
      world.classList.add('world-drag');
    }
    world.scrollLeft = d.left - (e.clientX - d.x);
    world.scrollTop = d.top - (e.clientY - d.y);
  };

  const onPointerUp = () => {
    const d = drag.current;
    const world = worldRef.current;
    drag.current = null;
    if (!d?.moved || !world) return;
    world.classList.remove('world-drag');
    if (world.hasPointerCapture(d.id)) world.releasePointerCapture(d.id);
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    // Отпустил рядом с предметом — встать перед ним.
    const near = nearest();
    if (near && near.far < 0.6) goTo(near.id);
    else logMove();
  };

  const wheelTimer = useRef(0);
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    const target = e.target instanceof Element ? e.target : null;
    // Над примером колесо прокручивает его код.
    if (target?.closest('.item-on')) return;
    const world = worldRef.current;
    if (!world) return;
    cancelAnimationFrame(glide.current);
    world.scrollLeft += e.deltaX + e.deltaY;
    window.clearTimeout(wheelTimer.current);
    wheelTimer.current = window.setTimeout(logMove, 300);
  };

  const planeStyle = { '--item-w': `${size.w}px`, '--item-h': `${size.h}px` } as CSSProperties;

  const renderItem = (ex: Exhibit) => {
    const on = active === ex.id;
    const Scene = ex.Scene;
    return (
      <div
        key={ex.id}
        className={cx('item', on && 'item-on')}
        data-scope={ex.id}
        ref={(el) => {
          if (el) items.current.set(ex.id, el);
          else items.current.delete(ex.id);
        }}
      >
        <div
          className="item-body"
          ref={(el) => {
            if (el) bodies.current.set(ex.id, el);
            else bodies.current.delete(ex.id);
          }}
        >
          <ScopeContext.Provider value={{ id: ex.id, active: on }}>
            <Scene />
          </ScopeContext.Provider>
          {!on && (
            <div
              className="item-catch"
              data-id="item:go"
              title="Нажми: подойти"
              onClick={() => {
                if (!suppressClick.current) goTo(ex.id);
              }}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="world"
      ref={worldRef}
      onScroll={scheduleLayout}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onClickCapture={(e) => {
        // Это был конец перетаскивания, а не клик.
        if (!suppressClick.current) return;
        suppressClick.current = false;
        e.stopPropagation();
      }}
    >
      <div className="plane" style={planeStyle}>
        {zones.map((z) => (
          <section key={z.id} className="zone">
            <header className="zone-head">
              <h2 className="zone-title">{z.title}</h2>
              <p className="zone-sub">Раздел учебника</p>
            </header>
            <div className="zone-topics">
              {z.topics.map((t) => (
                <div key={t.title} className="topic">
                  <h3 className="topic-title">{t.title}</h3>
                  <div className="topic-items">{t.items.map(renderItem)}</div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="world-help">← → или A D — к соседнему предмету · тяни фон или колесо — двигаться · клик по предмету — подойти</p>
    </div>
  );
}
