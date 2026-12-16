import { useEffect, useMemo, useRef, useState } from 'react';
import { anchor, useAnchors, type Anchors } from '../../kit/anchors';
import { BackButton } from '../../kit/BackButton';
import { Cell } from '../../kit/Cell';
import { cx } from '../../kit/cx';
import { cancelFlights, flyAlong, pulseAlong } from '../../kit/flight';
import { Hint } from '../../kit/Hint';
import { Icon } from '../../kit/icons';
import { Frame } from '../../kit/Frame';
import { SideSplit } from '../../kit/SideSplit';
import { nodeText, useTrace } from '../../kit/log';
import { flash, shake, sleep, vibrate } from '../../kit/motion';
import { RunStatus } from '../../kit/RunControls';
import { useRun, useRunControl } from '../../kit/run';
import { ConsolePanel, Hover, Line, Meter, N, V, tag, type ConsoleLine, type TagState, type Tags } from '../../kit/parts';
import { ResistValue } from '../../kit/ResistValue';
import { mid, roundedPath, wirePath, type Pt } from '../../kit/routes';
import { SceneContext, type Doc, type HoverInfo, type SceneApi } from '../../kit/scene';
import { useScope } from '../../kit/scope';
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

// Цвета темы: меняются вместе с ней.
const NAME_COLOR = 'var(--name)';
const ERR_COLOR = 'var(--err)';
const VALUE_COLOR = 'var(--value)';

/** Слова кода одной сущности и её ячейка в памяти: по ним рисуются связи. */
const ENTITIES: Record<string, { tokens: string[]; cell: string }> = {
  name: { tokens: ['tok:name:decl', 'tok:name:arg'], cell: 'mem:name' },
  count: { tokens: ['tok:count:decl', 'tok:count:arg'], cell: 'mem:count' },
  greet: { tokens: ['tok:greet:decl', 'tok:greet:call'], cell: 'mem:greet' },
  who: { tokens: ['tok:who:param', 'tok:who:use'], cell: 'mem:who' },
  times: { tokens: ['tok:times:param', 'tok:times:use'], cell: 'mem:times' },
  line: { tokens: ['tok:line:decl', 'tok:line:use'], cell: 'mem:line' },
};

