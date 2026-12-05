// for..in в 3D.
// Объект user — комод: на ящике бирка с ключом, внутри значение.
// Переменная key — стеклянная коробка: в неё кладётся копия бирки (старая испаряется).
// alert — экран, куда по порядку прилетает показанное.
// user[key] — бирка из коробки летит к своему ящику, ящик выезжает, значение поднимается.
import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, MONO, SANS } from "../forIn/theme";
import {
  Label,
  RBox,
  Tile,
  V3,
  arcPoint,
  backOut,
  clamp01,
  dropHeight,
  dropSquash,
  landSquash,
  lerp,
  pulse,
  smooth,
  squashScale,
} from "../three/kit";

const FIELDS = [
  { key: "name", value: '"John"', shown: "John" },
  { key: "age", value: "30", shown: "30" },
  { key: "isAdmin", value: "true", shown: "true" },
];

// ---------- время ----------

// Проход цикла i начинается в кадре s; k — темп (первый проход медленнее).
const ITER = [
  { s: 150, k: 1 },
  { s: 322, k: 0.75 },
  { s: 452, k: 0.75 },
];
const at = (i: number, a: number) => ITER[i].s + a * ITER[i].k;
const dur = (i: number, d: number) => d * ITER[i].k;

// Фазы прохода (в кадрах первого, медленного прохода).
const P = {
  tagFly: 8, // копия бирки летит в коробку key
  tagDur: 26,
  oldOut: 20, // старое содержимое коробки испаряется
  oldDur: 18,
  alertKey: 46, // alert(key): копия на экран
  alertDur: 26,
  toDrawer: 84, // user[key]: бирка летит к ящику
  toDrawerDur: 20,
  open: 104,
  openDur: 14,
  rise: 112,
  riseDur: 12,
  valFly: 128, // alert(user[key]): значение на экран
  valDur: 28,
  down: 134,
  downDur: 10,
  close: 146,
  closeDur: 12,
  end: 168,
};
const tagArrive = (i: number) => at(i, P.tagFly) + dur(i, P.tagDur);
const matchAt = (i: number) => at(i, P.toDrawer) + dur(i, P.toDrawerDur);

const valDrop = (i: number) => 30 + i * 14;
const tagPop = (i: number) => 56 + i * 14;
const closeIntro = (i: number) => 92 + i * 10;
const BOX_DROP = 108;
const SCREEN_UP = 116;
const DONE = 584;
const RENAME = 612;
const END = 780;

// ---------- размеры и места ----------

const TAG: V3 = [1.9, 0.5, 0.12];
const VAL: V3 = [1.7, 0.5, 0.42];

// Комод.
const CAB_X = -4.8;
const CAB_W = 3.4;
const CAB_H = 3.6;
const CAB_D = 2.2;
const T = 0.12;
const LEG = 0.28;
const ROW_H = (CAB_H - 4 * T) / 3;
const DR_W = CAB_W - 2 * T - 0.06;
const DR_H = ROW_H - 0.06;
const DR_D = CAB_D - T - 0.08;
const OPEN = 1.5;
const rowY = (i: number) => LEG + T + (2 - i) * (ROW_H + T) + ROW_H / 2;
const drawerZ = (open: number) => CAB_D / 2 - DR_D / 2 + open * OPEN;
const tagWorld = (i: number): V3 => [
  CAB_X,
  rowY(i) + 0.13,
  drawerZ(0) + DR_D / 2 + 0.07,
];
const VAL_LOCAL_Y = -DR_H / 2 + 0.06 + VAL[1] / 2;
// Поднятое значение выходит из ящика вверх и к зрителю.
const LIFT_Y = 1.05;
const LIFT_Z = 1.2;
const valueWorld = (i: number, lift: number): V3 => [
  CAB_X,
  rowY(i) + VAL_LOCAL_Y + lift * LIFT_Y,
  drawerZ(1) + 0.05 + lift * LIFT_Z,
];

