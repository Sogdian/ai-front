// jsPlaybook 01 — for..in перебирает ИМЕНА полей объекта.
//
// Заставка: клавиши «for..in» падают сверху и уходят вниз.
// Код создаёт объект: подставка вылетает из слова coffee, клавиши-имена —
// из имён полей, капсулы-значения — из значений.
// for создаёт переменную key — гнездо вылетает из слова key.
// На каждом шаге цикла клавиша поля нажимается, её копия перелетает в гнездо key
// (прежняя выскакивает и падает). console.log(key) бросает копию в консоль,
// там она становится строкой. Цикл кончился — гнездо key исчезает.
// В конце клавиши объекта нажимаются по очереди, строки консоли вспыхивают в такт.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  V3,
  clamp01,
  dropHeight,
  dropSquash,
  landSquash,
  lerp,
  pulse,
  smooth,
} from "../three/kit";
import { FONT, INK, MAT, MONO_ADVANCE } from "./brand";
import {
  DIST,
  FOV,
  Keycap,
  Look,
  Pill,
  Ring,
  Slab,
  Text3D,
  screenToWorld,
} from "./three";
import { Backdrop, BrandBar, CardHeader, GlassCard, Tok } from "./ui";

const FIELDS = [
  { key: "size", value: '"L"', keyCol: 2, valCol: 8 },
  { key: "shots", value: "2", keyCol: 2, valCol: 9 },
  { key: "iced", value: "true", keyCol: 2, valCol: 8 },
];

// ---------- разметка HTML (пиксели) ----------

const CODE = { left: 72, top: 112, w: 728, h: 592, head: 60, pad: 16 };
const LINE_H = 54;
const CODE_FONT = 33;
const CODE_X = CODE.left + 48;
const CH = CODE_FONT * MONO_ADVANCE;
const lineTop = (n: number) => CODE.top + CODE.head + CODE.pad + n * LINE_H;
const tokenPx = (line: number, col: number, len: number): [number, number] => [
  CODE_X + (col + len / 2) * CH,
  lineTop(line) + LINE_H / 2,
];

const CON = { left: 72, top: 734, w: 728, h: 282, head: 54, pad: 10 };
const ROW_H = 54;
const CON_FONT = 30;
const CON_X = CON.left + 52;
const rowTop = (i: number) => CON.top + CON.head + CON.pad + i * ROW_H;

// ---------- время (кадры, 30 в секунду) ----------

const TITLE = ["f", "o", "r", ".", ".", "i", "n"];
const T_DROP = (i: number) => 6 + i * 3;
const T_DROP_DUR = 26;
const T_OUT = (i: number) => 50 + i * 2;
const CARDS_IN = 56;

const L_OBJ = 88;
const L_ROW = [122, 152, 182];
const L_CLOSE = 214;
const FOR0 = 232;

const PLATE_FLY = L_OBJ + 4;
const CAP_FLY = (i: number) => L_ROW[i] + 4;
const PILL_FLY = (i: number) => L_ROW[i] + 10;
const SOCK_FLY = FOR0 + 4;

type It = {
  forAt: number;
  press: number;
  pop: number;
  fly: number;
  seat: number;
  key: number;
  log: number;
  logPop: number;
  toss: number;
  land: number;
};

// Первый шаг цикла медленный, следующие быстрее.
const SPEED = [1, 0.84, 0.72];
const { ITS, AFTER } = (() => {
  const its: It[] = [];
  let t = FOR0;
  for (let i = 0; i < 3; i++) {
    const d = (x: number) => Math.round(x * SPEED[i]);
    const forAt = t;
    const press = i === 0 ? FOR0 + 48 : t + d(12);
    const pop = press + 8;
    const fly = pop + 9;
    const seat = fly + d(24);
    const key = seat + 6;
    const log = key + d(16);
    const logPop = log + 5;
    const toss = logPop + 7;
    const land = toss + d(30);
    its.push({ forAt, press, pop, fly, seat, key, log, logPop, toss, land });
    t = land + d(18);
  }
  return { ITS: its, AFTER: t };
})();

const CLOSE = AFTER + 22; // for не нашёл больше имён → }
const KEY_GONE = CLOSE + 4; // key больше нет
const DONE = CLOSE + 30; // программа закончилась
const WAVE = DONE + 10; // клавиши и строки консоли — в такт
const END = WAVE + 30 + 66;

// Выполняемая строка: [кадр, номер строки].
const HL: [number, number][] = [
  [L_OBJ, 0],
  [L_ROW[0], 1],
  [L_ROW[1], 2],
  [L_ROW[2], 3],
  [L_CLOSE, 4],
  ...ITS.flatMap((it): [number, number][] => [
    [it.forAt, 6],
    [it.log, 7],
  ]),
  [AFTER, 6],
  [CLOSE, 8],
];

