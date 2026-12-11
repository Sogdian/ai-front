import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { anchor, getAnchor, rectOf } from '../../kit/anchors';
import { Cell } from '../../kit/Cell';
import { cx } from '../../kit/cx';
import { cancelFlights, flyAlong, pulseAlong } from '../../kit/flight';
import { Hint } from '../../kit/Hint';
import { flash, shake, sleep, vibrate } from '../../kit/motion';
import { ResistValue } from '../../kit/ResistValue';
import { mid, roundedPath, wirePath, type Pt } from '../../kit/routes';
import { SceneContext, type HoverInfo, type SceneApi } from '../../kit/scene';
import { ScrubValue } from '../../kit/ScrubValue';
import { sfx } from '../../kit/sfx';
import { Tok } from '../../kit/Tok';
import { Wires, type WireSpec } from '../../kit/Wires';

// Программа на экране:
// 1  const name = "Аня";
// 2  let count = 3;
// 4  function greet(who, times) {
// 5    const line = "Привет, " + who;
// 6    return line + "!".repeat(times);
// 7  }
// 9  console.log(greet(name, count));

const NAME = 'Аня';
const START_COUNT = 3;
const greet = (who: string, times: number) => `Привет, ${who}` + '!'.repeat(times);

const BLUE = '#4fc3ff';
const RED = '#ff4d5e';
const ORANGE = '#ffa23a';

/** Слова кода одной сущности и её ячейка в памяти: по ним рисуются связи. */
const ENTITIES: Record<string, { tokens: string[]; cell: string }> = {
  name: { tokens: ['tok:name:decl', 'tok:name:arg'], cell: 'mem:name' },
  count: { tokens: ['tok:count:decl', 'tok:count:arg'], cell: 'mem:count' },
  greet: { tokens: ['tok:greet:decl', 'tok:greet:call'], cell: 'mem:greet' },
  who: { tokens: ['tok:who:param', 'tok:who:use'], cell: 'mem:who' },
  times: { tokens: ['tok:times:param', 'tok:times:use'], cell: 'mem:times' },
  line: { tokens: ['tok:line:decl', 'tok:line:use'], cell: 'mem:line' },
};

const HINT = {
  constant: 'const: значение не поменять. Нажми или потяни «Аня»',
  constValue: 'Потяни: константа сопротивляется',
  let: 'let: значение можно менять. Нажми: присвою новое',
  letValue: 'Тяни влево-вправо: меняй число. Нажми: следующее',
  start: 'Нажми: функция выполнится',
  stop: 'Нажми: остановить',
  local: 'Нажми: выделить. В памяти появится только во время вызова',
  localLive: 'Нажми: выделить',
  readName: 'Здесь name читается. Читать константу можно',
  readCount: 'Здесь читается count',
  log: 'Нажми: выполню эту строку ещё раз',
  memName: 'Константа в памяти: закрыта на замок',
  memCount: 'Нажми: присвою count новое значение',
  memGreet: 'Функция в памяти тоже значение. Нажми: вызову',
  scoped: 'Живёт, только пока идёт вызов. Нажми: выделить',
  busy: 'Код выполняется. Остановить: нажми на greet',
};

interface Frame {
  who?: string;
  times?: number;
  line?: string;
  closing?: boolean;
}

interface ConsoleLine {
  id: number;
  text: string;
  kind: 'out' | 'err';
  live?: boolean;
}

interface TagState {
  node: ReactNode;
  key: number;
}

type Tags = Partial<Record<number, TagState>>;

interface Stats {
  calls: number;
  writes: number;
  errors: number;
}

/** Что сейчас выполняется: вызов greet (его можно остановить) или короткое действие. */
type Task = 'call' | 'other';

const CANCEL = Symbol('cancel');
const ZERO: Stats = { calls: 0, writes: 0, errors: 0 };

let tagKey = 0;
const tag = (node: ReactNode): TagState => ({ node, key: ++tagKey });

const N = ({ children }: { children: ReactNode }) => <span className="t-name">{children}</span>;
const V = ({ children }: { children: ReactNode }) => <span className="t-val-plain">{children}</span>;
const resultTag = (text: string) =>
  tag(
    <>
      → <V>"{text}"</V>
    </>,
  );

// ---------- пути полётов: только по свободным местам ----------

