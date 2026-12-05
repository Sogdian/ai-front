// for..in в 3D: объект — платформа с полями-брусками, переменная key — жёлтый кубик,
// который прыгает от поля к полю и отправляет копии ключа и значения на полки alert.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, MONO, SANS } from "../forIn/theme";
import {
  Block,
  Label,
  V3,
  arcPoint,
  dropHeight,
  dropSquash,
  landSquash,
  lerp,
  smooth,
  squashScale,
} from "../three/kit";

const FIELDS = [
  { key: "name", value: '"John"', alert: "John" },
  { key: "age", value: "30", alert: "30" },
  { key: "isAdmin", value: "true", alert: "true" },
];
const XS = [-3.2, 0, 3.2];

const FIELD_SIZE: V3 = [2.4, 1, 1.6];
const VALUE_SIZE: V3 = [1.7, 0.7, 0.9];
const KEY_SIZE = 0.9;
const KEY_Z = 1.5;
const TRAY_KEY_Z = 4.4;
const TRAY_VAL_Z = 6.1;

const fieldDropAt = (i: number) => 20 + i * 22;
const valueDropAt = (i: number) => 40 + i * 22;
const KEY_DROP = 120;
const hopAt = (i: number) => 160 + i * 120; // прыжок к полю i
const HOP = 24;
const landAt = (i: number) => hopAt(i) + HOP;
const keyFlyAt = (i: number) => landAt(i) + 10;
const valFlyAt = (i: number) => landAt(i) + 50;
const FLY = 30;
const RENAME = 540;
const END = 720;

// key встаёт слева от поля, чтобы не закрывать его надпись.
const keyStand = (i: number): V3 => [i < 0 ? -7.4 : XS[i] - 1.95, 0, KEY_Z];

// ---------- камера ----------

const CameraRig: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const a = lerp(-0.1, 0.25, smooth(f, 0, END));
  const r = lerp(16, 14.5, smooth(f, 0, 200));
  camera.position.set(-1.2 + Math.sin(a) * r, 7.6, 2.6 + Math.cos(a) * r);
  camera.lookAt(-1.2, 1.4, 2.6);
  return null;
};

// ---------- поле объекта: синий брусок-ключ и оранжевое значение на нём ----------

const Field: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const fd = fieldDropAt(i);
  const vd = valueDropAt(i);
  if (f < fd) return null;
  // Подсветка поля, пока key стоит перед ним.
  const lit =
    f >= landAt(i) && f < hopAt(i + 1) - 4 && f < RENAME - 10 ? 0.35 : 0;
  return (
    <group position={[XS[i], 0, 0]}>
      <group
        position={[0, dropHeight(f, fd, 30, 9), 0]}
        scale={squashScale(dropSquash(f, fd, 30))}
      >
        <Block
          size={FIELD_SIZE}
          color={C.key}
          text={FIELDS[i].key}
          emissive={lit}
        />
      </group>
      {f >= vd ? (
        <group
          position={[0, FIELD_SIZE[1] + dropHeight(f, vd, 30, 8), 0]}
          scale={squashScale(dropSquash(f, vd, 30))}
        >
          <Block
            size={VALUE_SIZE}
            color={C.value}
            text={FIELDS[i].value}
            textColor="#1c1006"
          />
        </group>
      ) : null}
    </group>
  );
};

// ---------- переменная цикла: жёлтый кубик key ----------