const easeIO = Easing.inOut(Easing.cubic);
const easeOut = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.quad);
const springOut = Easing.out(Easing.back(1.5));
const prog = (f: number, start: number, dur: number) =>
  clamp01((f - start) / dur);

// ---------- HTML: код ----------

const NAME_RGB = "59,130,246";
const VALUE_RGB = "249,115,22";
const PLAIN_RGB = "100,116,139";

const codeLines = (f: number): React.ReactNode[] => {
  const g = (at: number, w = 7) => pulse(f, at, w);
  const keyFor = Math.max(g(SOCK_FLY + 2, 8), ...ITS.map((it) => g(it.key)));
  const keyLog = Math.max(...ITS.map((it) => g(it.logPop + 2)));
  const row = (i: number, last: boolean) => (
    <>
      {"  "}
      <Tok c={INK.name} glow={g(CAP_FLY(i) + 2, 8)} rgb={NAME_RGB}>
        {FIELDS[i].key}
      </Tok>
      <Tok c={INK.text}>: </Tok>
      <Tok c={INK.value} glow={g(PILL_FLY(i) + 2, 8)} rgb={VALUE_RGB}>
        {FIELDS[i].value}
      </Tok>
      {last ? "" : ","}
    </>
  );
  return [
    <>
      <Tok c={INK.keyword}>const</Tok>{" "}
      <Tok c={INK.text} glow={g(PLATE_FLY + 2, 9)} rgb={PLAIN_RGB}>
        coffee
      </Tok>{" "}
      = {"{"}
    </>,
    row(0, false),
    row(1, false),
    row(2, true),
    "};",
    "",
    <>
      <Tok c={INK.keyword}>for</Tok> (<Tok c={INK.keyword}>let</Tok>{" "}
      <Tok c={INK.name} glow={keyFor} rgb={NAME_RGB}>
        key
      </Tok>{" "}
      <Tok c={INK.keyword}>in</Tok> coffee) {"{"}
    </>,
    <>
      {"  "}console.<Tok c="#0e7490">log</Tok>(
      <Tok c={INK.name} glow={keyLog} rgb={NAME_RGB}>
        key
      </Tok>
      );
    </>,
    "}",
  ];
};

// Подсветка выполняемой строки: плавно переезжает со строки на строку.
const highlight = (f: number) => {
  let cur = -1;
  for (let n = 0; n < HL.length; n++) if (f >= HL[n][0]) cur = n;
  if (cur < 0) return { y: lineTop(0), opacity: 0 };
  const [at, line] = HL[cur];
  const prev = cur > 0 ? HL[cur - 1][1] : line;
  const t = easeIO(prog(f, at, 9));
  return {
    y: lerp(lineTop(prev), lineTop(line), t),
    opacity: smooth(f, L_OBJ - 4, 8) * (1 - smooth(f, DONE, 12)),
  };
};

const CodeCard: React.FC<{ f: number }> = ({ f }) => {
  const hl = highlight(f);
  const lines = codeLines(f);
  return (
    <GlassCard
      left={CODE.left}
      top={CODE.top}
      width={CODE.w}
      height={CODE.h}
      opacity={smooth(f, CARDS_IN, 14)}
      shift={(1 - springOut(prog(f, CARDS_IN, 22))) * 44}
    >
      <CardHeader height={CODE.head} title="coffee.js" />
      {hl.opacity > 0.001 ? (
        <div
          style={{
            position: "absolute",
            left: 18,
            right: 18,
            top: hl.y - CODE.top + 3,
            height: LINE_H - 6,
            borderRadius: 13,
            opacity: hl.opacity,
            background:
              "linear-gradient(90deg, rgba(59,130,246,0.20) 0%, rgba(59,130,246,0.07) 100%)",
            boxShadow: "inset 0 0 0 1.5px rgba(59,130,246,0.28)",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 7,
              top: 10,
              bottom: 10,
              width: 5,
              borderRadius: 3,
              backgroundColor: "#3b82f6",
            }}
          />
        </div>
      ) : null}
      {lines.map((line, n) => (
        <div
          key={n}
          style={{
            position: "absolute",
            left: CODE_X - CODE.left,
            top: lineTop(n) - CODE.top,
            height: LINE_H,
            lineHeight: `${LINE_H}px`,
            whiteSpace: "pre",
            fontFamily: FONT.mono,
            fontSize: CODE_FONT,
            color: INK.text,
          }}
        >
          {line}
        </div>
      ))}
    </GlassCard>
  );
};

// ---------- HTML: консоль ----------