/** Свободные места панели кода: правый край (правее всех строк) и середины пустых строк 3 и 8. */
function lanes() {
  const panel = rectOf('panel:code');
  const l3 = rectOf('line:3');
  const l8 = rectOf('line:8');
  if (!panel || !l3 || !l8) return null;
  return { x: panel.right - 48, band3: l3.top + l3.height / 2, band8: l8.top + l8.height / 2 };
}

/** Из строки 9 в строку 4: вверх в пустую строку 8, вправо к краю, вверх до пустой строки 3, влево, вниз. */
function routeUp(fromId: string, toId: string): Pt[] | null {
  const a = rectOf(fromId);
  const b = rectOf(toId);
  const l = lanes();
  if (!a || !b || !l) return null;
  const [ax, ay] = mid(a);
  const [bx, by] = mid(b);
  return [[ax, ay], [ax, l.band8], [l.x, l.band8], [l.x, l.band3], [bx, l.band3], [bx, by]];
}

/** Из конца строки 6 на место вызова в строке 9: вправо к краю, вниз до пустой строки 8, влево, вниз. */
function routeDown(fromId: string, toId: string): Pt[] | null {
  const a = rectOf(fromId);
  const b = rectOf(toId);
  const l = lanes();
  if (!a || !b || !l) return null;
  const [ax, ay] = mid(a);
  const [bx, by] = mid(b);
  return [[ax, ay], [l.x, ay], [l.x, l.band8], [bx, l.band8], [bx, by]];
}

/** Из строки 9 в консоль: вправо к краю, вниз до строки с курсором, влево туда, где встанет текст. */
function routeToConsole(fromId: string, text: string): Pt[] | null {
  const a = rectOf(fromId);
  const c = rectOf('console:end');
  const l = lanes();
  if (!a || !c || !l) return null;
  const [ax, ay] = mid(a);
  const cy = c.top + c.height / 2;
  return [[ax, ay], [l.x, ay], [l.x, cy], [c.left + 34 + text.length * 4.8, cy]];
}

const initialLines = (): ConsoleLine[] => [{ id: 1, text: greet(NAME, START_COUNT), kind: 'out' }];
const initialTags = (): Tags => ({ 9: resultTag(greet(NAME, START_COUNT)) });

