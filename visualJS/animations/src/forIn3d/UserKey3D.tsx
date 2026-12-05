// user[key] в 3D: чтение значения по имени поля.
// Часть 1: в коробке key лежит "name"; user[key] берёт это имя, находит ящик с такой
// биркой, открывает его и достаёт "John".
// Часть 2: то же внутри for..in — цикл кладёт имя в key, user[key] по нему достаёт значение.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../forIn/theme";
import { backOut, pulse, smooth } from "../three/kit";
import {
  BOX_C,
  BoxItem,
  Cabinet,
  Cap,
  Caption,
  CodeCard,
  DrawerState,
  FIELDS,
  Flight,
  KeyTile,
  Kw,
  Ky,
  Note,
  Screen,
  Stage,
  UserLine,
  ValueTile,
  VarBox,
  Vl,
  Vr,
  slotWorld,
  tagWorld,
  valueWorld,
} from "./scene";

// ---------- время ----------

const NAME_DROP = 126; // let key = "name": строка падает в коробку
const A_START = 160; // часть 1: alert( user[key] )
const A_CLEAR = 300; // экран очищается перед частью 2
const CODE_SWITCH = 305;
const PASS_S = [320, 430, 540]; // части 2: проходы цикла
const DONE = 652;
const END = 760;

// Одно чтение user[key]: бирка из коробки летит к ящику, ящик открывается,
// значение поднимается и летит на экран.
type Fetch = {
  i: number;
  row: number;
  scanFrom: number;
  scanTo: number;
  toDrawer: number;
  toDrawerDur: number;
  open: number;
  openDur: number;
  rise: number;
  riseDur: number;
  valFly: number;
  valDur: number;
  down: number;
  downDur: number;
  close: number;
  closeDur: number;
  until?: number;
};

const FA: Fetch = {
  i: 0,
  row: 0,
  scanFrom: A_START,
  scanTo: A_START + 90,
  toDrawer: A_START,
  toDrawerDur: 24,
  open: A_START + 24,
  openDur: 14,
  rise: A_START + 34,
  riseDur: 12,
  valFly: A_START + 54,
  valDur: 28,
  down: A_START + 60,
  downDur: 10,
  close: A_START + 74,
  closeDur: 12,
  until: A_CLEAR,
};

// Проход цикла j: сначала for..in кладёт имя в key, потом user[key].
const tagFly = (j: number) => PASS_S[j] + 6;
const TAG_DUR = 22;
const tagArrive = (j: number) => tagFly(j) + TAG_DUR;
const oldOut = (j: number) => PASS_S[j] + 14;
const passFetch = (j: number): Fetch => {
  const s = PASS_S[j];
  return {
    i: j,
    row: j,
    scanFrom: s,
    scanTo: s + 106,
    toDrawer: s + 36,
    toDrawerDur: 18,
    open: s + 54,
    openDur: 12,
    rise: s + 62,
    riseDur: 10,
    valFly: s + 74,
    valDur: 24,
    down: s + 80,
    downDur: 10,
    close: s + 90,
    closeDur: 10,
  };
};
const PASSES = [0, 1, 2].map(passFetch);
const FETCHES = [FA, ...PASSES];
const matchAt = (F: Fetch) => F.toDrawer + F.toDrawerDur;
const valLand = (F: Fetch) => F.valFly + F.valDur;

const drawerState = (i: number, f: number): DrawerState => {
  const st: DrawerState = { open: 0, lift: 0, scan: 0, glow: 0 };
  for (const F of FETCHES) {
    if (F.i !== i) continue;
    st.open +=
      backOut(f, F.open, F.openDur) * (1 - smooth(f, F.close, F.closeDur));
    st.lift +=
      backOut(f, F.rise, F.riseDur) * (1 - smooth(f, F.down, F.downDur));
    if (f >= F.scanFrom && f < F.scanTo)
      st.scan = smooth(f, F.scanFrom, 8) * (1 - smooth(f, F.scanTo - 8, 8));
    st.glow += 0.8 * pulse(f, matchAt(F), 6);
  }
  st.glow += 0.5 * pulse(f, tagFly(i), 5);
  return st;
};

const BOX_ITEMS: BoxItem[] = [
  {
    text: '"name"',
    from: NAME_DROP,
    to: oldOut(0),
    drop: true,
    evaporate: true,
  },
  ...FIELDS.map((fl, j) => ({
    text: `"${fl.key}"`,
    from: tagArrive(j),
    to: j < 2 ? oldOut(j + 1) : undefined,
    evaporate: true,
  })),
];

const Copies: React.FC = () => (
  <>
    {/* for..in: копия бирки в коробку */}
    {FIELDS.map((fl, j) => (
      <Flight
        key={`t${j}`}
        from={tagWorld(j)}
        to={BOX_C}
        start={tagFly(j)}
        dur={TAG_DUR}
        arc={1.8}
      >
        <KeyTile text={`"${fl.key}"`} />
      </Flight>
    ))}
    {FETCHES.map((F, n) => (
      <React.Fragment key={n}>
        {/* user[key]: имя из коробки ищет ящик с такой же биркой */}
        <Flight
          from={BOX_C}
          to={[tagWorld(F.i)[0], tagWorld(F.i)[1], tagWorld(F.i)[2] + 0.12]}
          start={F.toDrawer}
          dur={F.toDrawerDur}
          arc={1.3}
        >
          <KeyTile text={`"${FIELDS[F.i].key}"`} glow={0.3} />
        </Flight>
        {/* alert(...): значение на экран */}
        <Flight
          from={valueWorld(F.i)}
          to={slotWorld(F.row)}
          start={F.valFly}
          dur={F.valDur}
          arc={0.6}
          toCamera={2.4}
          persist
          until={F.until}
          wobble={1}
          scaleTo={[1, 1, 0.5]}
        >
          <ValueTile text={FIELDS[F.i].shown} />
        </Flight>
      </React.Fragment>
    ))}
  </>
);

