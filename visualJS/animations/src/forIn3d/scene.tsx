// Общая сцена роликов про объект user:
// открытый шкаф (объект: на полке имя поля и значение), стеклянная коробка (переменная),
// стрелка for..in, предмет user[key], экран alert, полёт копий, код и подписи.
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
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
  smooth,
  squashScale,
} from "../three/kit";

export const SCENE_BG = "#d6dbe2";
export const PROBE = "#a855f7"; // цвет user[key]: в сцене, в коде и в подписях

export const FIELDS = [
  { key: "name", value: '"John"', shown: "John" },
  { key: "age", value: "30", shown: "30" },
  { key: "isAdmin", value: "true", shown: "true" },
];

// ---------- вступление: шкаф падает, полки наполняются, падает коробка, встаёт экран ----------

const valIn = (i: number) => 34 + i * 14;
const tagPop = (i: number) => 26 + i * 14;
export const BOX_DROP = 100;
const SCREEN_UP = 110;

// ---------- размеры и места ----------

export const TAG: V3 = [1.9, 0.5, 0.12];
export const VAL: V3 = [1.7, 0.5, 0.42];
const SHELF_TAG = 0.8; // бирка на полке чуть меньше
const SHELF_VAL = 0.85;

const CAB_X = -4.9;
const CAB_W = 4.0;
const CAB_H = 3.6;
const CAB_D = 2.2;
const T = 0.12;
const LEG = 0.28;
const ROW_H = (CAB_H - 4 * T) / 3;
const IW = CAB_W - 2 * T;
const rowY = (i: number) => LEG + T + (2 - i) * (ROW_H + T) + ROW_H / 2;
const shelfTop = (i: number) => rowY(i) - ROW_H / 2;
const TAG_X = -0.95;
const TAG_Z = CAB_D / 2 - 0.12;
const VAL_X = 0.95;
const VAL_Z = 0.3;
// Значение, выдвинутое с полки к зрителю.
const OUT_Y = 0.25;
const OUT_Z = 1.7;

// Бирка на полке i (в мире).
export const tagWorld = (i: number): V3 => [
  CAB_X + TAG_X,
  shelfTop(i) + (TAG[1] * SHELF_TAG) / 2 + 0.02,
  TAG_Z,
];
export const TAG_SCALE: V3 = [SHELF_TAG, SHELF_TAG, SHELF_TAG];
// Значение, выдвинутое с полки i.
export const valueWorld = (i: number): V3 => [
  CAB_X + VAL_X,
  shelfTop(i) + (VAL[1] * SHELF_VAL) / 2 + OUT_Y,
  VAL_Z + OUT_Z,
];
export const VAL_SCALE: V3 = [SHELF_VAL, SHELF_VAL, SHELF_VAL];

const BOX_X = 0.7;
const BOX_Z = 0.7;
const BOX: V3 = [2.5, 1.2, 1.3];
const PED_H = 0.55;
export const BOX_C: V3 = [BOX_X, PED_H + BOX[1] / 2, BOX_Z];

const SCR_X = 5.3;
const SCR_Y = 2.6;
const SCR: V3 = [4.0, 3.1, 0.2];
const rowOnScreen = (row: number) => 0.55 - row * 0.75;
export const slotWorld = (row: number): V3 => [
  SCR_X + 0.25,
  SCR_Y + rowOnScreen(row),
  SCR[2] / 2 + 0.12,
];

// ---------- камера, свет, пол ----------

const CameraRig: React.FC<{ end: number }> = ({ end }) => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const a = lerp(-0.13, 0.11, smooth(f, 0, end));
  const r = lerp(15.2, 13.6, smooth(f, 0, 160));
  camera.position.set(0.3 + Math.sin(a) * r, 7.4, 0.6 + Math.cos(a) * r);
  camera.lookAt(0.3, 2.0, 0.4);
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
      g.addColorStop(0, "#f1f4f8");
      g.addColorStop(0.6, "#e2e7ee");
      g.addColorStop(1, SCENE_BG);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]}>
      <planeGeometry args={[40, 28]} />
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
};

export const Stage: React.FC<{ end: number }> = ({ end }) => (
  <>
    <CameraRig end={end} />
    <color attach="background" args={[SCENE_BG]} />
    <fog attach="fog" args={[SCENE_BG, 22, 44]} />
    <ambientLight intensity={0.45} />
    <hemisphereLight args={["#ffffff", "#94a3b8", 0.7]} />
    <directionalLight
      castShadow
      position={[5, 11, 8]}
      intensity={1.7}
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-12}
      shadow-camera-right={12}
      shadow-camera-top={12}
      shadow-camera-bottom={-12}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
    <directionalLight position={[-7, 6, -6]} intensity={0.6} color="#bfdbfe" />
    <Floor />
  </>
);

