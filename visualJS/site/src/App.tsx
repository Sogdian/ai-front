import { useEffect, useRef, useState } from 'react';
import { cx } from './kit/cx';
import { log } from './kit/log';
import { shake } from './kit/motion';
import { getSpeed, parseSpeed, setSpeed, SPEED_MAX, SPEED_MIN } from './kit/speed';
import { setSoundEnabled } from './kit/sfx';
import { topics } from './topics';

export function App() {
  const [topicId, setTopicId] = useState(topics[0].id);
  const [sound, setSound] = useState(true);
  const [speedText, setSpeedText] = useState(() => String(getSpeed()));
  const speedRef = useRef<HTMLInputElement | null>(null);
  const topic = topics.find((t) => t.id === topicId) ?? topics[0];
  const Scene = topic.Scene;

  const loggedTopic = useRef<string | null>(null);
  useEffect(() => {
    if (loggedTopic.current === topicId) return;
    loggedTopic.current = topicId;
    log('topic', { id: topicId });
  }, [topicId]);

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
        <nav className="tabs">
          {topics.map((t) => (
            <button
              key={t.id}
              data-id={`tab:${t.id}`}
              className={cx('tab', t.id === topicId && 'tab-on')}
              disabled={!t.Scene}
              title={t.Scene ? undefined : 'Скоро'}
              onClick={() => setTopicId(t.id)}
            >
              {t.title}
            </button>
          ))}
        </nav>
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
      {Scene && <Scene key={topic.id} />}
    </div>
  );
}