const ConsoleCard: React.FC<{ f: number }> = ({ f }) => {
  const shown = ITS.filter((it) => f >= it.land + 2).length;
  const blink = Math.floor(f / 16) % 2 === 0 ? 1 : 0.15;
  return (
    <GlassCard
      left={CON.left}
      top={CON.top}
      width={CON.w}
      height={CON.h}
      opacity={smooth(f, CARDS_IN + 6, 14)}
      shift={(1 - springOut(prog(f, CARDS_IN + 6, 22))) * 44}
    >
      <CardHeader
        height={CON.head}
        dots={false}
        title={
          <span>
            <span style={{ fontFamily: FONT.mono, fontWeight: 700 }}>
              {"›_"}
            </span>
            {"  "}Console
          </span>
        }
      />
      {ITS.slice(0, shown).map((it, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            top: rowTop(i) - CON.top + 4,
            height: ROW_H - 8,
            borderRadius: 12,
            opacity: smooth(f, it.land + 2, 6),
            backgroundColor: `rgba(${NAME_RGB},${
              0.22 * pulse(f, it.land + 6, 10) +
              0.24 * pulse(f, WAVE + i * 10 + 3, 6)
            })`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: CON_X - CON.left - 14,
              top: 0,
              height: ROW_H - 8,
              lineHeight: `${ROW_H - 8}px`,
              fontFamily: FONT.mono,
              fontSize: CON_FONT,
              color: INK.name,
            }}
          >
            {FIELDS[i].key}
          </div>
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: 26,
          top: rowTop(shown) - CON.top,
          height: ROW_H,
          lineHeight: `${ROW_H}px`,
          fontFamily: FONT.mono,
          fontSize: CON_FONT,
          color: "#3b82f6",
          opacity: blink * 0.8,
        }}
      >
        ›
      </div>
    </GlassCard>
  );
};

// ---------- 3D: сцена ----------

// «Стол» сцены: точка привязки, наклон (виден верх клавиш и их толщина), масштаб.
const STAGE_POS: V3 = screenToWorld(1430, 530);
const STAGE_ROT: V3 = [-0.42, 0.2, 0.02];
const STAGE_SCALE = 1.2;
const STAGE_EULER = new THREE.Euler(STAGE_ROT[0], STAGE_ROT[1], STAGE_ROT[2]);
const toWorld = (p: V3): V3 => {
  const v = new THREE.Vector3(p[0], p[1], p[2])
    .multiplyScalar(STAGE_SCALE)
    .applyEuler(STAGE_EULER);
  return [v.x + STAGE_POS[0], v.y + STAGE_POS[1], v.z + STAGE_POS[2]];
};

const PLATE = { cx: 0.75, w: 5.3, h: 3.55, d: 0.34 };
const DESK_Z = -PLATE.d;
const ROW_Y = (i: number) => 1.02 - i * 1.02;
const WELL_TOP = 0.014;
const CAP: V3 = [1.62, 0.84, 0.38];
const CAP_X = PLATE.cx - 1.22;
const CAP_Z = WELL_TOP + CAP[2] / 2;
const PILL: V3 = [1.62, 0.62, 0.3];
const PILL_X = PLATE.cx + 1.24;
const PILL_Z = WELL_TOP + PILL[2] / 2;
const SOCK = { x: -3.3, y: 0, w: 2.1, h: 1.24, slab: 0.16 };
const SEAT_Z = DESK_Z + SOCK.slab + CAP[2] / 2;
const HOVER = 0.95;
const LIFT = 0.7;

type Pose = {
  pos: V3;
  rot: V3;
  scale: V3;
  opacity: number;
};
const ONE: V3 = [1, 1, 1];
const S = (k: number): V3 => [k, k, k];
// Сплющивание клавиши по её высоте (ось z).
const zSquash = (k: number): V3 => {
  const side = 1 / Math.sqrt(k);
  return [side, side, k];
};
// Сплющивание по вертикали экрана (ось y) — для предметов, упавших на строку.
const ySquash = (k: number): V3 => {
  const side = 1 / Math.sqrt(k);
  return [side, k, side];
};
const mul = (a: V3, b: V3): V3 => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

const Posed: React.FC<{ p: Pose; children: React.ReactNode }> = ({
  p,
  children,
}) => (
  <group position={p.pos} rotation={p.rot} scale={p.scale}>
    {children}
  </group>
);

// Полёт предмета из слова кода в его место на столе:
// дуга к зрителю в мировых координатах, затем опускание на место.
type Spawn = {
  at: number;
  dur: number;
  drop: number;
  from: [number, number];
  s0: number;
  to: V3;
  arcZ?: number;
};
type Phase =
  | { kind: "none" }
  | { kind: "world"; pose: Pose }
  | { kind: "local"; pose: Pose }
  | { kind: "placed"; landAt: number };

