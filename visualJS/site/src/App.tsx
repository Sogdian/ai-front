import { useRef, useState } from 'react';
import { cx } from './kit/cx';
import { Icon } from './kit/icons';
import { shake } from './kit/motion';
import { setSoundEnabled } from './kit/sfx';
import { SettingField } from './kit/SettingField';
import { getTheme, setTheme, THEMES, type ThemeId } from './kit/theme';
import { getLevel, LEVEL_MAX, LEVEL_MIN, levelText, parseLevel, setLevel } from './kit/speed';
import {
  getCodeSize,
  getLineHeight,
  LH_MAX,
  LH_MIN,
  LH_STEP,
  lineHeightText,
  parseLineHeight,
  parseSize,
  setCodeSize,
  setLineHeight,
  SIZE_MAX,
  SIZE_MIN,
  sizeText,
} from './kit/textSize';
import { World } from './world/World';

const SPEED_TITLE =
  '0 — обычная скорость. «+» ускоряет, «−» замедляет: +2 — вдвое быстрее, −2 — вдвое медленнее ' +
  `(от ${levelText(LEVEL_MIN)} до ${levelText(LEVEL_MAX)}). Можно ввести число`;
const SIZE_TITLE = `Размер шрифта кода и консоли, px (от ${SIZE_MIN} до ${SIZE_MAX}). Можно ввести число`;
const LH_TITLE =
  `Высота строки кода — во сколько раз выше шрифта (от ${lineHeightText(LH_MIN)} до ${lineHeightText(LH_MAX)}). ` +
  'Можно ввести число';

export function App() {
  const [sound, setSound] = useState(true);
  const [level, setLevelState] = useState(getLevel);
  const [levelInput, setLevelInput] = useState(() => levelText(getLevel()));
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [codeSize, setCodeSizeState] = useState(getCodeSize);
  const [lineHeight, setLineHeightState] = useState(getLineHeight);
  const [theme, setThemeState] = useState<ThemeId>(getTheme);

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
        <SettingField
          id="font"
          label="Шрифт"
          title={SIZE_TITLE}
          value={codeSize}
          min={SIZE_MIN}
          max={SIZE_MAX}
          step={1}
          text={sizeText}
          parse={parseSize}
          onApply={(v) => {
            setCodeSize(v);
            setCodeSizeState(getCodeSize());
          }}
        />
        <SettingField
          id="line"
          label="Строка"
          title={LH_TITLE}
          value={lineHeight}
          min={LH_MIN}
          max={LH_MAX}
          step={LH_STEP}
          text={lineHeightText}
          parse={parseLineHeight}
          onApply={(v) => {
            setLineHeight(v);
            setLineHeightState(getLineHeight());
          }}
        />
        <div className="speed" title={SPEED_TITLE}>
          Скорость
          <button
            data-id="btn:slower"
            className="chip icon-btn"
            title="Медленнее"
            disabled={level <= LEVEL_MIN}
            onClick={() => applyLevel(level - 1)}
          >
            <Icon name="minus" />
          </button>
          <input
            ref={inputRef}
            data-id="input:speed"
            className="speed-input"
            inputMode="numeric"
            value={levelInput}
            onChange={(e) => {
              setLevelInput(e.target.value);
              // Число подходит — скорость меняется сразу, без Enter.
              const v = parseLevel(e.target.value);
              if (v !== null) {
                setLevel(v);
                setLevelState(getLevel());
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitLevel();
              if (e.key === 'Escape') setLevelInput(levelText(level));
            }}
            // Ушёл из поля без Enter — показать уровень, который действует.
            onBlur={() => setLevelInput(levelText(level))}
          />
          <button
            data-id="btn:faster"
            className="chip icon-btn"
            title="Быстрее"
            disabled={level >= LEVEL_MAX}
            onClick={() => applyLevel(level + 1)}
          >
            <Icon name="plus" />
          </button>
        </div>
        <label className="speed" title="Тема оформления: цвета кода, памяти и холста">
          Тема
          <select
            data-id="input:theme"
            className="theme-select"
            value={theme}
            onChange={(e) => {
              const next = THEMES.find((t) => t.id === e.target.value)?.id;
              if (!next) return;
              setTheme(next);
              setThemeState(next);
            }}
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <button
          data-id="btn:sound"
          className={cx('chip icon-btn', sound && 'chip-on')}
          title={sound ? 'Звук включён' : 'Звук выключен'}
          onClick={toggleSound}
        >
          <Icon name="sound" />
        </button>
      </header>
      <World />
    </div>
  );
}
