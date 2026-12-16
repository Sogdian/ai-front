import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { cx } from '../kit/cx';
import { log, registerReplay } from '../kit/log';
import { RunControls } from '../kit/RunControls';
import { ScopeContext } from '../kit/scope';
import { setZoom } from '../kit/zoom';
import { allItems, zones, type Exhibit } from './exhibits';

// Холст, как в Figma: разделы учебника — области, в них предметы-примеры. Сам по себе холст не двигается:
// перетащил — так и осталось. Тянуть фон или колесо — двигаться; Ctrl + «+» / «−» и Ctrl + колесо — масштаб.
// По умолчанию все предметы свёрнуты: видна первая строка кода. Клик по свёрнутому — раскрыть; раскрытых
// может быть сколько угодно, работают все. Свернуть — кнопкой «← Назад» в окне примера
// или кликом по названию темы (сворачивает все её примеры). ← → — к соседнему предмету.

const CAMERA_KEY = 'jsplaybook.world.camera';
/** Записи прежнего мира-шара: при запуске убираются. */
const OLD_KEYS = ['jsplaybook.world.sphere', 'jsplaybook.world.globe'];
const Z_MIN = 0.1;
const Z_MAX = 4;
/** Во сколько раз меняет масштаб одно нажатие Ctrl + «+» / «−». */
const Z_STEP = 1.25;
/** Отступ от края экрана, когда ← → подводят холст к предмету. */
const MARGIN = 40;

/** Где холст на экране: сдвиг и масштаб. */
interface Camera {
  x: number;
  y: number;
  z: number;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function loadCamera(): Camera | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CAMERA_KEY) ?? 'null');
    if (
      v &&
      typeof v === 'object' &&
      'x' in v &&
      'y' in v &&
      'z' in v &&
      typeof v.x === 'number' &&
      typeof v.y === 'number' &&
      typeof v.z === 'number'
    ) {
      return { x: v.x, y: v.y, z: v.z };
    }
  } catch {
    // испорченная запись: холст по умолчанию
  }
  return null;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && t.closest('input, textarea') !== null;

/** То, что нажимается, и код: у них свой курсор и свои действия, это не «текстовое поле». */
const ACTIVE = 'button, input, select, .code, .item-tile, .frame-grip, [data-id]:not(.topic-title)';

/** Указатель над буквами текста, а не над пустым местом рядом с ними. */
function overLetters(x: number, y: number): boolean {
  const caret = document.caretRangeFromPoint?.(x, y);
  const node = caret?.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return false;
  const range = document.createRange();
  range.selectNodeContents(node);
  for (const r of range.getClientRects()) {
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
  }
  return false;
}

/** Текстовое поле под указателем: там обычный курсор, текст выделяется и копируется, холст не тянется. */
const isTextAt = (target: EventTarget | null, x: number, y: number) =>
  target instanceof Element && !target.closest(ACTIVE) && overLetters(x, y);

/** Строка кода свёрнутого предмета: слова раскрашены, как в коде. */
function CodeHead({ code }: { code: string }) {
  const parts = code.match(/"[^"]*"|\b(?:const|let|function)\b|[A-Za-z_$][\w$]*|\s+|[^\sA-Za-z_$"]+/g) ?? [code];
  return (
    <code className="tile-code">
      {parts.map((p, i) => {
        const cls = /^(const|let|function)$/.test(p)
          ? 't-kw'
          : p.startsWith('"')
            ? 't-val-plain'
            : /^[A-Za-z_$]/.test(p)
              ? 't-name'
              : /^\s+$/.test(p)
                ? undefined
                : 't-punc';
        return (
          <span key={i} className={cls}>
            {p}
          </span>
        );
      })}
    </code>
  );
}

interface Drag {
  id: number;
  x: number;
  y: number;
  camX: number;
  camY: number;
  moved: boolean;
}

