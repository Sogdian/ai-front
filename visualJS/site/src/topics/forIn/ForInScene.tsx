import { useEffect, useMemo, useRef, useState } from 'react';
import { anchor, getAnchor, rectOf } from '../../kit/anchors';
import { Cell } from '../../kit/Cell';
import { cx } from '../../kit/cx';
import { cancelFlights, flyAlong, pulseAlong, type Tone } from '../../kit/flight';
import { Frame } from '../../kit/Frame';
import { Hint } from '../../kit/Hint';
import { nodeText, useTrace } from '../../kit/log';
import { flash, sleep } from '../../kit/motion';
import { ConsolePanel, Line, N, tag, type ConsoleLine, type TagState, type Tags } from '../../kit/parts';
import { mid, roundedPath, wirePath, type Pt } from '../../kit/routes';
import { SceneContext, type HoverInfo, type SceneApi } from '../../kit/scene';
import { sfx } from '../../kit/sfx';
import { Tok } from '../../kit/Tok';
import { Wires, type WireSpec } from '../../kit/Wires';

// Первый пример темы — самый простой: цикл достаёт ИМЕНА свойств (ключи), а не значения.
// 1  const house = {
// 2    street: "Лесная",
// 3    floors: 5,
// 4    color: "белый",
// 5  };
// 7  for (let key in house) {
// 8    console.log(key);
// 9  }

interface Prop {
  name: string;
  /** Значение, как оно написано в коде. */
  value: string;
  line: number;
}

const PROPS: Prop[] = [
  { name: 'street', value: '"Лесная"', line: 2 },
  { name: 'floors', value: '5', line: 3 },
  { name: 'color', value: '"белый"', line: 4 },
];

/** Очередь имён считает сам движок: объект собирается как в коде, и его проходит настоящий for..in. */
function engineOrder(): string[] {
  const house: Record<string, string> = {};
  for (const p of PROPS) house[p.name] = p.value;
  const keys: string[] = [];
  for (const key in house) keys.push(key);
  return keys;
}
const ORDER = engineOrder();

const BLUE = '#4fc3ff';

/** Слова кода одной сущности и её ячейка в памяти: по ним рисуются связи. */
const ENTITIES: Record<string, { tokens: string[]; cell: string }> = {
  house: { tokens: ['tok:house:decl', 'tok:house:loop'], cell: 'mem:house' },
  key: { tokens: ['tok:key:decl', 'tok:key:log'], cell: 'mem:key' },
  ...Object.fromEntries(
    PROPS.map((p) => [
      `prop:${p.name}`,
      { tokens: [`tok:prop:${p.name}`, `tok:pval:${p.name}`], cell: `mem:prop:${p.name}` },
    ]),
  ),
};

const HINT = {
  house: 'house: объект с тремя свойствами. Нажми: выделить',
  prop: 'Имя свойства. Нажми: выделить',
  value: 'Значение свойства. Нажми: выделить',
  run: 'Нажми: цикл переберёт свойства house',
  stop: 'Нажми: остановить цикл',
  in: 'in: перебрать имена свойств объекта house',
  let: 'let: key живёт только внутри цикла',
  key: 'key: имя свойства на текущем шаге. Нажми: выделить',
  log: 'console.log печатает key в консоль',
  memHouse: 'В house лежит объект, его свойства ниже. Нажми: выделить',
  memProp: 'Свойство объекта: имя и значение. Нажми: выделить',
  memKey: 'key получает имена свойств по очереди. Нажми: выделить',
  busy: 'Цикл выполняется. Остановить: нажми на for',
};

interface LoopState {
  step: number;
  total: number;
  /** Имя свойства, которое key получил на этом шаге. */
  key?: string;
  closing?: boolean;
}

const CANCEL = Symbol('cancel');

// ---------- пути полётов: только по свободным местам ----------

/** Свободные места панели кода: правый край (правее всех строк) и пустая строка 6. */
function lanes() {
  const code = rectOf('panel:code');
  const l6 = rectOf('line:6');
  if (!code || !l6) return null;
  return { x: code.right - 48, band6: l6.top + l6.height / 2 };
}

/** Из свойства в памяти в слово key строки 7: влево к свободному краю панели кода, по краю до пустой строки 6, по ней к слову. */
function routeToKey(cellId: string): Pt[] | null {
  const a = rectOf(cellId);
  const b = rectOf('tok:key:decl');
  const l = lanes();
  if (!a || !b || !l) return null;
  const ay = a.top + a.height / 2;
  const [bx, by] = mid(b);
  return [
    [a.left, ay],
    [l.x, ay],
    [l.x, l.band6],
    [bx, l.band6],
    [bx, by],
  ];
}