// Коробка-переменная.
const BOX_X = 0.1;
const BOX_Z = 0.7;
const BOX: V3 = [2.5, 1.2, 1.3];
const PED_H = 0.55;
const BOX_C: V3 = [BOX_X, PED_H + BOX[1] / 2, BOX_Z];

// Экран alert.
const SCR_X = 5.0;
const SCR_Y = 2.6;
const SCR: V3 = [4.0, 3.1, 0.2];
const rowOnScreen = (i: number) => 0.55 - i * 0.75;
const SCR_SCALE: V3 = [0.78, 0.78, 0.45];
const screenKey = (i: number): V3 => [
  SCR_X - 0.8,
  SCR_Y + rowOnScreen(i),
  SCR[2] / 2 + 0.08,
];
const screenVal = (i: number): V3 => [
  SCR_X + 1.05,
  SCR_Y + rowOnScreen(i),
  SCR[2] / 2 + 0.12,
];

// ---------- камера, свет, пол ----------

const CameraRig: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const a = lerp(-0.13, 0.11, smooth(f, 0, END));
  const r = lerp(15.2, 13.4, smooth(f, 0, 160));
  camera.position.set(0.2 + Math.sin(a) * r, 7.4, 0.6 + Math.cos(a) * r);
  camera.lookAt(0.2, 2.0, 0.4);
  return null;
};

const Floor: React.FC = () => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
      g.addColorStop(0, "#2a3a62");
      g.addColorStop(0.55, "#17223d");
      g.addColorStop(1, C.bg);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]}>
      <planeGeometry args={[34, 24]} />
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
};

const Stage: React.FC = () => (
  <>
    <CameraRig />
    <color attach="background" args={[C.bg]} />
    <fog attach="fog" args={[C.bg, 20, 42]} />
    <ambientLight intensity={0.5} />
    <hemisphereLight args={["#dbeafe", "#1e293b", 0.8]} />
    <directionalLight
      castShadow
      position={[5, 11, 8]}
      intensity={2.0}
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-11}
      shadow-camera-right={11}
      shadow-camera-top={11}
      shadow-camera-bottom={-11}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
    <directionalLight position={[-7, 6, -6]} intensity={0.8} color="#93c5fd" />
    <Floor />
  </>
);

// ---------- комод user ----------

const drawerOpen = (i: number, f: number) => {
  if (f < ITER[i].s)
    return (0.7 + 0.45 * i) * (1 - smooth(f, closeIntro(i), 14));
  return (
    backOut(f, at(i, P.open), dur(i, P.openDur)) *
    (1 - smooth(f, at(i, P.close), dur(i, P.closeDur)))
  );
};

const valueLift = (i: number, f: number) => {
  if (f < ITER[i].s) return dropHeight(f, valDrop(i), 28, 4);
  return (
    backOut(f, at(i, P.rise), dur(i, P.riseDur)) *
    (1 - smooth(f, at(i, P.down), dur(i, P.downDur)))
  );
};