// ---------- шкаф user: открытые полки ----------

// Состояние полки: насколько значение выдвинуто к зрителю (out),
// подсвечена ли полка рамкой (scan), вспышка бирки (glow).
export type ShelfState = { out: number; scan: number; glow: number };

const Frame: React.FC<{ w: number; h: number; z: number; k: number }> = ({
  w,
  h,
  z,
  k,
}) => {
  const e = 0.08 * k;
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

const Shelf: React.FC<{ i: number; state: ShelfState }> = ({ i, state }) => {
  const f = useCurrentFrame();
  const base = shelfTop(i) - rowY(i); // низ ячейки относительно её центра
  const tagS = backOut(f, tagPop(i), 12);
  // Значение влетает на полку спереди, потом может выдвигаться к зрителю.
  const restV: V3 = [VAL_X, base + (VAL[1] * SHELF_VAL) / 2, VAL_Z];
  let valPos: V3 = restV;
  let valK = 1;
  if (f < valIn(i) + 24) {
    const t = smooth(f, valIn(i), 24);
    valPos = arcPoint([VAL_X, restV[1] + 1.6, VAL_Z + 3.2], restV, t, 0.9);
  } else {
    valK = landSquash(f, valIn(i) + 24, 0.3);
    valPos = [VAL_X, restV[1] + state.out * OUT_Y, VAL_Z + state.out * OUT_Z];
  }
  const sq = squashScale(valK);
  const vs: V3 = [sq[0] * SHELF_VAL, sq[1] * SHELF_VAL, sq[2] * SHELF_VAL];
  return (
    <group position={[0, rowY(i), 0]}>
      {state.scan > 0 ? (
        <Frame
          w={IW + 0.12}
          h={ROW_H + 0.08}
          z={CAB_D / 2 + 0.03}
          k={state.scan}
        />
      ) : null}
      {/* бирка с именем поля — на переднем крае полки */}
      <group
        position={[TAG_X, base + (TAG[1] * SHELF_TAG) / 2 + 0.02, TAG_Z]}
        scale={[tagS * SHELF_TAG, tagS * SHELF_TAG, tagS * SHELF_TAG]}
      >
        <Tile
          size={TAG}
          color={C.key}
          text={FIELDS[i].key}
          glow={state.glow}
          glowColor={C.pointer}
        />
      </group>
      {/* двоеточие между именем и значением, как в коде */}
      <Label
        text=":"
        fg="#cbd5e1"
        size={[0.3, 0.4]}
        position={[0, base + 0.22, TAG_Z]}
        opacity={tagS > 0.5 ? 1 : 0}
      />
      {/* значение — открыто стоит на полке */}
      {f >= valIn(i) ? (
        <group position={valPos} scale={vs}>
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

export const Cabinet: React.FC<{
  state: (i: number, f: number) => ShelfState;
}> = ({ state }) => {
  const f = useCurrentFrame();
  const y = dropHeight(f, 0, 30, 7);
  const k = dropSquash(f, 0, 30);
  const bodyC = "#2b3d66";
  const yc = LEG + CAB_H / 2;
  return (
    <group position={[CAB_X, y, 0]} scale={squashScale(k)}>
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
      <mesh castShadow receiveShadow position={[0, yc, -CAB_D / 2 + T / 2]}>
        <boxGeometry args={[CAB_W, CAB_H, T]} />
        <meshStandardMaterial color="#3a5080" />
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
        <Shelf key={i} i={i} state={state(i, f)} />
      ))}
    </group>
  );
};

// ---------- стрелка for..in: идёт по полкам сверху вниз ----------

// row — на какую полку смотрит (дробное — в пути), show — видимость 0..1.
export const ForInPointer: React.FC<{
  at: (f: number) => { row: number; show: number };
}> = ({ at }) => {
  const f = useCurrentFrame();
  const { row, show } = at(f);
  if (show <= 0.001) return null;
  const x = CAB_X + CAB_W / 2 + 0.5;
  const y = lerp(rowY(0), rowY(2), row / 2);
  const bob = 0.08 * Math.sin(f / 5);
  return (
    <group position={[x + bob, y, CAB_D / 2 - 0.1]} scale={[show, show, show]}>
      <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.24, 0.55, 24]} />
        <meshStandardMaterial
          color={C.pointer}
          emissive={C.pointer}
          emissiveIntensity={0.3}
        />
      </mesh>
      <group position={[0.95, 0.05, 0]}>
        <Tile
          size={[1.25, 0.46, 0.12]}
          color={C.pointer}
          text="for..in"
          textColor="#1f1500"
        />
      </group>
    </group>
  );
};

