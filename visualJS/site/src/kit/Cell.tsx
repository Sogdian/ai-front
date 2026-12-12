import { anchor } from './anchors';
import { cx } from './cx';
import { hoverHandlers, useScene } from './scene';

interface CellProps {
  /** Имя ячейки для анимаций; у места под значение — `${id}:val`, у замка — `${id}:lock`. */
  id: string;
  name: string;
  value?: string;
  entity?: string;
  hint?: string;
  kind?: 'var' | 'const' | 'fn';
  /** name — в ячейке лежит имя (например, имя свойства в key): значение синее, а не оранжевое. */
  tone?: 'name';
  /** Номер строки слева от имени (порядок свойств объекта). */
  index?: number;
  /** Подсветка «сейчас работает». */
  active?: boolean;
  /** Выделено кликом. */
  selected?: boolean;
  /** Нажимается и во время выполнения. */
  live?: boolean;
  onActivate?: () => void;
}

/** Ячейка памяти: имя слева, значение справа. Без значения — пунктирная рамка. */
export function Cell(props: CellProps) {
  const { id, name, value, entity, hint, kind = 'var', tone, index, active, selected, live, onActivate } = props;
  const scene = useScene();
  const clickable = Boolean(onActivate);
  const blocked = scene.busy && !live;
  const hasValue = value !== undefined;

  return (
    <div
      ref={anchor(id)}
      className={cx(
        'cell',
        `cell-${kind}`,
        !hasValue && 'cell-empty',
        active && 'cell-active',
        selected && 'cell-sel',
        clickable && 'cell-click',
        clickable && blocked && 'tok-wait',
      )}
      onClick={clickable && !blocked ? onActivate : undefined}
      {...hoverHandlers(scene, hint, entity, live)}
    >
      {index !== undefined && <span className="cell-ix">{index}</span>}
      <span key={name} className="cell-name">
        {name}
      </span>
      {kind === 'const' && <Lock id={`${id}:lock`} />}
      <span ref={anchor(`${id}:val`)} className="cell-slot">
        {hasValue ? (
          <span key={value} className={cx('cell-val', kind === 'fn' && 'val-fn', tone === 'name' && 'val-name')}>
            {value}
          </span>
        ) : (
          <span className="cell-none">нет значения</span>
        )}
      </span>
    </div>
  );
}

function Lock({ id }: { id: string }) {
  return (
    <span ref={anchor(id)} className="cell-lock" title="только чтение">
      <svg viewBox="0 0 12 14" width="12" height="14" aria-hidden>
        <rect x="1" y="6" width="10" height="7.3" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M3.3 6V4.2a2.7 2.7 0 0 1 5.4 0V6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </span>
  );
}
