import { cx } from './cx';
import { setPaused, stopRun, useRun } from './run';

/** Кнопки над окном примера: пауза (и продолжение) и остановка выполнения. Пока ничего не выполняется — неактивны. */
export function RunControls({ scope }: { scope: string }) {
  const { busy, paused } = useRun(scope);
  return (
    <div className="run-controls">
      <button
        data-id="run:pause"
        className={cx('chip', paused && 'chip-on')}
        disabled={!busy}
        title={paused ? 'Продолжить с того же места' : 'Остановить движение на месте'}
        onClick={() => setPaused(scope, !paused)}
      >
        {paused ? '▶ Продолжить' : '❚❚ Пауза'}
      </button>
      <button
        data-id="run:stop"
        className="chip"
        disabled={!busy}
        title="Прервать выполнение"
        onClick={() => stopRun(scope)}
      >
        ■ Стоп
      </button>
    </div>
  );
}
