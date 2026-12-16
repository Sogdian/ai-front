import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { cx } from '../kit/cx';
import { log, registerReplay } from '../kit/log';
import { RunControls } from '../kit/RunControls';
import { ScopeContext } from '../kit/scope';
import { setZoom } from '../kit/zoom';
import { allItems, zones, type Exhibit, type Topic, type Zone } from './exhibits';
import { Starfield } from './Starfield';

// Мир — шар: названия разделов, темы и предметы-примеры лежат плитками на его поверхности. Тянуть фон — двигаться,
// как в Figma: без ограничений, перетащил — так и осталось. Колесо вращает шар (Shift — наклоняет);
// Ctrl + «+» / «−» и Ctrl + колесо — масштаб. Клик по плитке раскрывает пример
// ровным окном лицом к тебе: окно держится за свою плитку и едет вместе с ней. Раскрытых сколько угодно.
// Свернуть — «← Назад» в окне или клик по названию темы. ← → — повернуть шар к соседнему предмету.
// Вокруг — звёздное небо, в середине шара — чёрная дыра: плитки кружат вокруг неё.

const CAMERA_KEY = 'jsplaybook.world.globe';
/** Записи прежних видов мира (плоский холст, маленький шар): при запуске убираются. */
const OLD_KEYS = ['jsplaybook.world.camera', 'jsplaybook.world.sphere'];
/** Радиус шара в пикселях поверхности (при масштабе 100 %): огромный — все примеры стоят на фоне чёрной дыры. */
const R = 3200;
/** Небо поворачивается так же, как при прежнем шаре радиуса 760. */
const SKY_SCALE = R / 760;
/** Расстояние от глаза до экрана: чем меньше, тем сильнее выпуклость. */
const EYE = 2400;
/** Шаг плиток-примеров по поверхности. */
const PITCH = 330;
const TOPIC_GAP = 60;
const ZONE_GAP = 120;
/** Высота рядов от экватора: названия разделов, названия тем, примеры. */
const ROW_ZONE = -130;
const ROW_TOPIC = -65;
const ROW_ITEM = 45;
/** Запас чёрной дыры за краем самой дальней плитки, px поверхности. */
const HOLE_MARGIN = 80;
/** Половина ширины и высоты плитки — с запасом, px. */
const CARD_HALF = { w: 170, h: 60 };
/** Наклон шара вверх-вниз — не дальше полюсов. */
const RX_MAX = 80;
const Z_MIN = 0.2;
const Z_MAX = 3;
/** Во сколько раз меняет масштаб одно нажатие Ctrl + «+» / «−». */
const Z_STEP = 1.25;
const DEG = Math.PI / 180;

/** Где шар: сдвиг его середины от середины экрана (px), поворот (градусы) и масштаб. */
interface Camera {
  x: number;
  y: number;
  rx: number;
  ry: number;
  z: number;
}

/** Плитка на шаре: u, v — точка поверхности в пикселях от середины (u вправо, v вниз). */
type Card =
  | { kind: 'zone'; key: string; zone: Zone; u: number; v: number }
  | { kind: 'topic'; key: string; topic: Topic; u: number; v: number }
  | { kind: 'item'; key: string; item: Exhibit; u: number; v: number };

/** Раскладка, как на прежнем плоском холсте: разделы слева направо, над примерами — тема, над темой — раздел. */
const cards: Card[] = (() => {
  const widths = zones.map(
    (z) => z.topics.reduce((s, t) => s + t.items.length * PITCH, 0) + TOPIC_GAP * (z.topics.length - 1),
  );
  const total = widths.reduce((a, b) => a + b, 0) + ZONE_GAP * (zones.length - 1);
  const out: Card[] = [];
  let u0 = -total / 2;
  zones.forEach((z, i) => {
    out.push({ kind: 'zone', key: `zone:${z.id}`, zone: z, u: u0 + widths[i] / 2, v: ROW_ZONE });
    let tu = u0;
    for (const t of z.topics) {
      const tw = t.items.length * PITCH;
      out.push({ kind: 'topic', key: `topic:${t.title}`, topic: t, u: tu + tw / 2, v: ROW_TOPIC });
      t.items.forEach((ex, k) => out.push({ kind: 'item', key: ex.id, item: ex, u: tu + PITCH * (k + 0.5), v: ROW_ITEM }));
      tu += tw + TOPIC_GAP;
    }
    u0 += widths[i] + ZONE_GAP;
  });
  return out;
})();

