import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { cx } from '../kit/cx';
import { log, registerReplay } from '../kit/log';
import { sfx } from '../kit/sfx';
import { scaled } from '../kit/speed';
import { exhibits, floorLabels, zones, type Exhibit } from './exhibits';
import { blobTexture, COLORS, labelSprite, textPlane, type Run } from './labels';

// Зал: разделы учебника — площадки, примеры — бутоны на подставках.
// Ходить — клавишами, оглядеться — тянуть мышью. Клик по предмету: подойти, бутон раскрывается,
// пример открывается на весь экран (это делает App по onOpened).

export interface HallApi {
  /** Где на экране бутон предмета: оттуда раскрывается окно примера и туда же сворачивается. */
  pointOf: (id: string) => { x: number; y: number } | null;
  /** Подойти к предмету и раскрыть его — как клик по нему. */
  open: (id: string) => void;
  /** Окно свернулось: бутон закрывается. */
  close: () => void;
}

const EYE = 1.6;
const PEDESTAL = 0.9;
const PETALS = 7;
const CLOSED = -0.22;
const OPEN = 1.2;
const WALK = 3.2;
const TURN = 1.9;
const VIEW = 2.8;
const START = { x: 0.7, z: 10.5, yaw: 0, pitch: -0.05 };
const BOUNDS = { x0: -11, x1: 12, z0: -6, z1: 12 };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

interface Item {
  ex: Exhibit;
  /** Бутон и табличка: приподнимаются при наведении. */
  root: THREE.Group;
  bud: THREE.Group;
  tilts: THREE.Group[];
  petalMat: THREE.MeshStandardMaterial;
  core: THREE.Mesh;
  light: THREE.PointLight;
  label: THREE.Sprite;
  hit: THREE.Mesh;
  bloom: number;
  hover: number;
}

interface Tween {
  t0: number;
  dur: number;
  update: (k: number) => void;
  resolve: () => void;
}

