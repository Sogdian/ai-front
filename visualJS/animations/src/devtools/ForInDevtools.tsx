// for..in в виде вкладки Sources в DevTools.
// Слева код: выполняемая строка идёт сверху вниз. Справа — память: объект user
// лежит на подносе, по его левому краю сверху вниз едет держатель key.
// У каждого поля держатель останавливается: прежнее имя выпадает, копия имени
// поля переезжает в держатель. console.log(key) бросает копию
// имени в консоль внизу. Имена полей и key — одного синего цвета, значения —
// оранжевые и не двигаются. Все предметы на месте с первого кадра.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import {
  AbsoluteFill,
  Easing,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { MONO, SANS } from "../forIn/theme";
import {
  Label,
  RBox,
  Tile,
  V3,
  clamp01,
  landSquash,
  lerp,
  pulse,
  smooth,
  squashScale,
} from "../three/kit";

const FIELDS = [
  { key: "name", value: '"John"' },
  { key: "age", value: "30" },
  { key: "isAdmin", value: "true" },
];

// ---------- цвета ----------

// Имя поля и key — один цвет: в key попадают имена полей.
const COL = {
  name: "#3b82f6",
  nameText: "#1d4ed8",
  nameTint: "#dbeafe",
  value: "#fb923c",
  valueText: "#c2410c",
  valueInk: "#1c1006",
  keyword: "#a626a4",
  tray: "#f8fafc",
  tab: "#475569",
  clamp: "#2563eb",
};

const UI = {
  bg: "#ffffff",
  panel: "#f1f3f4",
  border: "#cacdd1",
  soft: "#e8eaed",
  text: "#202124",
  muted: "#5f6368",
  lineNo: "#80868b",
  blue: "#1a73e8",
  execLine: "#e3ecfa",
  execEdge: "#1a73e8",
  memoryBg: "#eef1f5",
  memoryDot: "#cfd5de",
};

// ---------- время ----------

const INTRO = 40;
const ITER = 126;
const D = (i: number) => INTRO + i * ITER; // держатель трогается к полю i (i = 3 — вниз, к концу)
const DESC = 28;
const arrive = (i: number) => D(i) + DESC;
const peel = (i: number) => arrive(i) + 6; // копия имени отделяется от поля
const LIFT = 8;
const SLIDE = 20;
const DROP = 7;
const keyAt = (i: number) => peel(i) + LIFT + SLIDE + DROP; // имя легло в key
const logFrom = (i: number) => keyAt(i) + 12; // console.log(key)
const POP = 7;
const THROW = 28;
const landAt = (i: number) => logFrom(i) + POP + THROW;
const EXIT = D(3);
const FADE_FROM = EXIT + DESC + 4; // цикл кончился: key больше нет
const FINISH = FADE_FROM + 22;
const END = FINISH + 50;

// Индексы строк кода: 6 — for, 7 — console.log, 8 — }.
const activeLine = (f: number) => {
  if (f >= FINISH) return -1;
  if (f >= EXIT + DESC) return 8;
  for (let i = 0; i < 3; i++) if (f >= keyAt(i) + 6 && f < D(i + 1)) return 7;
  return 6;
};

const currentKey = (f: number) => {
  let k = -1;
  for (let i = 0; i < 3; i++) if (f >= keyAt(i)) k = i;
  return k;
};

// ---------- разметка экрана (пиксели) ----------

const TAB_H = 46;
const TOOL_H = 44;
const MAIN_TOP = TAB_H + TOOL_H;
const SPLIT_X = 900;
const CONSOLE_TOP = 800;
const LINE_H = 50;
const CODE_TOP = MAIN_TOP + 24;
const LOG_ROW_TOP = CONSOLE_TOP + 36 + 34;
const LOG_ROW_H = 44;
const SCOPE_TOP = MAIN_TOP + 36;
const SCOPE_ROW_H = 30;
const MEMORY_TOP = SCOPE_TOP + 34 + 4 * SCOPE_ROW_H + 6;
const MEMORY_AREA_TOP = MEMORY_TOP + 35;

// ---------- HTML: окно DevTools ----------