// Светящаяся рамка вокруг ящика, который сейчас проходит цикл.
const Frame: React.FC<{ w: number; h: number; z: number; k: number }> = ({
  w,
  h,
  z,
  k,
}) => {
  const e = 0.07 * k;
  const bars: { p: V3; s: V3 }[] = [
    { p: [0, h / 2, z], s: [w + e, e, e] },
    { p: [0, -h / 2, z], s: [w + e, e, e] },
    { p: [w / 2, 0, z], s: [e, h + e, e] },
    { p: [-w / 2, 0, z], s: [e, h + e, e] },
  ];
  return (
    <>
      {bars.map((b, n) => (
        <mesh key={n} position={b.p}>
          <boxGeometry args={[b.s[0], b.s[1], b.s[2]]} />
          <meshBasicMaterial color={C.pointer} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
};

const Drawer: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const inIter = f >= ITER[i].s && f < at(i, P.end);
  const scan = inIter
    ? smooth(f, ITER[i].s, 8) * (1 - smooth(f, at(i, P.end) - 8, 8))
    : 0;
  const tagGlow =
    0.5 * pulse(f, at(i, P.tagFly), 5) + 0.8 * pulse(f, matchAt(i), 6);
  const tagScale = backOut(f, tagPop(i), 12);
  const lift = valueLift(i, f);
  const valSquash = f < ITER[i].s ? dropSquash(f, valDrop(i), 28) : 1;
  const wallH = 0.5;
  return (
    <group position={[0, rowY(i), drawerZ(drawerOpen(i, f))]}>
      {/* передняя панель */}
      <RBox
        size={[DR_W + 0.04, DR_H, T]}
        color="#3d5a94"
        radius={0.04}
        position={[0, 0, DR_D / 2 - T / 2]}
      />
      {scan > 0 ? (
        <Frame w={DR_W + 0.14} h={DR_H + 0.1} z={DR_D / 2 + 0.01} k={scan} />
      ) : null}
      {/* дно, стенки, задник */}
      <mesh receiveShadow position={[0, -DR_H / 2 + 0.03, 0]}>
        <boxGeometry args={[DR_W, 0.06, DR_D]} />
        <meshStandardMaterial color="#233357" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          castShadow
          position={[s * (DR_W / 2 - 0.03), -DR_H / 2 + wallH / 2, 0]}
        >
          <boxGeometry args={[0.06, wallH, DR_D]} />
          <meshStandardMaterial color="#2f4168" />
        </mesh>
      ))}
      <mesh position={[0, -DR_H / 2 + wallH / 2, -DR_D / 2 + 0.03]}>
        <boxGeometry args={[DR_W, wallH, 0.06]} />
        <meshStandardMaterial color="#2f4168" />
      </mesh>
      {/* бирка-ключ и ручка */}
      <group
        position={[0, 0.13, DR_D / 2 + 0.07]}
        scale={[tagScale, tagScale, tagScale]}
      >
        <Tile
          size={TAG}
          color={C.key}
          text={FIELDS[i].key}
          glow={tagGlow}
          glowColor={C.pointer}
        />
      </group>
      <RBox
        size={[0.8, 0.12, 0.12]}
        color="#94a3b8"
        radius={0.05}
        position={[0, -0.3, DR_D / 2 + 0.07]}
      />
      {/* значение внутри */}
      {f >= valDrop(i) ? (
        <group
          position={
            f < ITER[i].s
              ? [0, VAL_LOCAL_Y + lift, 0.05]
              : [0, VAL_LOCAL_Y + lift * LIFT_Y, 0.05 + lift * LIFT_Z]
          }
          scale={squashScale(valSquash)}
        >
          <Tile
            size={VAL}
            color={C.value}
            text={FIELDS[i].value}
            textColor="#1c1006"
          />
        </group>
      ) : null}
    </group>
  );
};

const Cabinet: React.FC = () => {
  const f = useCurrentFrame();
  const y = dropHeight(f, 0, 30, 7);
  const k = dropSquash(f, 0, 30);
  const bodyC = "#2b3d66";
  const yc = LEG + CAB_H / 2;
  return (
    <group position={[CAB_X, y, 0]} scale={squashScale(k)}>
      {/* ножки */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            castShadow
            position={[
              sx * (CAB_W / 2 - 0.25),
              LEG / 2,
              sz * (CAB_D / 2 - 0.25),
            ]}
          >
            <cylinderGeometry args={[0.09, 0.07, LEG, 12]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        )),
      )}
      {/* корпус: задник, бока, полки */}
      <mesh castShadow receiveShadow position={[0, yc, -CAB_D / 2 + T / 2]}>
        <boxGeometry args={[CAB_W, CAB_H, T]} />
        <meshStandardMaterial color={bodyC} />
      </mesh>
      {[-1, 1].map((s) => (
        <RBox
          key={s}
          size={[T, CAB_H, CAB_D]}
          color={bodyC}
          radius={0.04}
          position={[s * (CAB_W / 2 - T / 2), yc, 0]}
        />
      ))}
      {[0, 1, 2, 3].map((n) => (
        <RBox
          key={n}
          size={[CAB_W, T, CAB_D]}
          color={bodyC}
          radius={0.04}
          position={[0, LEG + T / 2 + n * (ROW_H + T), 0]}
        />
      ))}
      {/* табличка с именем объекта */}
      <group position={[0, LEG + CAB_H + 0.42, CAB_D / 2 - 0.3]}>
        <RBox size={[2.3, 0.66, 0.14]} color="#0b1222" radius={0.06} />
        <Label
          text="user = { … }"
          fg={C.text}
          size={[2.1, 0.5]}
          position={[0, 0, 0.08]}
        />
      </group>
      {[0, 1, 2].map((i) => (
        <Drawer key={i} i={i} />
      ))}
    </group>
  );
};