/** Из подписи строки 8 в консоль: вправо к краю, вниз до строки с курсором, влево туда, где встанет текст. */
function routeToConsole(fromId: string, text: string): Pt[] | null {
  const a = rectOf(fromId);
  const c = rectOf('console:end');
  const l = lanes();
  if (!a || !c || !l) return null;
  const [ax, ay] = mid(a);
  const cy = c.top + c.height / 2;
  return [
    [ax, ay],
    [l.x, ay],
    [l.x, cy],
    [c.left + 34 + text.length * 4.8, cy],
  ];
}

const initialLines = (): ConsoleLine[] => ORDER.map((key, i) => ({ id: i + 1, text: key, kind: 'out' }));

export function ForInScene() {
  const [loop, setLoop] = useState<LoopState | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [lit, setLit] = useState<ReadonlySet<string>>(new Set());
  const [tags, setTags] = useState<Tags>({});
  const [lines, setLines] = useState<ConsoleLine[]>(initialLines);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [wiresOn, setWiresOn] = useState(true);

  const busyRef = useRef(false);
  const gen = useRef(0);
  const lineId = useRef(PROPS.length);
  const consoleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // Журнал: как менялись значения сцены.
  useTrace('for-in', {
    busy,
    active,
    lit: [...lit],
    selected,
    current,
    loop,
    tags: Object.fromEntries(Object.entries(tags).flatMap(([n, t]) => (t ? [[n, nodeText(t.node)]] : []))),
    memory: {
      'global.house': PROPS.map((p) => `${p.name}: ${p.value}`).join(', '),
      'block.key': loop ? (loop.key ?? 'нет значения') : 'области нет',
    },
    console: lines.map((l) => (l.kind === 'sep' ? '---' : l.text)),
    wiresOn,
  });

  // ---------- мелкие помощники ----------

  const alive = (g: number) => {
    if (g !== gen.current) throw CANCEL;
  };
  const wait = async (ms: number, g: number) => {
    await sleep(ms);
    alive(g);
  };
  /** Копия едет по точкам пути. */
  const flyRoute = async (points: Pt[] | null, text: string, g: number, tone: Tone, duration: number) => {
    if (points) await flyAlong({ d: roundedPath(points), text, duration, tone });
    alive(g);
  };
  /** Огонёк по проводу между словом кода и ячейкой; reverse — из памяти к слову. */
  const pulse = async (tokenId: string, cellId: string, g: number, duration: number, reverse = false) => {
    const a = rectOf(tokenId);
    const b = rectOf(cellId);
    const edge = rectOf('panel:code');
    if (a && b && edge) await pulseAlong({ d: wirePath(a, b, edge).d, tone: 'name', duration, reverse });
    alive(g);
  };
  const print = (text: string, kind: ConsoleLine['kind'] = 'out') => {
    const id = ++lineId.current;
    setLines((ls) => [...ls.slice(-40), { id, text, kind }]);
  };
  const setTag = (n: number, t: TagState | undefined) => setTags((ts) => ({ ...ts, [n]: t }));
  const L = (id: string) => lit.has(id);
  const S = (entity: string) => selected === entity;

  const finish = () => {
    busyRef.current = false;
    setBusy(false);
  };

  // ---------- выделение ----------

  const select = (entity: string) => {
    sfx.tick();
    setSelected((s) => (s === entity ? null : entity));
  };

  // ---------- цикл по шагам ----------

  const loopSequence = async (g: number) => {
    print('', 'sep');
    setActive(7);
    setLit(new Set(['tok:for', 'tok:house:loop']));
    setLoop({ step: 0, total: ORDER.length });
    sfx.step();
    await wait(550, g);

    for (let i = 0; i < ORDER.length; i += 1) {
      const key = ORDER[i];
      // Первый шаг подробно, следующие быстрее: механизм уже виден.
      const t = (ms: number) => Math.round(ms * (i === 0 ? 1 : 0.75));

      // Строка 7: следующее имя свойства едет из объекта в key. Прежнее имя остаётся в key, пока не прилетит новое.
      setActive(7);
      setCurrent(key);
      setTag(8, undefined);
      setLoop((l) => ({ step: i + 1, total: ORDER.length, key: l?.key }));
      setLit(new Set(['tok:key:decl']));
      sfx.whoosh();
      await flyRoute(routeToKey(`mem:prop:${key}`), `"${key}"`, g, 'name', t(700));
      setTag(
        7,
        tag(
          <>
            key = <N>"{key}"</N>
          </>,
          'name',
        ),
      );
      sfx.pop();
      await pulse('tok:key:decl', 'mem:key', g, t(460));
      setLoop({ step: i + 1, total: ORDER.length, key });
      await wait(t(300), g);

      // Строка 8: key читается из памяти и печатается.
      setActive(8);
      setLit(new Set(['tok:key:log']));
      sfx.step();
      await wait(t(240), g);
      await pulse('tok:key:log', 'mem:key', g, t(460), true);
      flash(getAnchor('tok:key:log'), BLUE, 500);
      setTag(8, tag(<N>"{key}"</N>, 'name'));
      sfx.pop();
      await wait(t(260), g);
      await flyRoute(routeToConsole('tag:8', key), key, g, 'name', t(620));
      print(key);
      sfx.drop();
      await wait(t(260), g);
    }

    // Имена кончились: цикл закончен, область блока вместе с key исчезает.
    setActive(7);
    setCurrent(null);
    setLit(new Set());
    setTags({ 7: tag(<>свойства кончились: цикл закончен</>, 'note') });
    await wait(800, g);
    setLoop((l) => (l ? { ...l, closing: true } : l));
    sfx.done();
    await wait(420, g);
    setLoop(null);
    setTags({});
    setActive(null);
  };

  /** Остановить цикл: всё, что успело появиться во время цикла, исчезает. */
  const stopLoop = () => {
    gen.current += 1;
    cancelFlights();
    finish();
    setLoop(null);
    setCurrent(null);
    setActive(null);
    setLit(new Set());
    setTags({});
    sfx.stop();
  };

  /** Клик по for: запускает цикл, а во время цикла — останавливает. */
  const toggleLoop = () => {
    if (busyRef.current) {
      stopLoop();
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setHover(null);
    const g = ++gen.current;
    void loopSequence(g)
      .catch((e: unknown) => {
        if (e !== CANCEL) console.error(e);
      })
      .finally(() => {
        if (g === gen.current) finish();
      });
  };

  const reset = () => {
    gen.current += 1;
    cancelFlights();
    finish();
    setLoop(null);
    setCurrent(null);
    setActive(null);
    setLit(new Set());
    setTags({});
    lineId.current = PROPS.length;
    setLines(initialLines());
    setSelected(null);
  };

  // ---------- связи и контекст ----------

  const wires = useMemo<WireSpec[]>(() => {
    if (!wiresOn) return [];
    const list: WireSpec[] = [];
    for (const id of new Set([hover?.entity, selected])) {
      const e = id ? ENTITIES[id] : undefined;
      if (!e) continue;
      for (const t of e.tokens) list.push({ from: t, to: e.cell, color: BLUE });
    }
    return list;
    // loop: ячейка key появляется и исчезает — связи надо пересчитать.
  }, [hover, selected, wiresOn, loop]);

  const api = useMemo<SceneApi>(() => ({ busy, hover: setHover }), [busy]);

  const keyTok = (id: string) => (
    <Tok
      kind="name"
      id={id}
      entity="key"
      hint={HINT.key}
      lit={L(id)}
      selected={S('key')}
      live
      onActivate={() => select('key')}
    >
      key
    </Tok>
  );

  const houseTok = (id: string) => (
    <Tok
      kind="name"
      id={id}
      entity="house"
      hint={HINT.house}
      lit={L(id)}
      selected={S('house')}
      live
      onActivate={() => select('house')}
    >
      house
    </Tok>
  );

  return (
    <SceneContext.Provider value={api}>
      <Frame onEmptyClick={() => setSelected(null)}>
        <div className="toolbar">
          <span className="label">Нажимай на слова кода и на ячейки памяти</span>
          <div className="toolbar-right">
            <span className={cx('status', busy && 'status-busy')}>{busy ? 'Выполняется' : 'Готово'}</span>
            <button data-id="btn:reset" className="chip" onClick={reset}>
              Сброс
            </button>
            <button
              data-id="btn:wires"
              className={cx('chip', wiresOn && 'chip-on')}
              onClick={() => setWiresOn((w) => !w)}
            >
              Связи
            </button>
          </div>
        </div>

        <div className="stage">
          <div className="left">
            <div className="code" ref={anchor('panel:code')}>
              <Line n={1} active={false}>
                <Tok kind="kw">const</Tok> {houseTok('tok:house:decl')}
                <Tok kind="punc"> = {'{'}</Tok>
              </Line>

              {PROPS.map((p) => {
                const entity = `prop:${p.name}`;
                return (
                  <Line key={p.name} n={p.line} active={false}>
                    {'  '}
                    <Tok
                      kind="name"
                      id={`tok:prop:${p.name}`}
                      entity={entity}
                      hint={HINT.prop}
                      selected={S(entity)}
                      live
                      onActivate={() => select(entity)}
                    >
                      {p.name}
                    </Tok>
                    <Tok kind="punc">: </Tok>
                    <Tok
                      kind="val"
                      id={`tok:pval:${p.name}`}
                      entity={entity}
                      hint={HINT.value}
                      selected={S(entity)}
                      live
                      onActivate={() => select(entity)}
                    >
                      {p.value}
                    </Tok>
                    <Tok kind="punc">,</Tok>
                  </Line>
                );
              })}

              <Line n={5} active={false}>
                <Tok kind="punc">{'};'}</Tok>
              </Line>

              <Line n={6} active={false} />

              <Line n={7} active={active === 7} note={tags[7]}>
                <Tok
                  kind="kw"
                  id="tok:for"
                  hint={busy ? HINT.stop : HINT.run}
                  lit={L('tok:for')}
                  live
                  className={cx(busy && 'tok-running')}
                  onActivate={toggleLoop}
                >
                  for
                </Tok>
                <Tok kind="punc"> (</Tok>
                <Tok kind="kw" hint={HINT.let}>
                  let
                </Tok>{' '}
                {keyTok('tok:key:decl')}{' '}
                <Tok kind="kw" hint={HINT.in}>
                  in
                </Tok>{' '}
                {houseTok('tok:house:loop')}
                <Tok kind="punc">) {'{'}</Tok>
              </Line>

              <Line n={8} active={active === 8} note={tags[8]}>
                {'  '}
                <Tok kind="builtin" hint={HINT.log}>
                  console
                </Tok>
                <Tok kind="punc">.</Tok>
                <Tok kind="builtin" hint={HINT.log}>
                  log
                </Tok>
                <Tok kind="punc">(</Tok>
                {keyTok('tok:key:log')}
                <Tok kind="punc">);</Tok>
              </Line>

              <Line n={9} active={false}>
                <Tok kind="punc">{'}'}</Tok>
              </Line>
            </div>

            <ConsolePanel lines={lines} boxRef={consoleRef} />
          </div>

          <aside className="side">
            <section className="mem">
              <h3 className="label">Память · глобальная область</h3>
              <Cell
                id="mem:house"
                entity="house"
                name="house"
                kind="const"
                value="{…}"
                hint={HINT.memHouse}
                selected={S('house')}
                live
                onActivate={() => select('house')}
              />
              <div className="obj">
                <h4 className="label">Объект в house</h4>
                {PROPS.map((p) => {
                  const entity = `prop:${p.name}`;
                  return (
                    <Cell
                      key={p.name}
                      id={`mem:prop:${p.name}`}
                      entity={entity}
                      name={p.name}
                      value={p.value}
                      active={current === p.name}
                      selected={S(entity)}
                      hint={HINT.memProp}
                      live
                      onActivate={() => select(entity)}
                    />
                  );
                })}
              </div>
            </section>

            <section className="mem">
              {loop ? (
                <div className={cx('scope', loop.closing && 'scope-out')}>
                  <h4 className="label label-green">
                    Память · область блока for{loop.step > 0 && ` · шаг ${loop.step} из ${loop.total}`}
                  </h4>
                  <Cell
                    id="mem:key"
                    entity="key"
                    name="key"
                    tone="name"
                    value={loop.key === undefined ? undefined : `"${loop.key}"`}
                    hint={HINT.memKey}
                    selected={S('key')}
                    live
                    onActivate={() => select('key')}
                  />
                </div>
              ) : (
                <div className="scope scope-idle">
                  <h4 className="label">Память · область блока for</h4>
                  <p className="scope-note">Пока пусто: область создаётся, когда цикл начинает работу.</p>
                </div>
              )}
            </section>

            <section className="stack">
              <h3 className="label">Стек вызовов</h3>
              {busy ? (
                <div className="stack-row">глобальный код</div>
              ) : (
                <div className="stack-empty">пусто: код не выполняется</div>
              )}
            </section>
          </aside>
        </div>
      </Frame>

      <Wires wires={wires} edgeId="panel:code" />
      <Hint info={hover} busy={busy} busyText={HINT.busy} />
    </SceneContext.Provider>
  );
}
