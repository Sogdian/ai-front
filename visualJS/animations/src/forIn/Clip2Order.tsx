import React from "react";
import { Sequence, interpolateColors, useCurrentFrame } from "remotion";
import { C } from "./theme";
import {
  Caption,
  Chip,
  CodeBlock,
  KeyCard,
  Panel,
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

export const SLOT_X = (slot: number) => 896 + slot * 236;
export const TOP_Y = 240;
export const BOTTOM_Y = 600;

type CardSpec = {
  label: string;
  sub: string;
  appearAt: number;
  topSlot: number;
  bottomSlot: number;
  moveAt: number;
  arc: number;
};

// Карточка: появляется в верхнем ряду, перекрашивается и переезжает в нижний.
const MovingCard: React.FC<{
  spec: CardSpec;
  recolorAt: number;
  to: string;
}> = ({ spec, recolorAt, to }) => {
  const f = useCurrentFrame();
  const color = interpolateColors(f, [recolorAt, recolorAt + 15], [C.key, to]);
  const t = move(f, spec.moveAt, 30);
  const x = lerp(SLOT_X(spec.topSlot), SLOT_X(spec.bottomSlot), t);
  const y = lerp(TOP_Y, BOTTOM_Y, t) - spec.arc * Math.sin(Math.PI * t);
  const show = ease(f, spec.appearAt, 12);
  return (
    <>
      <KeyCard
        x={SLOT_X(spec.topSlot)}
        y={TOP_Y}
        color={C.muted}
        label={spec.label}
        sub={spec.sub}
        opacity={ease(f, spec.moveAt, 10) * 0.45}
      />
      <div style={{ scale: String(lerp(0.7, 1, show)), opacity: show }}>
        <KeyCard x={x} y={y} color={color} label={spec.label} sub={spec.sub} />
      </div>
    </>
  );
};

const RowLabels: React.FC<{ bottomAt: number }> = ({ bottomAt }) => (
  <>
    <Caption x={900} y={168} at={20} size={28} color={C.muted}>
      порядок добавления
    </Caption>
    <Caption x={900} y={540} at={bottomAt} size={28} color={C.muted}>
      порядок, в котором их отдаёт for..in
    </Caption>
  </>
);

const codesLines: Seg[][] = [
  [
    ["let ", KW],
    ["codes = {", P],
  ],
  [
    ['  "49"', C.key],
    [": ", P],
    ['"Германия"', C.value],
    [",", P],
  ],
  [
    ['  "41"', C.key],
    [": ", P],
    ['"Швейцария"', C.value],
    [",", P],
  ],
  [
    ['  "44"', C.key],
    [": ", P],
    ['"Великобритания"', C.value],
    [",", P],
  ],
  [
    ['  "1"', C.key],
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
    ["code", C.pointer],
    [" );", P],
  ],
];

const CODES = [
  { label: "49", sub: "Германия", bottomSlot: 3 },
  { label: "41", sub: "Швейцария", bottomSlot: 1 },
  { label: "44", sub: "Великобритания", bottomSlot: 2 },
  { label: "1", sub: "США", bottomSlot: 0 },
];

const CodesScene: React.FC = () => (
  <Scene>
    <Title>В каком порядке for..in отдаёт ключи?</Title>
    <Panel x={60} y={140} w={760} h={800} label="код" />
    <Panel x={860} y={140} w={1000} h={800} />
    <CodeBlock
      lines={codesLines}
      x={96}
      y={170}
      fontSize={36}
      lineHeight={58}
      highlightWidth={700}
      revealAt={[10, 25, 40, 55, 70, 85, 0, 100, 110]}
      highlights={[{ line: 8, from: 165, to: 250 }]}
    />
    <RowLabels bottomAt={160} />
    {CODES.map((c, i) => (
      <MovingCard
        key={c.label}
        recolorAt={130}
        to={C.int}
        spec={{
          label: c.label,
          sub: c.sub,
          appearAt: 30 + i * 15,
          topSlot: i,
          bottomSlot: c.bottomSlot,
          moveAt: 170 + c.bottomSlot * 10,
          arc: 50,
        }}
      />
    ))}
    <Caption x={900} y={428} at={135} size={30} color={C.int}>
      все ключи — целые числа
    </Caption>
    <Caption x={900} y={820} at={250} size={40} color={C.int}>
      Целые ключи → по возрастанию: 1, 41, 44, 49
    </Caption>
  </Scene>
);

const userLines: Seg[][] = [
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
    ["  surname", C.key],
    [": ", P],
    ['"Smith"', C.value],
  ],
  [["};", P]],
  [
    ["user.", P],
    ["age", C.key],
    [" = ", P],
    ["25", C.value],
    [";", P],
  ],
  [],
  [
    ["for ", KW],
    ["(", P],
    ["let ", KW],
    ["prop", C.pointer],
    [" in ", KW],
    ["user)", P],
  ],
  [
    ["  alert( ", P],
    ["prop", C.pointer],
    [" );", P],
  ],
];