// ---------- переменная: стеклянная коробка ----------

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
          color="#ffffff"
          transparent
          opacity={0.25}
          roughness={0.05}
          depthWrite={false}
        />
      </mesh>
      {bars.map((b, n) => (
        <mesh key={n} castShadow position={b.p}>
          <boxGeometry args={[b.s[0], b.s[1], b.s[2]]} />
          <meshStandardMaterial
            color="#eab308"
            emissive="#eab308"
            emissiveIntensity={0.2}
          />
        </mesh>
      ))}
    </>
  );
};

// Что лежит в коробке: с кадра from до кадра to.
// drop — падает сверху (значение записано прямо в коде),
// evaporate — после to испаряется (переменную перезаписали).
export type BoxItem = {
  text: string;
  from: number;
  to?: number;
  drop?: boolean;
  evaporate?: boolean;
};

const EVAP = 16;

export const VarBox: React.FC<{
  items: BoxItem[];
  name: string;
  rename?: { at: number; to: string };
}> = ({ items, name, rename }) => {
  const f = useCurrentFrame();
  if (f < BOX_DROP) return null;
  const drop = dropHeight(f, BOX_DROP, 30, 7);
  let k = dropSquash(f, BOX_DROP, 30);
  let hop = 0;
  let label = name;
  let flip = 1;
  if (rename && f >= rename.at) {
    hop = 1.2 * Math.sin(Math.PI * smooth(f, rename.at, 26));
    k = landSquash(f, rename.at + 26);
    const flipT = smooth(f, rename.at + 6, 16);
    label = flipT < 0.5 ? name : rename.to;
    flip = Math.abs(Math.cos(Math.PI * flipT));
  }
  const bob = 0.05 * Math.sin(f / 9);

  return (
    <group position={[BOX_X, drop + hop, BOX_Z]} scale={squashScale(k)}>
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
          text={label}
          textColor="#1f1500"
        />
      </group>
      <group position={[0, PED_H + BOX[1] / 2, 0]}>
        <GlassBox size={BOX} />
        {items.map((it, n) => {
          if (f < it.from) return null;
          if (it.to === undefined || f < it.to) {
            const dy = it.drop ? dropHeight(f, it.from, 24, 2.6) : 0;
            return (
              <group key={n} position={[0, bob + dy, 0]}>
                <Tile size={TAG} color={C.key} text={it.text} />
              </group>
            );
          }
          if (it.evaporate && f < it.to + EVAP) {
            const t = smooth(f, it.to, EVAP);
            const s = 1 - t;
            return (
              <group
                key={n}
                position={[0.4 * t, 2.0 * t, 0]}
                rotation={[0, 0, 0.9 * t]}
                scale={[s, s, s]}
              >
                <Tile size={TAG} color={C.key} text={it.text} />
              </group>
            );
          }
          return null;
        })}
      </group>
    </group>
  );
};

// ---------- экран alert ----------

export type ScreenNumber = {
  n: number;
  row: number;
  land: number;
  until?: number;
};

export const Screen: React.FC<{ numbers: ScreenNumber[] }> = ({ numbers }) => {
  const f = useCurrentFrame();
  if (f < SCREEN_UP) return null;
  const t = backOut(f, SCREEN_UP, 22);
  return (
    <group position={[SCR_X, 0, 0]} scale={[1, t, 1]}>
      <mesh receiveShadow castShadow position={[0, 0.04, 0]}>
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
        {numbers.map((m) => {
          if (f < m.land) return null;
          if (m.until !== undefined && f >= m.until + 12) return null;
          const o =
            smooth(f, m.land, 8) *
            (m.until === undefined ? 1 : 1 - smooth(f, m.until, 12));
          return (
            <Label
              key={`${m.n}-${m.land}`}
              text={String(m.n)}
              fg={C.muted}
              size={[0.3, 0.34]}
              position={[-1.4, rowOnScreen(m.row), SCR[2] / 2 + 0.01]}
              opacity={o}
            />
          );
        })}
      </group>
    </group>
  );
};

// ---------- копия в полёте ----------

