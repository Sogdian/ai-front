import React from "react";
import { Sequence, useCurrentFrame } from "remotion";
import { C, MONO } from "./theme";
import {
  Caption,
  Chip,
  CodeBlock,
  Flyer,
  Panel,
  Pop,
  Row,
  Scene,
  Seg,
  SummaryCard,
  Title,
  ease,
  lerp,
  visible,
} from "./ui";

const P = C.text;
const KW = C.keyword;

const CODE_X = 96;
const CODE_Y = 170;
const LH = 58;

const DRAWER_X = 1040;
const DRAWER_W = 780;
const DRAWER_H = 140;
const drawerY = (i: number) => 200 + i * 180;

const OUT_X = 620;
const OUT_STEP = 300;
const ROW1 = 836;
const ROW2 = 940;

const KEYS = ["name", "age", "isAdmin"];
const VALUES = ['"John"', "30", "true"];
const ALERTS = ["John", "30", "true"];
const iterStart = (i: number) => 230 + i * 110;

const objectLines: Seg[][] = [
  [
    ["let ", KW],
    ["user = {", P],
  ],
  [
    ["  name", C.key],
    [": ", P],
    ['"John"', C.value],
    [",", P],
  ],
  [
    ["  age", C.key],
    [": ", P],
    ["30", C.value],
    [",", P],
  ],
  [
    ["  isAdmin", C.key],
    [": ", P],
    ["true", C.value],
  ],
  [["};", P]],
];

const loopLines = (v: string): Seg[][] => [
  [
    ["for ", KW],
    ["(", P],
    ["let ", KW],
    [v, C.pointer],
    [" in ", KW],
    ["user) {", P],
  ],
  [
    ["  alert( ", P],
    [v, C.pointer],
    [" );", P],
    ["   // ключ", C.muted],
  ],
  [
    ["  alert( ", P],
    ["user[", C.value],
    [v, C.pointer],
    ["]", C.value],
    [" );", P],
    ["  // значение", C.muted],
  ],
  [["}", P]],
];

const Drawer: React.FC<{ i: number; appearAt: number }> = ({ i, appearAt }) => {
  const f = useCurrentFrame();
  const s = iterStart(i);
  const open = Math.min(ease(f, s + 48, 10), 1 - ease(f, s + 100, 10));
  const t = ease(f, appearAt, 14);
  return (
    <div
      style={{
        position: "absolute",
        left: DRAWER_X + lerp(0, -70, open),
        top: drawerY(i),
        width: DRAWER_W,
        height: DRAWER_H,
        borderRadius: 18,
        backgroundColor: "#0b1222",
        border: `3px solid ${C.border}`,
        opacity: t,
        scale: String(lerp(0.9, 1, t)),
        display: "flex",
        alignItems: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 14,
          width: 10,
          height: 70,
          borderRadius: 5,
          backgroundColor: C.border,
        }}
      />
      <div style={{ position: "absolute", left: 46 }}>
        <Chip color={C.key} fontSize={40}>
          {KEYS[i]}
        </Chip>
      </div>
      <div
        style={{
          position: "absolute",
          left: 430,
          opacity: lerp(0.35, 1, open),
          scale: String(lerp(1, 1.15, open)),
        }}
      >
        <Chip color={C.value} fontSize={40}>
          {VALUES[i]}
        </Chip>
      </div>
    </div>
  );
};

const Pointer: React.FC = () => {
  const f = useCurrentFrame();
  const s1 = iterStart(1);
  const s2 = iterStart(2);
  const y =
    f < s2 - 20
      ? lerp(drawerY(0), drawerY(1), ease(f, s1 - 20, 20))
      : lerp(drawerY(1), drawerY(2), ease(f, s2 - 20, 20));
  return (
    <div style={{ opacity: visible(f, 205, 575) }}>
      <div
        style={{
          position: "absolute",
          left: DRAWER_X - 16,
          top: y - 16,
          width: DRAWER_W + 32,
          height: DRAWER_H + 32,
          borderRadius: 24,
          border: `5px solid ${C.pointer}`,
          boxShadow: `0 0 30px ${C.pointer}66`,
        }}
      />
      <div style={{ position: "absolute", left: DRAWER_X + 10, top: y - 42 }}>
        <Chip color={C.pointer} fontSize={30}>
          key
        </Chip>
      </div>
    </div>
  );
};

