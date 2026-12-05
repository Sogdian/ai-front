import React from "react";
import { Sequence, interpolateColors, useCurrentFrame } from "remotion";
import { C, MONO } from "./theme";
import {
  Caption,
  Chip,
  CodeBlock,
  Flyer,
  KeyCard,
  Panel,
  Pop,
  Row,
  Scene,
  Seg,
  SummaryCard,
  Title,
  ease,
  lerp,
  move,
} from "./ui";

const P = C.text;
const KW = C.keyword;

// ---------- Сцена 1: проверочный конвейер ----------

const COL = [230, 620, 1010, 1400, 1700];
const ROW_Y = [400, 600, 800];
const STATIONS = [
  'строка "…"',
  "Number( )",
  "Math.trunc( )",
  "String( )",
  "сравнить",
];

type Stage = { text: string; color: string };
type Belt = {
  stages: [Stage, Stage, Stage, Stage];
  drop?: { stage: 1 | 2; text: string; dx: number };
  ok: boolean;
  verdict: string;
};

const STR = C.value;
const NUM = C.text;

const BELTS: Belt[] = [
  {
    stages: [
      { text: '"49"', color: STR },
      { text: "49", color: NUM },
      { text: "49", color: NUM },
      { text: '"49"', color: STR },
    ],
    ok: true,
    verdict: '"49" = "49"',
  },
  {
    stages: [
      { text: '"+49"', color: STR },
      { text: "49", color: NUM },
      { text: "49", color: NUM },
      { text: '"49"', color: STR },
    ],
    drop: { stage: 1, text: "+", dx: -70 },
    ok: false,
    verdict: '"49" ≠ "+49"',
  },
  {
    stages: [
      { text: '"1.2"', color: STR },
      { text: "1.2", color: NUM },
      { text: "1", color: NUM },
      { text: '"1"', color: STR },
    ],
    drop: { stage: 2, text: ".2", dx: 40 },
    ok: false,
    verdict: '"1" ≠ "1.2"',
  },
];

const rowStart = (i: number) => 40 + i * 100;

const BeltToken: React.FC<{ belt: Belt; i: number }> = ({ belt, i }) => {
  const f = useCurrentFrame();
  const r = rowStart(i);
  // Переходы между станциями: 0→1, 1→2, 2→3.
  const legs = [r + 15, r + 35, r + 55];
  let x = COL[0];
  let stage = 0;
  legs.forEach((s, k) => {
    const t = move(f, s, 15);
    if (t > 0) x = lerp(COL[k], COL[k + 1], t);
    if (f >= s + 15) stage = k + 1;
  });
  const s = belt.stages[stage];
  const src = belt.stages[0];
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: COL[0],
          top: ROW_Y[i],
          translate: "-50% -50%",
          opacity: ease(f, r + 15, 10) * 0.45,
        }}
      >
        <Chip color={src.color} fontSize={44}>
          {src.text}
        </Chip>
      </div>
      <div
        style={{
          position: "absolute",
          left: x,
          top: ROW_Y[i],
          translate: "-50% -50%",
          opacity: ease(f, r, 10),
        }}
      >
        <Chip color={s.color} fontSize={44}>
          {s.text}
        </Chip>
      </div>
    </>
  );
};