// ---------- код ----------

const passOf = (f: number) => {
  let n = -1;
  for (let j = 0; j < 3; j++) if (f >= PASS_S[j]) n = j;
  return n;
};

const Code: React.FC = () => {
  const f = useCurrentFrame();
  const opacity = 1 - 0.9 * pulse(f, CODE_SWITCH, 5);
  if (f < CODE_SWITCH) {
    const active =
      f < NAME_DROP - 16 ? 0 : f < A_START ? 1 : f < A_CLEAR ? 2 : -1;
    return (
      <CodeCard
        opacity={opacity}
        active={active}
        lines={[
          <UserLine key="u" />,
          <>
            <Kw>let</Kw> <Vr>key</Vr> = <Ky>"name"</Ky>;
          </>,
          <>
            alert( <Vl>user[</Vl>
            <Vr>key</Vr>
            <Vl>]</Vl> );{"  "}
            <Note>{"// John"}</Note>
          </>,
        ]}
      />
    );
  }
  const j = passOf(f);
  let active = -1;
  if (j >= 0 && f < PASSES[j].scanTo)
    active = f < PASSES[j].toDrawer - 4 ? 1 : 2;
  return (
    <CodeCard
      opacity={opacity}
      active={active}
      lines={[
        <UserLine key="u" />,
        <>
          <Kw>for</Kw> (<Kw>let</Kw> <Vr>key</Vr> <Kw>in</Kw> user) {"{"}
          {j >= 0 && f < DONE ? (
            <Note>
              {"     "}проход {j + 1} из 3
            </Note>
          ) : null}
        </>,
        <>
          {"  alert( "}
          <Vl>user[</Vl>
          <Vr>key</Vr>
          <Vl>]</Vl> );{"  "}
          <Note>{"// John, 30, true"}</Note>
        </>,
        "}",
      ]}
    />
  );
};

// ---------- подписи ----------

const captionFor = (f: number): Cap | null => {
  if (f >= DONE)
    return {
      id: "done",
      from: DONE,
      node: (
        <>
          <Vr>for..in</Vr> даёт <Ky>имя</Ky>, а <Vr>user[key]</Vr> по этому
          имени достаёт <Vl>значение</Vl>
        </>
      ),
    };
  const j = passOf(f);
  if (j >= 0) {
    const F = PASSES[j];
    if (f >= F.scanTo) return null;
    if (f < F.toDrawer - 4)
      return {
        id: `t${j}`,
        from: PASS_S[j],
        node: (
          <>
            <Vr>for..in</Vr> кладёт в <Vr>key</Vr> имя{" "}
            <Ky>"{FIELDS[j].key}"</Ky>
          </>
        ),
      };
    return {
      id: `f${j}`,
      from: F.toDrawer - 4,
      node: (
        <>
          <Vr>user[key]</Vr> открывает ящик <Ky>"{FIELDS[j].key}"</Ky> →{" "}
          <Vl>{FIELDS[j].value}</Vl>
        </>
      ),
    };
  }
  if (f >= CODE_SWITCH)
    return {
      id: "loop",
      from: CODE_SWITCH,
      node: <>Теперь то же самое внутри цикла for..in</>,
    };
  if (f >= valLand(FA))
    return {
      id: "same",
      from: valLand(FA),
      node: (
        <>
          Здесь <Vr>user[key]</Vr> — то же самое, что{" "}
          <Vl>
            user[<Ky>"name"</Ky>]
          </Vl>
        </>
      ),
    };
  if (f >= FA.open)
    return {
      id: "open",
      from: FA.open,
      node: (
        <>
          Ящик <Ky>"name"</Ky> открылся — внутри <Vl>"John"</Vl>
        </>
      ),
    };
  if (f >= A_START)
    return {
      id: "find",
      from: A_START,
      node: (
        <>
          <Vr>user[key]</Vr>: берём имя из <Vr>key</Vr> и ищем ящик с такой же
          биркой
        </>
      ),
    };
  if (f >= NAME_DROP - 16)
    return {
      id: "name",
      from: NAME_DROP - 16,
      node: (
        <>
          В переменной <Vr>key</Vr> лежит строка <Ky>"name"</Ky>
        </>
      ),
    };
  if (f < 20) return null;
  return {
    id: "intro",
    from: 20,
    node: (
      <>
        Объект <Ky>user</Ky> — комод: на ящике <Ky>имя поля</Ky>, внутри{" "}
        <Vl>значение</Vl>
      </>
    ),
  };
};

const Captions: React.FC = () => {
  const f = useCurrentFrame();
  return <Caption cap={captionFor(f)} />;
};

export const UserKey3D: React.FC = () => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        camera={{ fov: 38, position: [0, 5, 16] }}
      >
        <Stage end={END} />
        <Cabinet state={drawerState} />
        <VarBox items={BOX_ITEMS} name="key" />
        <Screen
          numbers={[
            { n: 1, row: 0, land: valLand(FA), until: A_CLEAR },
            ...PASSES.map((F, j) => ({ n: j + 1, row: j, land: valLand(F) })),
          ]}
        />
        <Copies />
      </ThreeCanvas>
      <Code />
      <Captions />
    </AbsoluteFill>
  );
};

export const USER_KEY_3D_FRAMES = END;
