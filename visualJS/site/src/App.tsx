import { useEffect, useRef, useState } from 'react';
import { cx } from './kit/cx';
import { log } from './kit/log';
import { setSoundEnabled } from './kit/sfx';
import { topics } from './topics';

export function App() {
  const [topicId, setTopicId] = useState(topics[0].id);
  const [sound, setSound] = useState(true);
  const topic = topics.find((t) => t.id === topicId) ?? topics[0];
  const Scene = topic.Scene;

  const loggedTopic = useRef<string | null>(null);
  useEffect(() => {
    if (loggedTopic.current === topicId) return;
    loggedTopic.current = topicId;
    log('topic', { id: topicId });
  }, [topicId]);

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
        <button data-id="btn:sound" className={cx('chip', sound && 'chip-on')} onClick={toggleSound}>
          Звук
        </button>
      </header>
      {Scene && <Scene key={topic.id} />}
    </div>
  );
}