// ---------- переменная key: стеклянная коробка ----------

const GlassBox: React.FC<{ size: V3 }> = ({ size }) => {
  const [w, h, d] = size;
  const e = 0.07;
  const bars: { p: V3; s: V3 }[] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      bars.push({ p: [0, (a * h) / 2, (b * d) / 2], s: [w + e, e, e] });
      bars.push({ p: [(a * w) / 2, 0, (b * d) / 2], s: [e, h + e, e] });
      bars.push({ p: [(a * w) / 2, (b * h) / 2, 0], s: [e, e, d + e] });
    }
  return (
    <>
      <mesh>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color="#fef3c7"
          transparent
          opacity={0.13}
          roughness={0.05}
          depthWrite={false}
        />
      </mesh>
      {bars.map((b, n) => (
        <mesh key={n} castShadow position={b.p}>
          <boxGeometry args={[b.s[0], b.s[1], b.s[2]]} />
          <meshStandardMaterial
            color={C.pointer}
            emissive={C.pointer}
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}
    </>
  );
};

const VarBox: React.FC = () => {
  const f = useCurrentFrame();
  if (f < BOX_DROP) return null;
  const drop = dropHeight(f, BOX_DROP, 30, 7);
  let k = dropSquash(f, BOX_DROP, 30);
  const hopT = smooth(f, RENAME, 26);
  const hop = f >= RENAME ? 1.2 * Math.sin(Math.PI * hopT) : 0;
  if (f >= RENAME) k = landSquash(f, RENAME + 26);

  // Табличка с именем переменной переворачивается при переименовании.
  const flipT = smooth(f, RENAME + 6, 16);
  const name = flipT < 0.5 ? "key" : "prop";
  const flip = Math.abs(Math.cos(Math.PI * flipT));

  // Что сейчас лежит в коробке.
  let cur = -1;
  for (let i = 0; i < 3; i++) if (f >= tagArrive(i)) cur = i;
  const ejecting = cur >= 0 && cur < 2 && f >= at(cur + 1, P.oldOut);
  const bob = 0.05 * Math.sin(f / 9);

  return (
    <group position={[BOX_X, drop + hop, BOX_Z]} scale={squashScale(k)}>
      {/* подставка с табличкой */}
      <RBox
        size={[2.9, PED_H, 1.8]}
        color="#1e293b"
        radius={0.08}
        position={[0, PED_H / 2, 0]}
      />
      <group position={[0, PED_H / 2, 0.92]} scale={[1, flip, 1]}>
        <Tile
          size={[1.5, 0.42, 0.08]}
          color={C.pointer}
          text={name}
          textColor="#1f1500"
        />
      </group>
      <group position={[0, PED_H + BOX[1] / 2, 0]}>
        <GlassBox size={BOX} />
        {cur >= 0 && !ejecting ? (
          <group position={[0, bob, 0]}>
            <Tile size={TAG} color={C.key} text={`"${FIELDS[cur].key}"`} />
          </group>
        ) : null}
      </group>
    </group>
  );
};

// Старое значение переменной испаряется вверх, когда кладётся новое.
const Evaporate: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const s = at(i + 1, P.oldOut);
  const d = dur(i + 1, P.oldDur);
  if (f < s || f > s + d) return null;
  const t = smooth(f, s, d);
  const sc = 1 - t;
  return (
    <group
      position={[BOX_C[0] + 0.4 * t, BOX_C[1] + 2.0 * t, BOX_C[2]]}
      rotation={[0, 0, 0.9 * t]}
      scale={[sc, sc, sc]}
    >
      <Tile size={TAG} color={C.key} text={`"${FIELDS[i].key}"`} />
    </group>
  );
};

