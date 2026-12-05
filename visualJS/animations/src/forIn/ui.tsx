import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { C, MONO, SANS } from "./theme";

export type Seg = readonly [string, string];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// 0 → 1 за dur кадров, начиная с кадра start.
export const ease = (frame: number, start: number, dur: number) =>
  interpolate(frame, [start, start + dur], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

export const move = (frame: number, start: number, dur: number) =>
  interpolate(frame, [start, start + dur], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Видно с at до until (с плавным появлением и исчезанием).
export const visible = (frame: number, at: number, until?: number) =>
  until === undefined
    ? ease(frame, at, 12)
    : Math.min(ease(frame, at, 12), 1 - ease(frame, until, 10));

export const Scene: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <AbsoluteFill
    style={{ backgroundColor: C.bg, fontFamily: SANS, color: C.text }}
  >
    {children}
  </AbsoluteFill>
);

export const Title: React.FC<{ children: React.ReactNode; at?: number }> = ({
  children,
  at = 0,
}) => {
  const f = useCurrentFrame();
  const t = ease(f, at, 15);
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        top: 44,
        fontSize: 56,
        fontWeight: 700,
        opacity: t,
        translate: `0px ${lerp(-20, 0, t)}px`,
      }}
    >
      {children}
    </div>
  );
};

export const Panel: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  at?: number;
  opacity?: number;
  label?: string;
}> = ({ x, y, w, h, at = 0, opacity = 1, label }) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: 24,
        backgroundColor: C.panel,
        border: `2px solid ${C.border}`,
        opacity: ease(f, at, 12) * opacity,
      }}
    >
      {label ? (
        <div
          style={{
            position: "absolute",
            right: 24,
            top: 14,
            fontSize: 26,
            color: C.muted,
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};

export type Highlight = { line: number; from: number; to: number };

export const CodeBlock: React.FC<{
  lines: Seg[][];
  x: number;
  y: number;
  revealAt: number[];
  fontSize?: number;
  lineHeight?: number;
  highlights?: Highlight[];
  highlightWidth?: number;
  opacity?: number;
}> = ({
  lines,
  x,
  y,
  revealAt,
  fontSize = 38,
  lineHeight = 58,
  highlights = [],
  highlightWidth = 820,
  opacity = 1,
}) => {
  const f = useCurrentFrame();
  return (
    <div style={{ opacity }}>
      {highlights.map((h, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x - 20,
            top: y + h.line * lineHeight - 4,
            width: highlightWidth,
            height: lineHeight,
            borderRadius: 8,
            backgroundColor: "rgba(250, 204, 21, 0.14)",
            borderLeft: `6px solid ${C.pointer}`,
            opacity: visible(f, h.from, h.to),
          }}
        />
      ))}
      {lines.map((line, i) => {
        const t = ease(f, revealAt[i] ?? 0, 12);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y + i * lineHeight,
              fontFamily: MONO,
              fontSize,
              whiteSpace: "pre",
              opacity: t,
              translate: `${lerp(-24, 0, t)}px 0px`,
            }}
          >
            {line.map(([text, color], j) => (
              <span key={j} style={{ color }}>
                {text}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
};

export const Chip: React.FC<{
  color: string;
  children: React.ReactNode;
  fontSize?: number;
  mono?: boolean;
}> = ({ color, children, fontSize = 36, mono = true }) => (
  <div
    style={{
      display: "inline-block",
      padding: "6px 22px",
      borderRadius: 14,
      border: `3px solid ${color}`,
      color,
      backgroundColor: `${color}22`,
      fontFamily: mono ? MONO : SANS,
      fontSize,
      fontWeight: 600,
      whiteSpace: "pre",
    }}
  >
    {children}
  </div>
);

// Элемент, который появляется в точке (x, y) в кадре at.
export const Pop: React.FC<{
  x: number;
  y: number;
  at: number;
  until?: number;
  center?: boolean;
  children: React.ReactNode;
}> = ({ x, y, at, until, center, children }) => {
  const f = useCurrentFrame();
  const t = ease(f, at, 12);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity: visible(f, at, until),
        scale: String(lerp(0.6, 1, t)),
        translate: center ? "-50% -50%" : undefined,
      }}
    >
      {children}
    </div>
  );
};

// Копия элемента, перелетающая из from в to по дуге.
export const Flyer: React.FC<{
  from: readonly [number, number];
  to: readonly [number, number];
  start: number;
  dur: number;
  arc?: number;
  fade?: boolean;
  center?: boolean;
  children: React.ReactNode;
}> = ({ from, to, start, dur, arc = 80, fade = false, center, children }) => {
  const f = useCurrentFrame();
  if (f < start || f > start + dur) return null;
  const t = move(f, start, dur);
  return (
    <div
      style={{
        position: "absolute",
        left: lerp(from[0], to[0], t),
        top: lerp(from[1], to[1], t) - arc * Math.sin(Math.PI * t),
        opacity: fade ? 1 - t : 1,
        translate: center ? "-50% -50%" : undefined,
        filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.5))",
      }}
    >
      {children}
    </div>
  );
};

export const Caption: React.FC<{
  x: number;
  y: number;
  at: number;
  until?: number;
  color?: string;
  size?: number;
  children: React.ReactNode;
}> = ({ x, y, at, until, color = C.text, size = 36, children }) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        fontSize: size,
        fontWeight: 600,
        color,
        opacity: visible(f, at, until),
        translate: `0px ${lerp(14, 0, ease(f, at, 12))}px`,
      }}
    >
      {children}
    </div>
  );
};

