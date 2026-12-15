import { cx } from './cx';
import { Icon } from './icons';
import { setPaused, stopRun, useRun } from './run';

/** Кнопки над окном примера: пауза (и продолжение) и остановка. Пока ничего не выполняется — неактивны. */
export function RunControls({ scope }: { scope: string }) {
  const { busy, paused } = useRun(scope);
  return (
    <div className="run-controls">
      <button
        data-id="run:pause"
        className={cx('run-btn', paused ? 'run-play' : 'run-pause')}
        disabled={!busy}
        title={paused ? 'Продолжить' : 'Пауза'}
        onClick={() => setPaused(scope, !paused)}
      >
        <Icon name={paused ? 'play' : 'pause'} size={16} />
      </button>
      <button data-id="run:stop" className="run-btn run-stop" disabled={!busy} title="Стоп" onClick={() => stopRun(scope)}>
        <Icon name="stop" size={16} />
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