const TabBar: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: TAB_H,
      backgroundColor: UI.panel,
      borderBottom: `1px solid ${UI.border}`,
      display: "flex",
      alignItems: "stretch",
      fontFamily: SANS,
      fontSize: 19,
      color: UI.muted,
      paddingLeft: 16,
      gap: 4,
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        paddingRight: 18,
      }}
    >
      <span>⬚</span>
      <span>▭</span>
    </div>
    {[
      "Elements",
      "Console",
      "Sources",
      "Network",
      "Performance",
      "Memory",
      "Application",
    ].map((t) => (
      <div
        key={t}
        style={{
          display: "flex",
          alignItems: "center",
          padding: "0 18px",
          color: t === "Sources" ? UI.blue : UI.muted,
          borderBottom:
            t === "Sources" ? `3px solid ${UI.blue}` : "3px solid transparent",
        }}
      >
        {t}
      </div>
    ))}
    <div style={{ flex: 1 }} />
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22,
        paddingRight: 22,
      }}
    >
      <span>⚙</span>
      <span>⋮</span>
    </div>
  </div>
);

const SourcesToolbar: React.FC<{ paused: boolean }> = ({ paused }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      top: TAB_H,
      height: TOOL_H,
      backgroundColor: UI.panel,
      borderBottom: `1px solid ${UI.border}`,
      display: "flex",
      fontFamily: SANS,
      fontSize: 18,
      color: UI.text,
    }}
  >
    <div style={{ width: SPLIT_X, display: "flex", alignItems: "stretch" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 18px",
          backgroundColor: UI.bg,
          borderRight: `1px solid ${UI.border}`,
        }}
      >
        <span style={{ color: "#e37400" }}>JS</span> for-in.js
        <span style={{ color: UI.muted }}>×</span>
      </div>
    </div>
    <div
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        gap: 26,
        paddingLeft: 24,
        borderLeft: `1px solid ${UI.border}`,
        color: paused ? UI.muted : "#bdc1c6",
        fontSize: 22,
      }}
    >
      <span style={{ color: paused ? UI.blue : "#bdc1c6" }}>▶</span>
      <span>↷</span>
      <span>↓</span>
      <span>↑</span>
      <span>→</span>
    </div>
  </div>
);

const Ink: React.FC<{ c: string; children: React.ReactNode }> = ({
  c,
  children,
}) => <span style={{ color: c }}>{children}</span>;

// key в коде — того же синего цвета, что имена полей; вспыхивает, когда работает.
const KeyToken: React.FC<{ flash: number }> = ({ flash }) => (
  <span
    style={{
      color: COL.nameText,
      backgroundColor: COL.nameTint,
      borderRadius: 6,
      padding: "0 4px",
      boxShadow: `0 0 0 ${3 * flash}px rgba(59,130,246,${0.55 * flash})`,
    }}
  >
    key
  </span>
);

const codeLines = (flashFor: number, flashLog: number): React.ReactNode[] => [
  <>
    <Ink c={COL.keyword}>let</Ink> user = {"{"}
  </>,
  <>
    {"  "}
    <Ink c={COL.nameText}>name</Ink>: <Ink c={COL.valueText}>"John"</Ink>,
  </>,
  <>
    {"  "}
    <Ink c={COL.nameText}>age</Ink>: <Ink c={COL.valueText}>30</Ink>,
  </>,
  <>
    {"  "}
    <Ink c={COL.nameText}>isAdmin</Ink>: <Ink c={COL.valueText}>true</Ink>
  </>,
  "};",
  "",
  <>
    <Ink c={COL.keyword}>for</Ink> (<Ink c={COL.keyword}>let</Ink>{" "}
    <KeyToken flash={flashFor} /> <Ink c={COL.keyword}>in</Ink> user) {"{"}
  </>,
  <>
    {"  "}console.<Ink c="#1a1aa6">log</Ink>(<KeyToken flash={flashLog} />
    );
  </>,
  "}",
];

const BREAKPOINT_LINE = 6;