const spawnPhase = (sp: Spawn, f: number): Phase => {
  if (f < sp.at) return { kind: "none" };
  const flyEnd = sp.at + sp.dur;
  const above: V3 = [sp.to[0], sp.to[1], sp.to[2] + LIFT];
  if (f < flyEnd) {
    const t = prog(f, sp.at, sp.dur);
    const e = easeIO(t);
    const a = screenToWorld(sp.from[0], sp.from[1], 0.3);
    const b = toWorld(above);
    const arc = 4 * t * (1 - t);
    const s = lerp(sp.s0, STAGE_SCALE, Easing.inOut(Easing.quad)(t));
    return {
      kind: "world",
      pose: {
        pos: [
          lerp(a[0], b[0], e),
          lerp(a[1], b[1], e) + 0.9 * arc,
          lerp(a[2], b[2], e) + (sp.arcZ ?? 2.3) * arc,
        ],
        rot: [
          STAGE_ROT[0] * e,
          STAGE_ROT[1] * e,
          STAGE_ROT[2] * e + 0.22 * Math.sin(Math.PI * t),
        ],
        scale: S(s),
        opacity: smooth(f, sp.at, 4),
      },
    };
  }
  if (f < flyEnd + sp.drop) {
    const t = easeIn(prog(f, flyEnd, sp.drop));
    return {
      kind: "local",
      pose: {
        pos: [sp.to[0], sp.to[1], lerp(above[2], sp.to[2], t)],
        rot: [0, 0, 0],
        scale: ONE,
        opacity: 1,
      },
    };
  }
  return { kind: "placed", landAt: flyEnd + sp.drop };
};

const PLATE_SPAWN: Spawn = {
  at: PLATE_FLY,
  dur: 26,
  drop: 9,
  from: tokenPx(0, 6, 6),
  s0: 0.2,
  to: [PLATE.cx, 0, 0],
  arcZ: 0.6,
};
const capSpawn = (i: number): Spawn => ({
  at: CAP_FLY(i),
  dur: 22,
  drop: 6,
  from: tokenPx(i + 1, FIELDS[i].keyCol, FIELDS[i].key.length),
  s0: (FIELDS[i].key.length * CH) / (CAP[0] * 100),
  to: [CAP_X, ROW_Y(i), CAP_Z],
});
const pillSpawn = (i: number): Spawn => ({
  at: PILL_FLY(i),
  dur: 22,
  drop: 6,
  from: tokenPx(i + 1, FIELDS[i].valCol, FIELDS[i].value.length),
  s0: Math.max(0.3, (FIELDS[i].value.length * CH) / (PILL[0] * 100)),
  to: [PILL_X, ROW_Y(i), PILL_Z],
});
const SOCK_SPAWN: Spawn = {
  at: SOCK_FLY,
  dur: 24,
  drop: 8,
  from: tokenPx(6, 9, 3),
  s0: 0.22,
  to: [SOCK.x, SOCK.y, DESK_Z],
};

// Нажатие клавиши: вниз, затем пружиной обратно (чуть выше и на место).
const pressZ = (f: number, at: number) => {
  const d = f - at;
  if (d < 0 || d > 16) return 0;
  if (d < 3) return -0.11 * easeOut(d / 3);
  return -0.11 * (1 - Easing.out(Easing.back(2.2))(clamp01((d - 3) / 11)));
};

// ---------- 3D: объект coffee ----------

const PlateBody: React.FC<{ lit: number[]; shadow?: boolean }> = ({
  lit,
  shadow = true,
}) => (
  <>
    <Slab
      size={[PLATE.w, PLATE.h, PLATE.d]}
      color={MAT.plate}
      radius={0.2}
      roughness={0.5}
      clearcoat={0.35}
      castShadow={shadow}
      position={[0, 0, -PLATE.d / 2]}
    />
    {[0, 1, 2].map((i) => (
      <React.Fragment key={i}>
        <Slab
          size={[PLATE.w - 0.42, 0.9, 0.03]}
          color={MAT.well}
          radius={0.014}
          roughness={0.8}
          clearcoat={0}
          castShadow={false}
          receiveShadow={shadow}
          position={[0, ROW_Y(i), WELL_TOP - 0.015]}
        />
        {lit[i] > 0.001 ? (
          <mesh position={[0, ROW_Y(i), WELL_TOP + 0.002]}>
            <planeGeometry args={[PLATE.w - 0.46, 0.86]} />
            <meshBasicMaterial
              color="#bfdbfe"
              transparent
              opacity={0.95 * lit[i]}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ) : null}
        {[0.1, -0.1].map((dy) => (
          <mesh
            key={dy}
            position={[0, ROW_Y(i) + dy, WELL_TOP + 0.04]}
            castShadow={shadow}
          >
            <sphereGeometry args={[0.05, 20, 14]} />
            <meshPhysicalMaterial
              color={MAT.colon}
              roughness={0.3}
              clearcoat={1}
            />
          </mesh>
        ))}
      </React.Fragment>
    ))}
    <group position={[-PLATE.w / 2 + 1.05, PLATE.h / 2 + 0.17, -PLATE.d / 2]}>
      <Slab
        size={[1.7, 0.52, 0.14]}
        color={MAT.tab}
        radius={0.07}
        castShadow={shadow}
      />
      <Text3D
        text="coffee"
        color={MAT.tabInk}
        size={[1.5, 0.3]}
        position={[0, 0.07, 0.074]}
      />
    </group>
  </>
);

