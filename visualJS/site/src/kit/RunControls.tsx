import { cx } from './cx';
import { setPaused, stopRun, useRun } from './run';

/** Значки над окном примера: пауза (и продолжение) и остановка. Пока ничего не выполняется — неактивны. */
export function RunControls({ scope }: { scope: string }) {
  const { busy, paused } = useRun(scope);
  return (
    <div className="run-controls">
      <button
        data-id="run:pause"
        className={cx('chip icon-btn', paused && 'chip-on')}
        disabled={!busy}
        title={paused ? 'Продолжить' : 'Пауза'}
        onClick={() => setPaused(scope, !paused)}
      >
        {paused ? '▶' : '❚❚'}
      </button>
      <button data-id="run:stop" className="chip icon-btn" disabled={!busy} title="Стоп" onClick={() => stopRun(scope)}>
        ■
      </button>
    </div>
  );
}

const STATUS = ['Готово', 'Выполняется', 'Пауза'] as const;

/** Состояние в панели окна. Все слова лежат друг на друге, видно одно: ширина окна не прыгает. */
export function RunStatus({ busy, paused }: { busy: boolean; paused: boolean }) {
  const current = paused ? 'Пауза' : busy ? 'Выполняется' : 'Готово';
  return (
    <span className={cx('status', busy && 'status-busy', paused && 'status-paused')}>
      {STATUS.map((s) => (
        <span key={s} className={cx('status-word', s !== current && 'status-hidden')}>
          {s}
        </span>
      ))}
    </span>
  );
}
