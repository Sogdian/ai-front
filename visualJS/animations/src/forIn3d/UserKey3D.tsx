// user[key] в 3D: чтение значения по имени поля.
// Часть 1: в коробке key лежит "name"; фиолетовый предмет user[key] берёт это имя,
// находит полку с такой же биркой и выдвигает значение "John".
// Часть 2: то же внутри for..in — стрелка for..in кладёт имя в key,
// user[key] по нему достаёт значение.
import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { backOut, pulse, smooth } from "../three/kit";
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
  KeyTile,
  Kw,
  Ky,
  Note,
  Pr,
  Probe,
  SCENE_BG,
  Screen,
  ShelfState,
  Stage,
  TAG_SCALE,
  UserLine,
  VAL_SCALE,
  ValueTile,
  VarBox,
  Vl,
  Vr,
  slotWorld,
  tagWorld,
  valueWorld,
} from "./scene";

// ---------- время ----------

const NAME_DROP = 122; // let key = "name": строка падает в коробку
const A_START = 160; // часть 1: alert( user[key] )
const A_CLEAR = 300; // экран очищается перед частью 2
const CODE_SWITCH = 305;
const PASS_S = [320, 430, 540]; // часть 2: проходы цикла
const DONE = 652;
const END = 760;

// Одно чтение user[key]: предмет user[key] летит к полке с такой же биркой,
// значение выдвигается, его копия летит на экран, значение возвращается.
type Fetch = {
  i: number;
  row: number;
  scanFrom: number;
  scanTo: number;
  probe: number;
  probeDur: number;
  out: number;
  outDur: number;
  valFly: number;
  valDur: number;
  back: number;
  backDur: number;
  until?: number;
};

const FA: Fetch = {
  i: 0,
  row: 0,
  scanFrom: A_START + 26,
  scanTo: A_START + 90,
  probe: A_START,
  probeDur: 26,
  out: A_START + 30,
  outDur: 14,
  valFly: A_START + 52,
  valDur: 28,
  back: A_START + 62,
  backDur: 12,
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
    probe: s + 36,
    probeDur: 18,
    out: s + 56,
    outDur: 12,
    valFly: s + 72,
    valDur: 24,
    back: s + 82,
    backDur: 10,
  };
};
const PASSES = [0, 1, 2].map(passFetch);
const FETCHES = [FA, ...PASSES];
const matchAt = (F: Fetch) => F.probe + F.probeDur;
const valLand = (F: Fetch) => F.valFly + F.valDur;

const shelfState = (i: number, f: number): ShelfState => {
  const st: ShelfState = { out: 0, scan: 0, glow: 0 };
  for (const F of FETCHES) {
    if (F.i !== i) continue;
    st.out += backOut(f, F.out, F.outDur) * (1 - smooth(f, F.back, F.backDur));
    if (f >= F.scanFrom && f < F.scanTo)
      st.scan = smooth(f, F.scanFrom, 8) * (1 - smooth(f, F.scanTo - 8, 8));
    st.glow += 0.8 * pulse(f, matchAt(F), 6);
  }
  st.glow += 0.5 * pulse(f, tagFly(i), 5);
  return st;
};

// Стрелка for..in — только в части 2.
const pointerAt = (f: number) => {
  let row = 0;
  for (let j = 1; j < 3; j++) row += smooth(f, PASS_S[j] - 10, 10);
  const endT = smooth(f, PASSES[2].scanTo - 4, 14);
  row += endT;
  const show = smooth(f, PASS_S[0] - 14, 12) * (1 - endT);
  return { row, show };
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
    {/* for..in: копия бирки с полки в коробку */}
    {FIELDS.map((fl, j) => (
      <Flight
        key={`t${j}`}
        from={tagWorld(j)}
        to={BOX_C}
        start={tagFly(j)}
        dur={TAG_DUR}
        arc={1.8}
        scaleFrom={TAG_SCALE}
      >
        <KeyTile text={`"${fl.key}"`} />
      </Flight>
    ))}
    {FETCHES.map((F, n) => {
      const tw = tagWorld(F.i);
      return (
        <React.Fragment key={n}>
          {/* user[key]: берёт имя из коробки и прикладывает к полке с такой же биркой */}
          <Flight
            from={BOX_C}
            to={[tw[0], tw[1], tw[2] + 0.3]}
            start={F.probe}
            dur={F.probeDur}
            arc={1.6}
            persist
            until={F.back}
          >
            <Probe name={`"${FIELDS[F.i].key}"`} />
          </Flight>
          {/* alert(...): значение на экран */}
          <Flight
            from={valueWorld(F.i)}
            to={slotWorld(F.row)}
            start={F.valFly}
            dur={F.valDur}
            arc={0.6}
            toCamera={2.0}
            persist
            until={F.until}
            wobble={1}
            scaleFrom={VAL_SCALE}
            scaleTo={[1, 1, 0.5]}
          >
            <ValueTile text={FIELDS[F.i].shown} />
          </Flight>
        </React.Fragment>
      );
    })}
  </>
);

// ---------- код ----------

const passOf = (f: number) => {
  let n = -1;
  for (let j = 0; j < 3; j++) if (f >= PASS_S[j]) n = j;
  return n;
};

const UserKey: React.FC = () => (
  <Pr>
    user[<Vr>key</Vr>]
  </Pr>
);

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
            alert( <UserKey /> );{"  "}
            <Note>{"// John"}</Note>
          </>,
        ]}
      />
    );
  }
  const j = passOf(f);
  let active = -1;
  if (j >= 0 && f < PASSES[j].scanTo) active = f < PASSES[j].probe - 4 ? 1 : 2;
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
          <UserKey />
          {" );  "}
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
          <Vr>for..in</Vr> даёт <Ky>имя</Ky>, а <UserKey /> по этому имени
          достаёт <Vl>значение</Vl>
        </>
      ),
    };
  const j = passOf(f);
  if (j >= 0) {
    const F = PASSES[j];
    if (f >= F.scanTo) return null;
    if (f < F.probe - 4)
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
      from: F.probe - 4,
      node: (
        <>
          <UserKey /> берёт значение с полки <Ky>"{FIELDS[j].key}"</Ky> →{" "}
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
          Здесь <UserKey /> — то же самое, что{" "}
          <Pr>
            user[<Ky>"name"</Ky>]
          </Pr>
        </>
      ),
    };
  if (f >= FA.out)
    return {
      id: "open",
      from: FA.out,
      node: (
        <>
          На полке <Ky>"name"</Ky> лежит <Vl>"John"</Vl> — его и берём
        </>
      ),
    };
  if (f >= A_START)
    return {
      id: "find",
      from: A_START,
      node: (
        <>
          <UserKey /> берёт имя из <Vr>key</Vr> и ищет полку с такой же биркой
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
        Объект <Ky>user</Ky> — открытый шкаф: на полке <Ky>имя поля</Ky> и{" "}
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