const Editor: React.FC<{ f: number }> = ({ f }) => {
  const active = activeLine(f);
  let flashFor = 0;
  let flashLog = 0;
  for (let i = 0; i < 3; i++) {
    flashFor = Math.max(flashFor, pulse(f, keyAt(i), 7));
    flashLog = Math.max(flashLog, pulse(f, logFrom(i) + 3, 7));
  }
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: MAIN_TOP,
        width: SPLIT_X,
        height: CONSOLE_TOP - MAIN_TOP,
        backgroundColor: UI.bg,
        fontFamily: MONO,
        fontSize: 30,
        color: UI.text,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 78,
          borderRight: `1px solid ${UI.soft}`,
        }}
      />
      {codeLines(flashFor, flashLog).map((line, n) => {
        const top = CODE_TOP - MAIN_TOP + n * LINE_H;
        return (
          <React.Fragment key={n}>
            {n === active ? (
              <div
                style={{
                  position: "absolute",
                  left: 79,
                  right: 0,
                  top,
                  height: LINE_H,
                  backgroundColor: UI.execLine,
                  borderLeft: `4px solid ${UI.execEdge}`,
                }}
              />
            ) : null}
            {n === BREAKPOINT_LINE ? (
              <div
                style={{
                  position: "absolute",
                  left: 10,
                  top: top + 9,
                  width: 58,
                  height: 32,
                  backgroundColor: UI.blue,
                  clipPath: "polygon(0 0, 78% 0, 100% 50%, 78% 100%, 0 100%)",
                }}
              />
            ) : null}
            <div
              style={{
                position: "absolute",
                left: 0,
                width: 58,
                top,
                height: LINE_H,
                lineHeight: `${LINE_H}px`,
                textAlign: "right",
                fontSize: 22,
                color: n === BREAKPOINT_LINE ? "#ffffff" : UI.lineNo,
              }}
            >
              {n + 1}
            </div>
            <div
              style={{
                position: "absolute",
                left: 104,
                top,
                height: LINE_H,
                lineHeight: `${LINE_H}px`,
                whiteSpace: "pre",
              }}
            >
              {line}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const SideHeader: React.FC<{ top: number; children: React.ReactNode }> = ({
  top,
  children,
}) => (
  <div
    style={{
      position: "absolute",
      left: SPLIT_X,
      right: 0,
      top,
      height: 34,
      lineHeight: "34px",
      paddingLeft: 16,
      backgroundColor: UI.panel,
      borderTop: `1px solid ${UI.border}`,
      borderBottom: `1px solid ${UI.border}`,
      fontFamily: SANS,
      fontSize: 19,
      fontWeight: 600,
      color: UI.text,
    }}
  >
    {children}
  </div>
);

const RightPane: React.FC<{ f: number }> = ({ f }) => {
  const paused = f < FINISH;
  const k = currentKey(f);
  const hasBlock = k >= 0 && f < EXIT + DESC;
  const flash = k >= 0 ? pulse(f, keyAt(k), 8) : 0;
  const row = (n: number, children: React.ReactNode, bg?: string) => (
    <div
      style={{
        position: "absolute",
        left: SPLIT_X,
        right: 0,
        top: SCOPE_TOP + 34 + n * SCOPE_ROW_H,
        height: SCOPE_ROW_H,
        lineHeight: `${SCOPE_ROW_H}px`,
        paddingLeft: 36,
        fontFamily: MONO,
        fontSize: 21,
        color: UI.text,
        backgroundColor: bg,
        whiteSpace: "pre",
      }}
    >
      {children}
    </div>
  );
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: SPLIT_X,
          right: 0,
          top: MAIN_TOP,
          bottom: 1080 - CONSOLE_TOP,
          backgroundColor: UI.bg,
          borderLeft: `1px solid ${UI.border}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: SPLIT_X,
          right: 0,
          top: MAIN_TOP,
          height: 36,
          lineHeight: "36px",
          paddingLeft: 16,
          fontFamily: SANS,
          fontSize: 19,
          backgroundColor: paused ? "#fef7e0" : UI.bg,
          color: "#8d6e00",
        }}
      >
        {paused ? "⏸  Paused on breakpoint" : ""}
      </div>
      <SideHeader top={SCOPE_TOP}>▼ Scope</SideHeader>
      {paused ? (
        <>
          {hasBlock ? (
            <>
              {row(0, <Ink c={UI.muted}>▼ Block</Ink>)}
              {row(
                1,
                <>
                  <Ink c={COL.nameText}>key</Ink>:{" "}
                  <Ink c={COL.nameText}>"{FIELDS[k].key}"</Ink>
                </>,
                flash > 0.02 ? `rgba(191,219,254,${flash})` : undefined,
              )}
            </>
          ) : null}
          {row(hasBlock ? 2 : 0, <Ink c={UI.muted}>▼ Script</Ink>)}
          {row(
            hasBlock ? 3 : 1,
            <>
              user: {"{"}
              <Ink c={COL.nameText}>name</Ink>:{" "}
              <Ink c={COL.valueText}>'John'</Ink>,{" "}
              <Ink c={COL.nameText}>age</Ink>: <Ink c={COL.valueText}>30</Ink>,{" "}
              <Ink c={COL.nameText}>isAdmin</Ink>:{" "}
              <Ink c={COL.valueText}>true</Ink>
              {"}"}
            </>,
          )}
        </>
      ) : (
        row(0, <i style={{ color: UI.muted, fontFamily: SANS }}>Not paused</i>)
      )}
      <SideHeader top={MEMORY_TOP}>▼ Memory</SideHeader>
      <div
        style={{
          position: "absolute",
          left: SPLIT_X + 1,
          right: 0,
          top: MEMORY_AREA_TOP,
          bottom: 1080 - CONSOLE_TOP,
          backgroundColor: UI.memoryBg,
          backgroundImage: `radial-gradient(${UI.memoryDot} 1.4px, transparent 1.6px)`,
          backgroundSize: "26px 26px",
        }}
      />
    </>
  );
};

const ConsoleDrawer: React.FC<{ f: number }> = ({ f }) => {
  const shown = FIELDS.filter((_, i) => f >= landAt(i) + 2).length;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: CONSOLE_TOP,
          bottom: 0,
          backgroundColor: UI.bg,
          borderTop: `2px solid ${UI.border}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: CONSOLE_TOP,
          height: 36,
          backgroundColor: UI.panel,
          borderBottom: `1px solid ${UI.border}`,
          display: "flex",
          alignItems: "stretch",
          fontFamily: SANS,
          fontSize: 19,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            color: UI.muted,
          }}
        >
          ⋮
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "0 18px",
            borderBottom: `3px solid ${UI.blue}`,
            color: UI.blue,
          }}
        >
          Console
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: CONSOLE_TOP + 36,
          height: 34,
          lineHeight: "34px",
          paddingLeft: 18,
          borderBottom: `1px solid ${UI.soft}`,
          fontFamily: SANS,
          fontSize: 18,
          color: UI.muted,
          whiteSpace: "pre",
        }}
      >
        ⊘ top ▾ Filter
      </div>
      {FIELDS.slice(0, shown).map((fl, i) => (
        <div
          key={fl.key}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: LOG_ROW_TOP + i * LOG_ROW_H,
            height: LOG_ROW_H,
            lineHeight: `${LOG_ROW_H}px`,
            borderBottom: `1px solid ${UI.soft}`,
            fontFamily: MONO,
            fontSize: 26,
            color: UI.text,
            opacity: smooth(f, landAt(i) + 2, 8),
            backgroundColor: `rgba(191,219,254,${0.9 * pulse(f, landAt(i) + 8, 12)})`,
          }}
        >
          <span style={{ paddingLeft: 40 }}>{fl.key}</span>
          <span
            style={{
              position: "absolute",
              right: 28,
              fontFamily: SANS,
              fontSize: 19,
              color: UI.muted,
              textDecoration: "underline",
            }}
          >
            for-in.js:8
          </span>
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: 18,
          top: LOG_ROW_TOP + shown * LOG_ROW_H,
          height: LOG_ROW_H,
          lineHeight: `${LOG_ROW_H}px`,
          fontFamily: MONO,
          fontSize: 26,
          color: UI.blue,
        }}
      >
        ›
      </div>
    </>
  );
};

