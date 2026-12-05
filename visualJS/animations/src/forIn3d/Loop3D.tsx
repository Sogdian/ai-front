// for..in в 3D: цикл перебирает только ИМЕНА полей.
// Каждый проход: копия бирки с ящика кладётся в коробку key (старая испаряется),
// alert(key) отправляет имя на экран. Ящики не открываются — значения цикл не трогает.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../forIn/theme";
import { pulse, smooth } from "../three/kit";
import {
  BOX_C,
  BoxItem,
  Cabinet,
  Cap,
  Caption,
  CodeCard,
  FIELDS,
  Flight,
  ForInPointer,
  Ky,
  KeyTile,
  Kw,
  Note,
  SCENE_BG,
  Screen,
  ShelfState,
  TAG_SCALE,
  Stage,
  UserLine,
  VarBox,
  Vr,
  slotWorld,
  tagWorld,
} from "./scene";

// Проход i начинается в кадре s; k — темп (первый проход медленнее).
const ITER = [
  { s: 150, k: 1 },
  { s: 250, k: 0.8 },
  { s: 330, k: 0.8 },
];
const at = (i: number, a: number) => ITER[i].s + a * ITER[i].k;
const dur = (i: number, d: number) => d * ITER[i].k;

const P = {
  tagFly: 8, // копия бирки летит в коробку key
  tagDur: 26,
  oldOut: 20, // прошлое имя испаряется
  alertKey: 46, // alert(key): имя на экран
  alertDur: 26,
  end: 90,
};
const tagArrive = (i: number) => at(i, P.tagFly) + dur(i, P.tagDur);
const alertLand = (i: number) => at(i, P.alertKey) + dur(i, P.alertDur);

const DONE = 410;
const UNTOUCHED = 470;
const RENAME = 548;
const END = 700;

const passOf = (f: number) => {
  let n = -1;
  for (let i = 0; i < 3; i++) if (f >= ITER[i].s) n = i;
  return n;
};

const shelfState = (i: number, f: number): ShelfState => {
  const inPass = f >= ITER[i].s && f < at(i, P.end);
  return {
    out: 0,
    scan: inPass
      ? smooth(f, ITER[i].s, 8) * (1 - smooth(f, at(i, P.end) - 8, 8))
      : 0,
    glow: 0.5 * pulse(f, at(i, P.tagFly), 5),
  };
};

// Стрелка for..in: стоит у полки текущего прохода, после последнего уходит вниз.
const pointerAt = (f: number) => {
  let row = 0;
  for (let i = 1; i < 3; i++) row += smooth(f, ITER[i].s - 10, 10);
  const endT = smooth(f, at(2, P.end) - 4, 14);
  row += endT;
  const show = smooth(f, ITER[0].s - 14, 12) * (1 - endT);
  return { row, show };
};

const BOX_ITEMS: BoxItem[] = FIELDS.map((fl, i) => ({
  text: `"${fl.key}"`,
  from: tagArrive(i),
  to: i < 2 ? at(i + 1, P.oldOut) : undefined,
  evaporate: true,
}));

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
          scaleFrom={TAG_SCALE}
        >
          <KeyTile text={`"${fl.key}"`} />
        </Flight>
        {/* alert(key): имя на экран, без кавычек */}
        <Flight
          from={BOX_C}
          to={slotWorld(i)}
          start={at(i, P.alertKey)}
          dur={dur(i, P.alertDur)}
          arc={0.9}
          toCamera={1.2}
          persist
          wobble={1}
          scaleTo={[1, 1, 0.6]}
        >
          <KeyTile text={fl.key} />
        </Flight>
      </React.Fragment>
    ))}
  </>
);

const activeLine = (f: number) => {
  if (f < ITER[0].s - 10) return 0;
  const i = passOf(f);
  if (i >= 0 && f < at(i, P.end)) return f < at(i, P.alertKey) - 4 ? 1 : 2;
  if (f >= DONE && f < UNTOUCHED) return 3;
  return -1;
};

const Code: React.FC = () => {
  const f = useCurrentFrame();
  const v = <Vr>{f < RENAME + 14 ? "key" : "prop"}</Vr>;
  const i = passOf(f);
  return (
    <CodeCard
      active={activeLine(f)}
      lines={[
        <UserLine key="u" />,
        <>
          <Kw>for</Kw> (<Kw>let</Kw> {v} <Kw>in</Kw> user) {"{"}
          {i >= 0 && f < DONE ? (
            <Note>
              {"     "}проход {i + 1} из 3
            </Note>
          ) : null}
        </>,
        <>
          {"  alert( "}
          {v}
          {" );  "}
          <Note>{"// name, age, isAdmin"}</Note>
        </>,
        "}",
      ]}
    />
  );
};

const captionFor = (f: number): Cap | null => {
  if (f >= RENAME + 30)
    return {
      id: "rename",
      from: RENAME + 30,
      node: (
        <>
          Имя переменной любое: <Vr>key</Vr>, <Vr>prop</Vr> — в неё по очереди
          попадает каждое имя
        </>
      ),
    };
  if (f >= UNTOUCHED)
    return {
      id: "untouched",
      from: UNTOUCHED,
      node: (
        <>
          Значения никто не трогал: <Vr>for..in</Vr> даёт только{" "}
          <Ky>имена полей</Ky>
        </>
      ),
    };
  if (f >= DONE)
    return {
      id: "done",
      from: DONE,
      node: <>Имена закончились — цикл остановился</>,
    };
  const i = passOf(f);
  if (i < 0) {
    if (f < 20) return null;
    return {
      id: "intro",
      from: 20,
      node: (
        <>
          Объект <Ky>user</Ky> — открытый шкаф: на полке <Ky>имя поля</Ky> и{" "}
          <span style={{ color: C.value }}>значение</span>
        </>
      ),
    };
  }
  if (f >= at(i, P.end)) return null;
  const { key } = FIELDS[i];
  if (f < at(i, P.alertKey) - 4)
    return {
      id: `k${i}`,
      from: ITER[i].s,
      node: (
        <>
          <Vr>key</Vr> получает имя поля — строку <Ky>"{key}"</Ky>
        </>
      ),
    };
  return {
    id: `a${i}`,
    from: at(i, P.alertKey) - 4,
    node: (
      <>
        <Vr>alert(key)</Vr> показывает это имя: <Ky>{key}</Ky>
      </>
    ),
  };
};

const Captions: React.FC = () => {
  const f = useCurrentFrame();
  return <Caption cap={captionFor(f)} />;
};

export const ForInLoop3D: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: SCENE_BG }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        camera={{ fov: 38, position: [0, 5, 16] }}
      >
        <Stage end={END} />
        <Cabinet state={shelfState} />
        <ForInPointer at={pointerAt} />
        <VarBox
          items={BOX_ITEMS}
          name="key"
          rename={{ at: RENAME, to: "prop" }}
        />
        <Screen
          numbers={FIELDS.map((_, i) => ({
            n: i + 1,
            row: i,
            land: alertLand(i),
          }))}
        />
        <Copies />
      </ThreeCanvas>
      <Code />
      <Captions />
    </AbsoluteFill>
  );
};

export const FOR_IN_LOOP_3D_FRAMES = END;
