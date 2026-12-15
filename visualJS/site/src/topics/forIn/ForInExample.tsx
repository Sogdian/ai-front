import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { anchor, useAnchors, type Anchors } from '../../kit/anchors';
import { BackButton } from '../../kit/BackButton';
import { Cell } from '../../kit/Cell';
import { cx } from '../../kit/cx';
import { cancelFlights, flyAlong, pulseAlong, type Tone } from '../../kit/flight';
import { Frame } from '../../kit/Frame';
import { Hint } from '../../kit/Hint';
import { nodeText, useTrace } from '../../kit/log';
import { flash, sleep } from '../../kit/motion';
import { RunStatus } from '../../kit/RunControls';
import { useRun, useRunControl } from '../../kit/run';
import { ConsolePanel, Line, N, V, tag, type ConsoleLine, type TagState, type Tags } from '../../kit/parts';
import { roundedPath, wirePath, type Pt } from '../../kit/routes';
import { SceneContext, type HoverInfo, type SceneApi } from '../../kit/scene';
import { useScope } from '../../kit/scope';
import { sfx } from '../../kit/sfx';
import { Tok } from '../../kit/Tok';
import { Wires, type WireSpec } from '../../kit/Wires';

// Пример темы for..in: объект в глобальной области и стрелочная функция с циклом.
//   const house = { …свойства… };
//
//   const showKeys = () => {
//     for (let key in house) {
//       console.log(key);              // printValue: console.log(key, house[key]);
//     }
//   };
// Клик по имени функции — вызов (выполняется всё внутри), клик по for — только цикл.

export interface ForInProp {
  name: string;
  /** Значение, как оно написано в коде. */
  value: string;
  /** Имя в кавычках, как в коде: "12". */
  quoted?: boolean;
}

export interface ForInConfig {
  fn: string;
  obj: string;
  /** Свойства в том порядке, в каком они написаны в коде. */
  props: ForInProp[];
  /** console.log(key, obj[key]) вместо console.log(key). */
  printValue?: boolean;
  /** Подпись под объектом в памяти. */
  note?: string;
}

/** Значение без кавычек — так его печатает console.log. */
const printed = (value: string) => value.replace(/^"(.*)"$/, '$1');

/** Очередь имён считает сам движок: объект собирается как в коде, и его проходит настоящий for..in. */
function engineOrder(props: ForInProp[]): string[] {
  const obj: Record<string, string> = {};
  for (const p of props) obj[p.name] = p.value;
  const keys: string[] = [];
  for (const key in obj) keys.push(key);
  return keys;
}

const NAME_COLOR = '#9876aa';
const VALUE_COLOR = '#6a8759';
const CANCEL = Symbol('cancel');

interface LoopState {
  step: number;
  total: number;
  /** Имя свойства, которое key получил на этом шаге. */
  key?: string;
  closing?: boolean;
}

/** Что выполняется: вызов функции (всё внутри неё) или только цикл. */
type Task = 'call' | 'loop';

// ---------- пути полётов: только по свободным местам ----------

/** Свободный правый край панели кода (правее всех строк). */
function laneX(at: Anchors): number | null {
  const code = at.rectOf('panel:code');
  return code ? code.right - 48 : null;
}

/**
 * Из ячейки памяти на место подписи строки n: влево к свободному краю панели кода,
 * по краю до строки n, по ней влево до конца текста строки — там встанет подпись.
 */
function routeToTag(at: Anchors, cellId: string, n: number, text: string): Pt[] | null {
  const a = at.rectOf(cellId);
  const src = at.rectOf(`src:${n}`);
  const x = laneX(at);
  if (!a || !src || x === null) return null;
  const ay = a.top + a.height / 2;
  const y = src.top + src.height / 2;
  const land = src.right + 22 + (text.length * 10.8 + 18) / 2;
  return [
    [a.left, ay],
    [x, ay],
    [x, y],
    [Math.min(land, x), y],
  ];
}

/** Из подписи строки в консоль: вправо к краю, вниз до строки с курсором, влево туда, где встанет текст. */
function routeToConsole(at: Anchors, fromId: string, text: string): Pt[] | null {
  const a = at.rectOf(fromId);
  const c = at.rectOf('console:end');
  const x = laneX(at);
  if (!a || !c || x === null) return null;
  const ay = a.top + a.height / 2;
  const cy = c.top + c.height / 2;
  return [
    [a.right, ay],
    [x, ay],
    [x, cy],
    [c.left + 34 + text.length * 4.8, cy],
  ];
}

