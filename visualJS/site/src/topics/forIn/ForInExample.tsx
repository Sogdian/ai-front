import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { anchor, useAnchors, type Anchors } from '../../kit/anchors';
import { centerOf, createArm, type Arm } from '../../kit/arm';
import { BackButton } from '../../kit/BackButton';
import { Cell } from '../../kit/Cell';
import { cx } from '../../kit/cx';
import { cancelFlights, flyAlong, pulseAlong, type Tone } from '../../kit/flight';
import { Frame } from '../../kit/Frame';
import { Hint } from '../../kit/Hint';
import { Icon } from '../../kit/icons';
import { nodeText, useTrace } from '../../kit/log';
import { flash, sleep } from '../../kit/motion';
import { RunStatus } from '../../kit/RunControls';
import { useRun, useRunControl } from '../../kit/run';
import { ConsolePanel, Hover, Line, N, V, tag, type ConsoleLine, type TagState, type Tags } from '../../kit/parts';
import { roundedPath, wirePath, type Pt } from '../../kit/routes';
import { SceneContext, type Doc, type HoverInfo, type SceneApi } from '../../kit/scene';
import { GLOBAL_DOC, HEAP_DOC, LocalStoragePanel, outerDoc, RAM_DOC, STACK_DOC } from '../../kit/memory';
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

/** Тип значения, как его показал бы WebStorm. */
const typeOf = (value: string) => (value.startsWith('"') ? 'string' : 'number');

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