// ---------- экран alert ----------

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  if (f < SCREEN_UP) return null;
  const t = backOut(f, SCREEN_UP, 22);
  const nums: { n: number; land: number; x: number; i: number }[] = [];
  for (let i = 0; i < 3; i++) {
    nums.push({
      n: 2 * i + 1,
      land: at(i, P.alertKey) + dur(i, P.alertDur),
      x: -1.72,
      i,
    });
    nums.push({
      n: 2 * i + 2,
      land: at(i, P.valFly) + dur(i, P.valDur),
      x: 0.24,
      i,
    });
  }
  return (
    <group position={[SCR_X, 0, 0]} scale={[1, t, 1]}>
      <mesh receiveShadow position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.9, 1.0, 0.08, 32]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh castShadow position={[0, 0.55, -0.05]}>
        <cylinderGeometry args={[0.1, 0.12, 1.0, 16]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
      <group position={[0, SCR_Y, 0]}>
        <RBox size={SCR} color="#1e293b" radius={0.08} />
        <mesh position={[0, -0.2, SCR[2] / 2 + 0.005]}>
          <planeGeometry args={[3.76, 2.5]} />
          <meshBasicMaterial color="#0b1222" toneMapped={false} />
        </mesh>
        <Label
          text="alert"
          fg={C.muted}
          size={[1.1, 0.34]}
          position={[-1.3, 1.3, SCR[2] / 2 + 0.01]}
        />
        {["#f87171", "#facc15", "#4ade80"].map((c, n) => (
          <mesh key={c} position={[1.1 + n * 0.28, 1.3, SCR[2] / 2 + 0.01]}>
            <circleGeometry args={[0.08, 16]} />
            <meshBasicMaterial color={c} toneMapped={false} />
          </mesh>
        ))}
        {nums.map((m) =>
          f >= m.land ? (
            <Label
              key={m.n}
              text={String(m.n)}
              fg={C.muted}
              size={[0.3, 0.34]}
              position={[m.x, rowOnScreen(m.i), SCR[2] / 2 + 0.01]}
              opacity={smooth(f, m.land, 8)}
            />
          ) : null,
        )}
      </group>
    </group>
  );
};

// ---------- копии в полёте ----------

const Flight: React.FC<{
  from: V3;
  to: V3;
  start: number;
  dur: number;
  arc: number;
  persist?: boolean;
  scaleTo?: V3;
  spin?: number;
  toCamera?: number;
  children: React.ReactNode;
}> = ({
  from,
  to,
  start,
  dur: d,
  arc,
  persist = false,
  scaleTo = [1, 1, 1],
  spin = 0,
  toCamera = 0,
  children,
}) => {
  const f = useCurrentFrame();
  if (f < start) return null;
  if (!persist && f > start + d) return null;
  const t = smooth(f, start, d);
  const a = arcPoint(from, to, t, arc);
  const p: V3 = [a[0], a[1], a[2] + toCamera * Math.sin(Math.PI * t)];
  const bump = 1 + 0.14 * Math.sin(Math.PI * t);
  const sq = persist
    ? squashScale(landSquash(f, start + d, 0.3))
    : ([1, 1, 1] as V3);
  // Копия, которая не остаётся, тает в конце пути.
  const fade = persist ? 1 : 1 - 0.85 * clamp01((t - 0.85) / 0.15);
  const s = (n: 0 | 1 | 2) => lerp(1, scaleTo[n], t) * bump * sq[n] * fade;
  return (
    <group
      position={p}
      rotation={[
        0,
        0.35 * spin * Math.sin(Math.PI * t),
        0.2 * spin * Math.sin(2 * Math.PI * t),
      ]}
      scale={[s(0), s(1), s(2)]}
    >
      {children}
    </group>
  );
};