const rowLit = (f: number, i: number) => {
  const it = ITS[i];
  const off = i < 2 ? ITS[i + 1].forAt : AFTER;
  return smooth(f, it.press - 6, 8) * (1 - smooth(f, off, 10));
};

const Plate: React.FC<{ space: "world" | "local" }> = ({ space }) => {
  const f = useCurrentFrame();
  const ph = spawnPhase(PLATE_SPAWN, f);
  const lit = [0, 1, 2].map((i) => rowLit(f, i));
  if (ph.kind === "none") return null;
  if (ph.kind === "world")
    return space === "world" ? (
      <Posed p={ph.pose}>
        <PlateBody lit={lit} shadow={false} />
      </Posed>
    ) : null;
  if (space !== "local") return null;
  if (ph.kind === "local") {
    return (
      <Posed p={ph.pose}>
        <PlateBody lit={lit} />
      </Posed>
    );
  }
  const k = landSquash(f, ph.landAt, 0.06);
  return (
    <group position={[PLATE.cx, 0, 0]} scale={zSquash(k)}>
      <PlateBody lit={lit} />
    </group>
  );
};

const RowCap: React.FC<{ i: number; space: "world" | "local" }> = ({
  i,
  space,
}) => {
  const f = useCurrentFrame();
  const ph = spawnPhase(capSpawn(i), f);
  const it = ITS[i];
  const wave = WAVE + i * 10;
  const glow = 0.45 * pulse(f, it.press + 2, 6) + 0.45 * pulse(f, wave + 2, 6);
  const cap = (opacity = 1, castShadow = true) => (
    <Keycap
      size={CAP}
      color={MAT.cap}
      text={FIELDS[i].key}
      ink={MAT.capInk}
      glow={glow}
      opacity={opacity}
      castShadow={castShadow}
    />
  );
  if (ph.kind === "none") return null;
  if (ph.kind === "world")
    return space === "world" ? (
      <Posed p={ph.pose}>{cap(ph.pose.opacity, false)}</Posed>
    ) : null;
  if (space !== "local") return null;
  if (ph.kind === "local") return <Posed p={ph.pose}>{cap()}</Posed>;
  const z = CAP_Z + pressZ(f, it.press) + pressZ(f, wave);
  return (
    <group
      position={[CAP_X, ROW_Y(i), z]}
      scale={zSquash(landSquash(f, ph.landAt, 0.22))}
    >
      {cap()}
    </group>
  );
};

const RowPill: React.FC<{ i: number; space: "world" | "local" }> = ({
  i,
  space,
}) => {
  const f = useCurrentFrame();
  const ph = spawnPhase(pillSpawn(i), f);
  const pill = (opacity = 1, castShadow = true) => (
    <Pill
      size={PILL}
      color={MAT.pill}
      text={FIELDS[i].value}
      ink={MAT.pillInk}
      opacity={opacity}
      castShadow={castShadow}
    />
  );
  if (ph.kind === "none") return null;
  if (ph.kind === "world")
    return space === "world" ? (
      <Posed p={ph.pose}>{pill(ph.pose.opacity, false)}</Posed>
    ) : null;
  if (space !== "local") return null;
  if (ph.kind === "local") return <Posed p={ph.pose}>{pill()}</Posed>;
  return (
    <group
      position={[PILL_X, ROW_Y(i), PILL_Z]}
      scale={zSquash(landSquash(f, ph.landAt, 0.22))}
    >
      {pill()}
    </group>
  );
};

// ---------- 3D: гнездо key ----------

const socketGlow = (f: number) => {
  let g = 0;
  for (const it of ITS) g += 0.6 * pulse(f, it.key + 1, 6);
  const on = smooth(f, ITS[0].key, 8) * (1 - smooth(f, KEY_GONE, 10));
  return g + 0.18 * on;
};

const SocketBody: React.FC<{
  glow: number;
  opacity: number;
  shadow?: boolean;
}> = ({ glow, opacity, shadow = true }) => (
  <>
    <Slab
      size={[SOCK.w, SOCK.h, SOCK.slab]}
      color={MAT.glass}
      radius={0.07}
      roughness={0.08}
      clearcoat={1}
      opacity={0.62 * opacity}
      castShadow={shadow}
      position={[0, 0, SOCK.slab / 2]}
    />
    <Ring
      w={SOCK.w - 0.16}
      h={SOCK.h - 0.16}
      r={0.26}
      tube={0.055}
      color={MAT.rim}
      glow={glow}
      opacity={opacity}
      castShadow={shadow}
      position={[0, 0, SOCK.slab + 0.05]}
    />
    <group position={[-SOCK.w / 2 + 0.66, SOCK.h / 2 + 0.2, SOCK.slab / 2]}>
      <Slab
        size={[1.12, 0.46, 0.12]}
        color={MAT.cap}
        radius={0.06}
        opacity={opacity}
        castShadow={shadow}
      />
      <Text3D
        text="key"
        color="#ffffff"
        size={[0.9, 0.3]}
        position={[0, 0.0, 0.064]}
        opacity={opacity}
      />
    </group>
  </>
);