const ConveyorScene: React.FC = () => (
  <Scene>
    <Title>Какой ключ считается целым числом?</Title>
    <Caption x={60} y={128} at={10} size={32} color={C.muted}>
      Строку прогоняют туда и обратно. Не изменилась — значит, целое.
    </Caption>
    {STATIONS.map((name, k) => (
      <Pop key={name} x={COL[k]} y={250} at={15 + k * 8} center>
        <div
          style={{
            padding: "10px 22px",
            borderRadius: 12,
            backgroundColor: C.panel,
            border: `2px solid ${C.border}`,
            fontFamily: k === 0 || k === 4 ? undefined : MONO,
            fontSize: 32,
            whiteSpace: "nowrap",
          }}
        >
          {name}
        </div>
      </Pop>
    ))}
    {[0, 1, 2].map((k) => (
      <Caption
        key={k}
        x={(COL[k] + COL[k + 1]) / 2 - 16}
        y={232}
        at={50}
        size={36}
        color={C.muted}
      >
        →
      </Caption>
    ))}
    {ROW_Y.map((y) => (
      <div
        key={y}
        style={{
          position: "absolute",
          left: COL[0] - 120,
          top: y + 44,
          width: COL[3] - COL[0] + 240,
          height: 6,
          borderRadius: 3,
          backgroundColor: C.border,
        }}
      />
    ))}
    {BELTS.map((belt, i) => {
      const r = rowStart(i);
      const dropAt = belt.drop ? r + 30 + (belt.drop.stage - 1) * 20 : 0;
      const resColor = belt.ok ? C.int : C.bad;
      return (
        <React.Fragment key={i}>
          <BeltToken belt={belt} i={i} />
          {belt.drop ? (
            <Flyer
              from={[COL[belt.drop.stage] + belt.drop.dx, ROW_Y[i] - 10]}
              to={[COL[belt.drop.stage] + belt.drop.dx + 30, ROW_Y[i] + 170]}
              start={dropAt}
              dur={30}
              arc={40}
              fade
              center
            >
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 56,
                  fontWeight: 700,
                  color: C.bad,
                }}
              >
                {belt.drop.text}
              </div>
            </Flyer>
          ) : null}
          <Pop x={COL[4]} y={ROW_Y[i] - 20} at={r + 78} center>
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 34,
                  color: resColor,
                  whiteSpace: "nowrap",
                }}
              >
                {belt.verdict}
              </div>
              <div
                style={{
                  fontSize: 32,
                  fontWeight: 700,
                  color: resColor,
                  marginTop: 6,
                  whiteSpace: "nowrap",
                }}
              >
                {belt.ok ? "✓ целое" : "✗ не целое"}
              </div>
            </div>
          </Pop>
        </React.Fragment>
      );
    })}
    <Caption x={60} y={950} at={340} size={40} color={C.int}>
      Целое = строка «выжила» после Number → Math.trunc → String
    </Caption>
  </Scene>
);

// ---------- Сцена 2: хитрость с «+» ----------

const SLOT_X = (slot: number) => 896 + slot * 236;
const CARDS_Y = 300;

// Порядок добавления: 49, 41, 44, 1. Без «+» они стоят по возрастанию.
const CODES = [
  { n: "49", country: "Германия", sorted: 3 },
  { n: "41", country: "Швейцария", sorted: 1 },
  { n: "44", country: "Великобритания", sorted: 2 },
  { n: "1", country: "США", sorted: 0 },
];

const PLUS_AT = 40;
const RECOLOR_AT = 110;
const REORDER_AT = 140;
const LOOP_AT = 200;
const UNPLUS_AT = 220;

const PlusCard: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const c = CODES[i];
  const t = move(f, REORDER_AT, 36);
  const x = lerp(SLOT_X(c.sorted), SLOT_X(i), t);
  // Переезжают только 49 и 1: обе под рядом, на разной глубине, чтобы не столкнуться.
  const depth = i === c.sorted ? 0 : i < c.sorted ? 200 : 400;
  const y = CARDS_Y + depth * Math.sin(Math.PI * t);
  const color = interpolateColors(
    f,
    [RECOLOR_AT, RECOLOR_AT + 15],
    [C.int, C.str],
  );
  const plusIn = ease(f, PLUS_AT + c.sorted * 10, 12);
  return (
    <KeyCard
      x={x}
      y={y}
      color={color}
      label={c.n}
      sub={c.country}
      opacity={ease(f, 5 + c.sorted * 6, 12)}
      badge={
        <div
          style={{
            position: "absolute",
            left: -18,
            top: -18,
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: C.str,
            color: C.bg,
            fontFamily: MONO,
            fontSize: 48,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: plusIn,
            scale: String(lerp(1.8, 1, plusIn)),
          }}
        >
          +
        </div>
      }
    />
  );
};

const plusLines: Seg[][] = [
  [
    ["let ", KW],
    ["codes = {", P],
  ],
  [
    ['  "+49"', C.key],
    [": ", P],
    ['"Германия"', C.value],
    [",", P],
  ],
  [
    ['  "+41"', C.key],
    [": ", P],
    ['"Швейцария"', C.value],
    [",", P],
  ],
  [
    ['  "+44"', C.key],
    [": ", P],
    ['"Великобритания"', C.value],
    [",", P],
  ],
  [
    ['  "+1"', C.key],
    [": ", P],
    ['"США"', C.value],
  ],
  [["};", P]],
  [],
  [
    ["for ", KW],
    ["(", P],
    ["let ", KW],
    ["code", C.pointer],
    [" in ", KW],
    ["codes)", P],
  ],
  [
    ["  alert( ", P],
    ["+", C.str],
    ["code", C.pointer],
    [" );", P],
  ],
];

