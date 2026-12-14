import type { ReactNode, RefObject } from 'react';
import { anchor } from './anchors';
import { cx } from './cx';
import { LineContext } from './lineContext';

// Общие части сцены: строка кода с подписью, счётчик, консоль.

/** Подпись справа от строки: значение, которое строка только что получила. */
export interface TagState {
  node: ReactNode;
  key: number;
  /** Цвет рамки: value — значение (оранжевая), name — имя (синяя), note — пояснение (зелёная). */
  tone: 'value' | 'name' | 'note';
}

export type Tags = Partial<Record<number, TagState>>;

let tagKey = 0;
export const tag = (node: ReactNode, tone: TagState['tone'] = 'value'): TagState => ({ node, key: ++tagKey, tone });

/** Имя в подписи: синее. */
export const N = ({ children }: { children: ReactNode }) => <span className="t-name">{children}</span>;
/** Значение в подписи: оранжевое. */
export const V = ({ children }: { children: ReactNode }) => <span className="t-val-plain">{children}</span>;

export function Line({ n, active, note, children }: { n: number; active: boolean; note?: TagState; children?: ReactNode }) {
  // Код показывается весь, без прокрутки: выполняемую строку искать не надо.
  return (
    <div ref={anchor(`line:${n}`)} className={cx('line', active && 'line-on')}>
      <span className="ln">{n}</span>
      <span ref={anchor(`src:${n}`)} className="src">
        <LineContext.Provider value={n}>{children}</LineContext.Provider>
      </span>
      {note && (
        <span key={note.key} ref={anchor(`tag:${n}`)} className={cx('tag', note.tone !== 'value' && `tag-${note.tone}`)}>
          {note.node}
        </span>
      )}
    </div>
  );
}

export function Meter({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className={cx('meter', danger && value > 0 && 'meter-danger')}>
      <span className="label">{label}</span>
      <span key={value} className="meter-num">
        {value}
      </span>
    </div>
  );
}

export interface ConsoleLine {
  id: number;
  text: string;
  /** sep — черта между запусками. */
  kind: 'out' | 'err' | 'sep';
  live?: boolean;
}

/** Консоль под кодом; у строки с курсором якорь `console:end` — туда прилетает вывод. */
export function ConsolePanel({ lines, boxRef }: { lines: ConsoleLine[]; boxRef: RefObject<HTMLDivElement | null> }) {
  return (
    <div className="console" ref={boxRef}>
      <h3 className="label">Консоль</h3>
      {lines.map((l) =>
        l.kind === 'sep' ? (
          <div key={l.id} className="cl cl-sep" />
        ) : (
          <div key={l.id} className={cx('cl', `cl-${l.kind}`, l.live && 'cl-live')}>
            <span className="pfx">{l.kind === 'err' ? '✕' : '›'}</span>
            <span key={l.text}>{l.text}</span>
          </div>
        ),
      )}
      <div className="cl cl-caret" ref={anchor('console:end')}>
        <span className="pfx">›</span>
        <span className="caret" />
      </div>
    </div>
  );
}