const spotOf = new Map(cards.map((c) => [c.key, { lon: c.u / R, lat: c.v / R }]));

/** Радиус чёрной дыры (px при масштабе 100 %): все плитки помещаются на её фоне. */
const HOLE_R =
  Math.max(...cards.map((c) => Math.hypot(Math.abs(c.u) + CARD_HALF.w, Math.abs(c.v) + CARD_HALF.h))) + HOLE_MARGIN;

/** Плитка касается шара в своей точке. */
const cardTransform = (c: Card) => `rotateY(${c.u / R}rad) rotateX(${-c.v / R}rad) translateZ(${R}px) translate(-50%, -50%)`;

/** Насколько плитка смотрит на тебя: 1 — прямо, 0 — ребром, меньше 0 — она на обратной стороне. */
function facing(lon: number, lat: number, c: Camera): number {
  // нормаль плитки — так же, как в cardTransform, затем поворот шара rotateX(rx) rotateY(ry)
  const x = Math.sin(lon) * Math.cos(lat);
  const y = Math.sin(lat);
  const z = Math.cos(lon) * Math.cos(lat);
  const ry = c.ry * DEG;
  const rx = c.rx * DEG;
  const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
  return y * Math.sin(rx) + z1 * Math.cos(rx);
}

function loadCamera(): Camera | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CAMERA_KEY) ?? 'null');
    if (
      v &&
      typeof v === 'object' &&
      'rx' in v &&
      'ry' in v &&
      'z' in v &&
      typeof v.rx === 'number' &&
      typeof v.ry === 'number' &&
      typeof v.z === 'number'
    ) {
      const x = 'x' in v && typeof v.x === 'number' ? v.x : 0;
      const y = 'y' in v && typeof v.y === 'number' ? v.y : 0;
      return { x, y, rx: v.rx, ry: v.ry, z: v.z };
    }
  } catch {
    // испорченная запись: шар по умолчанию
  }
  return null;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && t.closest('input, textarea') !== null;