// Подсказки по наведению — как Quick Documentation в WebStorm.
const PICK = 'Нажми: выделить';
const STOP = 'Нажми: остановить';
const GREET_SIG = 'function greet(who: string, times: number): string';
const HINT = {
  constant: {
    code: 'const name: string',
    text: 'Константа: значение записывается один раз. Записать другое — ошибка TypeError.',
    act: 'Нажми или потяни «Аня»: попробовать изменить',
  },
  constValue: { code: `"${NAME}": string`, text: 'Значение константы name.', act: 'Потяни: константа сопротивляется' },
  let: { code: 'let count: number', text: 'Переменная: значение можно заменить другим.', act: 'Нажми: присвоить новое' },
  letValue: {
    code: 'count: number',
    text: 'Значение count. Меняешь его — меняется и вывод greet.',
    act: 'Тяни влево-вправо: меняй число. Нажми: следующее',
  },
  functionKw: {
    code: 'function',
    text: 'Объявление функции. Объявленная так функция есть в памяти ещё до того, как выполнится её строка.',
  },
  greetDecl: {
    code: GREET_SIG,
    text: 'Объявление функции greet с двумя параметрами. Код внутри выполнится при вызове.',
    act: 'Нажми: вызвать',
  },
  greetCall: {
    code: 'greet(name, count)',
    text: 'Вызов greet: создаётся область вызова, who и times получают значения name и count.',
    act: 'Нажми: вызвать',
  },
  who: { code: 'who: string', text: 'Параметр greet — локальная переменная. Получает первый аргумент вызова.' },
  times: { code: 'times: number', text: 'Параметр greet — локальная переменная. Получает второй аргумент вызова.' },
  line: { code: 'const line: string', text: 'Локальная константа внутри greet.' },
  constKwLocal: { code: 'const', text: 'Объявляет константу line. Она живёт только внутри вызова greet.' },
  returnKw: { code: 'return', text: 'Завершает функцию и отдаёт значение туда, где её вызвали.' },
  hello: { code: '"Привет, ": string', text: 'Строка' },
  bang: { code: '"!": string', text: 'Строка из одного символа' },
  repeat: { code: 'String.prototype.repeat(count: number): string', text: 'Возвращает строку, повторённую count раз.' },
  readName: { code: 'name: string', text: 'Здесь name читается. Читать константу можно.', act: 'Нажми: прочитать' },
  readCount: { code: 'count: number', text: 'Здесь читается count.', act: 'Нажми: прочитать' },
  console: { code: 'console: Console', text: 'Встроенный объект браузера для вывода в консоль.', act: 'Нажми: выполнить строку ещё раз' },
  log: {
    code: 'console.log(...data: any[]): void',
    text: 'Печатает в консоль то, что вернула greet.',
    act: 'Нажми: выполнить строку ещё раз',
  },
  assign: { text: 'Присваивание: значение справа записывается в переменную слева' },
  semicolon: { text: 'Конец инструкции' },
  params: { text: 'Параметры функции' },
  body: { text: 'Тело функции: выполняется при вызове' },
  bodyEnd: { text: 'Конец тела функции greet' },
  plus: { text: 'Сложение строк: склеивает их в одну' },
  dot: { text: 'Обращение к методу строки' },
  callArgs: { text: 'Аргументы вызова' },
  memGlobal: {
    text:
      'Глобальная область: переменные, объявленные вне функций и блоков. Создаются при запуске скрипта и живут, ' +
      'пока открыта страница. В DevTools const и let отсюда видны в разделе Script.',
  },
  memName: {
    code: 'const name: string',
    text: 'Константа в памяти. Замок — это const: другое значение сюда не записать.',
    act: 'Нажми: попробовать изменить',
  },
  memCount: { code: 'let count: number', text: 'Переменная в памяти.', act: 'Нажми: присвоить count новое значение' },
  memGreet: {
    code: GREET_SIG,
    text: 'Функция в памяти. Функция — тоже значение (объект): переменная greet держит ссылку на него.',
    act: 'Нажми: вызвать',
  },
  callHeading: {
    text: 'Область вызова greet(): создаётся при каждом вызове и исчезает, когда функция закончила. Здесь живут параметры и локальные переменные.',
  },
  scoped: { text: 'Живёт, только пока идёт вызов greet.', act: PICK },
  stackHeading: {
    text: 'Стек вызовов: какие функции выполняются сейчас. Сверху — та, что работает; закончила — её снимают со стека.',
  },
  stackFn: { code: 'greet(who, times)', text: 'Сейчас выполняется greet: её вызвали из глобального кода.' },
  stackGlobal: { text: 'Глобальный код — нижняя запись стека: с него начинается выполнение скрипта.' },
  calls: { text: 'Сколько раз вызвана greet' },
  writes: { text: 'Сколько раз в count записали новое значение' },
  errors: { text: 'Сколько раз код упал с ошибкой — например, при попытке изменить константу' },
  busy: 'Код выполняется. Остановить: нажми на greet',
};

interface Frame {
  who?: string;
  times?: number;
  line?: string;
  closing?: boolean;
}

interface Stats {
  calls: number;
  writes: number;
  errors: number;
}

/** Что сейчас выполняется: вызов greet (его можно остановить) или короткое действие. */
type Task = 'call' | 'other';

const CANCEL = Symbol('cancel');
const ZERO: Stats = { calls: 0, writes: 0, errors: 0 };

const resultTag = (text: string) =>
  tag(
    <>
      → <V>"{text}"</V>
    </>,
  );

// ---------- пути полётов: только по свободным местам ----------