const KeyCube: React.FC = () => {
  const f = useCurrentFrame();
  if (f < KEY_DROP) return null;

  let pos: V3 = keyStand(-1);
  let rotZ = 0;
  let squash = dropSquash(f, KEY_DROP, 30);
  pos = [pos[0], dropHeight(f, KEY_DROP, 30, 7), pos[2]];

  for (let i = 0; i < 3; i++) {
    if (f >= hopAt(i)) {
      const t = smooth(f, hopAt(i), HOP);
      pos = arcPoint(keyStand(i - 1), keyStand(i), t, 2.2);
      rotZ = -Math.PI * 2 * t; // кувырок по ходу прыжка
      squash = landSquash(f, landAt(i));
    }
  }

  // Финал: прыжок вверх с поворотом, имя меняется на prop.
  let rotY = 0;
  if (f >= RENAME) {
    const t = smooth(f, RENAME, 40);
    pos = [pos[0], 3 * Math.sin(Math.PI * t), pos[2]];
    rotY = Math.PI * 2 * t;
    squash = landSquash(f, RENAME + 40);
  }
  const name = f < RENAME + 20 ? "key" : "prop";

  // Табличка над кубиком: текущее значение переменной.
  let current: number | null = null;
  for (let i = 0; i < 3; i++) {
    if (f >= landAt(i) && f < hopAt(i) + 120 && f < RENAME) current = i;
  }

  const flag = current === null ? 0 : smooth(f, landAt(current), 8);

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <group
        position={[0, KEY_SIZE / 2, 0]}
        rotation={[0, 0, rotZ]}
        scale={squashScale(squash)}
      >
        <mesh castShadow position={[0, 0, 0]}>
          <boxGeometry args={[KEY_SIZE * 1.5, KEY_SIZE, KEY_SIZE]} />
          <meshStandardMaterial
            color={C.pointer}
            roughness={0.3}
            emissive={C.pointer}
            emissiveIntensity={0.15}
          />
        </mesh>
        <Label
          text={name}
          fg="#1f1500"
          size={[KEY_SIZE * 1.4, KEY_SIZE * 0.7]}
          position={[0, 0, KEY_SIZE / 2 + 0.01]}
        />
      </group>
      {current !== null ? (
        // Флажок на шесте: что сейчас лежит в переменной. Высоко, чтобы не закрывать значение поля.
        <group scale={[flag, flag, flag]} position={[1.0, KEY_SIZE * 0.6, 0]}>
          <mesh position={[0, 0.95, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 1.9, 8]} />
            <meshStandardMaterial color={C.pointer} />
          </mesh>
          <Label
            text={`"${FIELDS[current].key}"`}
            fg={C.key}
            bg="#0b1222"
            size={[2.0, 0.66]}
            position={[0, 2.2, 0]}
          />
        </group>
      ) : null}
    </group>
  );
};

// ---------- копии, летящие на полки ----------

const Flight: React.FC<{
  from: V3;
  to: V3;
  start: number;
  arc: number;
  children: React.ReactNode;
}> = ({ from, to, start, arc, children }) => {
  const f = useCurrentFrame();
  if (f < start) return null;
  const t = smooth(f, start, FLY);
  const p = arcPoint(from, to, t, arc);
  return (
    <group
      position={p}
      rotation={[-Math.PI * 2 * t, 0, 0]}
      scale={squashScale(landSquash(f, start + FLY, 0.3))}
    >
      {children}
    </group>
  );
};

const Copies: React.FC = () => (
  <>
    {FIELDS.map((fl, i) => (
      <React.Fragment key={fl.key}>
        <Flight
          from={[XS[i], 0.1, 0.6]}
          to={[XS[i], 0.12, TRAY_KEY_Z]}
          start={keyFlyAt(i)}
          arc={2.6}
        >
          <Block size={[2.0, 0.55, 0.55]} color={C.key} text={fl.key} />
        </Flight>
        <Flight
          from={[XS[i], FIELD_SIZE[1], 0]}
          to={[XS[i], 0.12, TRAY_VAL_Z]}
          start={valFlyAt(i)}
          arc={3.4}
        >
          <Block
            size={VALUE_SIZE}
            color={C.value}
            text={fl.alert}
            textColor="#1c1006"
          />
        </Flight>
      </React.Fragment>
    ))}
  </>
);

// ---------- сцена: пол, платформа объекта, полки ----------