// ---------- 3D: память ----------

// Ортографическая камера: 1 единица = 100 px, центр кадра = (0, 0).
const PX = 100;
const pxToWorld = (x: number, y: number): V3 => [
  (x - 960) / PX,
  (540 - y) / PX,
  0,
];

// Местные размеры внутри «памяти».
const TRAY: V3 = [5.0, 3.5, 0.3];
const ROW_Y = (i: number) => 0.92 - i * 0.92;
const TILE: V3 = [1.8, 0.52, 0.18];
const NAME_X = -1.3;
const VALUE_X = 1.3;
const TILE_Z = 0.1;
const LIFT_Z = 0.62; // на этой высоте копия едет над полями
// Держатель key: слева от подноса, скобой держится за его левый край.
const HOLDER_W = 2.38;
const HOLDER_X = -TRAY[0] / 2 - 0.15 - HOLDER_W / 2;
const BACK_Z = TILE_Z - TILE[2] / 2 - 0.05;
const PARK = 0.55;
const PARK_TOP = ROW_Y(0) + PARK;
const PARK_BOTTOM = ROW_Y(2) - PARK;

// «Память» слегка повёрнута, чтобы была видна толщина предметов.
const MEM_ROT: V3 = [0.1, -0.14, 0];
const MEM_EULER = new THREE.Euler(MEM_ROT[0], MEM_ROT[1], MEM_ROT[2]);
const memC = pxToWorld(
  (SPLIT_X + 1920) / 2,
  (MEMORY_AREA_TOP + CONSOLE_TOP) / 2,
);
const MEM_POS: V3 = [memC[0] + 1.25, memC[1] - 0.17, 0];
const toWorld = (p: V3): V3 => {
  const v = new THREE.Vector3(p[0], p[1], p[2]).applyEuler(MEM_EULER);
  return [v.x + MEM_POS[0], v.y + MEM_POS[1], v.z + MEM_POS[2]];
};

