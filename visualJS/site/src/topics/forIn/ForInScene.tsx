import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { anchor, getAnchor, rectOf } from '../../kit/anchors';
import { Cell } from '../../kit/Cell';
import { cx } from '../../kit/cx';
import { cancelFlights, flyAlong, pulseAlong, type Tone } from '../../kit/flight';
import { Hint } from '../../kit/Hint';
import { flash, sleep } from '../../kit/motion';
import { ConsolePanel, Line, Meter, N, V, tag, type ConsoleLine, type TagState, type Tags } from '../../kit/parts';
import { mid, roundedPath, wirePath, type Pt } from '../../kit/routes';
import { SceneContext, type HoverInfo, type SceneApi } from '../../kit/scene';
import { sfx } from '../../kit/sfx';
import { Tok } from '../../kit/Tok';
import { Wires, type WireSpec } from '../../kit/Wires';

// Программа на экране (пример свой; по учебнику: «Цикл for..in» и «Упорядочение свойств объекта»):
// 1  const house = {
// 2    street: "Лесная",
// 3    "12": "Аня",
// 4    "3": "Борис",
// 5  };
// 7  for (let key in house) {
// 8    console.log(key, house[key]);
// 9  }

interface Prop {
  id: string;
  /** Имя свойства, как оно написано в коде, без буквы. */
  base: string;
  value: string;
  /** Имя — целое число: ему можно дописать букву, и оно перестанет быть целым. */
  numeric: boolean;
  line: number;
}

const PROPS: Prop[] = [
  { id: 'street', base: 'street', value: 'Лесная', numeric: false, line: 2 },
  { id: 'f12', base: '12', value: 'Аня', numeric: true, line: 3 },
  { id: 'f3', base: '3', value: 'Борис', numeric: true, line: 4 },
];
const BY_ID: Record<string, Prop> = Object.fromEntries(PROPS.map((p) => [p.id, p]));
const LETTER = 'а';

/** Каким свойствам дописана буква. */
type Lettered = Readonly<Record<string, boolean>>;

const keyOf = (p: Prop, s: Lettered) => (s[p.id] ? p.base + LETTER : p.base);
const outLine = (p: Prop, s: Lettered) => `${keyOf(p, s)} ${p.value}`;

/** Порядок перебора считает сам движок: объект собирается как в коде, и его проходит настоящий for..in. */
function engineOrder(s: Lettered): string[] {
  const house: Record<string, string> = {};
  for (const p of PROPS) house[keyOf(p, s)] = p.id;
  const ids: string[] = [];
  for (const key in house) ids.push(house[key]);
  return ids;
}

const BLUE = '#4fc3ff';

/** Слова кода одной сущности и её ячейка в памяти: по ним рисуются связи. */
const ENTITIES: Record<string, { tokens: string[]; cell: string }> = {
  house: { tokens: ['tok:house:decl', 'tok:house:loop', 'tok:house:read'], cell: 'mem:house' },
  key: { tokens: ['tok:key:decl', 'tok:key:log', 'tok:key:read'], cell: 'mem:key' },
  ...Object.fromEntries(
    PROPS.map((p) => [`prop:${p.id}`, { tokens: [`tok:prop:${p.id}`, `tok:pval:${p.id}`], cell: `mem:prop:${p.id}` }]),
  ),
};