const LoopScene: React.FC = () => {
  const f = useCurrentFrame();
  const renamed = ease(f, 590, 20);
  const cabinetFade = lerp(1, 0.18, ease(f, 595, 15));
  return (
    <Scene>
      <Title>Цикл for..in — перебор свойств объекта</Title>
      <Panel x={60} y={140} w={900} h={640} label="код" />
      <CodeBlock
        lines={objectLines}
        x={CODE_X}
        y={CODE_Y}
        revealAt={[15, 35, 60, 85, 110]}
      />
      <div style={{ position: "absolute", left: 0, top: 6 * LH }}>
        <CodeBlock
          lines={loopLines("key")}
          x={CODE_X}
          y={CODE_Y}
          revealAt={[140, 150, 160, 170]}
          opacity={1 - renamed}
          highlights={[0, 1, 2].flatMap((i) => [
            { line: 1, from: iterStart(i) + 8, to: iterStart(i) + 46 },
            { line: 2, from: iterStart(i) + 50, to: iterStart(i) + 98 },
          ])}
        />
        <CodeBlock
          lines={loopLines("prop")}
          x={CODE_X}
          y={CODE_Y}
          revealAt={[0, 0, 0, 0]}
          opacity={renamed}
        />
      </div>

      <Panel
        x={60}
        y={810}
        w={1800}
        h={230}
        at={170}
        label="что покажет alert"
      />
      <Caption x={100} y={ROW1 + 10} at={175} size={36}>
        <span style={{ fontFamily: MONO }}>
          alert( <span style={{ color: C.pointer }}>key</span> )
        </span>
      </Caption>
      <Caption x={100} y={ROW2 + 10} at={175} size={36}>
        <span style={{ fontFamily: MONO }}>
          alert( <span style={{ color: C.value }}>user[</span>
          <span style={{ color: C.pointer }}>key</span>
          <span style={{ color: C.value }}>]</span> )
        </span>
      </Caption>

      <div style={{ opacity: cabinetFade }}>
        <Panel x={1000} y={140} w={860} h={640} label="объект user — шкаф" />
        {[0, 1, 2].map((i) => (
          <Drawer key={i} i={i} appearAt={60 + i * 25} />
        ))}
        <Pointer />
      </div>

      {[0, 1, 2].map((i) => (
        <Flyer
          key={`line-${i}`}
          from={[CODE_X, CODE_Y + (i + 1) * LH]}
          to={[DRAWER_X + 40, drawerY(i) + 40]}
          start={40 + i * 25}
          dur={20}
          arc={40}
        >
          <div style={{ fontFamily: MONO, fontSize: 38, whiteSpace: "pre" }}>
            <span style={{ color: C.key }}>{KEYS[i]}</span>
            <span>: </span>
            <span style={{ color: C.value }}>{VALUES[i]}</span>
          </div>
        </Flyer>
      ))}

      <Flyer
        from={[284, CODE_Y + 6 * LH]}
        to={[DRAWER_X + 10, drawerY(0) - 42]}
        start={185}
        dur={22}
        arc={60}
      >
        <Chip color={C.pointer} fontSize={30}>
          key
        </Chip>
      </Flyer>

      {[0, 1, 2].map((i) => {
        const s = iterStart(i);
        return (
          <React.Fragment key={`iter-${i}`}>
            <Pop x={600} y={CODE_Y + 6 * LH + 2} at={s} until={s + 105}>
              <Chip color={C.pointer} fontSize={28}>
                <span>key = </span>
                <span style={{ color: C.key }}>"{KEYS[i]}"</span>
              </Chip>
            </Pop>
            <Flyer
              from={[DRAWER_X + 46, drawerY(i) + 40]}
              to={[OUT_X + i * OUT_STEP, ROW1]}
              start={s + 12}
              dur={22}
            >
              <Chip color={C.key} fontSize={40}>
                {KEYS[i]}
              </Chip>
            </Flyer>
            <Pop x={OUT_X + i * OUT_STEP} y={ROW1} at={s + 34}>
              <Chip color={C.key} fontSize={40}>
                {KEYS[i]}
              </Chip>
            </Pop>
            <Flyer
              from={[DRAWER_X + 360, drawerY(i) + 40]}
              to={[OUT_X + i * OUT_STEP, ROW2]}
              start={s + 60}
              dur={22}
            >
              <Chip color={C.value} fontSize={40}>
                {ALERTS[i]}
              </Chip>
            </Flyer>
            <Pop x={OUT_X + i * OUT_STEP} y={ROW2} at={s + 82}>
              <Chip color={C.value} fontSize={40}>
                {ALERTS[i]}
              </Chip>
            </Pop>
          </React.Fragment>
        );
      })}

      <Pop x={1430} y={460} at={600} center>
        <div
          style={{
            padding: "36px 56px",
            borderRadius: 24,
            border: `4px solid ${C.pointer}`,
            backgroundColor: C.panel,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 44, fontWeight: 700, whiteSpace: "nowrap" }}>
            Имя переменной — любое
          </div>
          <div
            style={{
              fontFamily: MONO,
              fontSize: 48,
              color: C.pointer,
              marginTop: 16,
            }}
          >
            key · prop · k
          </div>
        </div>
      </Pop>
    </Scene>
  );
};

export const ForInCard1: React.FC<{ animate?: boolean }> = ({
  animate = true,
}) => (
  <SummaryCard title="for..in перебирает ключи объекта" animate={animate}>
    <div style={{ fontFamily: MONO, fontSize: 52 }}>
      <span style={{ color: KW }}>for</span> (
      <span style={{ color: KW }}>let </span>
      <span style={{ color: C.pointer }}>key</span>
      <span style={{ color: KW }}> in </span>obj) {"{ … }"}
    </div>
    <Row>
      <Chip color={C.pointer}>key</Chip>
      <span>— по очереди каждый ключ:</span>
      <Chip color={C.key}>name</Chip>→<Chip color={C.key}>age</Chip>→
      <Chip color={C.key}>isAdmin</Chip>
    </Row>
    <Row>
      <Chip color={C.value}>obj[key]</Chip>
      <span>— значение по этому ключу:</span>
      <Chip color={C.value}>John</Chip>→<Chip color={C.value}>30</Chip>→
      <Chip color={C.value}>true</Chip>
    </Row>
    <Row>
      <span>Имя переменной любое:</span>
      <Chip color={C.pointer}>key</Chip>
      <Chip color={C.pointer}>prop</Chip>
    </Row>
  </SummaryCard>
);

export const Clip1Loop: React.FC = () => (
  <>
    <Sequence durationInFrames={700} name="Цикл по шкафу">
      <LoopScene />
    </Sequence>
    <Sequence from={700} durationInFrames={110} name="Шпаргалка">
      <ForInCard1 />
    </Sequence>
  </>
);