const Socket: React.FC<{ space: "world" | "local" }> = ({ space }) => {
  const f = useCurrentFrame();
  const ph = spawnPhase(SOCK_SPAWN, f);
  const glow = socketGlow(f);
  if (ph.kind === "none") return null;
  if (ph.kind === "world")
    return space === "world" ? (
      <Posed p={ph.pose}>
        <SocketBody glow={0.3} opacity={ph.pose.opacity} shadow={false} />
      </Posed>
    ) : null;
  if (space !== "local") return null;
  if (ph.kind === "local")
    return (
      <Posed p={ph.pose}>
        <SocketBody glow={0.3} opacity={1} />
      </Posed>
    );
  // исчезает, когда цикл кончился: короткий замах и сжатие в точку
  const gone = Easing.in(Easing.back(1.8))(prog(f, KEY_GONE + 8, 14));
  if (gone >= 0.999) return null;
  let bounce = 0;
  for (const it of ITS) bounce -= 0.05 * pulse(f, it.key + 1, 3);
  return (
    <group
      position={[SOCK.x, SOCK.y, DESK_Z + bounce]}
      scale={mul(zSquash(landSquash(f, ph.landAt, 0.12)), S(1 - gone))}
    >
      <SocketBody glow={glow} opacity={1} />
    </group>
  );
};

// ---------- 3D: копии имён ----------

type Spaced = { space: "world" | "local"; pose: Pose };

// Копия имени поля i: выходит из клавиши, перелетает в гнездо, садится.
// Когда начинает лететь следующая копия, эта выскакивает вверх и падает.
const copyPose = (i: number, f: number): Spaced | null => {
  const it = ITS[i];
  if (f < it.pop) return null;
  const x0 = CAP_X;
  const y0 = ROW_Y(i);
  const zTop = CAP_Z + HOVER;
  const local = (pos: V3, rot: V3 = [0, 0, 0], scale: V3 = ONE): Spaced => ({
    space: "local",
    pose: { pos, rot, scale, opacity: 1 },
  });
  if (f < it.fly) {
    const t = springOut(prog(f, it.pop, it.fly - it.pop));
    return local([x0, y0, lerp(CAP_Z + 0.05, zTop, t)]);
  }
  if (f < it.seat) {
    const t = prog(f, it.fly, it.seat - it.fly);
    const e = easeIO(t);
    return local(
      [
        lerp(x0, SOCK.x, e),
        lerp(y0, SOCK.y, e),
        lerp(zTop, SEAT_Z + HOVER, e) + 1.3 * 4 * t * (1 - t),
      ],
      [0, 0, 0.22 * Math.sin(Math.PI * t)],
    );
  }
  if (f < it.key) {
    const t = easeIn(prog(f, it.seat, it.key - it.seat));
    return local([SOCK.x, SOCK.y, lerp(SEAT_Z + HOVER, SEAT_Z, t)]);
  }
  const next = ITS[i + 1];
  const ejectAt = next ? next.fly : Infinity;
  if (f < ejectAt) {
    let k = 1;
    if (!next) k = 1 - Easing.in(Easing.back(1.8))(prog(f, KEY_GONE, 14));
    if (k <= 0.001) return null;
    // console.log(key) «нажимает» клавишу в гнезде, когда выпускает копию
    const z = SEAT_Z - 0.06 * pulse(f, it.logPop, 3);
    return local(
      [SOCK.x, SOCK.y, z],
      [0, 0, 0],
      mul(zSquash(landSquash(f, it.key, 0.2)), S(k)),
    );
  }
  const POPF = 5;
  if (f < ejectAt + POPF) {
    const t = easeOut(prog(f, ejectAt, POPF));
    return local([SOCK.x, SOCK.y, lerp(SEAT_Z, SEAT_Z + 0.8, t)]);
  }
  const start = toWorld([SOCK.x, SOCK.y, SEAT_Z + 0.8]);
  const tau = (f - ejectAt - POPF) / 30;
  if (tau > 0.95) return null;
  return {
    space: "world",
    pose: {
      pos: [
        start[0] - 2.0 * tau,
        start[1] + 1.0 * tau - 9 * tau * tau,
        start[2] + 0.6 * tau,
      ],
      rot: [STAGE_ROT[0] + 0.3 * tau, STAGE_ROT[1], STAGE_ROT[2] + 2.2 * tau],
      scale: S(STAGE_SCALE),
      opacity: 1 - clamp01((tau - 0.4) / 0.45),
    },
  };
};

const CopyCard: React.FC<{ i: number; space: "world" | "local" }> = ({
  i,
  space,
}) => {
  const f = useCurrentFrame();
  const p = copyPose(i, f);
  if (!p || p.space !== space) return null;
  const glow = 0.4 * pulse(f, ITS[i].key + 1, 6);
  return (
    <Posed p={p.pose}>
      <Keycap
        size={CAP}
        color={MAT.cap}
        text={`"${FIELDS[i].key}"`}
        ink={MAT.capInk}
        glow={glow}
        opacity={p.pose.opacity}
        castShadow={p.space === "local"}
      />
    </Posed>
  );
};