const easeIO = Easing.inOut(Easing.cubic);
const easeOut = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.quad);
const prog = (f: number, start: number, dur: number) =>
  clamp01((f - start) / dur);

// Высота держателя: стоит наверху, по очереди спускается к каждому полю,
// после последнего — в самый низ. На остановке — лёгкий кивок защёлки.
const STOPS = [PARK_TOP, ROW_Y(0), ROW_Y(1), ROW_Y(2), PARK_BOTTOM];
const carriageY = (f: number) => {
  let y = STOPS[0];
  for (let i = 0; i < 4; i++)
    if (f >= D(i))
      y = lerp(STOPS[i], STOPS[i + 1], easeIO(prog(f, D(i), DESC)));
  for (let i = 0; i < 4; i++) {
    const t = prog(f, arrive(i), 10);
    if (t > 0 && t < 1) y -= 0.05 * Math.sin(Math.PI * t);
  }
  return y;
};

const keyGone = (f: number) => 1 - smooth(f, FADE_FROM, 16);

// Прежнее имя отпускается, когда новая копия поехала к держателю.
const releaseAt = (i: number) => peel(i + 1) + LIFT;

type CardPose = { pos: V3; rot: V3; opacity: number; scale: V3 };
const ONE: V3 = [1, 1, 1];

// Копия имени поля i: отделяется от поля, едет над полями к держателю,
// опускается в него, едет с ним вниз; потом опрокидывается вперёд и падает.
const cardPose = (i: number, f: number): CardPose | null => {
  const p0 = peel(i);
  if (f < p0) return null;
  const y = ROW_Y(i);
  const p1 = p0 + LIFT;
  const p2 = p1 + SLIDE;
  if (f < p1)
    return {
      pos: [NAME_X, y, lerp(TILE_Z, LIFT_Z, easeOut(prog(f, p0, LIFT)))],
      rot: [0, 0, 0],
      opacity: 1,
      scale: ONE,
    };
  if (f < p2)
    return {
      pos: [lerp(NAME_X, HOLDER_X, easeIO(prog(f, p1, SLIDE))), y, LIFT_Z],
      rot: [0, 0, 0],
      opacity: 1,
      scale: ONE,
    };
  if (f < keyAt(i))
    return {
      pos: [HOLDER_X, y, lerp(LIFT_Z, TILE_Z, easeIn(prog(f, p2, DROP)))],
      rot: [0, 0, 0],
      opacity: 1,
      scale: ONE,
    };
  if (i === 2 || f < releaseAt(i)) {
    const fade = i === 2 ? keyGone(f) : 1;
    if (fade <= 0.001) return null;
    return {
      pos: [HOLDER_X, carriageY(f), TILE_Z],
      rot: [0, 0, 0],
      opacity: fade,
      scale: squashScale(landSquash(f, keyAt(i), 0.14)),
    };
  }
  // опрокидывается вперёд через нижний край и падает
  const tau = (f - releaseAt(i)) / 30;
  if (tau > 0.6) return null;
  const h = TILE[1] / 2;
  const th = Math.min(1.45, 16 * tau * tau);
  const fall = Math.max(0, tau - 0.22);
  return {
    pos: [
      HOLDER_X,
      ROW_Y(i + 1) - h + h * Math.cos(th) - 6 * fall * fall,
      TILE_Z + h * Math.sin(th) + 0.8 * fall,
    ],
    rot: [th, 0, 0],
    opacity: 1 - clamp01((tau - 0.25) / 0.35),
    scale: ONE,
  };
};