/** Угол в пределах −180…180. */
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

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
  const globeRef = useRef<HTMLDivElement | null>(null);
  const sphereRef = useRef<HTMLDivElement | null>(null);
  const holeRef = useRef<HTMLDivElement | null>(null);
  const zoomLabel = useRef<HTMLSpanElement | null>(null);
  /** Плитки на шаре по ключу карточки. */
  const tiles = useRef(new Map<string, HTMLDivElement>());
  /** Окна раскрытых примеров по id предмета. */
  const wins = useRef(new Map<string, HTMLDivElement>());
  const cam = useRef<Camera>(loadCamera() ?? { x: 0, y: 0, rx: 0, ry: 0, z: 1 });
  /** Какие предметы раскрыты, по порядку раскрытия: последний — поверх. По умолчанию — никакие. */
  const [open, setOpen] = useState<string[]>([]);
  const openRef = useRef<string[]>([]);
  /** Предмет, от которого ← → ищут соседа: последний раскрытый или тот, к которому повернули. */
  const focus = useRef<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const glide = useRef(0);
  const notify = useRef(0);
  const saveTimer = useRef(0);

  /** Окна раскрытых примеров — у своих плиток, в масштабе шара. */
  const placeWindows = () => {
    const world = worldRef.current;
    if (!world) return;
    const w = world.getBoundingClientRect();
    const z = cam.current.z;
    for (const [id, win] of wins.current) {
      const tile = tiles.current.get(id);
      if (!tile) continue;
      const r = tile.getBoundingClientRect();
      const x = r.left + r.width / 2 - w.left - (tile.offsetWidth * z) / 2;
      const y = r.top + r.height / 2 - w.top - (tile.offsetHeight * z) / 2;
      win.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    }
  };

  /** Поставить шар по камере. Провода и подсказки считают координаты по экрану — пересчитать и их. */
  const applyCamera = () => {
    const c = cam.current;
    const sphere = sphereRef.current;
    if (sphere) {
      sphere.style.transform =
        `translate(${c.x}px, ${c.y}px) translateZ(${-R * c.z}px) scale3d(${c.z}, ${c.z}, ${c.z}) ` +
        `rotateX(${c.rx}deg) rotateY(${c.ry}deg)`;
    }
    // Глаз смотрит на шар прямо, куда бы его ни сдвинули: сдвиг выглядит как в Figma, без перекоса.
    const globe = globeRef.current;
    if (globe) globe.style.perspectiveOrigin = `calc(50% + ${c.x}px) calc(50% + ${c.y}px)`;
    // Чёрная дыра — в середине шара, растёт с масштабом.
    const hole = holeRef.current;
    if (hole) {
      hole.style.translate = `${c.x}px ${c.y}px`;
      hole.style.setProperty('--bh-s', `${2 * HOLE_R * c.z}px`);
    }
    // Плитки ближе к краю шара тусклее, на обратной стороне не видны и не нажимаются.
    for (const card of cards) {
      const el = tiles.current.get(card.key);
      const s = spotOf.get(card.key);
      if (!el || !s) continue;
      const f = facing(s.lon, s.lat, c);
      el.style.opacity = String(clamp(0.2 + 0.8 * f, 0, 1));
      el.style.pointerEvents = f > 0.1 ? '' : 'none';
    }
    placeWindows();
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
      const short = {
        x: Math.round(now.x),
        y: Math.round(now.y),
        rx: Number(now.rx.toFixed(1)),
        ry: Number(now.ry.toFixed(1)),
        z: Number(now.z.toFixed(3)),
      };
      localStorage.setItem(CAMERA_KEY, JSON.stringify(short));
      log('move', short);
    }, 300);
  };

  const setCamera = (next: Camera) => {
    cam.current = {
      x: next.x,
      y: next.y,
      rx: clamp(next.rx, -RX_MAX, RX_MAX),
      ry: wrap(next.ry),
      z: clamp(next.z, Z_MIN, Z_MAX),
    };
    applyCamera();
  };

  /** Повернуть шар так, будто поверхность сдвинули на (dx, dy) экранных пикселей. */
  const turn = (dx: number, dy: number) => {
    const c = cam.current;
    const k = 1 / (R * c.z * DEG);
    setCamera({ ...c, rx: c.rx - dy * k, ry: c.ry + dx * k });
  };

  /** Масштаб вокруг точки экрана (sx, sy — от середины окна мира): она остаётся на месте. */
  const zoomAt = (z: number, sx: number, sy: number) => {
    const c = cam.current;
    const k = clamp(z, Z_MIN, Z_MAX) / c.z;
    setCamera({ ...c, x: sx - (sx - c.x) * k, y: sy - (sy - c.y) * k, z });
  };

  const stopGlide = () => cancelAnimationFrame(glide.current);

  const zoomStep = (dir: 1 | -1) => {
    stopGlide();
    zoomAt(cam.current.z * Z_STEP ** dir, 0, 0);
  };

  /** Плавно повернуть шар и вернуть его середину на середину экрана. */
  const glideTo = (rx: number, ry: number) => {
    stopGlide();
    const from = cam.current;
    const drx = clamp(rx, -RX_MAX, RX_MAX) - from.rx;
    const dry = wrap(ry - from.ry);
    const t0 = performance.now();
    const duration = clamp(
      Math.hypot(Math.hypot(drx, dry) * R * from.z * DEG, Math.hypot(from.x, from.y)) * 0.45,
      260,
      900,
    );
    const step = (now: number) => {
      const e = easeInOut(Math.min(1, (now - t0) / duration));
      setCamera({ x: from.x * (1 - e), y: from.y * (1 - e), rx: from.rx + drx * e, ry: from.ry + dry * e, z: from.z });
      if (e < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };

  /** ← →: повернуть шар так, чтобы предмет оказался посередине экрана. */
  const showItem = (id: string) => {
    const s = spotOf.get(id);
    if (s) glideTo(s.lat / DEG, -s.lon / DEG);
  };

  /** Раскрыть предмет: окно встаёт на место плитки, шар не двигается. Другие раскрытые остаются раскрытыми. */
  const openItem = (id: string) => {
    focus.current = id;
    if (openRef.current.includes(id)) return;
    openRef.current = [...openRef.current, id];
    setOpen(openRef.current);
    log('open', { id });
  };

  const closeItems = (ids: string[]) => {
    const shut = ids.filter((id) => openRef.current.includes(id));
    if (shut.length === 0) return;
    openRef.current = openRef.current.filter((id) => !shut.includes(id));
    setOpen(openRef.current);
    for (const id of shut) log('close', { id });
  };

  // Новое окно ставится к своей плитке до того, как его покажут.
  useLayoutEffect(() => {
    placeWindows();
    // Только при смене раскрытых предметов.
  }, [open]);

  /** ← →: перейти к соседнему предмету (раскрытым он от этого не становится). */
  const goNeighbor = (dir: 1 | -1) => {
    let cur = focus.current;
    if (!cur) {
      // Ещё ни к чему не поворачивали: от предмета, что сейчас ближе всех к середине.
      let best = -Infinity;
      for (const ex of allItems) {
        const s = spotOf.get(ex.id);
        const f = s ? facing(s.lon, s.lat, cam.current) : -Infinity;
        if (f > best) {
          best = f;
          cur = ex.id;
        }
      }
    }
    const i = allItems.findIndex((ex) => ex.id === cur);
    const next = allItems[clamp(i + dir, 0, allItems.length - 1)];
    if (!next) return;
    focus.current = next.id;
    showItem(next.id);
  };

  // Первый показ: шар там, где был в прошлый раз, или лицом к разделам, во всю ширину окна.
  useLayoutEffect(() => {
    const world = worldRef.current;
    for (const key of OLD_KEYS) localStorage.removeItem(key);
    if (!loadCamera() && world) {
      // Вся чёрная дыра с примерами — во всю ширину или высоту окна.
      const fit = Math.min(world.clientWidth, world.clientHeight * 1.6) / (2 * HOLE_R);
      cam.current = { x: 0, y: 0, rx: 0, ry: 0, z: clamp(fit, 0.3, 1) };
    }
    applyCamera();
    // Только при первом показе.
  }, []);

  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;

    // Колесо: вращать шар вокруг оси (Shift — наклонять); с Ctrl — масштаб вокруг указателя.
    // Страница браузера при этом не масштабируется.
    const onWheel = (e: WheelEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? world.clientHeight : 1;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        stopGlide();
        const r = world.getBoundingClientRect();
        zoomAt(
          cam.current.z * Math.exp(-e.deltaY * unit * 0.0015),
          e.clientX - r.left - r.width / 2,
          e.clientY - r.top - r.height / 2,
        );
        return;
      }
      // Консоль с длинным выводом прокручивается сама.
      if (target?.closest('.console')) return;
      e.preventDefault();
      stopGlide();
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.shiftKey) turn(0, -(dy || dx));
      else turn(-(dx + dy), 0);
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

    // Окно браузера поменяло размер: середина шара сдвинулась, окна примеров — за своими плитками.
    const resizer = new ResizeObserver(() => placeWindows());
    resizer.observe(world);

    world.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    const unregisterMove = registerReplay('move', (rec) => {
      if (typeof rec.rx !== 'number' || typeof rec.ry !== 'number') return;
      stopGlide();
      setCamera({
        x: typeof rec.x === 'number' ? rec.x : 0,
        y: typeof rec.y === 'number' ? rec.y : 0,
        rx: rec.rx,
        ry: rec.ry,
        z: typeof rec.z === 'number' ? rec.z : cam.current.z,
      });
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
      resizer.disconnect();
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

  // ---------- тянуть фон: двигаться, как в Figma ----------

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target instanceof Element ? e.target : null;
    // Внутри раскрытого примера — работа с ним, а не перемещение. Названия раздела — выделение текста.
    if (target?.closest('.item-on, button, input, .zone-title, .zone-sub')) return;
    stopGlide();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, camX: cam.current.x, camY: cam.current.y, moved: false };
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
    setCamera({ ...cam.current, x: d.camX + e.clientX - d.x, y: d.camY + e.clientY - d.y });
  };

  // Отпустил — мир остаётся там, где его оставили.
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

  const keep = (key: string) => (el: HTMLDivElement | null) => {
    if (el) tiles.current.set(key, el);
    else tiles.current.delete(key);
  };

  const renderCard = (c: Card) => {
    if (c.kind === 'zone') {
      return (
        <div key={c.key} ref={keep(c.key)} className="card card-zone" style={{ transform: cardTransform(c) }}>
          <h2 className="zone-title">{c.zone.title}</h2>
          <p className="zone-sub">Раздел учебника</p>
        </div>
      );
    }
    if (c.kind === 'topic') {
      // Клик по названию темы сворачивает раскрытые примеры этой темы.
      const openHere = c.topic.items.filter((ex) => open.includes(ex.id)).map((ex) => ex.id);
      return (
        <div key={c.key} ref={keep(c.key)} className="card card-topic" style={{ transform: cardTransform(c) }}>
          <h3
            className={cx('topic-title', openHere.length > 0 && 'topic-title-on')}
            data-id={`topic:${c.topic.title}`}
            title={openHere.length > 0 ? 'Нажми: свернуть примеры темы' : undefined}
            onClick={() => {
              if (!suppressClick.current) closeItems(openHere);
            }}
          >
            {c.topic.title}
          </h3>
        </div>
      );
    }
    const ex = c.item;
    const isOpen = open.includes(ex.id);
    return (
      <div
        key={c.key}
        ref={keep(c.key)}
        className={cx('card card-item item item-shut', isOpen && 'card-item-on')}
        style={{ transform: cardTransform(c) }}
      >
        <p className="item-caption">{ex.caption}</p>
        <div className="item-body">
          <div
            className="item-tile"
            data-id={`tile:${ex.id}`}
            title={isOpen ? undefined : 'Нажми: раскрыть'}
            onClick={() => {
              if (!suppressClick.current) openItem(ex.id);
            }}
          >
            <CodeHead code={ex.code} />
          </div>
        </div>
      </div>
    );
  };

  const renderWindow = (id: string) => {
    const ex = allItems.find((e) => e.id === id);
    if (!ex) return null;
    const Scene = ex.Scene;
    return (
      <div
        key={id}
        className="item item-on open-win"
        data-scope={id}
        ref={(el) => {
          if (el) wins.current.set(id, el);
          else wins.current.delete(id);
        }}
      >
        <p className="item-caption">{ex.caption}</p>
        <RunControls scope={id} />
        <div className="item-body">
          <ScopeContext.Provider value={{ id, active: true, onBack: () => closeItems([id]) }}>
            <Scene />
          </ScopeContext.Provider>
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
      onClickCapture={(e) => {
        // Это был конец перетаскивания, а не клик.
        if (!suppressClick.current) return;
        suppressClick.current = false;
        e.stopPropagation();
      }}
    >
      <Starfield getTurn={() => ({ ...cam.current, rx: cam.current.rx * SKY_SCALE, ry: cam.current.ry * SKY_SCALE })} />
      <div className="globe" ref={globeRef} style={{ perspective: `${EYE}px` }}>
        <div className="bh" ref={holeRef} />
        <div className="sphere" ref={sphereRef}>
          {cards.map(renderCard)}
        </div>
      </div>
      {open.map(renderWindow)}
      <p className="world-help">
        клик по предмету — раскрыть · по названию темы — свернуть · ← → — к соседнему · тяни фон — двигаться · колесо — вращать шар, с Shift — наклонять · Ctrl + «+» / «−» или Ctrl + колесо — масштаб{' '}
        <span ref={zoomLabel}>100%</span>
      </p>
    </div>
  );
}