// Точка приземления в строке консоли (мир, чуть перед карточкой).
const LAND_Z = 0.5;
const landPoint = (i: number): V3 => {
  const w = FIELDS[i].key.length * CON_FONT * MONO_ADVANCE;
  return screenToWorld(CON_X + w / 2, rowTop(i) + ROW_H / 2, LAND_Z);
};
const LAND_SCALE = 0.62;

// console.log(key): копия выходит из клавиши в гнезде и летит по дуге
// в консоль; на строке сплющивается от удара и превращается в текст.
const logPose = (i: number, f: number): Spaced | null => {
  const it = ITS[i];
  if (f < it.logPop) return null;
  const top = SEAT_Z + HOVER;
  if (f < it.toss) {
    const t = springOut(prog(f, it.logPop, it.toss - it.logPop));
    return {
      space: "local",
      pose: {
        pos: [SOCK.x, SOCK.y, lerp(SEAT_Z + 0.05, top, t)],
        rot: [0, 0, 0],
        scale: ONE,
        opacity: 1,
      },
    };
  }
  const a = toWorld([SOCK.x, SOCK.y, top]);
  const b = landPoint(i);
  if (f < it.land) {
    const t = prog(f, it.toss, it.land - it.toss);
    const e = easeIO(t);
    const arc = 4 * t * (1 - t);
    return {
      space: "world",
      pose: {
        pos: [
          lerp(a[0], b[0], t),
          lerp(a[1], b[1], t) + 1.7 * arc,
          lerp(a[2], b[2], t) + 1.6 * arc,
        ],
        rot: [
          lerp(STAGE_ROT[0], 0, e),
          lerp(STAGE_ROT[1], 0, e),
          lerp(STAGE_ROT[2], 0, e) + 0.3 * Math.sin(Math.PI * t),
        ],
        scale: S(lerp(STAGE_SCALE, LAND_SCALE, easeIn(t))),
        opacity: 1,
      },
    };
  }
  const k = 1 - Easing.in(Easing.cubic)(prog(f, it.land + 4, 8));
  if (k <= 0.001) return null;
  return {
    space: "world",
    pose: {
      pos: b,
      rot: [0, 0, 0],
      scale: mul(S(LAND_SCALE * k), ySquash(landSquash(f, it.land, 0.26))),
      opacity: 1,
    },
  };
};

const LogCard: React.FC<{ i: number; space: "world" | "local" }> = ({
  i,
  space,
}) => {
  const f = useCurrentFrame();
  const p = logPose(i, f);
  if (!p || p.space !== space) return null;
  return (
    <Posed p={p.pose}>
      <Keycap
        size={CAP}
        color={MAT.cap}
        text={`"${FIELDS[i].key}"`}
        ink={MAT.capInk}
        glow={0.35 * pulse(f, ITS[i].logPop + 2, 5)}
        castShadow={p.space === "local"}
      />
    </Posed>
  );
};

// ---------- 3D: заставка ----------

const TITLE_Y = 0.35;
const titleLayout = (() => {
  const ws = TITLE.map((c) => (c === "." ? 0.5 : 1.04));
  const gap = 0.14;
  const total = ws.reduce((s, w) => s + w, 0) + gap * (ws.length - 1);
  let x = -total / 2;
  return ws.map((w) => {
    const cx = x + w / 2;
    x += w + gap;
    return { cx, w };
  });
})();

const TitleCap: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const { cx, w } = titleLayout[i];
  const at = T_DROP(i);
  if (f < at) return null;
  const h = TITLE[i] === "." ? 0.5 : 1.04;
  let y = TITLE_Y + h / 2 - 0.52 + dropHeight(f, at, T_DROP_DUR, 7);
  let x = cx;
  let rz = 0.18 * (1 - smooth(f, at, T_DROP_DUR * 0.6)) * (i % 2 ? 1 : -1);
  let scale = ySquash(dropSquash(f, at, T_DROP_DUR));
  const out = T_OUT(i);
  if (f >= out) {
    const tau = (f - out) / 30;
    if (tau > 1.1) return null;
    y += 1.2 * tau - 9 * tau * tau;
    x += (i - 3) * 0.35 * tau;
    rz += (i % 2 ? 1 : -1) * 1.8 * tau;
    scale = ONE;
  }
  return (
    <group position={[x, y, 0]} rotation={[0.18, 0, rz]} scale={scale}>
      <Keycap
        size={[w, h, 0.46]}
        color={MAT.titleCap}
        text={TITLE[i]}
        ink={INK.keyword}
        taper={0.82}
        textFill={0.8}
      />
    </group>
  );
};