const TrickScene: React.FC = () => (
  <Scene>
    <Title>Хитрость: «+» перед кодом</Title>
    <Panel x={60} y={140} w={760} h={800} label="код" />
    <Panel x={860} y={140} w={1000} h={800} />
    <CodeBlock
      lines={plusLines}
      x={96}
      y={170}
      fontSize={36}
      lineHeight={58}
      highlightWidth={700}
      revealAt={[30, 45, 55, 65, 75, 85, 0, LOOP_AT, LOOP_AT + 10]}
      highlights={[{ line: 8, from: UNPLUS_AT, to: 300 }]}
    />
    <Caption x={900} y={180} at={0} until={RECOLOR_AT} size={30} color={C.int}>
      без «+» — целые числа, стоят по возрастанию
    </Caption>
    <Caption x={900} y={180} at={RECOLOR_AT} size={30} color={C.str}>
      с «+» — уже не целые: порядок добавления
    </Caption>
    {[0, 1, 2, 3].map((i) => (
      <PlusCard key={i} i={i} />
    ))}
    <Caption x={900} y={520} at={REORDER_AT + 60} size={30} color={C.muted}>
      alert( +code ) — «+» снимает плюс и делает число:
    </Caption>
    {CODES.map((c, i) => (
      <React.Fragment key={c.n}>
        <Flyer
          from={[SLOT_X(i) + 110, CARDS_Y + 85]}
          to={[SLOT_X(i) + 110, 680]}
          start={UNPLUS_AT + i * 10}
          dur={22}
          arc={60}
          center
        >
          <Chip color={C.value} fontSize={48}>
            {c.n}
          </Chip>
        </Flyer>
        <Pop x={SLOT_X(i) + 110} y={680} at={UNPLUS_AT + i * 10 + 22} center>
          <Chip color={C.value} fontSize={48}>
            {c.n}
          </Chip>
        </Pop>
      </React.Fragment>
    ))}
    <Caption x={900} y={820} at={UNPLUS_AT + 70} size={40} color={C.str}>
      Порядок как задумано: 49, 41, 44, 1
    </Caption>
  </Scene>
);

export const ForInCard3: React.FC<{ animate?: boolean }> = ({
  animate = true,
}) => (
  <SummaryCard title="Целочисленный ключ" animate={animate}>
    <div style={{ fontSize: 40 }}>
      Строка, которая не меняется после{" "}
      <span style={{ fontFamily: MONO, color: C.pointer }}>
        Number → Math.trunc → String
      </span>
    </div>
    <Row>
      <Chip color={C.int}>"49"</Chip>
      <span style={{ color: C.int }}>✓ целое</span>
      <span style={{ width: 40 }} />
      <Chip color={C.bad}>"+49"</Chip>
      <span style={{ color: C.bad }}>✗</span>
      <span style={{ width: 40 }} />
      <Chip color={C.bad}>"1.2"</Chip>
      <span style={{ color: C.bad }}>✗</span>
    </Row>
    <Row>
      <span>Хитрость:</span>
      <Chip color={C.str}>"+49"</Chip>
      <span>вместо</span>
      <Chip color={C.int}>"49"</Chip>
      <span>— порядок добавления сохраняется,</span>
    </Row>
    <Row>
      <span>а</span>
      <Chip color={C.value}>+code</Chip>
      <span>превращает ключ обратно в число</span>
    </Row>
  </SummaryCard>
);

export const Clip3Integer: React.FC = () => (
  <>
    <Sequence durationInFrames={400} name="Конвейер проверки">
      <ConveyorScene />
    </Sequence>
    <Sequence from={400} durationInFrames={340} name="Хитрость с плюсом">
      <TrickScene />
    </Sequence>
    <Sequence from={740} durationInFrames={150} name="Шпаргалка">
      <ForInCard3 />
    </Sequence>
  </>
);
