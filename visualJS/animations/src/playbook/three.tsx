// 3D-детали jsPlaybook: свет и окружение, клавиша, капсула, кольцо, надпись.
import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { V3 } from "../three/kit";
import { FONT } from "./brand";

// ---------- камера ----------

// Перспектива с узким углом: на плоскости z = 0 одна единица = 100 px,
// центр кадра = (0, 0). Предмет ближе к зрителю (z > 0) выглядит крупнее.
export const FOV = 18;
export const PX = 100;
export const DIST = 5.4 / Math.tan(((FOV / 2) * Math.PI) / 180);

// Точка мира на глубине z, которая видна в пикселе (x, y).
export const screenToWorld = (x: number, y: number, z = 0): V3 => {
  const k = (DIST - z) / DIST;
  return [((x - 960) / PX) * k, ((540 - y) / PX) * k, z];
};

// ---------- свет и окружение ----------

// Отражения от «комнаты» и тональное сжатие, которое не искажает цвета.
export const Look: React.FC<{ env?: number; exposure?: number }> = ({
  env = 0.75,
  exposure = 1,
}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const tex = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  }, [gl]);
  useEffect(() => () => tex.dispose(), [tex]);
  useLayoutEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = exposure;
    scene.environment = tex;
    scene.environmentIntensity = env;
  });
  return null;
};

// ---------- геометрия ----------

const rrShape = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

const smoothed = (g: THREE.BufferGeometry) => {
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const m = mergeVertices(g, 1e-4);
  m.computeVertexNormals();
  g.dispose();
  return m;
};

// Клавиша: скруглённый брусок, верх (+z) уже основания.
const keycapGeo = (w: number, h: number, d: number, taper: number) => {
  const g = smoothed(
    new RoundedBoxGeometry(w, h, d, 6, Math.min(w, h, d) * 0.3),
  );
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) + d / 2) / d;
    const k = 1 - (1 - taper) * t;
    p.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  g.computeVertexNormals();
  return g;
};

// Капсула вдоль X, приплюснутая по глубине.
const pillGeo = (w: number, h: number, d: number) => {
  const g = new THREE.CapsuleGeometry(h / 2, w - h, 14, 36);
  g.rotateZ(Math.PI / 2);
  g.scale(1, 1, d / h);
  return smoothed(g);
};

// Трубка по контуру скруглённого прямоугольника.
const ringGeo = (w: number, h: number, r: number, tube: number) => {
  const pts = rrShape(w, h, r)
    .getSpacedPoints(200)
    .map((p) => new THREE.Vector3(p.x, p.y, 0));
  pts.pop();
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
  return new THREE.TubeGeometry(curve, 300, tube, 18, true);
};

// ---------- надпись ----------

const textTexture = (
  text: string,
  color: string,
  w: number,
  h: number,
  font: string,
  weight: number,
  fill: number,
) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    let size = h * fill;
    ctx.font = `${weight} ${size}px ${font}`;
    while (ctx.measureText(text).width > w * 0.92 && size > 8) {
      size -= 2;
      ctx.font = `${weight} ${size}px ${font}`;
    }
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2 + size * 0.05);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