/** Свободные места панели кода: правый край (правее всех строк) и середины пустых строк 3 и 8. */
function lanes(at: Anchors) {
  const panel = at.rectOf('panel:code');
  const l3 = at.rectOf('line:3');
  const l8 = at.rectOf('line:8');
  if (!panel || !l3 || !l8) return null;
  return { x: panel.right - 48, band3: l3.top + l3.height / 2, band8: l8.top + l8.height / 2 };
}

/** Из строки 9 в строку 4: вверх в пустую строку 8, вправо к краю, вверх до пустой строки 3, влево, вниз. */
function routeUp(at: Anchors, fromId: string, toId: string): Pt[] | null {
  const a = at.rectOf(fromId);
  const b = at.rectOf(toId);
  const l = lanes(at);
  if (!a || !b || !l) return null;
  const [ax, ay] = mid(a);
  const [bx, by] = mid(b);
  return [[ax, ay], [ax, l.band8], [l.x, l.band8], [l.x, l.band3], [bx, l.band3], [bx, by]];
}

/** Из конца строки 6 на место вызова в строке 9: вправо к краю, вниз до пустой строки 8, влево, вниз. */
function routeDown(at: Anchors, fromId: string, toId: string): Pt[] | null {
  const a = at.rectOf(fromId);
  const b = at.rectOf(toId);
  const l = lanes(at);
  if (!a || !b || !l) return null;
  const [ax, ay] = mid(a);
  const [bx, by] = mid(b);
  return [[ax, ay], [l.x, ay], [l.x, l.band8], [bx, l.band8], [bx, by]];
}

/** Из строки 9 в консоль: вправо к краю, вниз до строки с курсором, влево туда, где встанет текст. */
function routeToConsole(at: Anchors, fromId: string, text: string): Pt[] | null {
  const a = at.rectOf(fromId);
  const c = at.rectOf('console:end');
  const l = lanes(at);
  if (!a || !c || !l) return null;
  const [ax, ay] = mid(a);
  const cy = c.top + c.height / 2;
  return [[ax, ay], [l.x, ay], [l.x, cy], [c.left + 34 + text.length * 4.8, cy]];
}

const initialLines = (): ConsoleLine[] => [{ id: 1, text: greet(NAME, START_COUNT), kind: 'out' }];
const initialTags = (): Tags => ({ 9: resultTag(greet(NAME, START_COUNT)) });

