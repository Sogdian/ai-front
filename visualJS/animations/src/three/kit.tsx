// Общие 3D-детали: надписи, падение с отскоком, сплющивание, прыжки по дуге.
import React, { useEffect, useMemo } from "react";
import { Easing } from "remotion";
import * as THREE from "three";

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export type V3 = readonly [number, number, number];

// Высота над землёй при падении с высоты h: с отскоками, к dur кадрам замирает.
export const dropHeight = (f: number, start: number, dur: number, h: number) =>
  h * (1 - Easing.bounce(clamp01((f - start) / dur)));

// Моменты касания земли у Easing.bounce (доли от dur) и сила удара.
const CONTACTS = [
  [1 / 2.75, 0.32],
  [2 / 2.75, 0.16],
  [2.5 / 2.75, 0.08],
  [1, 0.04],
] as const;

// Коэффициент сплющивания по высоте (1 — без сплющивания) для падения.
export const dropSquash = (f: number, start: number, dur: number) => {
  let s = 0;
  for (const [c, amp] of CONTACTS) {
    const d = (f - (start + c * dur)) / 2.2;
    s += amp * Math.exp(-d * d);
  }
  return 1 - s;
};

// Сплющивание от одного приземления в кадре at.
export const landSquash = (f: number, at: number, amp = 0.28) => {
  const d = (f - at) / 2.5;
  return 1 - amp * Math.exp(-d * d);
};

// Масштаб с сохранением объёма: [x, y, z].
export const squashScale = (k: number): V3 => {
  const side = 1 / Math.sqrt(k);
  return [side, k, side];
};

// Плавное 0 → 1 (ease-in-out).
export const smooth = (f: number, start: number, dur: number) =>
  Easing.bezier(0.65, 0, 0.35, 1)(clamp01((f - start) / dur));

// 0 → 1 с небольшим перелётом и возвратом (как пружина).
const back = Easing.out(Easing.back(1.6));
export const backOut = (f: number, start: number, dur: number) =>
  back(clamp01((f - start) / dur));

// Короткая вспышка (0..1) с пиком в кадре at.
export const pulse = (f: number, at: number, width = 5) => {
  const d = (f - at) / width;
  return Math.exp(-d * d);
};

// Точка на дуге прыжка из a в b с высотой arc.
export const arcPoint = (a: V3, b: V3, t: number, arc: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t) + arc * Math.sin(Math.PI * t),
  lerp(a[2], b[2], t),
];

// Текстура с надписью, нарисованная на обычном canvas (кириллица — системным шрифтом).
const makeLabel = (
  text: string,
  fg: string,
  bg: string | null,
  w: number,
  h: number,
  mono: boolean,
) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    if (bg) {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, h * 0.22);
      ctx.fill();
    }
    const family = mono ? "Consolas, monospace" : '"Segoe UI", Arial';
    let size = h * 0.62;
    ctx.font = `bold ${size}px ${family}`;
    while (ctx.measureText(text).width > w * 0.9 && size > 10) {
      size -= 2;
      ctx.font = `bold ${size}px ${family}`;
    }
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2 + size * 0.04);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

// Плоская табличка с надписью в 3D.
export const Label: React.FC<{
  text: string;
  fg: string;
  bg?: string | null;
  size: readonly [number, number];
  position?: V3;
  rotation?: V3;
  mono?: boolean;
  opacity?: number;
}> = ({
  text,
  fg,
  bg = null,
  size,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  mono = true,
  opacity = 1,
}) => {
  const px = 256;
  const [w, h] = size;
  const tex = useMemo(
    () => makeLabel(text, fg, bg, Math.round((px * w) / h), px, mono),
    [text, fg, bg, w, h, mono],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={opacity}
        toneMapped={false}
        depthWrite={false}
      />
    </mesh>
  );
};

// Брусок с надписью на передней грани.
export const Block: React.FC<{
  size: V3;
  color: string;
  text: string;
  textColor?: string;
  emissive?: number;
}> = ({ size, color, text, textColor = "#ffffff", emissive = 0 }) => (
  <>
    <mesh castShadow receiveShadow position={[0, size[1] / 2, 0]}>
      <boxGeometry args={[size[0], size[1], size[2]]} />
      <meshStandardMaterial
        color={color}
        roughness={0.35}
        metalness={0.05}
        emissive={color}
        emissiveIntensity={emissive}
      />
    </mesh>
    <Label
      text={text}
      fg={textColor}
      size={[size[0] * 0.92, size[1] * 0.8]}
      position={[0, size[1] / 2, size[2] / 2 + 0.01]}
    />
  </>
);

// Брусок со скруглёнными краями, центр в начале координат.
const roundedBox = (w: number, h: number, d: number, r: number) => {
  const iw = w - 2 * r;
  const ih = h - 2 * r;
  const cr = Math.min(iw, ih) * 0.2;
  const shape = new THREE.Shape();
  const x = -iw / 2;
  const y = -ih / 2;
  shape.moveTo(x + cr, y);
  shape.lineTo(x + iw - cr, y);
  shape.absarc(x + iw - cr, y + cr, cr, -Math.PI / 2, 0, false);
  shape.lineTo(x + iw, y + ih - cr);
  shape.absarc(x + iw - cr, y + ih - cr, cr, 0, Math.PI / 2, false);
  shape.lineTo(x + cr, y + ih);
  shape.absarc(x + cr, y + ih - cr, cr, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + cr);
  shape.absarc(x + cr, y + cr, cr, Math.PI, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 4,
    curveSegments: 6,
  });
  geo.translate(0, 0, -(d - 2 * r) / 2);
  return geo;
};

export const RBox: React.FC<{
  size: V3;
  color: string;
  radius?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  position?: V3;
  roughness?: number;
  opacity?: number;
  castShadow?: boolean;
}> = ({
  size,
  color,
  radius,
  emissive,
  emissiveIntensity = 0,
  position = [0, 0, 0],
  roughness = 0.4,
  opacity = 1,
  castShadow = true,
}) => {
  const [w, h, d] = size;
  const r = radius ?? Math.min(w, h, d) * 0.18;
  const geo = useMemo(() => roundedBox(w, h, d, r), [w, h, d, r]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh
      castShadow={castShadow}
      receiveShadow
      geometry={geo}
      position={position}
    >
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={0.05}
        emissive={emissive ?? color}
        emissiveIntensity={emissiveIntensity}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  );
};

// Скруглённая плитка с надписью на лицевой грани (центр в начале координат).
export const Tile: React.FC<{
  size: V3;
  color: string;
  text: string;
  textColor?: string;
  glow?: number;
  glowColor?: string;
  opacity?: number;
  castShadow?: boolean;
}> = ({
  size,
  color,
  text,
  textColor = "#ffffff",
  glow = 0,
  glowColor,
  opacity = 1,
  castShadow = true,
}) => (
  <>
    <RBox
      size={size}
      color={color}
      emissive={new THREE.Color(color).lerp(
        new THREE.Color(glowColor ?? color),
        clamp01(glow * 3),
      )}
      emissiveIntensity={0.08 + glow}
      opacity={opacity}
      castShadow={castShadow}
    />
    <Label
      text={text}
      fg={textColor}
      size={[size[0] * 0.86, size[1] * 0.74]}
      position={[0, 0, size[2] / 2 + 0.006]}
      opacity={opacity}
    />
  </>
);
