import { useRef, useState } from 'react';
import { cx } from './kit/cx';
import { shake } from './kit/motion';
import { setSoundEnabled } from './kit/sfx';
import { getLevel, LEVEL_MAX, LEVEL_MIN, levelText, parseLevel, setLevel } from './kit/speed';
import { World } from './world/World';

const SPEED_TITLE =
  '0 — обычная скорость. «+» ускоряет, «−» замедляет: +2 — вдвое быстрее, −2 — вдвое медленнее ' +
  `(от ${levelText(LEVEL_MIN)} до ${levelText(LEVEL_MAX)}). Можно ввести число и нажать Enter`;

export function App() {
  const [sound, setSound] = useState(true);
  const [level, setLevelState] = useState(getLevel);
  const [levelInput, setLevelInput] = useState(() => levelText(getLevel()));
  const inputRef = useRef<HTMLInputElement | null>(null);

  const applyLevel = (v: number) => {
    setLevel(v);
    setLevelState(getLevel());
    setLevelInput(levelText(getLevel()));
  };

  /** Enter: применить уровень из поля. Не целое или вне границ — поле дрожит, остаётся прежний. */
  const submitLevel = () => {
    const v = parseLevel(levelInput);
    if (v === null) {
      shake(inputRef.current ?? undefined, 5, 360);
      setLevelInput(levelText(level));
      return;
    }
    applyLevel(v);
    inputRef.current?.blur();
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundEnabled(next);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">JS PLAYBOOK</div>
        <div className="topbar-fill" />
        <div className="speed" title={SPEED_TITLE}>
          Скорость
          <button
            data-id="btn:slower"
            className="chip speed-btn"
            disabled={level <= LEVEL_MIN}
            onClick={() => applyLevel(level - 1)}
          >
            −
          </button>
          <input
            ref={inputRef}
            data-id="input:speed"
            className="speed-input"
            inputMode="numeric"
            value={levelInput}
            onChange={(e) => setLevelInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitLevel();
              if (e.key === 'Escape') setLevelInput(levelText(level));
            }}
            // Ушёл из поля без Enter — показать уровень, который действует.
            onBlur={() => setLevelInput(levelText(level))}
          />
          <button
            data-id="btn:faster"
            className="chip speed-btn"
            disabled={level >= LEVEL_MAX}
            onClick={() => applyLevel(level + 1)}
          >
            +
          </button>
        </div>
        <button data-id="btn:sound" className={cx('chip', sound && 'chip-on')} onClick={toggleSound}>
          Звук
        </button>
      </header>
      <World />
    </div>
  );
}