// Цвета темы: меняются вместе с ней.
const NAME_COLOR = 'var(--name)';
const MISS_COLOR = 'var(--dim)';
const VALUE_COLOR = 'var(--value)';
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
/** Области в цепочке поиска имени: блок for, вызов функции, глобальная. */
type ScopeKey = 'block' | 'call' | 'global';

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
  // Поиск имени по цепочке областей: где уже искали и нашли ли.
  const [lookup, setLookup] = useState<Partial<Record<ScopeKey, boolean>> | null>(null);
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

  // Подсказки по наведению — как Quick Documentation в WebStorm.
  const propName = (p: ForInProp) => (p.quoted ? `"${p.name}"` : p.name);
  const shape = `{ ${props.map((p) => `${propName(p)}: ${typeOf(p.value)}`).join('; ')} }`;
  const PICK = 'Нажми: выделить';
  const STOP = 'Нажми: остановить';
  const HINT = {
    constKw: {
      code: 'const',
      text: 'Объявляет переменную, в которую нельзя записать другое значение. Если в ней объект, его свойства менять можно.',
    },
    obj: {
      code: `const ${obj}: ${shape}`,
      text: `Переменная ${obj} из глобальной области. В ней не сам объект, а ссылка на него: объект движок хранит отдельно, в куче.`,
      act: PICK,
    },
    objLiteral: {
      code: `${obj} = { … }`,
      text:
        'Литерал объекта. Когда строка выполняется, движок создаёт в куче новый объект, записывает в него свойства ' +
        'сверху вниз и кладёт в переменную ссылку на этот объект.',
    },
    prop: (p: ForInProp): Doc => ({
      code: `(property) ${propName(p)}: ${typeOf(p.value)}`,
      text: p.quoted
        ? `Имя свойства — строка "${p.name}". Имена, похожие на целые числа, for..in выдаёт первыми, по возрастанию.`
        : 'Имя свойства (ключ). Ключ — всегда строка: по нему движок находит значение.',
      act: PICK,
    }),
    value: (p: ForInProp): Doc => ({
      code: `${p.value}: ${typeOf(p.value)}`,
      text: 'Значение свойства. Хранится в объекте вместе со своим именем.',
      act: PICK,
    }),
    colon: { text: 'Отделяет имя свойства от значения' },
    comma: { text: 'Разделяет свойства объекта' },
    objEnd: { text: 'Конец литерала объекта' },
    fn: {
      code: `const ${fn}: () => void`,
      text: 'Стрелочная функция без параметров. Объявление только кладёт функцию в память; код внутри выполнится при вызове.',
      act: `Нажми: вызвать ${fn}()`,
    },
    arrow: { code: '() => { … }', text: 'Стрелочная функция: в ( ) — параметры (здесь их нет), в { } — тело.' },
    fnEnd: { text: `Конец тела функции ${fn}` },
    loop: {
      code: `for (let key in ${obj}) { … }`,
      text:
        'Цикл for..in. Берёт список имён свойств объекта и на каждом шаге кладёт следующее имя в key. ' +
        'Сначала имена-числа по возрастанию, потом остальные — в порядке добавления.',
      act: 'Нажми: запустить только цикл',
    },
    loopHead: { text: 'Заголовок цикла: какую переменную заводить и чьи свойства перебирать' },
    loopBody: { text: 'Начало тела цикла: выполняется на каждом шаге' },
    loopEnd: { text: 'Конец тела цикла: дальше следующий шаг или выход из цикла' },
    let: {
      code: 'let key: string',
      text: 'На каждом шаге создаётся новая переменная key в области блока for. Снаружи цикла её нет.',
    },
    in: { code: `key in ${obj}`, text: `in: чьи свойства перебирать — объекта ${obj}.` },
    key: {
      code: 'let key: string',
      text: printValue
        ? `Имя свойства на текущем шаге — строка. Значение по этому имени читает ${obj}[key].`
        : 'Имя свойства на текущем шаге — строка. Значение свойства в key не попадает и здесь не читается.',
      act: PICK,
    },
    read: {
      code: `${obj}[key]`,
      text: `Чтение свойства по имени из key: движок находит в объекте свойство с этим именем и берёт значение. Номеров у свойств нет — только имена.`,
    },
    console: { code: 'console: Console', text: 'Встроенный объект браузера для вывода в консоль.' },
    log: {
      code: 'console.log(...data: any[]): void',
      text: 'Печатает значения в консоль через пробел. Строки печатаются без кавычек.',
    },
    logArgs: { text: 'Аргументы вызова console.log' },
    memObj: {
      code: `const ${obj}: ${shape}`,
      text:
        `Переменная ${obj} в глобальной области. В ней ссылка на объект @1, сам объект — в куче. ` +
        'Замок — это const: другую ссылку сюда не записать, а свойства объекта менять можно.',
      act: PICK,
    },
    objHeading: {
      code: `@1 ${shape}`,
      text:
        `Объект в куче. Его создал литерал { … }, когда выполнилась строка const ${obj} = { … }. ` +
        `В переменной ${obj} лежит ссылка на него — @1.`,
    },
    memProp: (name: string, value: string): Doc => ({
      code: `${name}: ${value}`,
      text: printValue
        ? `Свойство объекта. Подсвечено, когда его имя лежит в key; ${obj}[key] читает его значение.`
        : 'Свойство объекта. Подсвечено, когда его имя лежит в key. Значение при этом не читается.',
      act: PICK,
    }),
    memFn: {
      code: `const ${fn}: () => void`,
      text: `Переменная ${fn}. Функция — тоже объект: он лежит в куче (@2), а здесь ссылка на него.`,
      act: `Нажми: вызвать ${fn}()`,
    },
    fnHeap: {
      code: '@2 () => { … }',
      text:
        'Объект функции в куче: в нём код функции и ссылка на область, где функцию написали (глобальную). ' +
        'При вызове эта область станет внешней для вызова — неважно, откуда функцию вызвали.',
    },
    callHeading: {
      text:
        `Запись вызова ${fn}() на стеке: создаётся при каждом вызове и снимается, когда функция закончила. ` +
        'В ней область вызова — параметры и локальные переменные функции (у этой их нет) — и блоки внутри неё. ' +
        'В DevTools — раздел Local.',
    },
    blockHeading: {
      text:
        'Область блока for: здесь живёт key. Лежит в записи стека, потому что после цикла key никому не нужна. ' +
        'С let каждый шаг цикла получает свою новую область. В DevTools — раздел Block.',
    },
    memKey: { code: 'let key: string', text: 'key получает имена свойств по очереди.', act: PICK },
    stackFn: { code: `${fn}()`, text: `Сейчас выполняется ${fn}: её вызвали из глобального кода.` },
    stackGlobal: {
      text:
        'Глобальный код — нижняя запись стека: с него начинается выполнение скрипта. ' +
        'Его переменные (house, showKeys) лежат не здесь, а в куче — в объекте «Глобальная область».',
    },
    busy: `Выполняется. Остановить: нажми на ${fn} или for`,
  };
  const stopping = (doc: Doc): Doc => ({ ...doc, act: STOP });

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
  /** Огонёк между двумя рамками в колонке памяти: дугой по левому краю. */
  const hop = async (fromId: string, toId: string, g: number, duration: number) => {
    const a = at.rectOf(fromId);
    const b = at.rectOf(toId);
    if (a && b) {
      const [x0, y0, x1, y1] = [a.left, a.top + 12, b.left, b.top + 12];
      const bend = Math.min(x0, x1) - 26;
      const d = `M ${x0} ${y0} C ${bend} ${y0}, ${bend} ${y1}, ${x1} ${y1}`;
      await pulseAlong({ scope: scopeId, d, tone: 'name', duration });
    }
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

    // Строка for читает переменную объекта: движок ищет имя сначала в своей области, потом во внешних — пока не найдёт.
    // Нашёл в глобальной — там ссылка @1, по ней он идёт к объекту в куче и берёт список его ключей.
    const chain: ScopeKey[] = taskRef.current === 'call' ? ['block', 'call', 'global'] : ['block', 'global'];
    setLookup({});
    await pulse('tok:obj:loop', 'scope:block', g, 500);
    for (let i = 0; i < chain.length; i += 1) {
      const here = chain[i];
      if (i > 0) await hop(`scope:${chain[i - 1]}`, `scope:${here}`, g, 480);
      const found = here === 'global';
      setLookup((l) => ({ ...l, [here]: found }));
      flash(at.getAnchor(`scope:${here}`), found ? NAME_COLOR : MISS_COLOR, 450);
      sfx.tick();
      await wait(found ? 300 : 450, g);
    }
    flash(at.getAnchor('mem:obj'), NAME_COLOR, 450);
    await hop('mem:obj', 'heap:1', g, 480);
    flash(at.getAnchor('heap:1'), NAME_COLOR, 500);
    sfx.pop();
    await wait(700, g);
    setLookup(null);

    // Рука у key: берёт имя свойства из объекта, кладёт в key и вставляет в key внутри console.log.
    const pt = (id: string, dx = 0) => () => {
      const r = at.rectOf(id);
      return r ? { x: dx ? r.left + dx : centerOf(r).x, y: centerOf(r).y } : null;
    };
    const arm: Arm = createArm(scopeId, () => {
      const r = at.rectOf('tok:key:decl');
      return r ? { x: r.left + r.width / 2, y: r.top } : null;
    });
    const reach = async (to: () => { x: number; y: number } | null, ms: number) => {
      await arm.reach(to, ms);
      alive(g);
    };

    try {
      for (let i = 0; i < order.length; i += 1) {
        const key = order[i];
        const value = byName[key].value;
        // Первый шаг подробно, следующие быстрее: механизм уже виден.
        const t = (ms: number) => Math.round(ms * (i === 0 ? 1 : 0.75));

        // Строка for: рука берёт следующее имя свойства (копию: в объекте оно остаётся) и кладёт в key.
        // Прежнее имя остаётся в key, пока не принесут новое.
        setActive(L_FOR);
        setCurrent(key);
        setTag(L_FOR, undefined);
        setTag(L_LOG, undefined);
        setLoop((l) => ({ step: i + 1, total: order.length, key: l?.key }));
        setLit(new Set(['tok:key:decl']));
        sfx.whoosh();
        await reach(pt(`mem:prop:${key}`, 22), t(650));
        flash(at.getAnchor(`mem:prop:${key}`), NAME_COLOR, 400);
        arm.hold(`"${key}"`);
        sfx.tick();
        await reach(pt('tok:key:decl'), t(650));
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
        await pulse('tok:key:decl', 'mem:key', g, t(400));
        setLoop({ step: i + 1, total: order.length, key });
        await wait(t(200), g);

        // Строка console.log: рука вставляет имя в key; со значением — ещё и obj[key] достаёт свойство.
        setActive(L_LOG);
        setLit(new Set(['tok:key:log']));
        sfx.step();
        await reach(pt('tok:key:log'), t(500));
        arm.release();
        flash(at.getAnchor('tok:key:log'), NAME_COLOR, 500);
        void arm.home(t(450));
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
    } finally {
      arm.remove();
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
    setLookup(null);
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
    setLookup(null);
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
    setLookup(null);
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

  // Внешняя для блока for: вызов функции, а если цикл запущен сам по себе — глобальная.
  const blockOuter = task === 'call' ? `вызов ${fn}()` : 'глобальная';
  const blockScope: ReactNode = loop && (
    <div className={cx('scope', loop.closing && 'scope-out')} ref={anchor('scope:block')}>
      <Hover as="h4" className="label label-green" doc={HINT.blockHeading}>
        Область блока for{loop.step > 0 && ` · шаг ${loop.step} из ${loop.total}`}
        <Found name={obj} found={lookup?.block} />
      </Hover>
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
      <Outer to={blockOuter} />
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
            <div className="code" ref={anchor('panel:code')}>
              <Line n={L_OBJ} active={false}>
                <Tok kind="kw" hint={HINT.constKw}>
                  const
                </Tok>{' '}
                {objTok('tok:obj:decl')}
                <Tok kind="punc" hint={HINT.objLiteral}>
                  {' '}
                  = {'{'}
                </Tok>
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
                      hint={HINT.prop(p)}
                      selected={S(entity)}
                      live
                      onActivate={() => select(entity)}
                    >
                      {p.quoted ? `"${p.name}"` : p.name}
                    </Tok>
                    <Tok kind="punc" hint={HINT.colon}>
                      :{' '}
                    </Tok>
                    <Tok
                      kind="val"
                      id={`tok:pval:${p.name}`}
                      entity={entity}
                      hint={HINT.value(p)}
                      selected={S(entity)}
                      live
                      onActivate={() => select(entity)}
                    >
                      {p.value}
                    </Tok>
                    <Tok kind="punc" hint={HINT.comma}>
                      ,
                    </Tok>
                  </Line>
                );
              })}

              <Line n={L_OBJ_END} active={false}>
                <Tok kind="punc" hint={HINT.objEnd}>
                  {'};'}
                </Tok>
              </Line>

              <Line n={L_BLANK} active={false} />

              <Line n={L_FN} active={active === L_FN} note={tags[L_FN]}>
                <Tok kind="kw" hint={HINT.constKw}>
                  const
                </Tok>{' '}
                <Tok
                  kind="name"
                  id="tok:fn:decl"
                  entity={fn}
                  hint={task === 'call' ? stopping(HINT.fn) : HINT.fn}
                  lit={L('tok:fn:decl')}
                  live
                  className={cx(task === 'call' && 'tok-running')}
                  onActivate={() => toggle('call')}
                >
                  {fn}
                </Tok>
                <Tok kind="punc" hint={HINT.arrow}>
                  {' '}
                  = () =&gt; {'{'}
                </Tok>
              </Line>

              <Line n={L_FOR} active={active === L_FOR} note={tags[L_FOR]}>
                {'  '}
                <Tok
                  kind="kw"
                  id="tok:for"
                  hint={busy ? stopping(HINT.loop) : HINT.loop}
                  lit={L('tok:for')}
                  live
                  className={cx(task !== null && 'tok-running')}
                  onActivate={() => toggle('loop')}
                >
                  for
                </Tok>
                <Tok kind="punc" hint={HINT.loopHead}>
                  {' '}(
                </Tok>
                <Tok kind="kw" hint={HINT.let}>
                  let
                </Tok>{' '}
                {keyTok('tok:key:decl')}{' '}
                <Tok kind="kw" hint={HINT.in}>
                  in
                </Tok>{' '}
                {objTok('tok:obj:loop')}
                <Tok kind="punc" hint={HINT.loopBody}>
                  ) {'{'}
                </Tok>
              </Line>

              <Line n={L_LOG} active={active === L_LOG} note={tags[L_LOG]}>
                {'    '}
                <Tok kind="builtin" hint={HINT.console}>
                  console
                </Tok>
                <Tok kind="punc">.</Tok>
                <Tok kind="builtin" hint={HINT.log}>
                  log
                </Tok>
                <Tok kind="punc" hint={HINT.logArgs}>
                  (
                </Tok>
                {keyTok('tok:key:log')}
                {printValue && (
                  <>
                    <Tok kind="punc" hint={HINT.logArgs}>
                      ,{' '}
                    </Tok>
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
                <Tok kind="punc" hint={HINT.logArgs}>
                  );
                </Tok>
              </Line>

              <Line n={L_FOR_END} active={false}>
                {'  '}
                <Tok kind="punc" hint={HINT.loopEnd}>
                  {'}'}
                </Tok>
              </Line>

              <Line n={L_FN_END} active={active === L_FN_END}>
                <Tok kind="punc" hint={HINT.fnEnd}>
                  {'};'}
                </Tok>
              </Line>
            </div>

            <ConsolePanel lines={lines} boxRef={consoleRef} />
          </div>

          <aside className="side">
            <section className="place">
              <Hover as="h3" className="label place-title" doc={RAM_DOC}>
                <span className="ico">⚡</span> Оперативная память вкладки
              </Hover>

              <section className="stack region region-stack">
                <Hover as="h4" className="label region-title" doc={STACK_DOC}>
                  <span className="ico">📚</span> Стек вызовов
                  <span className="region-sub">записи вызовов</span>
                </Hover>
                {task === 'call' && (
                  <div className="stack-frame stack-top" ref={anchor('scope:call')}>
                    <Hover as="div" className="stack-head" doc={HINT.callHeading}>
                      {fn}()
                      <Found name={obj} found={lookup?.call} />
                    </Hover>
                    {blockScope}
                    <Outer to="глобальная (в куче)" />
                  </div>
                )}
                {busy ? (
                  <div className={cx('stack-frame', task !== 'call' && 'stack-top')}>
                    <Hover as="div" className="stack-head" doc={HINT.stackGlobal}>
                      глобальный код
                    </Hover>
                    {task !== 'call' && blockScope}
                  </div>
                ) : (
                  <div className="stack-empty">пусто: код не выполняется</div>
                )}
              </section>

              <section className="mem region region-heap">
              <Hover as="h4" className="label region-title" doc={HEAP_DOC}>
                <span className="ico">🗃️</span> Куча
                <span className="region-sub">всё внутри — объекты</span>
              </Hover>
              <div className="scope scope-global" ref={anchor('scope:global')}>
                <Hover as="h4" className="label" doc={GLOBAL_DOC}>
                  <span className="ico">🌐</span> Глобальная область
                  <Found name={obj} found={lookup?.global} />
                </Hover>
                <Cell
                  id="mem:obj"
                  entity={obj}
                  name={obj}
                  kind="const"
                  value="🔗 @1"
                  hint={HINT.memObj}
                  selected={S(obj)}
                  live
                  onActivate={() => select(obj)}
                />
                <Cell
                  id="mem:fn"
                  entity={fn}
                  name={fn}
                  kind="const"
                  value="🔗 @2"
                  active={task === 'call' && !loop?.closing}
                  hint={task === 'call' ? stopping(HINT.memFn) : HINT.memFn}
                  live
                  onActivate={() => toggle('call')}
                />
                <Outer to={null} />
              </div>
              <div className="obj" ref={anchor('heap:1')}>
                <Hover as="h4" className="label heap-head" doc={HINT.objHeading}>
                  <span className="ico">📦</span> <span className="heap-id">@1</span> Object · на него ссылается {obj}
                </Hover>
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
                      hint={HINT.memProp(name, byName[name].value)}
                      live
                      onActivate={() => select(entity)}
                    />
                  );
                })}
                {note && <p className="scope-note">{note}</p>}
              </div>
              <div className="obj heap-fn">
                <Hover as="h4" className="label heap-head" doc={HINT.fnHeap}>
                  <span className="ico">⚙️</span> <span className="heap-id">@2</span> Function · на неё ссылается {fn}
                </Hover>
                <code className="heap-code">() =&gt; {'{ … }'}</code>
                <Hover as="p" className="scope-note" doc={HINT.fnHeap}>
                  запомнила область, где написана: глобальная
                </Hover>
              </div>
              </section>
            </section>

            <LocalStoragePanel />
          </aside>
        </div>
      </Frame>

      <Wires wires={wires} edgeId="panel:code" />
      <Hint info={hover} busy={busy} busyText={HINT.busy} />
    </SceneContext.Provider>
  );
}

/** Подпись под областью: куда движок пойдёт искать имя, если не найдёт здесь. */
function Outer({ to }: { to: string | null }) {
  return (
    <Hover as="p" className="scope-outer" doc={outerDoc(to)}>
      {to ? `↑ внешняя: ${to}` : 'внешней нет'}
    </Hover>
  );
}

/** Метка у области во время поиска имени: здесь искали, нашли или нет. */
function Found({ name, found }: { name: string; found: boolean | undefined }) {
  if (found === undefined) return null;
  return (
    <span className={cx('found', found ? 'found-yes' : 'found-no')}>
      {name}? {found ? 'есть' : 'нет'}
    </span>
  );
}