const NameCard: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const p = cardPose(i, f);
  if (!p) return null;
  return (
    <group position={p.pos} rotation={p.rot} scale={p.scale}>
      <Tile
        size={TILE}
        color={COL.name}
        text={`"${FIELDS[i].key}"`}
        opacity={p.opacity}
        glow={0.35 * pulse(f, keyAt(i), 6)}
        glowColor="#93c5fd"
      />
    </group>
  );
};

const Field: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const a = arrive(i);
  const ht = prog(f, a, 12);
  const hop = ht > 0 && ht < 1 ? 0.1 * Math.sin(Math.PI * ht) : 0;
  const lit =
    smooth(f, a - 4, 8) * (1 - smooth(f, i < 2 ? D(i + 1) : EXIT, 10));
  const y = ROW_Y(i);
  return (
    <>
      {lit > 0.001 ? (
        <mesh position={[0, y, 0.006]}>
          <planeGeometry args={[TRAY[0] - 0.3, 0.74]} />
          <meshBasicMaterial
            color={COL.nameTint}
            transparent
            opacity={lit}
            depthWrite={false}
          />
        </mesh>
      ) : null}
      <group position={[NAME_X, y + hop, TILE_Z]}>
        <Tile
          size={TILE}
          color={COL.name}
          text={FIELDS[i].key}
          glow={0.4 * pulse(f, a + 2, 7)}
          glowColor="#93c5fd"
        />
      </group>
      <Label
        text=":"
        fg="#94a3b8"
        size={[0.3, 0.5]}
        position={[0, y, TILE_Z]}
      />
      <group position={[VALUE_X, y, TILE_Z]}>
        <Tile
          size={TILE}
          color={COL.value}
          text={FIELDS[i].value}
          textColor={COL.valueInk}
        />
      </group>
    </>
  );
};

const UserObject: React.FC = () => (
  <>
    <group position={[0, 0, -TRAY[2] / 2]}>
      <RBox
        size={TRAY}
        color={COL.tray}
        radius={0.12}
        roughness={0.7}
        emissiveIntensity={0.12}
      />
    </group>
    <group position={[-TRAY[0] / 2 + 0.72, TRAY[1] / 2 + 0.17, -0.1]}>
      <Tile size={[1.3, 0.42, 0.14]} color={COL.tab} text="user" />
    </group>
    {[0, 1, 2].map((i) => (
      <Field key={i} i={i} />
    ))}
  </>
);

// Держатель key: скоба на краю подноса, задняя стенка, полка, бирка «key».
const Holder: React.FC<{ y: number; opacity: number }> = ({ y, opacity }) => {
  if (opacity <= 0.001) return null;
  return (
    <group position={[0, y, 0]}>
      <RBox
        size={[0.34, 0.56, 0.44]}
        color={COL.clamp}
        radius={0.06}
        position={[-TRAY[0] / 2 - 0.02, 0, -TRAY[2] / 2]}
        opacity={opacity}
      />
      <RBox
        size={[HOLDER_W, 0.8, 0.08]}
        color={COL.nameTint}
        emissiveIntensity={0.15}
        radius={0.035}
        position={[HOLDER_X, 0, BACK_Z]}
        opacity={opacity}
      />
      <RBox
        size={[HOLDER_W + 0.06, 0.12, 0.3]}
        color={COL.name}
        radius={0.035}
        position={[HOLDER_X, -TILE[1] / 2 - 0.06, TILE_Z - 0.02]}
        opacity={opacity}
      />
      <RBox
        size={[HOLDER_W + 0.06, 0.1, 0.16]}
        color={COL.name}
        radius={0.03}
        position={[HOLDER_X, 0.39, BACK_Z + 0.08]}
        opacity={opacity}
      />
      <group position={[HOLDER_X - HOLDER_W / 2 + 0.6, 0.66, BACK_Z]}>
        <Tile
          size={[1.2, 0.42, 0.14]}
          color={COL.name}
          text="key"
          opacity={opacity}
        />
      </group>
    </group>
  );
};

