import { useContext, type ReactNode } from 'react';
import { anchor } from './anchors';
import { cx } from './cx';
import { LineContext } from './lineContext';
import { nodeText } from './log';
import { hoverHandlers, useScene, type HintContent } from './scene';

export type TokKind = 'kw' | 'name' | 'val' | 'punc' | 'builtin';

interface TokProps {
  kind: TokKind;
  /** Имя для анимаций: откуда и куда летят значения. */
  id?: string;
  /** Сущность, к которой относится слово: по ней рисуются связи с памятью. */
  entity?: string;
  hint?: HintContent;
  lit?: boolean;
  /** Выделено кликом. */
  selected?: boolean;
  /** Нажимается и во время выполнения (например, чтобы остановить). */
  live?: boolean;
  className?: string;
  onActivate?: () => void;
  children: ReactNode;
}

/** Слово кода. С onActivate по нему можно кликнуть. */
export function Tok({ kind, id, entity, hint, lit, selected, live, className, onActivate, children }: TokProps) {
  const scene = useScene();
  const line = useContext(LineContext);
  const clickable = Boolean(onActivate);
  // Для журнала: своё имя или «строка:слово».
  const dataId = id ?? (line === null ? undefined : `L${line}:${nodeText(children).trim()}`);
  const blocked = scene.busy && !live;

  return (
    <span
      ref={id ? anchor(id) : undefined}
      data-id={dataId}
      className={cx(
        'tok',
        `t-${kind}`,
        clickable && 'tok-click',
        clickable && blocked && 'tok-wait',
        lit && 'tok-lit',
        selected && 'tok-sel',
        className,
      )}
      onClick={clickable && !blocked ? onActivate : undefined}
      {...hoverHandlers(scene, hint, entity, live)}
    >
      {children}
    </span>
  );
}