// persist — остаётся в точке to после приземления; until — тогда тает.
export const Flight: React.FC<{
  from: V3;
  to: V3;
  start: number;
  dur: number;
  arc: number;
  persist?: boolean;
  until?: number;
  scaleFrom?: V3;
  scaleTo?: V3;
  wobble?: number;
  toCamera?: number;
  children: React.ReactNode;
}> = ({
  from,
  to,
  start,
  dur: d,
  arc,
  persist = false,
  until,
  scaleFrom = [1, 1, 1],
  scaleTo = [1, 1, 1],
  wobble = 0,
  toCamera = 0,
  children,
}) => {
  const f = useCurrentFrame();
  if (f < start) return null;
  if (!persist && f > start + d) return null;
  if (until !== undefined && f > until + 12) return null;
  const t = smooth(f, start, d);
  const a = arcPoint(from, to, t, arc);
  const p: V3 = [a[0], a[1], a[2] + toCamera * Math.sin(Math.PI * t)];
  const bump = 1 + 0.14 * Math.sin(Math.PI * t);
  const sq = persist
    ? squashScale(landSquash(f, start + d, 0.3))
    : ([1, 1, 1] as V3);
  // Копия, которая не остаётся, тает в конце пути.
  const fade = persist ? 1 : 1 - 0.85 * clamp01((t - 0.85) / 0.15);
  const gone = until === undefined ? 1 : 1 - smooth(f, until, 12);
  const s = (n: 0 | 1 | 2) =>
    lerp(scaleFrom[n], scaleTo[n], t) * bump * sq[n] * fade * gone;
  return (
    <group
      position={p}
      rotation={[
        0,
        0.35 * wobble * Math.sin(Math.PI * t),
        0.2 * wobble * Math.sin(2 * Math.PI * t),
      ]}
      scale={[s(0), s(1), s(2)]}
    >
      {children}
    </group>
  );
};

export const KeyTile: React.FC<{ text: string; glow?: number }> = ({
  text,
  glow = 0,
}) => (
  <Tile
    size={TAG}
    color={C.key}
    text={text}
    glow={glow}
    glowColor={C.pointer}
  />
);

export const ValueTile: React.FC<{ text: string }> = ({ text }) => (
  <Tile size={VAL} color={C.value} text={text} textColor="#1c1006" />
);

// Предмет user[key]: фиолетовая плашка с надписью и подвешенная к ней бирка-имя,
// по которой ищется полка. Точка привязки — центр бирки.
export const PROBE_TAG_SCALE = 0.8;
export const Probe: React.FC<{ name: string }> = ({ name }) => (
  <>
    <group position={[0, 0.62, 0]}>
      <Tile size={[2.2, 0.56, 0.16]} color={PROBE} text="user[key]" />
    </group>
    <mesh position={[0, 0.3, 0]}>
      <cylinderGeometry args={[0.03, 0.03, 0.2, 8]} />
      <meshStandardMaterial color={PROBE} />
    </mesh>
    <group scale={[PROBE_TAG_SCALE, PROBE_TAG_SCALE, PROBE_TAG_SCALE]}>
      <Tile size={TAG} color={C.key} text={name} />
    </group>
  </>
);

// ---------- HTML поверх сцены: код и подписи ----------

export const Kw: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.keyword }}>{children}</span>
);
export const Ky: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.key }}>{children}</span>
);
export const Vl: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.value }}>{children}</span>
);
export const Vr: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.pointer }}>{children}</span>
);
export const Pr: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: "#c084fc" }}>{children}</span>
);
export const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: C.muted }}>{children}</span>
);

export const UserLine: React.FC = () => (
  <>
    <Kw>let</Kw> user = {"{ "}
    <Ky>name</Ky>: <Vl>"John"</Vl>, <Ky>age</Ky>: <Vl>30</Vl>, <Ky>isAdmin</Ky>:{" "}
    <Vl>true</Vl>
    {" };"}
  </>
);

export const CodeCard: React.FC<{
  lines: React.ReactNode[];
  active: number;
  opacity?: number;
}> = ({ lines, active, opacity = 1 }) => (
  <div
    style={{
      position: "absolute",
      left: 40,
      top: 32,
      padding: "16px 10px",
      borderRadius: 18,
      backgroundColor: "rgba(15,23,42,0.92)",
      border: `2px solid ${C.border}`,
      boxShadow: "0 10px 30px rgba(15,23,42,0.25)",
      fontFamily: MONO,
      fontSize: 26,
      color: C.text,
      opacity,
    }}
  >
    {lines.map((l, n) => (
      <div
        key={n}
        style={{
          padding: "2px 14px",
          borderRadius: 8,
          borderLeft: `5px solid ${n === active ? C.pointer : "transparent"}`,
          backgroundColor:
            n === active ? "rgba(250,204,21,0.16)" : "transparent",
          whiteSpace: "pre",
        }}
      >
        {l}
      </div>
    ))}
  </div>
);

export type Cap = { id: string; from: number; node: React.ReactNode };

export const Caption: React.FC<{ cap: Cap | null }> = ({ cap }) => {
  const f = useCurrentFrame();
  if (!cap) return null;
  const t = smooth(f, cap.from, 10);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 40,
        display: "flex",
        justifyContent: "center",
        opacity: t,
        translate: `0px ${lerp(12, 0, t)}px`,
      }}
    >
      <div
        key={cap.id}
        style={{
          padding: "10px 28px",
          borderRadius: 16,
          backgroundColor: "rgba(15,23,42,0.88)",
          fontFamily: SANS,
          fontSize: 36,
          fontWeight: 700,
          color: C.text,
        }}
      >
        {cap.node}
      </div>
    </div>
  );
};