export function VariablesScene() {
  const [count, setCount] = useState(START_COUNT);
  const [memCount, setMemCount] = useState(START_COUNT);
  const [active, setActive] = useState<number | null>(null);
  const [lit, setLit] = useState<ReadonlySet<string>>(new Set());
  const [tags, setTags] = useState<Tags>(initialTags);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [lines, setLines] = useState<ConsoleLine[]>(initialLines);
  const [stats, setStats] = useState<Stats>(ZERO);
  const [busy, setBusy] = useState(false);
  const [calling, setCalling] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [wiresOn, setWiresOn] = useState(true);

  const busyRef = useRef(false);
  const taskRef = useRef<Task | null>(null);
  const gen = useRef(0);
  const countRef = useRef(START_COUNT);
  const lineId = useRef(1);
  const consoleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // ---------- мелкие помощники ----------

  const alive = (g: number) => {
    if (g !== gen.current) throw CANCEL;
  };
  const wait = async (ms: number, g: number) => {
    await sleep(ms);
    alive(g);
  };
  /** Копия значения едет по точкам пути. */
  const flyRoute = async (points: Pt[] | null, text: string, g: number, duration = 750) => {
    if (points) await flyAlong({ d: roundedPath(points), text, duration });
    alive(g);
  };
  /** Огонёк по проводу между словом кода и ячейкой; reverse — из памяти к слову. */
  const pulse = async (tokenId: string, cellId: string, g: number, reverse = false) => {
    const a = rectOf(tokenId);
    const b = rectOf(cellId);
    const edge = rectOf('panel:code');
    if (a && b && edge) await pulseAlong({ d: wirePath(a, b, edge).d, reverse });
    alive(g);
  };
  const assignCount = (v: number) => {
    countRef.current = v;
    setCount(v);
  };
  const print = (text: string, kind: ConsoleLine['kind'] = 'out') => {
    const id = ++lineId.current;
    setLines((ls) => [...ls.slice(-40), { id, text, kind }]);
  };
  const printLive = (text: string) => {
    const id = ++lineId.current;
    setLines((ls) => {
      const last = ls[ls.length - 1];
      if (last?.live) return [...ls.slice(0, -1), { ...last, text }];
      return [...ls.slice(-40), { id, text, kind: 'out', live: true }];
    });
  };
  const endLive = () => setLines((ls) => ls.map((l) => (l.live ? { ...l, live: false } : l)));
  const setTag = (n: number, t: TagState | undefined) => setTags((ts) => ({ ...ts, [n]: t }));
  const bump = (key: keyof Stats) => setStats((s) => ({ ...s, [key]: s[key] + 1 }));
  const L = (id: string) => lit.has(id);
  const S = (entity: string) => selected === entity;

  const finishTask = () => {
    busyRef.current = false;
    taskRef.current = null;
    setBusy(false);
    setCalling(false);
  };

  /** Запустить анимацию. Пока она идёт, остальные клики ждут. */
  const run = (task: Task, job: (g: number) => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    taskRef.current = task;
    setBusy(true);
    setCalling(task === 'call');
    setHover(null);
    const g = ++gen.current;
    void job(g)
      .catch((e: unknown) => {
        if (e !== CANCEL) console.error(e);
      })
      .finally(() => {
        if (g === gen.current) finishTask();
      });
  };

  // ---------- const: сопротивляется ----------

  const resistName = () => {
    if (busyRef.current) return;
    sfx.buzz();
    shake(getAnchor('line:1'));
    vibrate(getAnchor('mem:name'), 2.4, 420);
    flash(getAnchor('tok:const:1'), RED, 700);
    flash(getAnchor('mem:name:lock'), RED, 700);
    print('TypeError: Assignment to constant variable.', 'err');
    bump('errors');
  };

  // ---------- выделение переменной ----------

  const select = (entity: string) => {
    sfx.tick();
    setSelected((s) => (s === entity ? null : entity));
  };

  // ---------- чтение: значение бежит по проводу из памяти к слову ----------

  const readVar = (entity: 'name' | 'count', tokenId: string) =>
    run('other', async (g) => {
      setLit(new Set([tokenId]));
      sfx.whoosh();
      await pulse(tokenId, `mem:${entity}`, g, true);
      sfx.pop();
      flash(getAnchor(tokenId), ORANGE, 500);
      await wait(350, g);
      setLit(new Set());
    });

  // ---------- строка 9 ещё раз, быстро ----------

  const rerunLast = async (g: number, value: number) => {
    setActive(9);
    setLit(new Set(['tok:greet:call', 'tok:name:arg', 'tok:count:arg']));
    sfx.step();
    await wait(320, g);
    const out = greet(NAME, value);
    setTag(9, resultTag(out));
    print(out);
    bump('calls');
    await wait(300, g);
    setActive(null);
    setLit(new Set());
  };

  // ---------- let: новое значение меняет вывод ----------

  const nextCount = () =>
    run('other', async (g) => {
      const v = countRef.current >= 9 ? 0 : countRef.current + 1;
      setActive(2);
      assignCount(v);
      bump('writes');
      sfx.drop();
      await wait(300, g);
      await pulse('val:count', 'mem:count', g);
      setMemCount(v);
      sfx.pop();
      await wait(200, g);
      await rerunLast(g, v);
    });

  const scrubCount = (v: number) => {
    assignCount(v);
    setMemCount(v);
    bump('writes');
    sfx.tick();
    const out = greet(NAME, v);
    setTag(9, resultTag(out));
    printLive(out);
    setActive(9);
  };

  const scrubEnd = () => {
    endLive();
    bump('calls');
    setActive(null);
  };

  // ---------- функция: выполняется по шагам ----------

  const callSequence = async (g: number) => {
    const times = countRef.current;
    const who = NAME;

    // Вызов: строка 9, аргументы читаются.
    setActive(9);
    setLit(new Set(['tok:greet:call']));
    sfx.step();
    await wait(450, g);
    setLit(new Set(['tok:greet:call', 'tok:name:arg', 'tok:count:arg']));
    bump('calls');
    setFrame({});
    await wait(420, g);

    // Значения аргументов по очереди едут в параметры: по пустой строке 8, краю и пустой строке 3.
    setActive(4);
    sfx.whoosh();
    await flyRoute(routeUp('tok:name:arg', 'tok:who:param'), `"${who}"`, g);
    setFrame({ who });
    sfx.pop();
    sfx.whoosh();
    await flyRoute(routeUp('tok:count:arg', 'tok:times:param'), String(times), g);
    setLit(new Set(['tok:who:param', 'tok:times:param']));
    setFrame({ who, times });
    setTag(
      4,
      tag(
        <>
          <N>who</N> = <V>"{who}"</V>, <N>times</N> = <V>{times}</V>
        </>,
      ),
    );
    sfx.pop();
    await wait(700, g);

    // Строка 5.
    setActive(5);
    setLit(new Set(['tok:who:use', 'tok:line:decl']));
    sfx.step();
    await wait(480, g);
    const line = `Привет, ${who}`;
    setFrame({ who, times, line });
    setTag(
      5,
      tag(
        <>
          <N>line</N> = <V>"{line}"</V>
        </>,
      ),
    );
    sfx.pop();
    await wait(750, g);

    // Строка 6.
    setActive(6);
    setLit(new Set(['tok:line:use', 'tok:times:use']));
    sfx.step();
    await wait(480, g);
    const result = line + '!'.repeat(times);
    setTag(6, resultTag(result));
    sfx.pop();
    await wait(650, g);

    // return: значение едет обратно на место вызова, локальные переменные исчезают.
    setActive(9);
    setLit(new Set(['tok:greet:call']));
    sfx.whoosh();
    await flyRoute(routeDown('tag:6', 'tok:greet:call'), `"${result}"`, g);
    setFrame({ who, times, line, closing: true });
    setTags((ts) => ({ ...ts, 4: undefined, 5: undefined, 6: undefined, 9: resultTag(result) }));
    sfx.pop();
    await wait(420, g);
    setFrame(null);

    // console.log печатает.
    await flyRoute(routeToConsole('tag:9', result), result, g, 650);
    print(result);
    sfx.done();
    await wait(250, g);
    setActive(null);
    setLit(new Set());
  };

  /** Остановить вызов: всё, что успело появиться внутри вызова, исчезает. */
  const stopCall = () => {
    gen.current += 1;
    cancelFlights();
    finishTask();
    setFrame(null);
    setActive(null);
    setLit(new Set());
    setTags((ts) => ({ ...ts, 4: undefined, 5: undefined, 6: undefined }));
    sfx.stop();
  };

  /** Клик по имени функции: запускает вызов, а во время вызова — останавливает. */
  const toggleGreet = () => {
    if (taskRef.current === 'call') stopCall();
    else run('call', callSequence);
  };

  const rerunClick = () => run('other', (g) => rerunLast(g, countRef.current));

  const reset = () => {
    gen.current += 1;
    cancelFlights();
    finishTask();
    assignCount(START_COUNT);
    setMemCount(START_COUNT);
    setActive(null);
    setLit(new Set());
    setTags(initialTags());
    setFrame(null);
    setLines(initialLines());
    setStats(ZERO);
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
    // frame: ячейки вызова появляются и исчезают — связи надо пересчитать.
  }, [hover, selected, wiresOn, frame]);

  const api = useMemo<SceneApi>(() => ({ busy, hover: setHover }), [busy]);

  const greetHint = calling ? HINT.stop : HINT.start;
  const localHint = frame ? HINT.localLive : HINT.local;

  return (
    <SceneContext.Provider value={api}>
      <main className="frame">
        <div className="toolbar">
          <span className="label">Нажимай на слова кода и на ячейки памяти · значения можно тянуть</span>
          <div className="toolbar-right">
            <span className={cx('status', busy && 'status-busy')}>{busy ? 'Выполняется' : 'Готово'}</span>
            <button className="chip" onClick={reset}>
              Сброс
            </button>
            <button className={cx('chip', wiresOn && 'chip-on')} onClick={() => setWiresOn((w) => !w)}>
              Связи
            </button>
          </div>
        </div>

        <div className="stage">
          <div className="left">
            <div className="code" ref={anchor('panel:code')}>
              <Line n={1} active={active === 1} note={tags[1]}>
                <Tok
                  kind="kw"
                  id="tok:const:1"
                  className="const-kw"
                  entity="name"
                  hint={HINT.constant}
                  onActivate={resistName}
                >
                  const
                </Tok>{' '}
                <Tok kind="name" id="tok:name:decl" entity="name" hint={HINT.constant} onActivate={resistName}>
                  name
                </Tok>
                <Tok kind="punc"> = </Tok>
                <ResistValue
                  id="val:name"
                  lineId="line:1"
                  entity="name"
                  hint={HINT.constValue}
                  lit={L('val:name')}
                  onResist={resistName}
                >
                  "{NAME}"
                </ResistValue>
                <Tok kind="punc">;</Tok>
              </Line>

              <Line n={2} active={active === 2} note={tags[2]}>
                <Tok kind="kw" entity="count" hint={HINT.let} onActivate={nextCount}>
                  let
                </Tok>{' '}
                <Tok kind="name" id="tok:count:decl" entity="count" hint={HINT.let} onActivate={nextCount}>
                  count
                </Tok>
                <Tok kind="punc"> = </Tok>
                <ScrubValue
                  id="val:count"
                  entity="count"
                  hint={HINT.letValue}
                  lit={L('val:count')}
                  value={count}
                  min={0}
                  max={9}
                  onScrub={scrubCount}
                  onScrubEnd={scrubEnd}
                  onTap={nextCount}
                />
                <Tok kind="punc">;</Tok>
              </Line>

              <Line n={3} active={false} />

              <Line n={4} active={active === 4} note={tags[4]}>
                <Tok kind="kw">function</Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:greet:decl"
                  entity="greet"
                  hint={greetHint}
                  lit={L('tok:greet:decl')}
                  live
                  className={cx(calling && 'tok-running')}
                  onActivate={toggleGreet}
                >
                  greet
                </Tok>
                <Tok kind="punc">(</Tok>
                <Tok
                  kind="name"
                  id="tok:who:param"
                  entity="who"
                  hint={localHint}
                  lit={L('tok:who:param')}
                  selected={S('who')}
                  live
                  onActivate={() => select('who')}
                >
                  who
                </Tok>
                <Tok kind="punc">, </Tok>
                <Tok
                  kind="name"
                  id="tok:times:param"
                  entity="times"
                  hint={localHint}
                  lit={L('tok:times:param')}
                  selected={S('times')}
                  live
                  onActivate={() => select('times')}
                >
                  times
                </Tok>
                <Tok kind="punc">) {'{'}</Tok>
              </Line>

              <Line n={5} active={active === 5} note={tags[5]}>
                {'  '}
                <Tok kind="kw">const</Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:line:decl"
                  entity="line"
                  hint={localHint}
                  lit={L('tok:line:decl')}
                  selected={S('line')}
                  live
                  onActivate={() => select('line')}
                >
                  line
                </Tok>
                <Tok kind="punc"> = </Tok>
                <Tok kind="val">"Привет, "</Tok>
                <Tok kind="punc"> + </Tok>
                <Tok
                  kind="name"
                  id="tok:who:use"
                  entity="who"
                  hint={localHint}
                  lit={L('tok:who:use')}
                  selected={S('who')}
                  live
                  onActivate={() => select('who')}
                >
                  who
                </Tok>
                <Tok kind="punc">;</Tok>
              </Line>

              <Line n={6} active={active === 6} note={tags[6]}>
                {'  '}
                <Tok kind="kw">return</Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:line:use"
                  entity="line"
                  hint={localHint}
                  lit={L('tok:line:use')}
                  selected={S('line')}
                  live
                  onActivate={() => select('line')}
                >
                  line
                </Tok>
                <Tok kind="punc"> + </Tok>
                <Tok kind="val">"!"</Tok>
                <Tok kind="punc">.</Tok>
                <Tok kind="builtin">repeat</Tok>
                <Tok kind="punc">(</Tok>
                <Tok
                  kind="name"
                  id="tok:times:use"
                  entity="times"
                  hint={localHint}
                  lit={L('tok:times:use')}
                  selected={S('times')}
                  live
                  onActivate={() => select('times')}
                >
                  times
                </Tok>
                <Tok kind="punc">);</Tok>
              </Line>

              <Line n={7} active={false}>
                <Tok kind="punc">{'}'}</Tok>
              </Line>

              <Line n={8} active={false} />

              <Line n={9} active={active === 9} note={tags[9]}>
                <Tok kind="builtin" hint={HINT.log} onActivate={rerunClick}>
                  console
                </Tok>
                <Tok kind="punc">.</Tok>
                <Tok kind="builtin" hint={HINT.log} onActivate={rerunClick}>
                  log
                </Tok>
                <Tok kind="punc">(</Tok>
                <Tok
                  kind="name"
                  id="tok:greet:call"
                  entity="greet"
                  hint={greetHint}
                  lit={L('tok:greet:call')}
                  live
                  className={cx(calling && 'tok-running')}
                  onActivate={toggleGreet}
                >
                  greet
                </Tok>
                <Tok kind="punc">(</Tok>
                <Tok
                  kind="name"
                  id="tok:name:arg"
                  entity="name"
                  hint={HINT.readName}
                  lit={L('tok:name:arg')}
                  onActivate={() => readVar('name', 'tok:name:arg')}
                >
                  name
                </Tok>
                <Tok kind="punc">, </Tok>
                <Tok
                  kind="name"
                  id="tok:count:arg"
                  entity="count"
                  hint={HINT.readCount}
                  lit={L('tok:count:arg')}
                  onActivate={() => readVar('count', 'tok:count:arg')}
                >
                  count
                </Tok>
                <Tok kind="punc">));</Tok>
              </Line>
            </div>

            <div className="console" ref={consoleRef}>
              <h3 className="label">Консоль</h3>
              {lines.map((l) => (
                <div key={l.id} className={cx('cl', `cl-${l.kind}`, l.live && 'cl-live')}>
                  <span className="pfx">{l.kind === 'err' ? '✕' : '›'}</span>
                  <span key={l.text}>{l.text}</span>
                </div>
              ))}
              <div className="cl cl-caret" ref={anchor('console:end')}>
                <span className="pfx">›</span>
                <span className="caret" />
              </div>
            </div>
          </div>

          <aside className="side">
            <div className="meters">
              <Meter label="Вызовы" value={stats.calls} />
              <Meter label="Записи" value={stats.writes} />
              <Meter label="Ошибки" value={stats.errors} danger />
            </div>

            <section className="mem">
              <h3 className="label">Память · глобальная область</h3>
              <Cell
                id="mem:name"
                entity="name"
                name="name"
                kind="const"
                value={`"${NAME}"`}
                hint={HINT.memName}
                onActivate={resistName}
              />
              <Cell
                id="mem:count"
                entity="count"
                name="count"
                value={String(memCount)}
                hint={HINT.memCount}
                onActivate={nextCount}
              />
              <Cell
                id="mem:greet"
                entity="greet"
                name="greet"
                kind="fn"
                value="ƒ (who, times)"
                active={frame !== null && !frame.closing}
                hint={calling ? HINT.stop : HINT.memGreet}
                live
                onActivate={toggleGreet}
              />

              {frame && (
                <div className={cx('scope', frame.closing && 'scope-out')}>
                  <h4 className="label label-green">Вызов greet()</h4>
                  <Cell
                    id="mem:who"
                    entity="who"
                    name="who"
                    value={frame.who === undefined ? undefined : `"${frame.who}"`}
                    hint={HINT.scoped}
                    selected={S('who')}
                    live
                    onActivate={() => select('who')}
                  />
                  <Cell
                    id="mem:times"
                    entity="times"
                    name="times"
                    value={frame.times === undefined ? undefined : String(frame.times)}
                    hint={HINT.scoped}
                    selected={S('times')}
                    live
                    onActivate={() => select('times')}
                  />
                  <Cell
                    id="mem:line"
                    entity="line"
                    name="line"
                    kind="const"
                    value={frame.line === undefined ? undefined : `"${frame.line}"`}
                    hint={HINT.scoped}
                    selected={S('line')}
                    live
                    onActivate={() => select('line')}
                  />
                </div>
              )}
            </section>

            <section className="stack">
              <h3 className="label">Стек вызовов</h3>
              {frame && !frame.closing && <div className="stack-row stack-top">greet(who, times)</div>}
              {busy ? (
                <div className="stack-row">глобальный код</div>
              ) : (
                <div className="stack-empty">пусто: код не выполняется</div>
              )}
            </section>
          </aside>
        </div>
      </main>

      <Wires wires={wires} edgeId="panel:code" />
      <Hint info={hover} busy={busy} busyText={HINT.busy} />
    </SceneContext.Provider>
  );
}

function Line({ n, active, note, children }: { n: number; active: boolean; note?: TagState; children?: ReactNode }) {
  return (
    <div ref={anchor(`line:${n}`)} className={cx('line', active && 'line-on')}>
      <span className="ln">{n}</span>
      <span className="src">{children}</span>
      {note && (
        <span key={note.key} ref={anchor(`tag:${n}`)} className="tag">
          {note.node}
        </span>
      )}
    </div>
  );
}

function Meter({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className={cx('meter', danger && value > 0 && 'meter-danger')}>
      <span className="label">{label}</span>
      <span key={value} className="meter-num">
        {value}
      </span>
    </div>
  );
}