const Copies: React.FC = () => (
  <>
    {FIELDS.map((fl, i) => (
      <React.Fragment key={fl.key}>
        {/* key = "name": копия бирки в коробку */}
        <Flight
          from={tagWorld(i)}
          to={BOX_C}
          start={at(i, P.tagFly)}
          dur={dur(i, P.tagDur)}
          arc={1.8}
        >
          <Tile size={TAG} color={C.key} text={`"${fl.key}"`} />
        </Flight>
        {/* alert(key): на экран, без кавычек */}
        <Flight
          from={BOX_C}
          to={screenKey(i)}
          start={at(i, P.alertKey)}
          dur={dur(i, P.alertDur)}
          arc={0.9}
          toCamera={1.2}
          persist
          spin={1}
          scaleTo={SCR_SCALE}
        >
          <Tile size={TAG} color={C.key} text={fl.key} />
        </Flight>
        {/* user[key]: бирка из коробки ищет свой ящик */}
        <Flight
          from={BOX_C}
          to={[tagWorld(i)[0], tagWorld(i)[1], tagWorld(i)[2] + 0.12]}
          start={at(i, P.toDrawer)}
          dur={dur(i, P.toDrawerDur)}
          arc={1.3}
        >
          <Tile
            size={TAG}
            color={C.key}
            text={`"${fl.key}"`}
            glow={0.3}
            glowColor={C.pointer}
          />
        </Flight>
        {/* alert(user[key]): значение на экран */}
        <Flight
          from={valueWorld(i, 1)}
          to={screenVal(i)}
          start={at(i, P.valFly)}
          dur={dur(i, P.valDur)}
          arc={0.6}
          toCamera={2.4}
          persist
          spin={1}
          scaleTo={SCR_SCALE}
        >
          <Tile
            size={VAL}
            color={C.value}
            text={fl.shown}
            textColor="#1c1006"
          />
        </Flight>
      </React.Fragment>
    ))}
    <Evaporate i={0} />
    <Evaporate i={1} />
  </>
);

// ---------- HTML поверх сцены ----------

const iterOf = (f: number) => {
  let n = -1;
  for (let i = 0; i < 3; i++) if (f >= ITER[i].s) n = i;
  return n;
};

const activeLine = (f: number) => {
  if (f < ITER[0].s - 10) return 0;
  const i = iterOf(f);
  if (i < 0 || f >= at(i, P.end)) return f >= DONE && f < RENAME ? 4 : -1;
  if (f < at(i, P.alertKey) - 4) return 1;
  if (f < at(i, P.toDrawer) - 4) return 2;
  return 3;
};

