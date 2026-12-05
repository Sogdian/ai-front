// for..in в виде вкладки Sources в DevTools.
// Слева код, выполняемая строка идёт сверху вниз. Справа — память: объект user и
// переменная key. Сверху вниз опускается линия; поле, которого она коснулась,
// оживает: его имя прыгает в key. console.log(key) отправляет имя в консоль внизу.
// Все предметы на месте с первого кадра.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, MONO, SANS } from "../forIn/theme";
import {
  Label,
  RBox,
  Tile,
  V3,
  arcPoint,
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

// ---------- время ----------

const S = (i: number) => 44 + i * 104; // начало прохода i (i = 3 — выход из цикла)
const MOVE = 22; // линия опускается к полю
const touch = (i: number) => S(i) + MOVE; // линия коснулась поля
const TO_KEY = 22;
const keyFrom = (i: number) => touch(i) + 2; // имя прыгает в key
const keyAt = (i: number) => keyFrom(i) + TO_KEY;
const logFrom = (i: number) => keyAt(i) + 10; // console.log(key): имя летит в консоль
const LOG = 34;
const logAt = (i: number) => logFrom(i) + LOG;
const EXIT = S(3);
const FINISH = EXIT + 36;
const END = FINISH + 50;

// ---------- светлая тема DevTools ----------

const UI = {
  bg: "#ffffff",
  panel: "#f1f3f4",
  border: "#cacdd1",
  soft: "#e8eaed",
  text: "#202124",
  muted: "#5f6368",
  lineNo: "#80868b",
  blue: "#1a73e8",
  execLine: "#cfe0fc",
  memoryBg: "#e9ecf0",
};
// Цвета кода совпадают с цветами предметов в памяти.
const K = {
  keyword: "#a626a4",
  name: "#1a56db",
  value: "#c2410c",
  variable: "#854d0e",
  variableBg: "#fef08a",
};

// Разметка экрана (пиксели).
const TAB_H = 46;
const TOOL_H = 44;
const MAIN_TOP = TAB_H + TOOL_H;
const SPLIT_X = 900;
const CONSOLE_TOP = 772;
const LINE_H = 50;
const CODE_TOP = MAIN_TOP + 24;
const LOG_ROW_TOP = CONSOLE_TOP + 36 + 34;
const LOG_ROW_H = 44;

// ---------- какая строка кода выполняется ----------

// Индексы строк: 0 let user, 6 for, 7 console.log, 8 }.
const activeLine = (f: number) => {
  if (f >= FINISH) return -1;
  if (f >= EXIT + 24) return 8;
  for (let i = 0; i < 3; i++)
    if (f >= keyAt(i) + 6 && f < logAt(i) + 6) return 7;
  return 6;
};

const currentKey = (f: number) => {
  let k = -1;
  for (let i = 0; i < 3; i++) if (f >= keyAt(i)) k = i;
  return k;
};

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

const N: React.FC<{ c: string; bg?: string; children: React.ReactNode }> = ({
  c,
  bg,
  children,
}) => (
  <span
    style={{
      color: c,
      backgroundColor: bg,
      borderRadius: bg ? 6 : 0,
      padding: bg ? "0 4px" : 0,
    }}
  >
    {children}
  </span>
);
const KEY = (
  <N c={K.variable} bg={K.variableBg}>
    key
  </N>
);

const CODE: React.ReactNode[] = [
  <>
    <N c={K.keyword}>let</N> user = {"{"}
  </>,
  <>
    {"  "}
    <N c={K.name}>name</N>: <N c={K.value}>"John"</N>,
  </>,
  <>
    {"  "}
    <N c={K.name}>age</N>: <N c={K.value}>30</N>,
  </>,
  <>
    {"  "}
    <N c={K.name}>isAdmin</N>: <N c={K.value}>true</N>
  </>,
  "};",
  "",
  <>
    <N c={K.keyword}>for</N> (<N c={K.keyword}>let</N> {KEY}{" "}
    <N c={K.keyword}>in</N> user) {"{"}
  </>,
  <>
    {"  "}console.<N c="#1a1aa6">log</N>({KEY});
  </>,
  "}",
];

const BREAKPOINT_LINE = 6;

const Editor: React.FC<{ active: number }> = ({ active }) => (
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
    {CODE.map((line, n) => {
      const top = CODE_TOP - MAIN_TOP + n * LINE_H;
      const isActive = n === active;
      return (
        <React.Fragment key={n}>
          {isActive ? (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top,
                height: LINE_H,
                backgroundColor: UI.execLine,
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

const SCOPE_TOP = MAIN_TOP + 36;
const MEMORY_TOP = SCOPE_TOP + 34 + 4 * 30 + 6;

const RightPane: React.FC<{ f: number }> = ({ f }) => {
  const paused = f < FINISH;
  const k = currentKey(f);
  const hasBlock = k >= 0 && f < EXIT + 24;
  const flash = k >= 0 ? pulse(f, keyAt(k), 8) : 0;
  const row = (n: number, children: React.ReactNode, bg?: string) => (
    <div
      style={{
        position: "absolute",
        left: SPLIT_X,
        right: 0,
        top: SCOPE_TOP + 34 + n * 30,
        height: 30,
        lineHeight: "30px",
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
          color: paused ? "#8d6e00" : UI.muted,
        }}
      >
        {paused ? "⏸  Paused on breakpoint" : ""}
      </div>
      <SideHeader top={SCOPE_TOP}>▼ Scope</SideHeader>
      {paused ? (
        <>
          {hasBlock ? (
            <>
              {row(0, <span style={{ color: UI.muted }}>▼ Block</span>)}
              {row(
                1,
                <>
                  <N c={K.variable}>key</N>: <N c={K.name}>"{FIELDS[k].key}"</N>
                </>,
                flash > 0.02 ? `rgba(254,240,138,${0.9 * flash})` : undefined,
              )}
            </>
          ) : null}
          {row(
            hasBlock ? 2 : 0,
            <span style={{ color: UI.muted }}>▼ Script</span>,
          )}
          {row(
            hasBlock ? 3 : 1,
            <>
              user: {"{"}
              <N c={K.name}>name</N>: <N c={K.value}>'John'</N>,{" "}
              <N c={K.name}>age</N>: <N c={K.value}>30</N>,{" "}
              <N c={K.name}>isAdmin</N>: <N c={K.value}>true</N>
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
          top: MEMORY_TOP + 35,
          bottom: 1080 - CONSOLE_TOP,
          backgroundColor: UI.memoryBg,
        }}
      />
    </>
  );
};

const ConsoleDrawer: React.FC<{ f: number }> = ({ f }) => (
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
        color: UI.text,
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
    {FIELDS.map((fl, i) => {
      if (f < logAt(i) - 4) return null;
      const t = smooth(f, logAt(i) - 4, 8);
      return (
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
            opacity: t,
            backgroundColor: `rgba(254,240,138,${0.8 * pulse(f, logAt(i), 10)})`,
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
      );
    })}
    <div
      style={{
        position: "absolute",
        left: 18,
        top:
          LOG_ROW_TOP +
          FIELDS.filter((_, i) => f >= logAt(i) - 4).length * LOG_ROW_H,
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

// ---------- 3D: память ----------

// Пиксели ↔ мир: ортографическая камера, 1 единица = 100 px, центр кадра = (0, 0).
const PX = 100;
const pxToWorld = (x: number, y: number): V3 => [
  (x - 960) / PX,
  (540 - y) / PX,
  0,
];

// Вся «память» повёрнута, чтобы предметы выглядели объёмными.
const MEM_ROT = new THREE.Euler(0.24, -0.3, 0);
const MEM_ROT_V: V3 = [MEM_ROT.x, MEM_ROT.y, MEM_ROT.z];
const memCenter = pxToWorld(
  (SPLIT_X + 1920) / 2,
  (MEMORY_TOP + 35 + CONSOLE_TOP) / 2,
);
const MEM_POS: V3 = [memCenter[0] - 1.45, memCenter[1] - 0.15, 0];
const toWorld = (p: V3): V3 => {
  const v = new THREE.Vector3(p[0], p[1], p[2]).applyEuler(MEM_ROT);
  return [v.x + MEM_POS[0], v.y + MEM_POS[1], v.z + MEM_POS[2]];
};

// Местные координаты внутри памяти.
const ROW_Y = (i: number) => 0.95 - i * 1.0;
const TAG: V3 = [1.8, 0.52, 0.18];
const VAL: V3 = [1.8, 0.52, 0.3];
const TAG_X = -1.3;
const VAL_X = 1.3;
const TILE_Z = 0.22;
const SLAB: V3 = [5.0, 3.3, 0.24];
const SLAB_Y = -0.05;
const CELL_X = 4.4;
const CELL: V3 = [2.3, 0.78, 0.7];
const LINE_X0 = -3.6;
const LINE_X1 = 3.0;
const LINE_TOP = 1.42;
const LINE_BOTTOM = -1.72;

// Где линия сейчас (местная y) и насколько видна.
const linePos = (f: number) => {
  let y = LINE_TOP;
  if (f >= S(0)) y = lerp(LINE_TOP, ROW_Y(0), smooth(f, S(0), MOVE));
  for (let i = 1; i < 3; i++)
    if (f >= S(i)) y = lerp(ROW_Y(i - 1), ROW_Y(i), smooth(f, S(i), MOVE));
  if (f >= EXIT) y = lerp(ROW_Y(2), LINE_BOTTOM, smooth(f, EXIT, MOVE));
  const show = smooth(f, 0, 10) * (1 - smooth(f, EXIT + MOVE, 12));
  return { y, show };
};

const Field: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const t = touch(i);
  const hopT = clamp01((f - t) / 16);
  const hop = f >= t && f < t + 16 ? 0.45 * Math.sin(Math.PI * hopT) : 0;
  const k = landSquash(f, t + 16, 0.25);
  const lit =
    f >= t - 2 && f < S(i + 1)
      ? smooth(f, t - 2, 6) * (1 - smooth(f, S(i + 1) - 6, 6))
      : 0;
  const y = ROW_Y(i);
  return (
    <>
      {lit > 0 ? (
        <mesh position={[0, y, SLAB[2] / 2 + 0.01]}>
          <planeGeometry args={[SLAB[0] - 0.2, 0.86]} />
          <meshBasicMaterial
            color="#fde047"
            transparent
            opacity={0.45 * lit}
            depthWrite={false}
          />
        </mesh>
      ) : null}
      <group position={[TAG_X, y + hop, TILE_Z]} scale={squashScale(k)}>
        <Tile size={TAG} color={C.key} text={FIELDS[i].key} />
      </group>
      <Label
        text=":"
        fg="#cbd5e1"
        size={[0.3, 0.5]}
        position={[0, y, TILE_Z]}
      />
      <group position={[VAL_X, y, TILE_Z]}>
        <Tile
          size={VAL}
          color={C.value}
          text={FIELDS[i].value}
          textColor="#1c1006"
        />
      </group>
    </>
  );
};

const UserObject: React.FC = () => (
  <>
    <group position={[0, SLAB_Y, -SLAB[2] / 2]}>
      <RBox size={SLAB} color="#334155" radius={0.1} />
    </group>
    <group position={[-SLAB[0] / 2 + 0.75, SLAB_Y + SLAB[1] / 2 + 0.2, -0.05]}>
      <Tile size={[1.4, 0.44, 0.16]} color="#1e293b" text="user" />
    </group>
    {[0, 1, 2].map((i) => (
      <Field key={i} i={i} />
    ))}
  </>
);

// Линия-рендер: идёт сверху вниз, переменная key едет вместе с ней.
const RenderLine: React.FC<{ y: number; show: number }> = ({ y, show }) => {
  if (show <= 0.001) return null;
  const w = LINE_X1 - LINE_X0;
  const cx = (LINE_X0 + LINE_X1) / 2;
  return (
    <group position={[cx, y, 0.06]}>
      <mesh>
        <planeGeometry args={[w, 0.42]} />
        <meshBasicMaterial
          color="#fde047"
          transparent
          opacity={0.28 * show}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <boxGeometry args={[w, 0.05, 0.05]} />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={show}
          toneMapped={false}
        />
      </mesh>
      <Label
        text="for..in"
        fg="#1f1500"
        bg="#facc15"
        size={[1.0, 0.34]}
        position={[-w / 2 + 0.55, 0.3, 0.5]}
        opacity={show}
      />
    </group>
  );
};

const GlassCell: React.FC<{ opacity: number }> = ({ opacity }) => {
  const [w, h, d] = CELL;
  const e = 0.06;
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
          opacity={0.4 * opacity}
          depthWrite={false}
        />
      </mesh>
      {bars.map((b, n) => (
        <mesh key={n} position={b.p}>
          <boxGeometry args={[b.s[0], b.s[1], b.s[2]]} />
          <meshStandardMaterial color="#eab308" transparent opacity={opacity} />
        </mesh>
      ))}
      <group position={[-w / 2 + 0.45, h / 2 + 0.26, 0]}>
        <Tile
          size={[0.9, 0.38, 0.12]}
          color="#facc15"
          text="key"
          textColor="#1f1500"
        />
      </group>
    </>
  );
};

const KeyVar: React.FC<{ y: number }> = ({ y }) => {
  const f = useCurrentFrame();
  const k = currentKey(f);
  const bob = 0.04 * Math.sin(f / 8);
  const fade = 1 - smooth(f, EXIT + 8, 14);
  return (
    <group position={[CELL_X, y, 0.4]} scale={[fade, fade, fade]}>
      <GlassCell opacity={1} />
      {/* старое имя испаряется, когда прилетает новое */}
      {[0, 1].map((i) => {
        const s0 = keyFrom(i + 1) + 6;
        if (f < s0 || f > s0 + 14) return null;
        const t = smooth(f, s0, 14);
        return (
          <group
            key={i}
            position={[0.3 * t, 1.2 * t, 0]}
            scale={[1 - t, 1 - t, 1 - t]}
          >
            <Tile size={TAG} color={C.key} text={`"${FIELDS[i].key}"`} />
          </group>
        );
      })}
      {k >= 0 && !(k < 2 && f >= keyFrom(k + 1) + 6) ? (
        <group
          position={[0, bob, 0]}
          scale={squashScale(landSquash(f, keyAt(k), 0.25))}
        >
          <Tile size={TAG} color={C.key} text={`"${FIELDS[k].key}"`} />
        </group>
      ) : null}
    </group>
  );
};

// Копия имени: с поля в key (внутри памяти).
const NameToKey: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const s = keyFrom(i);
  if (f < s || f > s + TO_KEY) return null;
  const t = smooth(f, s, TO_KEY);
  const from: V3 = [TAG_X, ROW_Y(i) + 0.45, TILE_Z + 0.1];
  const to: V3 = [CELL_X, ROW_Y(i), 0.4];
  // летит вдоль своей строки, ближе к зрителю, чтобы не закрывать соседние поля
  const p = arcPoint(from, to, t, 0.3);
  return (
    <group
      position={[p[0], p[1], p[2] + 0.9 * Math.sin(Math.PI * t)]}
      rotation={[0, 0.3 * Math.sin(Math.PI * t), 0]}
    >
      <Tile size={TAG} color={C.key} text={`"${FIELDS[i].key}"`} />
    </group>
  );
};

// console.log(key): копия из key летит в консоль и превращается в строку лога.
const NameToConsole: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const s = logFrom(i);
  if (f < s || f > s + LOG) return null;
  const t = smooth(f, s, LOG);
  const rowY = LOG_ROW_TOP + i * LOG_ROW_H + LOG_ROW_H / 2;
  const from = toWorld([CELL_X, ROW_Y(i), 0.6]);
  const m = pxToWorld(1660, rowY);
  const mid: V3 = [m[0], m[1], 3];
  const e = pxToWorld(150, rowY);
  const to: V3 = [e[0], e[1], 3];
  const a = clamp01(t / 0.5);
  const b = clamp01((t - 0.5) / 0.5);
  const p: V3 =
    t < 0.5
      ? arcPoint(from, mid, a, 0.5)
      : [lerp(mid[0], to[0], b), mid[1], mid[2]];
  const sc = lerp(1, 0.85, a) * lerp(1, 0.9, b);
  return (
    <group
      position={p}
      rotation={[
        lerp(MEM_ROT_V[0], 0, a),
        lerp(MEM_ROT_V[1], 0, a),
        0.2 * Math.sin(Math.PI * a),
      ]}
      scale={[sc, sc, sc]}
    >
      <Tile size={TAG} color={C.key} text={FIELDS[i].key} />
    </group>
  );
};

const Memory: React.FC = () => {
  const f = useCurrentFrame();
  const { y, show } = linePos(f);
  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 10]} intensity={1.3} />
      <directionalLight position={[-6, 2, 6]} intensity={0.4} color="#bfdbfe" />
      <group position={MEM_POS} rotation={MEM_ROT_V}>
        <UserObject />
        <RenderLine y={y} show={show} />
        <KeyVar y={f < S(0) ? ROW_Y(0) : f >= EXIT ? ROW_Y(2) : y} />
        {[0, 1, 2].map((i) => (
          <NameToKey key={i} i={i} />
        ))}
      </group>
      {[0, 1, 2].map((i) => (
        <NameToConsole key={i} i={i} />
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
      <Editor active={activeLine(f)} />
      <RightPane f={f} />
      <ConsoleDrawer f={f} />
      <AbsoluteFill>
        <ThreeCanvas
          width={width}
          height={height}
          orthographic
          camera={{ zoom: PX, position: [0, 0, 50], near: 0.1, far: 200 }}
        >
          <Memory />
        </ThreeCanvas>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const FOR_IN_DEVTOOLS_FRAMES = END;