// Итоговая карточка-шпаргалка. animate=false — сразу целиком (для картинки).
export const SummaryCard: React.FC<{
  title: string;
  animate?: boolean;
  children: React.ReactNode;
}> = ({ title, animate = true, children }) => {
  const f = useCurrentFrame();
  const t = animate ? ease(f, 0, 18) : 1;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.bg,
        fontFamily: SANS,
        color: C.text,
        opacity: t,
        padding: 80,
      }}
    >
      <div
        style={{
          flex: 1,
          borderRadius: 32,
          border: `3px solid ${C.pointer}`,
          backgroundColor: C.panel,
          padding: "56px 72px",
          scale: String(lerp(0.96, 1, t)),
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 40,
        }}
      >
        <div style={{ fontSize: 30, color: C.pointer, fontWeight: 700 }}>
          ШПАРГАЛКА
        </div>
        <div style={{ fontSize: 60, fontWeight: 700 }}>{title}</div>
        {children}
      </div>
    </AbsoluteFill>
  );
};

export const CARD_W = 220;
export const CARD_H = 170;

// Карточка-ключ: крупная бирка и подпись под ней.
export const KeyCard: React.FC<{
  x: number;
  y: number;
  color: string;
  label: string;
  sub?: string;
  opacity?: number;
  dashed?: boolean;
  badge?: React.ReactNode;
}> = ({ x, y, color, label, sub, opacity = 1, dashed = false, badge }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: CARD_W,
      height: CARD_H,
      borderRadius: 20,
      border: `4px ${dashed ? "dashed" : "solid"} ${color}`,
      backgroundColor: dashed ? "transparent" : "#0b1222",
      opacity,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    }}
  >
    {dashed ? null : (
      <>
        <div
          style={{
            fontFamily: MONO,
            fontSize: label.length > 5 ? 44 : 56,
            fontWeight: 700,
            color,
          }}
        >
          {label}
        </div>
        {sub ? <div style={{ fontSize: 22, color: C.muted }}>{sub}</div> : null}
      </>
    )}
    {badge}
  </div>
);

export const Row: React.FC<{ children: React.ReactNode; gap?: number }> = ({
  children,
  gap = 18,
}) => (
  <div style={{ display: "flex", alignItems: "center", gap, fontSize: 38 }}>
    {children}
  </div>
);