// console.log(key): копия имени из держателя подскакивает и летит в консоль
// по дуге, как брошенная; на строке консоли приземляется и становится текстом.
const LogCard: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const s = logFrom(i);
  if (f < s || f > landAt(i) + 16) return null;
  const y = ROW_Y(i);
  const rowY = LOG_ROW_TOP + i * LOG_ROW_H + LOG_ROW_H / 2;
  const e = pxToWorld(118, rowY);
  const end: V3 = [e[0], e[1], 4];
  let pos: V3;
  let rot: V3 = MEM_ROT;
  let sc = 1;
  let squash: V3 = ONE;
  if (f < s + POP) {
    pos = toWorld([HOLDER_X, y, TILE_Z + 0.45 * easeOut(prog(f, s, POP))]);
  } else {
    const start = toWorld([HOLDER_X, y, TILE_Z + 0.45]);
    const t = prog(f, s + POP, THROW);
    pos = [
      lerp(start[0], end[0], t),
      lerp(start[1], end[1], t) + 1.3 * 4 * t * (1 - t),
      lerp(start[2], end[2], t),
    ];
    rot = [
      lerp(MEM_ROT[0], 0, t),
      lerp(MEM_ROT[1], 0, t),
      -0.35 * Math.sin(Math.PI * t),
    ];
    sc = lerp(1, 0.8, t);
    squash = squashScale(landSquash(f, landAt(i), 0.22));
  }
  const k = sc * (1 - Easing.in(Easing.cubic)(prog(f, landAt(i) + 6, 9)));
  if (k <= 0.001) return null;
  return (
    <group
      position={pos}
      rotation={rot}
      scale={[k * squash[0], k * squash[1], k * squash[2]]}
    >
      <Tile
        size={TILE}
        color={COL.name}
        text={`"${FIELDS[i].key}"`}
        glow={0.3 * pulse(f, s + 2, 5)}
        glowColor="#93c5fd"
        castShadow={false}
      />
    </group>
  );
};

// Невидимая стена за «памятью»: на ней лежат мягкие тени предметов.
const ShadowWall: React.FC = () => {
  const a = pxToWorld(SPLIT_X + 1, MEMORY_AREA_TOP);
  const b = pxToWorld(1920, CONSOLE_TOP);
  return (
    <mesh receiveShadow position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -1.5]}>
      <planeGeometry args={[b[0] - a[0], a[1] - b[1]]} />
      <shadowMaterial opacity={0.13} />
    </mesh>
  );
};

const Memory: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <ambientLight intensity={1.35} />
      <directionalLight
        position={[-3, 5, 20]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[10, 3, 8]} intensity={0.2} color="#dbeafe" />
      <ShadowWall />
      <group position={MEM_POS} rotation={MEM_ROT}>
        <UserObject />
        <Holder y={carriageY(f)} opacity={keyGone(f)} />
        {[0, 1, 2].map((i) => (
          <NameCard key={i} i={i} />
        ))}
      </group>
      {[0, 1, 2].map((i) => (
        <LogCard key={i} i={i} />
      ))}
    </>
  );
};

export const ForInDevtools: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: UI.bg }}>
      <TabBar />
      <SourcesToolbar paused={f < FINISH} />
      <Editor f={f} />
      <RightPane f={f} />
      <ConsoleDrawer f={f} />
      <AbsoluteFill>
        <ThreeCanvas
          width={width}
          height={height}
          orthographic
          shadows
          flat
          camera={{ zoom: PX, position: [0, 0, 50], near: 0.1, far: 200 }}
        >
          <Memory />
        </ThreeCanvas>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const FOR_IN_DEVTOOLS_FRAMES = END;