const Tray: React.FC<{ z: number; color: string; title: string; at: number }> = ({
  z,
  color,
  title,
  at,
}) => {
  const f = useCurrentFrame();
  const t = smooth(f, at, 20);
  if (t <= 0) return null;
  return (
    <group position={[0, 0, z]} scale={[t, 1, 1]}>
      <mesh receiveShadow position={[0, 0.06, 0]}>
        <boxGeometry args={[10.6, 0.12, 1.3]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <Label
        text={title}
        fg={C.text}
        bg="#0b1222"
        size={[3.2, 0.62]}
        position={[-7.1, 0.45, 0]}
        rotation={[-0.35, 0, 0]}
      />
    </group>
  );
};

const World: React.FC = () => {
  const f = useCurrentFrame();
  const plat = smooth(f, 0, 20);
  const v = f < RENAME + 20 ? "key" : "prop";
  return (
    <>
      <CameraRig />
      <color attach="background" args={[C.bg]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        castShadow
        position={[4, 10, 7]}
        intensity={1.6}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 2]}>
        <planeGeometry args={[40, 30]} />
        <meshStandardMaterial color="#141d33" roughness={0.9} />
      </mesh>
      <gridHelper args={[40, 40, "#25324d", "#1b2540"]} position={[0, -0.01, 2]} />

      {/* платформа объекта user, слева на ней — табличка с именем объекта */}
      <group position={[-0.8, 0, 0]} scale={[plat, 1, plat]}>
        <mesh receiveShadow>
          <boxGeometry args={[12.2, 0.04, 2.6]} />
          <meshStandardMaterial color="#26355a" roughness={0.7} />
        </mesh>
      </group>
      <group position={[-6.05, 0, -0.6]} scale={[plat, plat, plat]}>
        <mesh castShadow position={[0, 0.6, -0.06]}>
          <cylinderGeometry args={[0.05, 0.05, 1.2, 8]} />
          <meshStandardMaterial color={C.border} />
        </mesh>
        <mesh castShadow position={[0, 1.55, -0.05]}>
          <boxGeometry args={[1.7, 0.85, 0.08]} />
          <meshStandardMaterial color="#0b1222" roughness={0.6} />
        </mesh>
        <Label
          text="user"
          fg={C.text}
          size={[1.5, 0.6]}
          position={[0, 1.55, 0.0]}
        />
      </group>

      {[0, 1, 2].map((i) => (
        <Field key={i} i={i} />
      ))}
      <KeyCube />
      <Tray z={TRAY_KEY_Z} color="#1d3b66" title={`alert( ${v} )`} at={140} />
      <Tray z={TRAY_VAL_Z} color="#5a3216" title={`alert( user[${v}] )`} at={150} />
      <Copies />
    </>
  );
};

// ---------- код в углу: какая строка сейчас работает ----------

const CodeCard: React.FC = () => {
  const f = useCurrentFrame();
  const v = f < RENAME + 20 ? "key" : "prop";
  let active = -1;
  for (let i = 0; i < 3; i++) {
    if (f >= hopAt(i) && f < landAt(i)) active = 1;
    if (f >= keyFlyAt(i) && f < keyFlyAt(i) + FLY + 8) active = 2;
    if (f >= valFlyAt(i) && f < valFlyAt(i) + FLY + 8) active = 3;
  }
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
        top: 36,
        padding: "18px 10px",
        borderRadius: 18,
        backgroundColor: "rgba(15,23,42,0.82)",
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
        </>,
      )}
      {line(2, <>  alert( {kv} );</>)}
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

const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const o = smooth(f, RENAME + 50, 20);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 40,
        textAlign: "center",
        fontFamily: SANS,
        fontSize: 40,
        fontWeight: 700,
        color: C.text,
        opacity: o,
        textShadow: "0 2px 12px rgba(0,0,0,0.8)",
      }}
    >
      Имя переменной любое: <span style={{ color: C.pointer }}>key</span>,{" "}
      <span style={{ color: C.pointer }}>prop</span> — она по очереди получает
      каждый ключ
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
        camera={{ fov: 42, position: [0, 7.2, 16] }}
      >
        <World />
      </ThreeCanvas>
      <CodeCard />
      <Caption />
    </AbsoluteFill>
  );
};