const CodeCard: React.FC = () => {
  const f = useCurrentFrame();
  const v = f < RENAME + 14 ? "key" : "prop";
  const active = activeLine(f);
  const i = iterOf(f);
  const line = (n: number, children: React.ReactNode) => (
    <div
      style={{
        padding: "2px 14px",
        borderRadius: 8,
        borderLeft: `5px solid ${n === active ? C.pointer : "transparent"}`,
        backgroundColor: n === active ? "rgba(250,204,21,0.16)" : "transparent",
        whiteSpace: "pre",
      }}
    >
      {children}
    </div>
  );
  const kv = <span style={{ color: C.pointer }}>{v}</span>;
  return (
    <div
      style={{
        position: "absolute",
        left: 40,
        top: 32,
        padding: "16px 10px",
        borderRadius: 18,
        backgroundColor: "rgba(15,23,42,0.85)",
        border: `2px solid ${C.border}`,
        fontFamily: MONO,
        fontSize: 26,
        color: C.text,
      }}
    >
      {line(
        0,
        <>
          <span style={{ color: C.keyword }}>let</span> user = {"{ "}
          <span style={{ color: C.key }}>name</span>:{" "}
          <span style={{ color: C.value }}>"John"</span>,{" "}
          <span style={{ color: C.key }}>age</span>:{" "}
          <span style={{ color: C.value }}>30</span>,{" "}
          <span style={{ color: C.key }}>isAdmin</span>:{" "}
          <span style={{ color: C.value }}>true</span>
          {" };"}
        </>,
      )}
      {line(
        1,
        <>
          <span style={{ color: C.keyword }}>for</span> (
          <span style={{ color: C.keyword }}>let</span> {kv}{" "}
          <span style={{ color: C.keyword }}>in</span> user) {"{"}
          {i >= 0 && f < DONE ? (
            <span style={{ color: C.muted, fontFamily: SANS, fontSize: 22 }}>
              {"     "}проход {i + 1} из 3
            </span>
          ) : null}
        </>,
      )}
      {line(
        2,
        <>
          {"  alert( "}
          {kv}
          {" );"}
        </>,
      )}
      {line(
        3,
        <>
          {"  alert( "}
          <span style={{ color: C.value }}>user[</span>
          {kv}
          <span style={{ color: C.value }}>]</span> );
        </>,
      )}
      {line(4, <>{"}"}</>)}
    </div>
  );
};

const K: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.pointer }}>{children}</span>
);
const B: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.key }}>{children}</span>
);
const O: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.value }}>{children}</span>
);

type Cap = { id: string; from: number; node: React.ReactNode };

const captionFor = (f: number): Cap | null => {
  if (f >= RENAME + 30)
    return {
      id: "rename",
      from: RENAME + 30,
      node: (
        <>
          Имя переменной любое: <K>key</K>, <K>prop</K> — в неё по очереди
          попадает каждый ключ
        </>
      ),
    };
  if (f >= DONE)
    return {
      id: "done",
      from: DONE,
      node: <>Ключи закончились — цикл остановился</>,
    };
  const i = iterOf(f);
  if (i < 0) {
    if (f < 20) return null;
    return {
      id: "intro",
      from: 20,
      node: (
        <>
          Объект <B>user</B> — комод: на ящике <B>ключ</B>, внутри{" "}
          <O>значение</O>
        </>
      ),
    };
  }
  const { key, shown } = FIELDS[i];
  if (f >= at(i, P.end)) return null;
  if (f < at(i, P.alertKey) - 4)
    return {
      id: `k${i}`,
      from: ITER[i].s,
      node: (
        <>
          <K>key</K> получает имя поля — строку <B>"{key}"</B>
        </>
      ),
    };
  if (f < at(i, P.toDrawer) - 4)
    return {
      id: `a${i}`,
      from: at(i, P.alertKey) - 4,
      node: (
        <>
          <K>alert(key)</K> показывает имя: <B>{key}</B>
        </>
      ),
    };
  return {
    id: `v${i}`,
    from: at(i, P.toDrawer) - 4,
    node: (
      <>
        <K>user[key]</K> — ключ открывает свой ящик: <O>{shown}</O>
      </>
    ),
  };
};

const Captions: React.FC = () => {
  const f = useCurrentFrame();
  const c = captionFor(f);
  if (!c) return null;
  const t = smooth(f, c.from, 10);
  return (
    <div
      key={c.id}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 44,
        textAlign: "center",
        fontFamily: SANS,
        fontSize: 40,
        fontWeight: 700,
        color: C.text,
        opacity: t,
        translate: `0px ${lerp(12, 0, t)}px`,
        textShadow: "0 2px 14px rgba(0,0,0,0.9)",
      }}
    >
      {c.node}
    </div>
  );
};

export const ForInLoop3D: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        camera={{ fov: 38, position: [0, 5, 16] }}
      >
        <Stage />
        <Cabinet />
        <VarBox />
        <Screen />
        <Copies />
      </ThreeCanvas>
      <CodeCard />
      <Captions />
    </AbsoluteFill>
  );
};

export const FOR_IN_LOOP_3D_FRAMES = END;