const USER = [
  { label: "name", sub: "John", appearAt: 30 },
  { label: "surname", sub: "Smith", appearAt: 45 },
  { label: "age", sub: "25", appearAt: 105 },
];

const UserScene: React.FC = () => (
  <Scene>
    <Title>А если ключи — не числа?</Title>
    <Panel x={60} y={140} w={760} h={800} label="код" />
    <Panel x={860} y={140} w={1000} h={800} />
    <CodeBlock
      lines={userLines}
      x={96}
      y={170}
      fontSize={36}
      lineHeight={58}
      highlightWidth={700}
      revealAt={[10, 25, 40, 55, 95, 0, 140, 150]}
      highlights={[
        { line: 4, from: 95, to: 135 },
        { line: 7, from: 185, to: 260 },
      ]}
    />
    <RowLabels bottomAt={180} />
    {USER.map((u, i) => (
      <MovingCard
        key={u.label}
        recolorAt={160}
        to={C.str}
        spec={{
          label: u.label,
          sub: u.sub,
          appearAt: u.appearAt,
          topSlot: i,
          bottomSlot: i,
          moveAt: 190 + i * 10,
          arc: 0,
        }}
      />
    ))}
    <Caption x={1380} y={428} at={110} until={160} size={30} color={C.key}>
      ↑ добавлен позже
    </Caption>
    <Caption x={900} y={428} at={165} size={30} color={C.str}>
      ключи — строки, не числа
    </Caption>
    <Caption x={900} y={820} at={235} size={40} color={C.str}>
      Остальные ключи → в порядке добавления
    </Caption>
  </Scene>
);

export const ForInCard2: React.FC<{ animate?: boolean }> = ({
  animate = true,
}) => (
  <SummaryCard title="Порядок ключей в for..in" animate={animate}>
    <Row>
      <span style={{ fontSize: 40, width: 50 }}>1.</span>
      <Chip color={C.int}>1</Chip>
      <Chip color={C.int}>41</Chip>
      <Chip color={C.int}>44</Chip>
      <Chip color={C.int}>49</Chip>
      <span>— целые числа, по возрастанию</span>
    </Row>
    <Row>
      <span style={{ fontSize: 40, width: 50 }}>2.</span>
      <Chip color={C.str}>name</Chip>
      <Chip color={C.str}>surname</Chip>
      <Chip color={C.str}>age</Chip>
      <span>— остальные, в порядке добавления</span>
    </Row>
    <div style={{ fontSize: 36, color: C.muted }}>
      Сначала идут целые, потом всё остальное.
    </div>
  </SummaryCard>
);

export const Clip2Order: React.FC = () => (
  <>
    <Sequence durationInFrames={330} name="Телефонные коды">
      <CodesScene />
    </Sequence>
    <Sequence from={330} durationInFrames={280} name="Строковые ключи">
      <UserScene />
    </Sequence>
    <Sequence from={610} durationInFrames={140} name="Шпаргалка">
      <ForInCard2 />
    </Sequence>
  </>
);