export function World() {
  const worldRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<HTMLDivElement | null>(null);
  const planeRef = useRef<HTMLDivElement | null>(null);
  const zoomLabel = useRef<HTMLSpanElement | null>(null);
  const items = useRef(new Map<string, HTMLDivElement>());
  const cam = useRef<Camera>(loadCamera() ?? { x: 0, y: 0, z: 1 });
  /** Какие предметы раскрыты. По умолчанию — никакие. */
  const [open, setOpen] = useState<string[]>([]);
  const openRef = useRef<string[]>([]);
  /** Предмет, от которого ← → ищут соседа: последний раскрытый или тот, к которому перешли. */
  const focus = useRef<string | null>(null);
  /** Где был предмет до раскрытия или сворачивания: после него холст сдвигается, чтобы предмет остался на месте. */
  const anchor = useRef<{ id: string; left: number; top: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  /** Где нажали кнопку мыши: клик без движения — это клик, с движением — выделение текста. */
  const pressAt = useRef({ x: 0, y: 0 });
  const glide = useRef(0);
  const notify = useRef(0);
  const saveTimer = useRef(0);

  /** Поставить холст по камере. Провода и подсказки считают координаты по экрану — пересчитать и их. */
  const applyCamera = () => {
    const c = cam.current;
    const el = cameraRef.current;
    if (el) el.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.z})`;
    if (zoomLabel.current) zoomLabel.current.textContent = `${Math.round(c.z * 100)}%`;
    setZoom(c.z);
    if (!notify.current) {
      notify.current = requestAnimationFrame(() => {
        notify.current = 0;
        window.dispatchEvent(new Event('resize'));
      });
    }
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const now = cam.current;
      localStorage.setItem(CAMERA_KEY, JSON.stringify(now));
      log('move', { x: Math.round(now.x), y: Math.round(now.y), z: Number(now.z.toFixed(3)) });
    }, 300);
  };

  const setCamera = (next: Camera) => {
    cam.current = next;
    applyCamera();
  };

  const pan = (dx: number, dy: number) => {
    const c = cam.current;
    setCamera({ x: c.x + dx, y: c.y + dy, z: c.z });
  };

  /** Масштаб вокруг точки экрана (sx, sy): она остаётся на месте. */
  const zoomAt = (z: number, sx: number, sy: number) => {
    const c = cam.current;
    const nz = clamp(z, Z_MIN, Z_MAX);
    const k = nz / c.z;
    setCamera({ x: sx - (sx - c.x) * k, y: sy - (sy - c.y) * k, z: nz });
  };

  const zoomStep = (dir: 1 | -1) => {
    const world = worldRef.current;
    if (!world) return;
    stopGlide();
    zoomAt(cam.current.z * Z_STEP ** dir, world.clientWidth / 2, world.clientHeight / 2);
  };

  const stopGlide = () => cancelAnimationFrame(glide.current);

  /** Плавно сдвинуть холст. */
  const glideBy = (dx: number, dy: number) => {
    stopGlide();
    const from = cam.current;
    const t0 = performance.now();
    const duration = clamp(Math.hypot(dx, dy) * 0.45, 260, 700);
    const step = (now: number) => {
      const e = easeInOut(Math.min(1, (now - t0) / duration));
      setCamera({ x: from.x + dx * e, y: from.y + dy * e, z: from.z });
      if (e < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };

  /** Где предмет на экране (относительно окна холста). */
  const boxOf = (id: string): Box | null => {
    const world = worldRef.current;
    const el = items.current.get(id);
    if (!world || !el) return null;
    const w = world.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height };
  };

  /** ← →: подвинуть холст к предмету (масштаб не меняется): по середине экрана, а если не влезает — от левого верхнего угла. */
  const showItem = (id: string) => {
    const world = worldRef.current;
    const b = boxOf(id);
    if (!world || !b) return;
    const axis = (start: number, size: number, view: number) => {
      if (size > view - 2 * MARGIN) return MARGIN - start;
      return (view - size) / 2 - start;
    };
    const dx = axis(b.left, b.width, world.clientWidth);
    const dy = axis(b.top, b.height, world.clientHeight);
    if (dx !== 0 || dy !== 0) glideBy(dx, dy);
  };

  /** Запомнить, где предмет сейчас: после раскрытия или сворачивания он останется там же. */
  const remember = (id: string) => {
    const b = boxOf(id);
    anchor.current = b ? { id, left: b.left, top: b.top } : null;
  };

  /** Раскрыть предмет на его месте: видимая область не двигается. Другие раскрытые остаются раскрытыми. */
  const openItem = (id: string) => {
    focus.current = id;
    if (openRef.current.includes(id)) return;
    stopGlide();
    remember(id);
    openRef.current = [...openRef.current, id];
    setOpen(openRef.current);
    log('open', { id });
  };

  /** Свернуть раскрытые предметы ids: первый из них остаётся на месте. */
  const closeItems = (ids: string[]) => {
    const shut = ids.filter((id) => openRef.current.includes(id));
    if (shut.length === 0) return;
    stopGlide();
    remember(shut[0]);
    openRef.current = openRef.current.filter((id) => !shut.includes(id));
    setOpen(openRef.current);
    for (const id of shut) log('close', { id });
  };

  // Предмет раскрылся или свернулся: холст сдвигается, чтобы его левый верхний угол остался на месте.
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!a) return;
    const b = boxOf(a.id);
    if (b) pan(a.left - b.left, a.top - b.top);
    // Только при смене раскрытых предметов.
  }, [open]);

  /** ← →: перейти к соседнему предмету (раскрытым он от этого не становится). */
  const goNeighbor = (dir: 1 | -1) => {
    let next: Exhibit | undefined;
    const cur = focus.current;
    if (cur) {
      const i = allItems.findIndex((ex) => ex.id === cur);
      next = allItems[clamp(i + dir, 0, allItems.length - 1)];
    } else {
      // Ещё ни к чему не подходили: ближайший предмет в эту сторону от середины экрана.
      const world = worldRef.current;
      if (!world) return;
      const mid = world.clientWidth / 2;
      const ahead = allItems.filter((ex) => {
        const b = boxOf(ex.id);
        if (!b) return false;
        const c = b.left + b.width / 2;
        return dir > 0 ? c >= mid - 1 : c <= mid + 1;
      });
      next = dir > 0 ? ahead[0] : ahead[ahead.length - 1];
    }
    if (!next) return;
    focus.current = next.id;
    showItem(next.id);
  };

  // Первый показ: все свёрнуты; холст там, где был в прошлый раз, или разделы посередине экрана.
  // Если в прошлый раз ушли в пустое место и разделов на экране не видно — тоже посередине, иначе экран пустой.
  useLayoutEffect(() => {
    const world = worldRef.current;
    const plane = planeRef.current;
    for (const key of OLD_KEYS) localStorage.removeItem(key);
    const saved = loadCamera();
    const lost =
      saved !== null &&
      world !== null &&
      plane !== null &&
      (saved.x + plane.offsetWidth * saved.z < 0 ||
        saved.x > world.clientWidth ||
        saved.y + plane.offsetHeight * saved.z < 0 ||
        saved.y > world.clientHeight);
    if ((!saved || lost) && world && plane) {
      cam.current = {
        x: Math.max(MARGIN, (world.clientWidth - plane.offsetWidth) / 2),
        y: Math.max(MARGIN, (world.clientHeight - plane.offsetHeight) / 2),
        z: 1,
      };
    }
    applyCamera();
    // Только при первом показе.
  }, []);

  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;

    // Колесо: двигаться (Shift — вбок); с Ctrl — масштаб вокруг указателя. Страница браузера при этом не масштабируется.
    const onWheel = (e: WheelEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? world.clientHeight : 1;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        stopGlide();
        const r = world.getBoundingClientRect();
        zoomAt(cam.current.z * Math.exp(-e.deltaY * unit * 0.0015), e.clientX - r.left, e.clientY - r.top);
        return;
      }
      // Консоль с длинным выводом прокручивается сама.
      if (target?.closest('.console')) return;
      e.preventDefault();
      stopGlide();
      let dx = e.deltaX * unit;
      let dy = e.deltaY * unit;
      if (e.shiftKey && dx === 0) {
        dx = dy;
        dy = 0;
      }
      pan(-dx, -dy);
    };

    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '+' || e.key === '=') zoomStep(1);
        else if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-') zoomStep(-1);
        else return;
        e.preventDefault();
        return;
      }
      if (e.repeat || e.altKey) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') goNeighbor(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') goNeighbor(1);
      else return;
      e.preventDefault();
    };

    world.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    const unregisterMove = registerReplay('move', (rec) => {
      if (typeof rec.x !== 'number' || typeof rec.y !== 'number') return;
      stopGlide();
      setCamera({ x: rec.x, y: rec.y, z: typeof rec.z === 'number' ? rec.z : cam.current.z });
    });
    const unregisterOpen = registerReplay('open', (rec) => {
      if (typeof rec.id === 'string') openItem(rec.id);
    });
    const unregisterClose = registerReplay('close', (rec) => {
      if (typeof rec.id === 'string') closeItems([rec.id]);
    });
    return () => {
      world.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      unregisterMove();
      unregisterOpen();
      unregisterClose();
      stopGlide();
      cancelAnimationFrame(notify.current);
      // Иначе после повторного монтирования (StrictMode) кадр считается запрошенным, и resize больше не шлётся.
      notify.current = 0;
    };
    // Обработчики читают всё через ref.
  }, []);

  // ---------- тянуть фон ----------

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    pressAt.current = { x: e.clientX, y: e.clientY };
    const target = e.target instanceof Element ? e.target : null;
    // Над буквами текста — выделение, а не перемещение. В раскрытом примере тянуть можно за всё, что не нажимается
    // (data-id) и не код: код выделяется как текст.
    if (isTextAt(e.target, e.clientX, e.clientY)) {
      worldRef.current?.classList.add('world-text');
      return;
    }
    if (target?.closest('button, input, select')) return;
    if (target?.closest('.item-on') && target.closest('[data-id], .code')) return;
    stopGlide();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, camX: cam.current.x, camY: cam.current.y, moved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const world = worldRef.current;
    if (!world) return;
    // Без перетаскивания: над текстом курсор обычный, над пустым местом — ладонь. Пока кнопка нажата (идёт
    // выделение текста), не переключать: иначе выделение оборвётся на пустом месте.
    if (!d) {
      if (e.buttons === 0) world.classList.toggle('world-text', isTextAt(e.target, e.clientX, e.clientY));
      return;
    }
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.moved = true;
      world.setPointerCapture(d.id);
      world.classList.add('world-drag');
    }
    setCamera({ x: d.camX + e.clientX - d.x, y: d.camY + e.clientY - d.y, z: cam.current.z });
  };

  // Отпустил — холст остаётся там, где его оставили.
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
  };

  const renderItem = (ex: Exhibit) => {
    const isOpen = open.includes(ex.id);
    const Scene = ex.Scene;
    return (
      <div
        key={ex.id}
        className={cx('item', isOpen ? 'item-on' : 'item-shut')}
        data-scope={ex.id}
        ref={(el) => {
          if (el) items.current.set(ex.id, el);
          else items.current.delete(ex.id);
        }}
      >
        <p className="item-caption">{ex.caption}</p>
        {isOpen && <RunControls scope={ex.id} />}
        <div className="item-body">
          {isOpen ? (
            <ScopeContext.Provider value={{ id: ex.id, active: true, onBack: () => closeItems([ex.id]) }}>
              <Scene />
            </ScopeContext.Provider>
          ) : (
            <div
              className="item-tile"
              data-id="item:open"
              title="Нажми: раскрыть"
              onClick={() => {
                if (!suppressClick.current) openItem(ex.id);
              }}
            >
              <CodeHead code={ex.code} />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="world"
      ref={worldRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => worldRef.current?.classList.remove('world-text')}
      onClickCapture={(e) => {
        // Это был конец перетаскивания, а не клик.
        if (!suppressClick.current) return;
        suppressClick.current = false;
        e.stopPropagation();
      }}
    >
      <div className="camera" ref={cameraRef}>
        <div className="plane" ref={planeRef}>
          {zones.map((z) => (
            <section key={z.id} className="zone">
              <header className="zone-head">
                <h2 className="zone-title">{z.title}</h2>
                <p className="zone-sub">Раздел учебника</p>
              </header>
              <div className="zone-topics">
                {z.topics.map((t) => {
                  // Клик по названию темы сворачивает раскрытые примеры этой темы.
                  const openHere = t.items.filter((ex) => open.includes(ex.id)).map((ex) => ex.id);
                  return (
                    <div key={t.title} className="topic">
                      <h3
                        className={cx('topic-title', openHere.length > 0 && 'topic-title-on')}
                        data-id={`topic:${t.title}`}
                        title={openHere.length > 0 ? 'Нажми: свернуть примеры темы' : undefined}
                        onClick={(e) => {
                          // Вёл мышью по названию — выделял текст, это не клик «свернуть».
                          const moved = Math.hypot(e.clientX - pressAt.current.x, e.clientY - pressAt.current.y) > 4;
                          if (!suppressClick.current && !moved) closeItems(openHere);
                        }}
                      >
                        {t.title}
                      </h3>
                      <div className="topic-items">{t.items.map(renderItem)}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
      <p className="world-help">
        клик по предмету — раскрыть · по названию темы — свернуть · ← → — к соседнему · тяни фон или колесо — двигаться · Ctrl + «+» / «−» или Ctrl + колесо — масштаб{' '}
        <span ref={zoomLabel}>100%</span>
      </p>
    </div>
  );
}