export const Text3D: React.FC<{
  text: string;
  color: string;
  size: readonly [number, number];
  position?: V3;
  font?: string;
  weight?: number;
  fill?: number;
  opacity?: number;
}> = ({
  text,
  color,
  size,
  position = [0, 0, 0],
  font = FONT.mono,
  weight = 700,
  fill = 0.66,
  opacity = 1,
}) => {
  const [w, h] = size;
  const px = 256;
  const tex = useMemo(
    () =>
      textTexture(
        text,
        color,
        Math.round((px * w) / h),
        px,
        font,
        weight,
        fill,
      ),
    [text, color, w, h, font, weight, fill],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={position}>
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

// ---------- предметы ----------

type Common = {
  opacity?: number;
  castShadow?: boolean;
  glow?: number;
};

// Клавиша с надписью на верхней грани (центр бруска в начале координат).
export const Keycap: React.FC<
  Common & {
    size: V3;
    color: string;
    text: string;
    ink: string;
    taper?: number;
    textFill?: number;
  }
> = ({
  size,
  color,
  text,
  ink,
  taper = 0.84,
  textFill = 0.66,
  opacity = 1,
  castShadow = true,
  glow = 0,
}) => {
  const [w, h, d] = size;
  const geo = useMemo(() => keycapGeo(w, h, d, taper), [w, h, d, taper]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <>
      <mesh geometry={geo} castShadow={castShadow} receiveShadow={castShadow}>
        <meshPhysicalMaterial
          color={color}
          roughness={0.36}
          clearcoat={0.8}
          clearcoatRoughness={0.16}
          emissive={color}
          emissiveIntensity={0.05 + glow}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>
      <Text3D
        text={text}
        color={ink}
        size={[w * taper * 0.86, h * taper * 0.74]}
        position={[0, 0, d / 2 + 0.004]}
        fill={textFill}
        opacity={opacity}
      />
    </>
  );
};

// Глянцевая капсула с надписью на лицевой стороне.
export const Pill: React.FC<
  Common & { size: V3; color: string; text: string; ink: string }
> = ({ size, color, text, ink, opacity = 1, castShadow = true, glow = 0 }) => {
  const [w, h, d] = size;
  const geo = useMemo(() => pillGeo(w, h, d), [w, h, d]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <>
      <mesh geometry={geo} castShadow={castShadow} receiveShadow={castShadow}>
        <meshPhysicalMaterial
          color={color}
          roughness={0.24}
          clearcoat={1}
          clearcoatRoughness={0.08}
          emissive={color}
          emissiveIntensity={0.06 + glow}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>
      <Text3D
        text={text}
        color={ink}
        size={[w * 0.78, h * 0.7]}
        position={[0, 0, d / 2 + 0.006]}
        opacity={opacity}
      />
    </>
  );
};

// Скруглённый брусок (центр в начале координат).
export const Slab: React.FC<
  Common & {
    size: V3;
    color: string;
    radius?: number;
    roughness?: number;
    clearcoat?: number;
    position?: V3;
    receiveShadow?: boolean;
  }
> = ({
  size,
  color,
  radius,
  roughness = 0.5,
  clearcoat = 0.3,
  position = [0, 0, 0],
  opacity = 1,
  castShadow = true,
  receiveShadow,
  glow = 0,
}) => {
  const [w, h, d] = size;
  const r = radius ?? Math.min(w, h, d) * 0.3;
  const geo = useMemo(
    () => new RoundedBoxGeometry(w, h, d, 6, r),
    [w, h, d, r],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh
      geometry={geo}
      position={position}
      castShadow={castShadow}
      receiveShadow={receiveShadow ?? castShadow}
    >
      <meshPhysicalMaterial
        color={color}
        roughness={roughness}
        clearcoat={clearcoat}
        clearcoatRoughness={0.2}
        emissive={color}
        emissiveIntensity={0.03 + glow}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  );
};

// Кольцо-ободок по контуру скруглённого прямоугольника.
export const Ring: React.FC<
  Common & {
    w: number;
    h: number;
    r: number;
    tube: number;
    color: string;
    position?: V3;
  }
> = ({
  w,
  h,
  r,
  tube,
  color,
  position = [0, 0, 0],
  opacity = 1,
  castShadow = true,
  glow = 0,
}) => {
  const geo = useMemo(() => ringGeo(w, h, r, tube), [w, h, r, tube]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} position={position} castShadow={castShadow}>
      <meshPhysicalMaterial
        color={color}
        roughness={0.22}
        clearcoat={1}
        clearcoatRoughness={0.1}
        emissive={color}
        emissiveIntensity={0.08 + glow}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  );
};