export function VariablesScene() {
  const at = useAnchors();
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

  // Сцену убрали посреди выполнения: шаги и полёты останавливаются.
  useEffect(
    () => () => {
      gen.current += 1;
      cancelFlights(scopeId);
    },
    [],
  );

  // Предмет ушёл от зрителя посреди выполнения: остановить (координаты считаются только у предмета перед зрителем).
  const { id: scopeId, active: inFront } = useScope();
  useEffect(() => {
    if (!inFront && taskRef.current) stopCall();
    // stopCall пересоздаётся на каждой отрисовке; важна только смена inFront.
  }, [inFront]);

  // Журнал: как менялись значения сцены.
  useTrace('variables', {
    busy,
    calling,
    active,
    lit: [...lit],
    selected,
    tags: Object.fromEntries(Object.entries(tags).flatMap(([n, t]) => (t ? [[n, nodeText(t.node)]] : []))),
    memory: {
      'global.name': NAME,
      'global.count': memCount,
      'call.greet': frame,
    },
    code: { count },
    console: lines.map((l) => (l.kind === 'sep' ? '---' : l.text)),
    stats,
    wiresOn,
  });

  // ---------- мелкие помощники ----------

  const alive = (g: number) => {
    if (g !== gen.current) throw CANCEL;
  };
  const wait = async (ms: number, g: number) => {
    await sleep(ms, scopeId);
    alive(g);
  };
  /** Копия значения едет по точкам пути. */
  const flyRoute = async (points: Pt[] | null, text: string, g: number, duration = 750) => {
    if (points) await flyAlong({ scope: scopeId, d: roundedPath(points), text, duration });
    alive(g);
  };
  /** Огонёк по проводу между словом кода и ячейкой; reverse — из памяти к слову. */
  const pulse = async (tokenId: string, cellId: string, g: number, reverse = false) => {
    const a = at.rectOf(tokenId);
    const b = at.rectOf(cellId);
    const edge = at.rectOf('panel:code');
    if (a && b && edge) await pulseAlong({ scope: scopeId, d: wirePath(a, b, edge).d, reverse });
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
    shake(at.getAnchor('line:1'));
    vibrate(at.getAnchor('mem:name'), 2.4, 420);
    flash(at.getAnchor('tok:const:1'), ERR_COLOR, 700);
    flash(at.getAnchor('mem:name:lock'), ERR_COLOR, 700);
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
      flash(at.getAnchor(tokenId), VALUE_COLOR, 500);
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
    await flyRoute(routeUp(at, 'tok:name:arg', 'tok:who:param'), `"${who}"`, g);
    setFrame({ who });
    sfx.pop();
    sfx.whoosh();
    await flyRoute(routeUp(at, 'tok:count:arg', 'tok:times:param'), String(times), g);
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
    await flyRoute(routeDown(at, 'tag:6', 'tok:greet:call'), `"${result}"`, g);
    setFrame({ who, times, line, closing: true });
    setTags((ts) => ({ ...ts, 4: undefined, 5: undefined, 6: undefined, 9: resultTag(result) }));
    sfx.pop();
    await wait(420, g);
    setFrame(null);

    // console.log печатает.
    await flyRoute(routeToConsole(at, 'tag:9', result), result, g, 650);
    print(result);
    sfx.done();
    await wait(250, g);
    setActive(null);
    setLit(new Set());
  };

  /** Остановить выполнение: всё, что успело появиться внутри вызова, исчезает; память догоняет код. */
  const stopCall = () => {
    gen.current += 1;
    cancelFlights(scopeId);
    finishTask();
    setMemCount(countRef.current);
    setFrame(null);
    setActive(null);
    setLit(new Set());
    setTags((ts) => ({ ...ts, 4: undefined, 5: undefined, 6: undefined }));
    sfx.stop();
  };

  // Кнопки «Пауза» и «Стоп» над окном примера.
  useRunControl(scopeId, busy, stopCall);
  const { paused } = useRun(scopeId);

  /** Клик по имени функции: запускает вызов, а во время вызова — останавливает. */
  const toggleGreet = () => {
    if (taskRef.current === 'call') stopCall();
    else run('call', callSequence);
  };

  const rerunClick = () => run('other', (g) => rerunLast(g, countRef.current));

  const reset = () => {
    gen.current += 1;
    cancelFlights(scopeId);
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
      for (const t of e.tokens) list.push({ from: t, to: e.cell, color: NAME_COLOR });
    }
    return list;
    // frame: ячейки вызова появляются и исчезают — связи надо пересчитать.
  }, [hover, selected, wiresOn, frame]);

  const api = useMemo<SceneApi>(() => ({ busy, hover: setHover }), [busy]);

  // Пока идёт вызов, нажатие на greet его остановит.
  const stopping = (doc: Doc): Doc => (calling ? { ...doc, act: STOP } : doc);
  // Параметры и line есть в памяти только во время вызова.
  const local = (doc: Doc): Doc => ({ ...doc, act: frame ? PICK : `${PICK}. В памяти появится только во время вызова` });

  return (
    <SceneContext.Provider value={api}>
      <Frame onEmptyClick={() => setSelected(null)}>
        <div className="toolbar">
          <div className="toolbar-left">
            <BackButton />
            <span className="label">Нажимай на слова кода и на ячейки памяти · значения можно тянуть</span>
          </div>
          <div className="toolbar-right">
            <RunStatus busy={busy} paused={paused} />
            <button data-id="btn:reset" className="chip icon-btn" title="Сброс" onClick={reset}>
              <Icon name="reset" />
            </button>
            <button
              data-id="btn:wires"
              className={cx('chip icon-btn', wiresOn && 'chip-on')}
              title="Связи"
              onClick={() => setWiresOn((w) => !w)}
            >
              <Icon name="wires" />
            </button>
          </div>
        </div>

        <div className="stage">
          <div className="left">
            <SideSplit />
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
                <Tok kind="punc" hint={HINT.assign}>
                  {' '}={' '}
                </Tok>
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
                <Tok kind="punc" hint={HINT.semicolon}>
                  ;
                </Tok>
              </Line>

              <Line n={2} active={active === 2} note={tags[2]}>
                <Tok kind="kw" entity="count" hint={HINT.let} onActivate={nextCount}>
                  let
                </Tok>{' '}
                <Tok kind="name" id="tok:count:decl" entity="count" hint={HINT.let} onActivate={nextCount}>
                  count
                </Tok>
                <Tok kind="punc" hint={HINT.assign}>
                  {' '}={' '}
                </Tok>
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
                <Tok kind="punc" hint={HINT.semicolon}>
                  ;
                </Tok>
              </Line>

              <Line n={3} active={false} />

              <Line n={4} active={active === 4} note={tags[4]}>
                <Tok kind="kw" hint={HINT.functionKw}>
                  function
                </Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:greet:decl"
                  entity="greet"
                  hint={stopping(HINT.greetDecl)}
                  lit={L('tok:greet:decl')}
                  live
                  className={cx(calling && 'tok-running')}
                  onActivate={toggleGreet}
                >
                  greet
                </Tok>
                <Tok kind="punc" hint={HINT.params}>
                  (
                </Tok>
                <Tok
                  kind="name"
                  id="tok:who:param"
                  entity="who"
                  hint={local(HINT.who)}
                  lit={L('tok:who:param')}
                  selected={S('who')}
                  live
                  onActivate={() => select('who')}
                >
                  who
                </Tok>
                <Tok kind="punc" hint={HINT.params}>
                  ,{' '}
                </Tok>
                <Tok
                  kind="name"
                  id="tok:times:param"
                  entity="times"
                  hint={local(HINT.times)}
                  lit={L('tok:times:param')}
                  selected={S('times')}
                  live
                  onActivate={() => select('times')}
                >
                  times
                </Tok>
                <Tok kind="punc" hint={HINT.body}>
                  ) {'{'}
                </Tok>
              </Line>

              <Line n={5} active={active === 5} note={tags[5]}>
                {'  '}
                <Tok kind="kw" hint={HINT.constKwLocal}>
                  const
                </Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:line:decl"
                  entity="line"
                  hint={local(HINT.line)}
                  lit={L('tok:line:decl')}
                  selected={S('line')}
                  live
                  onActivate={() => select('line')}
                >
                  line
                </Tok>
                <Tok kind="punc" hint={HINT.assign}>
                  {' '}={' '}
                </Tok>
                <Tok kind="val" hint={HINT.hello}>
                  "Привет, "
                </Tok>
                <Tok kind="punc" hint={HINT.plus}>
                  {' '}+{' '}
                </Tok>
                <Tok
                  kind="name"
                  id="tok:who:use"
                  entity="who"
                  hint={local(HINT.who)}
                  lit={L('tok:who:use')}
                  selected={S('who')}
                  live
                  onActivate={() => select('who')}
                >
                  who
                </Tok>
                <Tok kind="punc" hint={HINT.semicolon}>
                  ;
                </Tok>
              </Line>

              <Line n={6} active={active === 6} note={tags[6]}>
                {'  '}
                <Tok kind="kw" hint={HINT.returnKw}>
                  return
                </Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:line:use"
                  entity="line"
                  hint={local(HINT.line)}
                  lit={L('tok:line:use')}
                  selected={S('line')}
                  live
                  onActivate={() => select('line')}
                >
                  line
                </Tok>
                <Tok kind="punc" hint={HINT.plus}>
                  {' '}+{' '}
                </Tok>
                <Tok kind="val" hint={HINT.bang}>
                  "!"
                </Tok>
                <Tok kind="punc" hint={HINT.dot}>
                  .
                </Tok>
                <Tok kind="builtin" hint={HINT.repeat}>
                  repeat
                </Tok>
                <Tok kind="punc" hint={HINT.callArgs}>
                  (
                </Tok>
                <Tok
                  kind="name"
                  id="tok:times:use"
                  entity="times"
                  hint={local(HINT.times)}
                  lit={L('tok:times:use')}
                  selected={S('times')}
                  live
                  onActivate={() => select('times')}
                >
                  times
                </Tok>
                <Tok kind="punc" hint={HINT.callArgs}>
                  );
                </Tok>
              </Line>

              <Line n={7} active={false}>
                <Tok kind="punc" hint={HINT.bodyEnd}>
                  {'}'}
                </Tok>
              </Line>

              <Line n={8} active={false} />

              <Line n={9} active={active === 9} note={tags[9]}>
                <Tok kind="builtin" hint={HINT.console} onActivate={rerunClick}>
                  console
                </Tok>
                <Tok kind="punc" hint={HINT.dot}>
                  .
                </Tok>
                <Tok kind="builtin" hint={HINT.log} onActivate={rerunClick}>
                  log
                </Tok>
                <Tok kind="punc" hint={HINT.callArgs}>
                  (
                </Tok>
                <Tok
                  kind="name"
                  id="tok:greet:call"
                  entity="greet"
                  hint={stopping(HINT.greetCall)}
                  lit={L('tok:greet:call')}
                  live
                  className={cx(calling && 'tok-running')}
                  onActivate={toggleGreet}
                >
                  greet
                </Tok>
                <Tok kind="punc" hint={HINT.callArgs}>
                  (
                </Tok>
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
                <Tok kind="punc" hint={HINT.callArgs}>
                  ,{' '}
                </Tok>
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
                <Tok kind="punc" hint={HINT.callArgs}>
                  ));
                </Tok>
              </Line>
            </div>

            <ConsolePanel lines={lines} boxRef={consoleRef} />
          </div>

          <aside className="side">
            <div className="meters">
              <Meter label="Вызовы" value={stats.calls} doc={HINT.calls} />
              <Meter label="Записи" value={stats.writes} doc={HINT.writes} />
              <Meter label="Ошибки" value={stats.errors} danger doc={HINT.errors} />
            </div>

            <section className="mem">
              <Hover as="h3" className="label" doc={HINT.memGlobal}>
                Память · глобальная область
              </Hover>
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
                hint={stopping(HINT.memGreet)}
                live
                onActivate={toggleGreet}
              />

              {frame && (
                <div className={cx('scope', frame.closing && 'scope-out')}>
                  <Hover as="h4" className="label label-green" doc={HINT.callHeading}>
                    Вызов greet()
                  </Hover>
                  <Cell
                    id="mem:who"
                    entity="who"
                    name="who"
                    value={frame.who === undefined ? undefined : `"${frame.who}"`}
                    hint={{ ...HINT.who, ...HINT.scoped }}
                    selected={S('who')}
                    live
                    onActivate={() => select('who')}
                  />
                  <Cell
                    id="mem:times"
                    entity="times"
                    name="times"
                    value={frame.times === undefined ? undefined : String(frame.times)}
                    hint={{ ...HINT.times, ...HINT.scoped }}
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
                    hint={{ ...HINT.line, ...HINT.scoped }}
                    selected={S('line')}
                    live
                    onActivate={() => select('line')}
                  />
                </div>
              )}
            </section>

            <section className="stack">
              <Hover as="h3" className="label" doc={HINT.stackHeading}>
                Стек вызовов
              </Hover>
              {frame && !frame.closing && (
                <Hover as="div" className="stack-row stack-top" doc={HINT.stackFn}>
                  greet(who, times)
                </Hover>
              )}
              {busy ? (
                <Hover as="div" className="stack-row" doc={HINT.stackGlobal}>
                  глобальный код
                </Hover>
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
