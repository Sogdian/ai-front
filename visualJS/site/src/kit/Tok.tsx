import type { ReactNode } from 'react';
import { anchor } from './anchors';
import { cx } from './cx';
import { hoverHandlers, useScene } from './scene';

export type TokKind = 'kw' | 'name' | 'val' | 'punc' | 'builtin';

interface TokProps {
  kind: TokKind;
  /** Имя для анимаций: откуда и куда летят значения. */
  id?: string;
  /** Сущность, к которой относится слово: по ней рисуются связи с памятью. */
  entity?: string;
  hint?: string;
  lit?: boolean;
  className?: string;
  onActivate?: () => void;
  children: ReactNode;
}

/** Слово кода. С onActivate по нему можно кликнуть. */
export function Tok({ kind, id, entity, hint, lit, className, onActivate, children }: TokProps) {
  const scene = useScene();
  const clickable = Boolean(onActivate);

  return (
    <span
      ref={id ? anchor(id) : undefined}
      className={cx(
        'tok',
        `t-${kind}`,
        clickable && 'tok-click',
        clickable && scene.busy && 'tok-wait',
        lit && 'tok-lit',
        className,
      )}
      onClick={clickable && !scene.busy ? onActivate : undefined}
      {...hoverHandlers(scene, hint, entity)}
    >
      {children}
    </span>
  );
}
