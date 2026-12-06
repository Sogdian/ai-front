// HTML-слой jsPlaybook: фон, стеклянные карточки, фирменная плашка, токены кода.
import React from "react";
import { AbsoluteFill } from "remotion";
import { FONT, INK } from "./brand";

// Тёплый светлый фон с мягкими цветными пятнами, точечной сеткой «стола»
// под сценой и лёгким зерном плёнки.
export const Backdrop: React.FC<{ f: number }> = ({ f }) => {
  const blob = (
    x: number,
    y: number,
    size: number,
    color: string,
    phase: number,
  ) => (
    <div
      style={{
        position: "absolute",
        left: x - size / 2 + 46 * Math.sin(f / 95 + phase),
        top: y - size / 2 + 34 * Math.cos(f / 120 + phase * 1.3),
        width: size,
        height: size,
        borderRadius: "50%",
        background: `radial-gradient(circle at center, ${color} 0%, rgba(255,255,255,0) 68%)`,
      }}
    />
  );
  const mask =
    "radial-gradient(ellipse 58% 60% at 56% 50%, #000 30%, transparent 80%)";
  return (
    <AbsoluteFill style={{ backgroundColor: "#f6f4f0", overflow: "hidden" }}>
      {blob(330, 320, 1150, "rgba(147,197,253,0.62)", 0)}
      {blob(1600, 230, 1000, "rgba(196,181,253,0.50)", 2)}
      {blob(1380, 980, 1150, "rgba(253,186,116,0.46)", 4)}
      {blob(380, 980, 820, "rgba(153,246,228,0.32)", 1)}
      <div
        style={{
          position: "absolute",
          left: 830,
          top: 0,
          right: 0,
          bottom: 0,
          backgroundImage:
            "radial-gradient(rgba(71,85,105,0.2) 1.3px, transparent 1.7px)",
          backgroundSize: "30px 30px",
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 75% 70% at 50% 45%, rgba(0,0,0,0) 60%, rgba(30,41,59,0.07) 100%)",
        }}
      />
      <svg
        width={1920}
        height={1080}
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.08,
          mixBlendMode: "multiply",
        }}
      >
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="3"
            stitchTiles="stitch"
            seed="3"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

// Стеклянная карточка: размытый фон под ней, светлая кромка, мягкая тень.
export const GlassCard: React.FC<{
  left: number;
  top: number;
  width: number;
  height: number;
  opacity: number;
  shift: number;
  children: React.ReactNode;
}> = ({ left, top, width, height, opacity, shift, children }) => (
  <div
    style={{
      position: "absolute",
      left,
      top: top + shift,
      width,
      height,
      opacity,
      borderRadius: 30,
      overflow: "hidden",
      background:
        "linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.56) 100%)",
      backdropFilter: "blur(30px) saturate(175%)",
      WebkitBackdropFilter: "blur(30px) saturate(175%)",
      border: "1.5px solid rgba(255,255,255,0.9)",
      boxShadow: [
        "inset 0 1.5px 0 rgba(255,255,255,0.95)",
        "inset 0 -1px 0 rgba(15,23,42,0.05)",
        "0 30px 70px -24px rgba(30,41,90,0.30)",
        "0 10px 22px -12px rgba(30,41,90,0.20)",
      ].join(", "),
    }}
  >
    {children}
  </div>
);

// Шапка карточки: «светофор» окна и подпись.
export const CardHeader: React.FC<{
  title: React.ReactNode;
  height: number;
  dots?: boolean;
}> = ({ title, height, dots = true }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height,
      display: "flex",
      alignItems: "center",
      paddingLeft: 26,
      gap: 10,
      borderBottom: "1px solid rgba(100,116,139,0.14)",
      fontFamily: FONT.ui,
      fontSize: 21,
      fontWeight: 500,
      color: INK.muted,
    }}
  >
    {dots
      ? ["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <div
            key={c}
            style={{
              width: 15,
              height: 15,
              borderRadius: "50%",
              backgroundColor: c,
              boxShadow: "inset 0 -1px 1px rgba(0,0,0,0.15)",
            }}
          />
        ))
      : null}
    <div
      style={{
        flex: 1,
        textAlign: dots ? "center" : "left",
        marginRight: dots ? 76 : 0,
      }}
    >
      {title}
    </div>
  </div>
);

// Слово кода. glow — подсветка в момент, когда слово «работает».
export const Tok: React.FC<{
  c: string;
  glow?: number;
  rgb?: string;
  children: React.ReactNode;
}> = ({ c, glow = 0, rgb = "59,130,246", children }) => (
  <span
    style={{
      color: c,
      borderRadius: 8,
      backgroundColor: glow > 0.01 ? `rgba(${rgb},${0.2 * glow})` : undefined,
      boxShadow:
        glow > 0.01
          ? `0 0 0 ${4 * glow}px rgba(${rgb},${0.3 * glow})`
          : undefined,
    }}
  >
    {children}
  </span>
);

// Фирменная плашка: клавиша «js» + Playbook слева, тема ролика справа.
export const BrandBar: React.FC<{
  opacity: number;
  topic: string;
  episode: string;
}> = ({ opacity, topic, episode }) => (
  <>
    <div
      style={{
        position: "absolute",
        left: 72,
        top: 32,
        display: "flex",
        alignItems: "center",
        gap: 14,
        opacity,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 13,
          background: "linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)",
          boxShadow: [
            "inset 0 -5px 0 rgba(15,23,42,0.22)",
            "inset 0 2px 0 rgba(255,255,255,0.5)",
            "0 8px 16px -6px rgba(37,99,235,0.6)",
          ].join(", "),
          color: "#ffffff",
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: 22,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: 4,
          boxSizing: "border-box",
        }}
      >
        js
      </div>
      <div
        style={{
          fontFamily: FONT.ui,
          fontWeight: 600,
          fontSize: 32,
          letterSpacing: -0.5,
          color: "#0f172a",
        }}
      >
        Playbook
      </div>
    </div>
    <div
      style={{
        position: "absolute",
        right: 72,
        top: 34,
        height: 44,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "0 18px 0 8px",
        borderRadius: 22,
        background: "rgba(255,255,255,0.62)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1.5px solid rgba(255,255,255,0.9)",
        boxShadow: "0 10px 24px -14px rgba(30,41,90,0.35)",
        opacity,
      }}
    >
      <div
        style={{
          height: 30,
          padding: "0 10px",
          borderRadius: 15,
          backgroundColor: "rgba(124,58,237,0.12)",
          color: INK.keyword,
          fontFamily: FONT.ui,
          fontWeight: 600,
          fontSize: 18,
          display: "flex",
          alignItems: "center",
        }}
      >
        {episode}
      </div>
      <div
        style={{
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: 24,
          color: INK.keyword,
        }}
      >
        {topic}
      </div>
    </div>
  </>
);