const HINT = {
  house: 'house: объект с тремя свойствами. Нажми: выделить',
  memHouse: 'В house лежит объект, его свойства ниже. Нажми: выделить',
  street: 'Имя-слово: такие свойства идут в порядке создания. Нажми: выделить',
  intKey: 'Имя — целое число: такие идут первыми, по возрастанию. Нажми: допишу букву',
  letterKey: 'С буквой имя уже не целое число: идёт в порядке создания. Нажми: уберу букву',
  value: 'Значение свойства. Нажми: выделить',
  run: 'Нажми: цикл переберёт свойства house',
  stop: 'Нажми: остановить цикл',
  let: 'let: key живёт только внутри цикла',
  key: 'key: имя свойства. В памяти только во время цикла. Нажми: выделить',
  keyLive: 'key: имя свойства на текущем шаге. Нажми: выделить',
  read: 'house[key]: значение свойства, чьё имя сейчас лежит в key',
  log: 'Нажми: быстро повторю весь цикл',
  memProp: 'Свойство объекта. Номер слева — очередь в for..in. Нажми: выделить',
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

interface Stats {
  steps: number;
  reads: number;
  lines: number;
}

/** Что сейчас выполняется: цикл (его можно остановить) или короткое действие. */
type Task = 'loop' | 'other';

const CANCEL = Symbol('cancel');
const ZERO: Stats = { steps: 0, reads: 0, lines: 0 };

// ---------- пути полётов: только по свободным местам ----------

/** Свободные места панели кода: правый край (правее всех строк), пустая строка 6 и строка 9, где только «}». */
function lanes() {
  const code = rectOf('panel:code');
  const l6 = rectOf('line:6');
  const l9 = rectOf('line:9');
  if (!code || !l6 || !l9) return null;
  return { x: code.right - 48, band6: l6.top + l6.height / 2, band9: l9.top + l9.height / 2 };
}

/**
 * Из ячейки памяти к слову кода: от левого края ячейки влево к свободному краю панели кода,
 * по краю до свободной полосы, по ней к слову, к нему по вертикали.
 */
function routeFromMemory(cellId: string, toId: string, band: 'band6' | 'band9'): Pt[] | null {
  const a = rectOf(cellId);
  const b = rectOf(toId);
  const l = lanes();
  if (!a || !b || !l) return null;
  const ay = a.top + a.height / 2;
  const [bx, by] = mid(b);
  return [
    [a.left, ay],
    [l.x, ay],
    [l.x, l[band]],
    [bx, l[band]],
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

// ---------- перестановка свойств в памяти ----------

/** Свойство переезжает: приподнимается, едет над остальными, опускается на новое место. */
function liftMove(el: HTMLElement, dy: number) {
  el.classList.add('cell-lift');
  const animation = el.animate(
    [
      { transform: `translate(0, ${dy}px)` },
      { transform: `translate(-8px, ${dy * 0.85}px) scale(1.05)`, offset: 0.2 },
      { transform: `translate(-8px, ${dy * 0.15}px) scale(1.05)`, offset: 0.8 },
      { transform: 'none' },
    ],
    { duration: 720, easing: 'ease-in-out' },
  );
  const done = () => el.classList.remove('cell-lift');
  animation.finished.then(done, done);
}

/** Остальные свойства сдвигаются на освободившееся место. */
function slide(el: HTMLElement, dy: number) {
  el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
    duration: 560,
    easing: 'cubic-bezier(.3,0,.2,1)',
  });
}

const initialLines = (): ConsoleLine[] =>
  engineOrder({}).map((id, i) => ({ id: i + 1, text: outLine(BY_ID[id], {}), kind: 'out' }));

export function ForInScene() {
  const [lettered, setLettered] = useState<Lettered>({});
  const order = useMemo(() => engineOrder(lettered), [lettered]);
  const [loop, setLoop] = useState<LoopState | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [lit, setLit] = useState<ReadonlySet<string>>(new Set());
  const [tags, setTags] = useState<Tags>({});
  const [lines, setLines] = useState<ConsoleLine[]>(initialLines);
  const [stats, setStats] = useState<Stats>(ZERO);
  const [busy, setBusy] = useState(false);
  const [looping, setLooping] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [wiresOn, setWiresOn] = useState(true);

  const busyRef = useRef(false);
  const taskRef = useRef<Task | null>(null);
  const gen = useRef(0);
  const letteredRef = useRef<Lettered>({});
  const lineId = useRef(PROPS.length);
  const consoleRef = useRef<HTMLDivElement | null>(null);
  /** Где стояли свойства до перестановки и какое из них переезжает. */
  const moveRef = useRef<{ before: Map<string, number>; mover: string } | null>(null);

  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // Порядок поменялся: каждое свойство едет со старого места на новое.
  useLayoutEffect(() => {
    const move = moveRef.current;
    if (!move) return;
    moveRef.current = null;
    for (const [id, top] of move.before) {
      const el = getAnchor(`mem:prop:${id}`);
      if (!el) continue;
      const dy = top - el.getBoundingClientRect().top;
      if (id === move.mover) liftMove(el, dy);
      else if (dy !== 0) slide(el, dy);
    }
  }, [order]);

  // ---------- мелкие помощники ----------

  const alive = (g: number) => {
    if (g !== gen.current) throw CANCEL;
  };
  const wait = async (ms: number, g: number) => {
    await sleep(ms);
    alive(g);
  };
  /** Копия едет по точкам пути. */
  const flyRoute = async (points: Pt[] | null, text: string, g: number, tone: Tone = 'value', duration = 750) => {
    if (points) await flyAlong({ d: roundedPath(points), text, duration, tone });
    alive(g);
  };
  /** Огонёк по проводу между словом кода и ячейкой. */
  const pulse = async (tokenId: string, cellId: string, g: number, tone: Tone = 'value', duration = 560) => {
    const a = rectOf(tokenId);
    const b = rectOf(cellId);
    const edge = rectOf('panel:code');
    if (a && b && edge) await pulseAlong({ d: wirePath(a, b, edge).d, tone, duration });
    alive(g);
  };
  const print = (text: string, kind: ConsoleLine['kind'] = 'out') => {
    const id = ++lineId.current;
    setLines((ls) => [...ls.slice(-40), { id, text, kind }]);
  };
  const setTag = (n: number, t: TagState | undefined) => setTags((ts) => ({ ...ts, [n]: t }));
  const add = (d: Partial<Stats>) =>
    setStats((s) => ({
      steps: s.steps + (d.steps ?? 0),
      reads: s.reads + (d.reads ?? 0),
      lines: s.lines + (d.lines ?? 0),
    }));
  const L = (id: string) => lit.has(id);
  const S = (entity: string) => selected === entity;

  const finishTask = () => {
    busyRef.current = false;
    taskRef.current = null;
    setBusy(false);
    setLooping(false);
  };

  /** Запустить анимацию. Пока она идёт, остальные клики ждут. */
  const run = (task: Task, job: (g: number) => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    taskRef.current = task;
    setBusy(true);
    setLooping(task === 'loop');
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

  // ---------- выделение ----------

  const select = (entity: string) => {
    sfx.tick();
    setSelected((s) => (s === entity ? null : entity));
  };

  // ---------- цикл по шагам ----------

  const loopSequence = async (g: number) => {
    const s = letteredRef.current;
    const ids = engineOrder(s);

    print('', 'sep');
    setActive(7);
    setLit(new Set(['tok:for', 'tok:in', 'tok:house:loop']));
    setLoop({ step: 0, total: ids.length });
    sfx.step();
    await wait(550, g);

    for (let i = 0; i < ids.length; i += 1) {
      const p = BY_ID[ids[i]];
      const k = keyOf(p, s);
      // Первый шаг подробно, следующие быстрее: механизм уже виден.
      const t = (ms: number) => Math.round(ms * (i === 0 ? 1 : 0.75));

      // Строка 7: следующее имя свойства из объекта едет в key.
      setActive(7);
      setCurrent(p.id);
      setTag(8, undefined);
      // Прежнее имя остаётся в key, пока не прилетит новое.
      setLoop((l) => ({ step: i + 1, total: ids.length, key: l?.key }));
      setLit(new Set(['tok:key:decl']));
      add({ steps: 1 });
      sfx.whoosh();
      await flyRoute(routeFromMemory(`mem:prop:${p.id}`, 'tok:key:decl', 'band6'), `"${k}"`, g, 'name', t(700));
      setTag(
        7,
        tag(
          <>
            key = <N>"{k}"</N>
          </>,
          'name',
        ),
      );
      sfx.pop();
      await pulse('tok:key:decl', 'mem:key', g, 'name', t(460));
      setLoop({ step: i + 1, total: ids.length, key: k });
      await wait(t(260), g);

      // Строка 8: house[key] находит свойство по имени и берёт его значение.
      setActive(8);
      setLit(new Set(['tok:key:log', 'tok:key:read', 'tok:house:read']));
      sfx.step();
      await wait(t(260), g);
      sfx.whoosh();
      await pulse('tok:key:read', `mem:prop:${p.id}`, g, 'name', t(460));
      flash(getAnchor(`mem:prop:${p.id}`), BLUE, 500);
      add({ reads: 1 });
      sfx.whoosh();
      await flyRoute(routeFromMemory(`mem:prop:${p.id}`, 'expr:read', 'band9'), `"${p.value}"`, g, 'value', t(700));
      setTag(
        8,
        tag(
          <>
            <N>"{k}"</N>, <V>"{p.value}"</V>
          </>,
        ),
      );
      sfx.pop();
      await wait(t(240), g);

      // console.log печатает имя и значение.
      const out = outLine(p, s);
      await flyRoute(routeToConsole('tag:8', out), out, g, 'value', t(620));
      print(out);
      add({ lines: 1 });
      sfx.drop();
      await wait(t(220), g);
    }

    // Имена кончились: цикл завершается, key исчезает вместе с блоком.
    setActive(7);
    setCurrent(null);
    setLit(new Set(['tok:in']));
    setTags({ 7: tag(<>свойства кончились: цикл закончен</>, 'note') });
    await wait(700, g);
    setLoop((l) => (l ? { ...l, closing: true } : l));
    sfx.done();
    await wait(420, g);
    setLoop(null);
    setTags({});
    setActive(null);
    setLit(new Set());
  };

  /** Остановить цикл: всё, что успело появиться во время цикла, исчезает. */
  const stopLoop = () => {
    gen.current += 1;
    cancelFlights();
    finishTask();
    setLoop(null);
    setCurrent(null);
    setActive(null);
    setLit(new Set());
    setTags({});
    sfx.stop();
  };

  /** Клик по for или in: запускает цикл, а во время цикла — останавливает. */
  const toggleLoop = () => {
    if (taskRef.current === 'loop') stopLoop();
    else run('loop', loopSequence);
  };

  // ---------- быстрый повтор: тот же вывод без полётов ----------

  const rerunOutput = async (g: number, s: Lettered) => {
    print('', 'sep');
    setActive(8);
    setLit(new Set(['tok:key:log', 'tok:key:read', 'tok:house:read']));
    for (const id of engineOrder(s)) {
      setCurrent(id);
      sfx.tick();
      print(outLine(BY_ID[id], s));
      add({ steps: 1, reads: 1, lines: 1 });
      await wait(280, g);
    }
    setCurrent(null);
    setActive(null);
    setLit(new Set());
  };

  const rerunClick = () => run('other', (g) => rerunOutput(g, letteredRef.current));

  // ---------- буква в имени: свойство перестаёт быть целым числом ----------

  const toggleLetter = (id: string) =>
    run('other', async (g) => {
      const p = BY_ID[id];
      const before = new Map<string, number>();
      for (const q of PROPS) {
        const r = rectOf(`mem:prop:${q.id}`);
        if (r) before.set(q.id, r.top);
      }
      moveRef.current = { before, mover: id };
      const next = { ...letteredRef.current, [id]: !letteredRef.current[id] };
      letteredRef.current = next;
      setActive(p.line);
      setLettered(next);
      sfx.drop();
      await wait(760, g);
      await pulse(`tok:prop:${id}`, `mem:prop:${id}`, g, 'name');
      sfx.pop();
      await wait(250, g);
      await rerunOutput(g, next);
    });

  const reset = () => {
    gen.current += 1;
    cancelFlights();
    finishTask();
    letteredRef.current = {};
    setLettered({});
    setLoop(null);
    setCurrent(null);
    setActive(null);
    setLit(new Set());
    setTags({});
    lineId.current = PROPS.length;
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
    // loop: ячейка key появляется и исчезает; order: свойства переезжают — связи надо пересчитать.
  }, [hover, selected, wiresOn, loop, order]);

  const api = useMemo<SceneApi>(() => ({ busy, hover: setHover }), [busy]);

  const loopHint = looping ? HINT.stop : HINT.run;
  const keyHint = loop ? HINT.keyLive : HINT.key;

  const keyTok = (id: string) => (
    <Tok
      kind="name"
      id={id}
      entity="key"
      hint={keyHint}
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
      <main className="frame">
        <div className="toolbar">
          <span className="label">Нажимай на слова кода и на ячейки памяти</span>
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
                <Tok kind="kw">const</Tok> {houseTok('tok:house:decl')}
                <Tok kind="punc"> = {'{'}</Tok>
              </Line>

              {PROPS.map((p) => {
                const k = keyOf(p, lettered);
                const entity = `prop:${p.id}`;
                return (
                  <Line key={p.id} n={p.line} active={active === p.line} note={tags[p.line]}>
                    {'  '}
                    <Tok
                      kind="name"
                      id={`tok:prop:${p.id}`}
                      entity={entity}
                      hint={p.numeric ? (lettered[p.id] ? HINT.letterKey : HINT.intKey) : HINT.street}
                      selected={S(entity)}
                      live={!p.numeric}
                      onActivate={p.numeric ? () => toggleLetter(p.id) : () => select(entity)}
                    >
                      {p.numeric ? (
                        <span key={k} className="flip">
                          "{k}"
                        </span>
                      ) : (
                        p.base
                      )}
                    </Tok>
                    <Tok kind="punc">: </Tok>
                    <Tok
                      kind="val"
                      id={`tok:pval:${p.id}`}
                      entity={entity}
                      hint={HINT.value}
                      selected={S(entity)}
                      live
                      onActivate={() => select(entity)}
                    >
                      "{p.value}"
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
                  hint={loopHint}
                  lit={L('tok:for')}
                  live
                  className={cx(looping && 'tok-running')}
                  onActivate={toggleLoop}
                >
                  for
                </Tok>
                <Tok kind="punc"> (</Tok>
                <Tok kind="kw" hint={HINT.let}>
                  let
                </Tok>{' '}
                {keyTok('tok:key:decl')}{' '}
                <Tok
                  kind="kw"
                  id="tok:in"
                  hint={loopHint}
                  lit={L('tok:in')}
                  live
                  className={cx(looping && 'tok-running')}
                  onActivate={toggleLoop}
                >
                  in
                </Tok>{' '}
                {houseTok('tok:house:loop')}
                <Tok kind="punc">) {'{'}</Tok>
              </Line>

              <Line n={8} active={active === 8} note={tags[8]}>
                {'  '}
                <Tok kind="builtin" hint={HINT.log} onActivate={rerunClick}>
                  console
                </Tok>
                <Tok kind="punc">.</Tok>
                <Tok kind="builtin" hint={HINT.log} onActivate={rerunClick}>
                  log
                </Tok>
                <Tok kind="punc">(</Tok>
                {keyTok('tok:key:log')}
                <Tok kind="punc">, </Tok>
                <span ref={anchor('expr:read')}>
                  {houseTok('tok:house:read')}
                  <Tok kind="punc" hint={HINT.read}>
                    [
                  </Tok>
                  {keyTok('tok:key:read')}
                  <Tok kind="punc" hint={HINT.read}>
                    ]
                  </Tok>
                </span>
                <Tok kind="punc">);</Tok>
              </Line>

              <Line n={9} active={false}>
                <Tok kind="punc">{'}'}</Tok>
              </Line>
            </div>

            <ConsolePanel lines={lines} boxRef={consoleRef} />
          </div>

          <aside className="side">
            <div className="meters">
              <Meter label="Шаги" value={stats.steps} />
              <Meter label="Чтения" value={stats.reads} />
              <Meter label="Вывод" value={stats.lines} />
            </div>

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
                <h4 className="label">Объект · свойства в порядке for..in</h4>
                {order.map((id, i) => {
                  const p = BY_ID[id];
                  const entity = `prop:${id}`;
                  return (
                    <Cell
                      key={id}
                      id={`mem:prop:${id}`}
                      entity={entity}
                      index={i + 1}
                      name={keyOf(p, lettered)}
                      value={`"${p.value}"`}
                      active={current === id}
                      selected={S(entity)}
                      hint={HINT.memProp}
                      live
                      onActivate={() => select(entity)}
                    />
                  );
                })}
                <p className="obj-note">Сначала имена — целые числа, по возрастанию. Потом остальные, в порядке создания.</p>
              </div>

              {loop && (
                <div className={cx('scope', loop.closing && 'scope-out')}>
                  <h4 className="label label-green">
                    Блок цикла{loop.step > 0 && ` · шаг ${loop.step} из ${loop.total}`}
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
      </main>

      <Wires wires={wires} edgeId="panel:code" />
      <Hint info={hover} busy={busy} busyText={HINT.busy} />
    </SceneContext.Provider>
  );
}