// ---------- 3D: всё вместе ----------

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const parts = (space: "world" | "local") => (
    <>
      <Plate space={space} />
      {[0, 1, 2].map((i) => (
        <React.Fragment key={i}>
          <RowCap i={i} space={space} />
          <RowPill i={i} space={space} />
        </React.Fragment>
      ))}
      <Socket space={space} />
      {[0, 1, 2].map((i) => (
        <React.Fragment key={i}>
          <CopyCard i={i} space={space} />
          <LogCard i={i} space={space} />
        </React.Fragment>
      ))}
    </>
  );
  return (
    <>
      <Look />
      <hemisphereLight args={["#ffffff", "#c7d2fe", 0.75]} />
      <directionalLight
        position={[-6, 10, 16]}
        intensity={2.3}
        color="#fffaf3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-radius={9}
        shadow-blurSamples={16}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[9, 5, -6]} intensity={0.9} color="#dbe7ff" />
      {f < 98 ? (
        <mesh receiveShadow position={[0, 0, -0.75]}>
          <planeGeometry args={[24, 14]} />
          <shadowMaterial transparent opacity={0.13} depthWrite={false} />
        </mesh>
      ) : null}
      {TITLE.map((_, i) => (
        <TitleCap key={i} i={i} />
      ))}
      <group position={STAGE_POS} rotation={STAGE_ROT} scale={STAGE_SCALE}>
        {f >= 98 ? (
          <mesh receiveShadow position={[-0.47, 0, DESK_Z - 0.003]}>
            <planeGeometry args={[10, 5.8]} />
            <shadowMaterial transparent opacity={0.26} depthWrite={false} />
          </mesh>
        ) : null}
        {parts("local")}
      </group>
      {parts("world")}
    </>
  );
};

// ---------- звук ----------

// Мягкие звуки клавиатуры (синтезированы скриптом scripts/make-sfx.mjs).
type Sfx =
  | "thock"
  | "tap"
  | "snap"
  | "pop"
  | "whoosh"
  | "print"
  | "vanish"
  | "chime";
const SFX_LEN: Record<Sfx, number> = {
  thock: 7,
  tap: 7,
  snap: 7,
  pop: 5,
  whoosh: 14,
  print: 9,
  vanish: 9,
  chime: 50,
};
const landOf = (sp: Spawn) => sp.at + sp.dur + sp.drop;

const SFX_EVENTS: [number, Sfx, number][] = (() => {
  const ev: [number, Sfx, number][] = [];
  TITLE.forEach((_, i) =>
    ev.push([T_DROP(i) + Math.round(T_DROP_DUR / 2.75), "tap", 0.45]),
  );
  ev.push([T_OUT(0), "whoosh", 0.35]);
  ev.push([PLATE_SPAWN.at, "whoosh", 0.4]);
  ev.push([landOf(PLATE_SPAWN), "thock", 0.75]);
  for (let i = 0; i < 3; i++) {
    const c = capSpawn(i);
    const p = pillSpawn(i);
    ev.push([c.at, "pop", 0.45], [landOf(c), "thock", 0.6]);
    ev.push([p.at, "pop", 0.35], [landOf(p), "tap", 0.5]);
  }
  ev.push([SOCK_SPAWN.at, "whoosh", 0.4]);
  ev.push([landOf(SOCK_SPAWN), "thock", 0.75]);
  ITS.forEach((it, i) => {
    ev.push([it.press, "thock", 0.7], [it.pop, "pop", 0.5]);
    ev.push([it.fly, "whoosh", 0.3]);
    if (i > 0) ev.push([it.fly, "pop", 0.3]); // прежнее имя выскакивает
    ev.push([it.key, "snap", 0.8], [it.logPop, "tap", 0.45]);
    ev.push([it.toss, "whoosh", 0.3], [it.land, "print", 0.55]);
  });
  ev.push([KEY_GONE + 8, "vanish", 0.45]);
  for (let i = 0; i < 3; i++) ev.push([WAVE + i * 10, "thock", 0.55]);
  ev.push([WAVE + 34, "chime", 0.5]);
  return ev;
})();

const Sounds: React.FC = () => (
  <>
    {SFX_EVENTS.map(([at, name, volume], n) => (
      <Sequence
        key={n}
        from={at}
        durationInFrames={SFX_LEN[name]}
        layout="none"
      >
        <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
      </Sequence>
    ))}
  </>
);

export const ForIn01: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Sounds />
      <Backdrop f={f} />
      <BrandBar opacity={smooth(f, 0, 12)} topic="for..in" episode="01" />
      <CodeCard f={f} />
      <ConsoleCard f={f} />
      <AbsoluteFill>
        <ThreeCanvas
          width={width}
          height={height}
          shadows="variance"
          camera={{ fov: FOV, position: [0, 0, DIST], near: 0.1, far: 200 }}
        >
          <Scene />
        </ThreeCanvas>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const FOR_IN_01_FRAMES = END;
