// Журнал: куда кликнули и как менялись значения сцены. При `npm run dev` записи уходят на сервер
// и ложатся в файл `logs/<начало сеанса>.jsonl` (один файл на одну загрузку страницы).
// По журналу можно повторить клики: window.__replay(записи) или window.__replayLatest().
import { isValidElement, useEffect, useRef, type ReactNode } from 'react';

export interface LogRecord {
  /** Миллисекунды от загрузки страницы. */
  t: number;
  type: string;
  [field: string]: unknown;
}

declare global {
  interface Window {
    __jsLog: LogRecord[];
    __replay: (records: LogRecord[], speed?: number) => Promise<number>;
    __replayLatest: (speed?: number) => Promise<number>;
  }
}

const SESSION = new Date().toISOString().replace(/[:.]/g, '-');
const t0 = performance.now();
let queue: LogRecord[] = [];
let timer = 0;

window.__jsLog = [];

function flush() {
  timer = 0;
  if (queue.length === 0) return;
  const body = JSON.stringify({ session: SESSION, records: queue });
  queue = [];
  void fetch('/__log', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(
    () => undefined,
  );
}

export function log(type: string, data: Record<string, unknown> = {}): void {
  const rec: LogRecord = { t: Math.round(performance.now() - t0), type, ...data };
  window.__jsLog.push(rec);
  if (!import.meta.env.DEV) return;
  queue.push(rec);
  if (!timer) timer = window.setTimeout(flush, 250);
}

/** Текст подписи или слова кода без разметки. */
export function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join('');
  if (isValidElement(node)) return nodeText((node.props as { children?: ReactNode }).children);
  return '';
}

/** Чем был клик без data-id: тег и классы, чтобы понять, что это пустое место. */
function describe(target: EventTarget | null): string {
  if (!(target instanceof Element)) return String(target);
  const cls = typeof target.className === 'string' ? target.className.trim().split(/\s+/).join('.') : '';
  return cls ? `${target.tagName.toLowerCase()}.${cls}` : target.tagName.toLowerCase();
}

/** Записывать каждый клик: data-id ближайшего элемента или описание пустого места. Вызвать один раз. */
export function installClickLog(): void {
  log('session', { session: SESSION, viewport: [window.innerWidth, window.innerHeight] });
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest('[data-id]') : null;
      const id = el?.getAttribute('data-id') ?? null;
      // Предмет мира: одинаковые data-id есть у каждого предмета.
      const scope = el?.closest('[data-scope]')?.getAttribute('data-scope') ?? undefined;
      log('click', id ? { id, scope } : { id: null, target: describe(e.target), x: e.clientX, y: e.clientY });
    },
    true,
  );
  window.addEventListener('beforeunload', flush);
  window.__replay = replay;
  window.__replayLatest = async (speed = 1) => {
    const res = await fetch('/__log/latest');
    const records = (await res.json()) as LogRecord[];
    return replay(records, speed);
  };
}

/**
 * Изменения значений сцены: при каждой отрисовке сравнивает снимок с прошлым
 * и пишет в журнал только поменявшиеся поля (на первой отрисовке — все).
 */
export function useTrace(scope: string, snapshot: Record<string, unknown>): void {
  const prev = useRef<Record<string, string>>({});
  useEffect(() => {
    for (const [key, value] of Object.entries(snapshot)) {
      const json = JSON.stringify(value) ?? 'undefined';
      if (prev.current[key] === json) continue;
      prev.current[key] = json;
      log('state', { scope, key, value });
    }
  });
}

/** Записи, которые повторяются не кликом (шаги по залу, раскрытие предмета): тип → как повторить. */
const replayers = new Map<string, (rec: LogRecord) => void>();

/** Научить повтор записи своего типа. Возвращает отмену. */
export function registerReplay(type: string, run: (rec: LogRecord) => void): () => void {
  replayers.set(type, run);
  return () => {
    if (replayers.get(type) === run) replayers.delete(type);
  };
}

/** Повторить клики (и записи из registerReplay) с теми же паузами (speed > 1 — быстрее). Возвращает число шагов. */
async function replay(records: LogRecord[], speed = 1): Promise<number> {
  const steps = records.filter((r) => r.type === 'click' || replayers.has(r.type));
  log('replay', { steps: steps.length, speed });
  let last = steps[0]?.t ?? 0;
  for (const rec of steps) {
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, (rec.t - last) / speed)));
    last = rec.t;
    if (rec.type !== 'click') {
      replayers.get(rec.type)?.(rec);
      continue;
    }
    const id = typeof rec.id === 'string' ? rec.id : null;
    const scope = typeof rec.scope === 'string' ? `[data-scope="${CSS.escape(rec.scope)}"] ` : '';
    const el = id ? document.querySelector(`${scope}[data-id="${CSS.escape(id)}"]`) : document.body;
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }
  return steps.length;
}
