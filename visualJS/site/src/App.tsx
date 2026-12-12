import { useEffect, useRef, useState } from 'react';
import { cx } from './kit/cx';
import { registerReplay } from './kit/log';
import { shake } from './kit/motion';
import { getSpeed, parseSpeed, setSpeed, SPEED_MAX, SPEED_MIN } from './kit/speed';
import { setSoundEnabled } from './kit/sfx';
import { Hall, type HallApi } from './space/Hall';
import { Overlay } from './space/Overlay';

export function App() {
  const [sound, setSound] = useState(true);
  const [speedText, setSpeedText] = useState(() => String(getSpeed()));
  const speedRef = useRef<HTMLInputElement | null>(null);
  /** Какой предмет раскрыт на весь экран. */
  const [openId, setOpenId] = useState<string | null>(null);
  const hallApi = useRef<HallApi | null>(null);
  const closeOverlay = useRef<(() => void) | null>(null);

  // Повтор по журналу: раскрыть предмет, свернуть по Esc.
  useEffect(
    () =>
      registerReplay('exhibit', (rec) => {
        if (rec.action === 'open' && typeof rec.id === 'string') hallApi.current?.open(rec.id);
        if (rec.action === 'close') closeOverlay.current?.();
      }),
    [],
  );

  /** Enter: применить скорость. Не число или вне границ — поле дрожит, остаётся прежнее значение. */
  const applySpeed = () => {
    const v = parseSpeed(speedText);
    if (v === null) {
      shake(speedRef.current ?? undefined, 5, 360);
      setSpeedText(String(getSpeed()));
      return;
    }
    setSpeed(v);
    setSpeedText(String(v));
    speedRef.current?.blur();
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
        <label className="speed" title={`Скорость движений: 1 — обычная, 2 — вдвое быстрее, 0.5 — вдвое медленнее (от ${SPEED_MIN} до ${SPEED_MAX}). Enter — применить`}>
          Скорость
          <input
            ref={speedRef}
            data-id="input:speed"
            className="speed-input"
            inputMode="decimal"
            value={speedText}
            onChange={(e) => setSpeedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applySpeed();
              if (e.key === 'Escape') setSpeedText(String(getSpeed()));
            }}
            // Ушёл из поля без Enter — показать скорость, которая действует.
            onBlur={() => setSpeedText(String(getSpeed()))}
          />
          ×
        </label>
        <button data-id="btn:sound" className={cx('chip', sound && 'chip-on')} onClick={toggleSound}>
          Звук
        </button>
      </header>
      <Hall apiRef={hallApi} onOpened={setOpenId} />
      {openId && (
        <Overlay
          key={openId}
          id={openId}
          hallApi={hallApi}
          closeRef={closeOverlay}
          onClosed={() => {
            setOpenId(null);
            hallApi.current?.close();
          }}
        />
      )}
    </div>
  );
}