type Mode = 'walk' | 'busy' | 'open';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
/** С перелётом за край — лепестки распахиваются чуть дальше и возвращаются. */
const easeOutBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const angleDelta = (from: number, to: number) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const round = (v: number, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

const hintText = (ex: Exhibit) => (ex.kind === 'fn' ? `Нажми: раскрыть ${ex.label}` : `Нажми: раскрыть «${ex.label}»`);

function labelRuns(ex: Exhibit): Run[] {
  if (ex.kind === 'topic') return [{ text: ex.label, color: COLORS.text }];
  return [
    { text: 'const ', color: COLORS.kw },
    { text: ex.label, color: COLORS.name },
    { text: ' = () => {…}', color: COLORS.punc },
  ];
}

export function Hall({ apiRef, onOpened }: { apiRef: RefObject<HallApi | null>; onOpened: (id: string) => void }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const openedRef = useRef(onOpened);
  useLayoutEffect(() => {
    openedRef.current = onOpened;
  });

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#02060a');
    const canvas = renderer.domElement;
    canvas.className = 'hall-canvas';
    box.prepend(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#02060a', 13, 34);
    const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
    camera.rotation.order = 'YXZ';
    const cam = { ...START };

    scene.add(new THREE.HemisphereLight('#8fd0ff', '#02060a', 0.9));
    const sun = new THREE.DirectionalLight('#ffffff', 1.4);
    sun.position.set(4, 9, 7);
    scene.add(sun);

    // ---------- пол и разделы ----------

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: '#04101a', roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const grid = new THREE.GridHelper(80, 80, '#1c4a63', '#0d2a3a');
    grid.position.y = 0.002;
    scene.add(grid);

    for (const z of zones) {
      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(z.w, 0.06, z.d),
        new THREE.MeshStandardMaterial({ color: '#071a27', roughness: 0.8 }),
      );
      plat.position.set(z.x, 0.03, z.z);
      scene.add(plat);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(plat.geometry),
        new THREE.LineBasicMaterial({ color: COLORS.line }),
      );
      edges.position.copy(plat.position);
      scene.add(edges);
      const sign = textPlane(z.title.toUpperCase(), {
        color: COLORS.text,
        worldHeight: 0.95,
        size: 64,
        spacing: 0.12,
        panel: true,
        sub: 'РАЗДЕЛ УЧЕБНИКА',
      });
      sign.position.set(z.x, 3.5, z.z - z.d / 2);
      scene.add(sign);
    }

    for (const f of floorLabels) {
      // Табличка у пола, откинута назад: читается стоя.
      const m = textPlane(f.text, { color: COLORS.name, worldHeight: 0.42, size: 56, spacing: 0.06, panel: true });
      m.rotation.x = -1.05;
      m.position.set(f.x, 0.3, f.z);
      scene.add(m);
    }

    // ---------- предметы: подставка, бутон, табличка ----------

    const blob = blobTexture();
    const petalGeo = new THREE.SphereGeometry(1, 20, 14);
    const items: Item[] = exhibits.map((ex) => {
      const color = ex.kind === 'fn' ? COLORS.fn : COLORS.name;
      const group = new THREE.Group();
      group.position.set(ex.x, 0.06, ex.z);
      scene.add(group);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 1.8),
        new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.004;
      group.add(shadow);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.48, PEDESTAL, 40),
        new THREE.MeshStandardMaterial({ color: '#0c1d29', roughness: 0.55, metalness: 0.35 }),
      );
      pedestal.position.y = PEDESTAL / 2;
      group.add(pedestal);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 8, 64), new THREE.MeshBasicMaterial({ color }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = PEDESTAL;
      group.add(ring);

      const root = new THREE.Group();
      root.position.y = PEDESTAL;
      group.add(root);
      const bud = new THREE.Group();
      root.add(bud);
      const petalMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(0.55),
        emissive: color,
        emissiveIntensity: 0.28,
        roughness: 0.45,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });
      // Лепесток стоит на шарнире у основания: поворот шарнира раскрывает его наружу.
      const tilts: THREE.Group[] = [];
      for (let i = 0; i < PETALS; i += 1) {
        const arm = new THREE.Group();
        arm.rotation.y = (i / PETALS) * Math.PI * 2;
        bud.add(arm);
        const tilt = new THREE.Group();
        tilt.position.z = 0.07;
        tilt.rotation.x = CLOSED;
        arm.add(tilt);
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.scale.set(0.21, 0.36, 0.05);
        petal.position.y = 0.34;
        tilt.add(petal);
        tilts.push(tilt);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffd29a' }));
      core.position.y = 0.16;
      core.scale.setScalar(0.3);
      bud.add(core);
      const light = new THREE.PointLight('#ffb257', 0, 3);
      light.position.y = 0.45;
      bud.add(light);

      const label = labelSprite(labelRuns(ex), color, 0.3, ex.kind === 'fn');
      label.position.y = 1.3;
      root.add(label);

      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.6, 12), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = 1.3;
      group.add(hit);

      return { ex, root, bud, tilts, petalMat, core, light, label, hit, bloom: 0, hover: 0 };
    });
    const byHit = new Map<THREE.Object3D, Item>(items.map((it) => [it.hit, it]));

    // ---------- состояние ----------

    let mode: Mode = 'walk';
    let openItem: Item | null = null;
    let hovered: Item | null = null;
    let dirty = true;
    const keys = new Set<string>();
    const tweens: Tween[] = [];
    const tween = (ms: number, update: (k: number) => void) =>
      new Promise<void>((resolve) => {
        tweens.push({ t0: performance.now(), dur: Math.max(1, scaled(ms)), update, resolve });
      });

    const logPose = () => log('walk', { x: round(cam.x), z: round(cam.z), yaw: round(cam.yaw, 3), pitch: round(cam.pitch, 3) });

    const resize = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      dirty = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    resize();

    /** Шаг с упором: не выйти за край зала и не пройти сквозь подставку. */
    const move = (dx: number, dz: number) => {
      let x = clamp(cam.x + dx, BOUNDS.x0, BOUNDS.x1);
      let z = clamp(cam.z + dz, BOUNDS.z0, BOUNDS.z1);
      for (const it of items) {
        const ox = x - it.ex.x;
        const oz = z - it.ex.z;
        const d = Math.hypot(ox, oz);
        if (d < 0.85) {
          const k = 0.85 / (d || 1e-6);
          x = it.ex.x + ox * k;
          z = it.ex.z + oz * k;
        }
      }
      cam.x = x;
      cam.z = z;
    };

    const setBloom = (it: Item, b: number) => {
      it.bloom = b;
      const a = lerp(CLOSED, OPEN, b);
      for (const t of it.tilts) t.rotation.x = a;
      it.core.scale.setScalar(0.3 + 0.9 * Math.max(0, b));
      it.light.intensity = 3 * Math.max(0, b);
    };

    const setHover = (item: Item | null, x = 0, y = 0) => {
      if (hovered !== item) {
        hovered = item;
        canvas.style.cursor = item ? 'pointer' : '';
        setHint(item ? hintText(item.ex) : null);
      }
      const el = hintRef.current;
      if (el && item) {
        el.style.left = `${x + 16}px`;
        el.style.top = `${y + 18}px`;
      }
    };

    const ndc = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    const pick = (clientX: number, clientY: number): Item | null => {
      const r = canvas.getBoundingClientRect();
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(
        items.map((it) => it.hit),
        false,
      )[0];
      return hit ? (byHit.get(hit.object) ?? null) : null;
    };

    // ---------- раскрыть и закрыть ----------

    const open = async (item: Item) => {
      if (mode !== 'walk') return;
      mode = 'busy';
      keys.clear();
      setHover(null);
      log('exhibit', { action: 'open', id: item.ex.id });
      sfx.whoosh();

      // Подойти: встать перед предметом со стороны, где стоишь, и посмотреть на бутон.
      let dx = cam.x - item.ex.x;
      let dz = cam.z - item.ex.z;
      let len = Math.hypot(dx, dz);
      if (len < 0.01) {
        dx = 0;
        dz = 1;
        len = 1;
      }
      const tx = item.ex.x + (dx / len) * VIEW;
      const tz = item.ex.z + (dz / len) * VIEW;
      const yawTo = Math.atan2(-(item.ex.x - tx), -(item.ex.z - tz));
      // Взгляд между бутоном и табличкой: видно и то и другое.
      const pitchTo = Math.atan2(0.06 + PEDESTAL + 0.75 - EYE, VIEW);
      const from = { ...cam };
      const dYaw = angleDelta(from.yaw, yawTo);
      await tween(750, (k) => {
        const e = easeInOut(k);
        cam.x = lerp(from.x, tx, e);
        cam.z = lerp(from.z, tz, e);
        cam.yaw = from.yaw + dYaw * e;
        cam.pitch = lerp(from.pitch, pitchTo, e);
      });

      sfx.pop();
      await tween(700, (k) => setBloom(item, easeOutBack(k)));
      mode = 'open';
      openItem = item;
      openedRef.current(item.ex.id);
    };

    const close = async () => {
      const item = openItem;
      if (mode !== 'open' || !item) return;
      mode = 'busy';
      openItem = null;
      await tween(520, (k) => setBloom(item, 1 - easeInOut(k)));
      mode = 'walk';
    };

    // ---------- ввод ----------

    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && t.closest('input, textarea, [contenteditable="true"]') !== null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!MOVE_KEYS.has(e.code) || typing(e.target) || mode !== 'walk') return;
      e.preventDefault();
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (keys.delete(e.code) && keys.size === 0) logPose();
    };
    const onBlur = () => keys.clear();

    let down: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean } | null = null;
    const onPointerDown = (e: PointerEvent) => {
      if (mode !== 'walk' || e.button !== 0) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (down) {
        if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return;
        if (!down.moved) {
          down.moved = true;
          setHover(null);
          canvas.style.cursor = 'grabbing';
        }
        // Тянешь зал за собой: вправо — взгляд уходит влево, вниз — вверх.
        cam.yaw += (e.clientX - down.lastX) * 0.0045;
        cam.pitch = clamp(cam.pitch + (e.clientY - down.lastY) * 0.0035, -0.7, 0.5);
        down.lastX = e.clientX;
        down.lastY = e.clientY;
        return;
      }
      if (mode !== 'walk') return;
      const r = box.getBoundingClientRect();
      setHover(pick(e.clientX, e.clientY), e.clientX - r.left, e.clientY - r.top);
    };
    const onPointerUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d) return;
      if (canvas.hasPointerCapture(d.id)) canvas.releasePointerCapture(d.id);
      canvas.style.cursor = '';
      if (d.moved) {
        logPose();
        return;
      }
      const item = pick(e.clientX, e.clientY);
      if (item) void open(item);
    };
    const onLeave = () => {
      if (!down) setHover(null);
    };
    let wheelTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (mode !== 'walk') return;
      e.preventDefault();
      const step = clamp(-e.deltaY * 0.004, -0.8, 0.8);
      move(-Math.sin(cam.yaw) * step, -Math.cos(cam.yaw) * step);
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(logPose, 300);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const unregister = registerReplay('walk', (rec) => {
      if (mode !== 'walk') return;
      const n = (v: unknown, fallback: number) => (typeof v === 'number' ? v : fallback);
      cam.x = n(rec.x, cam.x);
      cam.z = n(rec.z, cam.z);
      cam.yaw = n(rec.yaw, cam.yaw);
      cam.pitch = n(rec.pitch, cam.pitch);
    });

    apiRef.current = {
      pointOf: (id) => {
        const it = items.find((i) => i.ex.id === id);
        if (!it) return null;
        const v = new THREE.Vector3(it.ex.x, 0.06 + it.root.position.y + 0.3, it.ex.z).project(camera);
        const r = canvas.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
      open: (id) => {
        const it = items.find((i) => i.ex.id === id);
        if (it) void open(it);
      },
      close: () => void close(),
    };

    // ---------- кадр ----------

    let raf = 0;
    let last = performance.now();
    let time = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      for (const tw of [...tweens]) {
        const k = Math.min(1, (now - tw.t0) / tw.dur);
        tw.update(k);
        if (k >= 1) {
          tweens.splice(tweens.indexOf(tw), 1);
          tw.resolve();
        }
      }

      if (mode === 'walk' && keys.size > 0) {
        const has = (...codes: string[]) => codes.some((c) => keys.has(c));
        const f = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
        const s = (has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0);
        const turn = (has('ArrowLeft') ? 1 : 0) - (has('ArrowRight') ? 1 : 0);
        cam.yaw += turn * TURN * dt;
        if (f || s) {
          const sp = (WALK * dt) / Math.hypot(f, s);
          const fx = -Math.sin(cam.yaw);
          const fz = -Math.cos(cam.yaw);
          move((fx * f + Math.cos(cam.yaw) * s) * sp, (fz * f - Math.sin(cam.yaw) * s) * sp);
        }
      }

      // Пока открыт пример, зал стоит: перерисовывать нечего.
      if (mode === 'open' && tweens.length === 0 && !dirty) return;
      dirty = false;

      for (const it of items) {
        it.hover += ((hovered === it ? 1 : 0) - it.hover) * Math.min(1, dt * 10);
        it.root.position.y = PEDESTAL + 0.06 * it.hover + 0.015 * Math.sin(time * 1.6 + it.ex.x);
        it.bud.rotation.y = time * 0.25 + it.ex.x;
        it.petalMat.emissiveIntensity = 0.28 + 0.35 * it.hover + 0.4 * Math.max(0, it.bloom);
        it.label.material.opacity = 0.82 + 0.18 * it.hover;
      }
      camera.position.set(cam.x, EYE, cam.z);
      camera.rotation.set(cam.pitch, cam.yaw, 0);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(wheelTimer);
      ro.disconnect();
      unregister();
      apiRef.current = null;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      scene.traverse((o) => {
        // У всех Sprite одна общая геометрия three.js: её не трогаем.
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose();
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Sprite) {
          const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [apiRef]);

  return (
    <div className="hall" ref={boxRef}>
      <div className={cx('hall-hint', hint && 'hall-hint-on')} ref={hintRef}>
        {hint}
      </div>
      <p className="hall-help">W S или ↑ ↓ — идти · A D — шаг в сторону · ← → — поворот · тяни мышью — оглядеться</p>
    </div>
  );
}