export function ForInExample({ config }: { config: ForInConfig }) {
  const at = useAnchors();
  const { fn, obj, props, printValue, note } = config;
  const order = useMemo(() => engineOrder(props), [props]);
  const byName = useMemo(() => Object.fromEntries(props.map((p) => [p.name, p])), [props]);
  const outLine = (key: string) => (printValue ? `${key} ${printed(byName[key].value)}` : key);

  // Номера строк.
  const L_OBJ = 1;
  const L_OBJ_END = props.length + 2;
  const L_BLANK = L_OBJ_END + 1;
  const L_FN = L_BLANK + 1;
  const L_FOR = L_FN + 1;
  const L_LOG = L_FOR + 1;
  const L_FOR_END = L_LOG + 1;
  const L_FN_END = L_FOR_END + 1;

  const [task, setTask] = useState<Task | null>(null);
  const [loop, setLoop] = useState<LoopState | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [lit, setLit] = useState<ReadonlySet<string>>(new Set());
  const [tags, setTags] = useState<Tags>({});
  // Функцию никто ещё не вызывал: консоль пустая.
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [wiresOn, setWiresOn] = useState(true);

  const taskRef = useRef<Task | null>(null);
  const gen = useRef(0);
  const lineId = useRef(0);
  const consoleRef = useRef<HTMLDivElement | null>(null);
  const busy = task !== null;
  const { id: scopeId, active: inFront } = useScope();

  // Сцену убрали посреди выполнения: шаги и полёты останавливаются.
  useEffect(
    () => () => {
      gen.current += 1;
      cancelFlights(scopeId);
    },
    [],
  );

  // Предмет ушёл от зрителя посреди выполнения: остановить (координаты считаются только у предмета перед зрителем).
  useEffect(() => {
    if (!inFront && taskRef.current) stop();
    // stop пересоздаётся на каждой отрисовке; важна только смена inFront.
  }, [inFront]);

  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // Журнал: как менялись значения сцены.
  useTrace(fn, {
    task,
    active,
    lit: [...lit],
    selected,
    current,
    loop,
    tags: Object.fromEntries(Object.entries(tags).flatMap(([n, t]) => (t ? [[n, nodeText(t.node)]] : []))),
    memory: {
      [`global.${obj}`]: props.map((p) => `${p.name}: ${p.value}`).join(', '),
      [`call.${fn}`]: task === 'call' ? 'есть' : 'нет',
      'block.key': loop ? (loop.key ?? 'нет значения') : 'области нет',
    },
    console: lines.map((l) => (l.kind === 'sep' ? '---' : l.text)),
    wiresOn,
  });

  // ---------- связи ----------

  const entities = useMemo(() => {
    const map: Record<string, { tokens: string[]; cell: string }> = {
      [obj]: {
        tokens: ['tok:obj:decl', 'tok:obj:loop', ...(printValue ? ['tok:obj:read'] : [])],
        cell: 'mem:obj',
      },
      [fn]: { tokens: ['tok:fn:decl'], cell: 'mem:fn' },
      key: { tokens: ['tok:key:decl', 'tok:key:log', ...(printValue ? ['tok:key:read'] : [])], cell: 'mem:key' },
    };
    for (const p of props) {
      map[`prop:${p.name}`] = { tokens: [`tok:prop:${p.name}`, `tok:pval:${p.name}`], cell: `mem:prop:${p.name}` };
    }
    return map;
  }, [fn, obj, props, printValue]);

  const HINT = {
    obj: `${obj}: объект со свойствами. Нажми: выделить`,
    prop: 'Имя свойства. Нажми: выделить',
    value: 'Значение свойства. Нажми: выделить',
    fn: `Нажми: ${fn} выполнится — всё, что внутри неё`,
    loop: `Нажми: цикл переберёт свойства ${obj}`,
    stop: 'Нажми: остановить',
    in: `in: перебрать имена свойств объекта ${obj}`,
    let: 'let: key живёт только внутри цикла',
    key: 'key: имя свойства на текущем шаге. Нажми: выделить',
    read: `${obj}[key]: значение свойства, чьё имя сейчас в key`,
    log: 'console.log печатает в консоль',
    memObj: `В ${obj} лежит объект, его свойства ниже. Нажми: выделить`,
    memProp: 'Свойство объекта: имя и значение. Нажми: выделить',
    memFn: `Функция в памяти. Нажми: ${fn} выполнится`,
    memKey: 'key получает имена свойств по очереди. Нажми: выделить',
    busy: `Выполняется. Остановить: нажми на ${fn} или for`,
  };

  // ---------- мелкие помощники ----------

  const alive = (g: number) => {
    if (g !== gen.current) throw CANCEL;
  };
  const wait = async (ms: number, g: number) => {
    await sleep(ms, scopeId);
    alive(g);
  };
  const flyRoute = async (points: Pt[] | null, text: string, g: number, tone: Tone, duration: number) => {
    if (points) await flyAlong({ scope: scopeId, d: roundedPath(points), text, duration, tone });
    alive(g);
  };
  /** Огонёк по проводу между словом кода и ячейкой; reverse — из памяти к слову. */
  const pulse = async (tokenId: string, cellId: string, g: number, duration: number, reverse = false) => {
    const a = at.rectOf(tokenId);
    const b = at.rectOf(cellId);
    const edge = at.rectOf('panel:code');
    if (a && b && edge) await pulseAlong({ scope: scopeId, d: wirePath(a, b, edge).d, tone: 'name', duration, reverse });
    alive(g);
  };
  const print = (text: string, kind: ConsoleLine['kind'] = 'out') => {
    const id = ++lineId.current;
    // Черта отделяет запуски: перед первым выводом она не нужна.
    setLines((ls) => (kind === 'sep' && ls.length === 0 ? ls : [...ls.slice(-40), { id, text, kind }]));
  };
  const setTag = (n: number, t: TagState | undefined) => setTags((ts) => ({ ...ts, [n]: t }));
  const L = (id: string) => lit.has(id);
  const S = (entity: string) => selected === entity;

  const select = (entity: string) => {
    sfx.tick();
    setSelected((s) => (s === entity ? null : entity));
  };

  // ---------- цикл по шагам ----------

  const runLoop = async (g: number) => {
    setActive(L_FOR);
    setLit(new Set(['tok:for', 'tok:obj:loop']));
    setLoop({ step: 0, total: order.length });
    sfx.step();
    await wait(550, g);

    for (let i = 0; i < order.length; i += 1) {
      const key = order[i];
      const value = byName[key].value;
      // Первый шаг подробно, следующие быстрее: механизм уже виден.
      const t = (ms: number) => Math.round(ms * (i === 0 ? 1 : 0.75));

      // Строка for: следующее имя свойства едет из объекта в key. Прежнее имя остаётся в key, пока не прилетит новое.
      setActive(L_FOR);
      setCurrent(key);
      setTag(L_FOR, undefined);
      setTag(L_LOG, undefined);
      setLoop((l) => ({ step: i + 1, total: order.length, key: l?.key }));
      setLit(new Set(['tok:key:decl']));
      sfx.whoosh();
      await flyRoute(routeToTag(at, `mem:prop:${key}`, L_FOR, `key = "${key}"`), `"${key}"`, g, 'name', t(700));
      setTag(
        L_FOR,
        tag(
          <>
            key = <N>"{key}"</N>
          </>,
          'name',
        ),
      );
      sfx.pop();
      await pulse('tok:key:decl', 'mem:key', g, t(460));
      setLoop({ step: i + 1, total: order.length, key });
      await wait(t(300), g);

      // Строка console.log: key читается из памяти; со значением — ещё и obj[key] достаёт свойство.
      setActive(L_LOG);
      setLit(new Set(['tok:key:log']));
      sfx.step();
      await wait(t(240), g);
      await pulse('tok:key:log', 'mem:key', g, t(460), true);
      flash(at.getAnchor('tok:key:log'), NAME_COLOR, 500);
      if (printValue) {
        setLit(new Set(['tok:key:log', 'tok:obj:read', 'tok:key:read']));
        sfx.whoosh();
        await pulse('tok:key:read', `mem:prop:${key}`, g, t(460));
        flash(at.getAnchor(`mem:prop:${key}`), VALUE_COLOR, 500);
        sfx.whoosh();
        await flyRoute(routeToTag(at, `mem:prop:${key}`, L_LOG, `"${key}", ${value}`), value, g, 'value', t(700));
        setTag(
          L_LOG,
          tag(
            <>
              <N>"{key}"</N>, <V>{value}</V>
            </>,
          ),
        );
      } else {
        setTag(L_LOG, tag(<N>"{key}"</N>, 'name'));
      }
      sfx.pop();
      await wait(t(260), g);
      const out = outLine(key);
      await flyRoute(routeToConsole(at, `tag:${L_LOG}`, out), out, g, printValue ? 'value' : 'name', t(620));
      print(out);
      sfx.drop();
      await wait(t(260), g);
    }

    // Имена кончились: цикл закончен, область блока вместе с key исчезает.
    setActive(L_FOR);
    setCurrent(null);
    setLit(new Set());
    setTags({ [L_FOR]: tag(<>свойства кончились: цикл закончен</>, 'note') });
    await wait(800, g);
    setLoop((l) => (l ? { ...l, closing: true } : l));
    await wait(420, g);
    setLoop(null);
    setTags({});
  };

  const runCall = async (g: number) => {
    setActive(L_FN);
    setLit(new Set(['tok:fn:decl']));
    sfx.step();
    await wait(600, g);
    await runLoop(g);
    setActive(L_FN_END);
    sfx.step();
    await wait(450, g);
  };

  // ---------- запуск и остановка ----------

  const finish = () => {
    taskRef.current = null;
    setTask(null);
    setActive(null);
    setLit(new Set());
  };

  const stop = () => {
    gen.current += 1;
    cancelFlights(scopeId);
    finish();
    setLoop(null);
    setCurrent(null);
    setTags({});
    sfx.stop();
  };

  // Кнопки «Пауза» и «Стоп» над окном примера.
  useRunControl(scopeId, busy, stop);
  const { paused } = useRun(scopeId);

  /** Клик по имени функции или по for: запуск, а во время выполнения — остановка. */
  const toggle = (what: Task) => {
    if (taskRef.current) {
      stop();
      return;
    }
    taskRef.current = what;
    setTask(what);
    setHover(null);
    print('', 'sep');
    const g = ++gen.current;
    void (what === 'call' ? runCall(g) : runLoop(g))
      .then(() => sfx.done())
      .catch((e: unknown) => {
        if (e !== CANCEL) console.error(e);
      })
      .finally(() => {
        if (g === gen.current) finish();
      });
  };

  const reset = () => {
    gen.current += 1;
    cancelFlights(scopeId);
    finish();
    setLoop(null);
    setCurrent(null);
    setTags({});
    setLines([]);
    setSelected(null);
  };

  const wires = useMemo<WireSpec[]>(() => {
    if (!wiresOn) return [];
    const list: WireSpec[] = [];
    for (const id of new Set([hover?.entity, selected])) {
      const e = id ? entities[id] : undefined;
      if (!e) continue;
      for (const t of e.tokens) list.push({ from: t, to: e.cell, color: NAME_COLOR });
    }
    return list;
    // loop, task: ячейки появляются и исчезают — связи надо пересчитать.
  }, [hover, selected, wiresOn, loop, task, entities]);

  const api = useMemo<SceneApi>(() => ({ busy, hover: setHover }), [busy]);

  // ---------- слова кода ----------

  const keyTok = (id: string) => (
    <Tok kind="name" id={id} entity="key" hint={HINT.key} lit={L(id)} selected={S('key')} live onActivate={() => select('key')}>
      key
    </Tok>
  );
  const objTok = (id: string) => (
    <Tok kind="name" id={id} entity={obj} hint={HINT.obj} lit={L(id)} selected={S(obj)} live onActivate={() => select(obj)}>
      {obj}
    </Tok>
  );

  const blockScope: ReactNode = loop ? (
    <div className={cx('scope', loop.closing && 'scope-out')}>
      <h4 className="label label-green">
        Область блока for{loop.step > 0 && ` · шаг ${loop.step} из ${loop.total}`}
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
      <h4 className="label">Область блока for</h4>
      <p className="scope-note">Пока пусто: создаётся, когда цикл начинает работу.</p>
    </div>
  );

  return (
    <SceneContext.Provider value={api}>
      <Frame onEmptyClick={() => setSelected(null)}>
        <div className="toolbar">
          <div className="toolbar-left">
            <BackButton />
            <span className="label">Нажимай на слова кода и на ячейки памяти</span>
          </div>
          <div className="toolbar-right">
            <RunStatus busy={busy} paused={paused} />
            <button data-id="btn:reset" className="chip icon-btn" title="Сброс" onClick={reset}>
              ↺
            </button>
            <button
              data-id="btn:wires"
              className={cx('chip icon-btn', wiresOn && 'chip-on')}
              title="Связи"
              onClick={() => setWiresOn((w) => !w)}
            >
              ⇄
            </button>
          </div>
        </div>

        <div className="stage">
          <div className="left">
            <div className="code" ref={anchor('panel:code')}>
              <Line n={L_OBJ} active={false}>
                <Tok kind="kw">const</Tok> {objTok('tok:obj:decl')}
                <Tok kind="punc"> = {'{'}</Tok>
              </Line>

              {props.map((p, i) => {
                const entity = `prop:${p.name}`;
                return (
                  <Line key={p.name} n={L_OBJ + 1 + i} active={false}>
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
                      {p.quoted ? `"${p.name}"` : p.name}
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

              <Line n={L_OBJ_END} active={false}>
                <Tok kind="punc">{'};'}</Tok>
              </Line>

              <Line n={L_BLANK} active={false} />

              <Line n={L_FN} active={active === L_FN} note={tags[L_FN]}>
                <Tok kind="kw">const</Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:fn:decl"
                  entity={fn}
                  hint={task === 'call' ? HINT.stop : HINT.fn}
                  lit={L('tok:fn:decl')}
                  live
                  className={cx(task === 'call' && 'tok-running')}
                  onActivate={() => toggle('call')}
                >
                  {fn}
                </Tok>
                <Tok kind="punc"> = () =&gt; {'{'}</Tok>
              </Line>

              <Line n={L_FOR} active={active === L_FOR} note={tags[L_FOR]}>
                {'  '}
                <Tok
                  kind="kw"
                  id="tok:for"
                  hint={busy ? HINT.stop : HINT.loop}
                  lit={L('tok:for')}
                  live
                  className={cx(task !== null && 'tok-running')}
                  onActivate={() => toggle('loop')}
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
                {objTok('tok:obj:loop')}
                <Tok kind="punc">) {'{'}</Tok>
              </Line>

              <Line n={L_LOG} active={active === L_LOG} note={tags[L_LOG]}>
                {'    '}
                <Tok kind="builtin" hint={HINT.log}>
                  console
                </Tok>
                <Tok kind="punc">.</Tok>
                <Tok kind="builtin" hint={HINT.log}>
                  log
                </Tok>
                <Tok kind="punc">(</Tok>
                {keyTok('tok:key:log')}
                {printValue && (
                  <>
                    <Tok kind="punc">, </Tok>
                    {objTok('tok:obj:read')}
                    <Tok kind="punc" hint={HINT.read}>
                      [
                    </Tok>
                    {keyTok('tok:key:read')}
                    <Tok kind="punc" hint={HINT.read}>
                      ]
                    </Tok>
                  </>
                )}
                <Tok kind="punc">);</Tok>
              </Line>

              <Line n={L_FOR_END} active={false}>
                {'  '}
                <Tok kind="punc">{'}'}</Tok>
              </Line>

              <Line n={L_FN_END} active={active === L_FN_END}>
                <Tok kind="punc">{'};'}</Tok>
              </Line>
            </div>

            <ConsolePanel lines={lines} boxRef={consoleRef} />
          </div>

          <aside className="side">
            <section className="mem">
              <h3 className="label">Память · глобальная область</h3>
              <Cell
                id="mem:obj"
                entity={obj}
                name={obj}
                kind="const"
                value="{…}"
                hint={HINT.memObj}
                selected={S(obj)}
                live
                onActivate={() => select(obj)}
              />
              <div className="obj">
                <h4 className="label">Объект в {obj}</h4>
                {order.map((name) => {
                  const entity = `prop:${name}`;
                  return (
                    <Cell
                      key={name}
                      id={`mem:prop:${name}`}
                      entity={entity}
                      name={name}
                      value={byName[name].value}
                      active={current === name}
                      selected={S(entity)}
                      hint={HINT.memProp}
                      live
                      onActivate={() => select(entity)}
                    />
                  );
                })}
                {note && <p className="scope-note">{note}</p>}
              </div>
              <Cell
                id="mem:fn"
                entity={fn}
                name={fn}
                kind="fn"
                value="ƒ ()"
                active={task === 'call' && !loop?.closing}
                hint={task === 'call' ? HINT.stop : HINT.memFn}
                live
                onActivate={() => toggle('call')}
              />
            </section>

            <section className="mem">
              {task === 'call' ? (
                <div className="scope">
                  <h4 className="label label-green">Вызов {fn}()</h4>
                  {blockScope}
                </div>
              ) : (
                blockScope
              )}
            </section>

            <section className="stack">
              <h3 className="label">Стек вызовов</h3>
              {task === 'call' && <div className="stack-row stack-top">{fn}()</div>}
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
