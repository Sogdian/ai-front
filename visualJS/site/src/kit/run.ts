// Выполнение примера: идёт ли оно, стоит ли на паузе и как его остановить.
// Кнопки «Пауза» и «Стоп» стоят над окном примера (в мире), а выполнение живёт в сцене —
// они встречаются здесь, по id предмета.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { log } from './log';
import { onSpeedChange } from './speed';

interface RunState {
  busy: boolean;
  paused: boolean;
}

const IDLE: RunState = { busy: false, paused: false };
const states = new Map<string, RunState>();
const stoppers = new Map<string, () => void>();
const listeners = new Set<() => void>();

/** Анимации предмета (полёты, огоньки): на паузе замирают, после — продолжают с того же места. */
const animations = new Map<Animation, string>();

const notify = () => listeners.forEach((l) => l());

// Скорость сменили посреди полёта — полёт сразу идёт с новой скоростью.
onSpeedChange((ratio) => {
  for (const a of animations.keys()) a.updatePlaybackRate(a.playbackRate * ratio);
});

function patch(scope: string, next: Partial<RunState>): void {
  const prev = states.get(scope) ?? IDLE;
  const state = { ...prev, ...next };
  if (state.busy === prev.busy && state.paused === prev.paused) return;
  states.set(scope, state);
  if (state.paused !== prev.paused) {
    for (const [a, owner] of animations) {
      if (owner !== scope) continue;
      if (state.paused) a.pause();
      else a.play();
    }
  }
  notify();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const isPaused = (scope: string): boolean => states.get(scope)?.paused ?? false;

/** Состояние выполнения предмета для отрисовки. */
export const useRun = (scope: string): RunState => useSyncExternalStore(subscribe, () => states.get(scope) ?? IDLE);

/** Взять анимацию предмета под паузу. Новая анимация на паузе сразу замирает. */
export function track(animation: Animation, scope: string): void {
  animations.set(animation, scope);
  if (isPaused(scope)) animation.pause();
  const drop = () => animations.delete(animation);
  animation.finished.then(drop, drop);
}

export function setPaused(scope: string, paused: boolean): void {
  if (paused && !states.get(scope)?.busy) return;
  log('pause', { scope, paused });
  patch(scope, { paused });
}

/** Остановить выполнение предмета (как повторный клик по имени функции или по for). */
export function stopRun(scope: string): void {
  log('stop', { scope });
  stoppers.get(scope)?.();
}

/** Сцена сообщает, идёт ли выполнение, и как его остановить. Выполнение кончилось — пауза снимается. */
export function useRunControl(scope: string, busy: boolean, stop: () => void): void {
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => {
    stoppers.set(scope, () => stopRef.current());
    return () => {
      stoppers.delete(scope);
      states.delete(scope);
      notify();
    };
  }, [scope]);
  useEffect(() => {
    patch(scope, busy ? { busy } : { busy, paused: false });
  }, [scope, busy]);
}

/** Пауза между шагами. На паузе время стоит: остаток досчитывается после «Продолжить». ms — уже с учётом скорости. */
export function pausableSleep(scope: string, ms: number): Promise<void> {
  return new Promise((resolve) => {
    let left = ms;
    let started = 0;
    let timer = 0;
    let wasPaused = isPaused(scope);
    const done = () => {
      listeners.delete(onChange);
      offSpeed();
      resolve();
    };
    const start = () => {
      started = performance.now();
      timer = window.setTimeout(done, left);
    };
    const onChange = () => {
      const now = isPaused(scope);
      if (now === wasPaused) return;
      wasPaused = now;
      if (now) {
        window.clearTimeout(timer);
        left = Math.max(0, left - (performance.now() - started));
      } else {
        start();
      }
    };
    // Скорость сменили посреди паузы между шагами — остаток пересчитывается.
    const offSpeed = onSpeedChange((ratio) => {
      if (wasPaused) {
        left /= ratio;
        return;
      }
      window.clearTimeout(timer);
      left = Math.max(0, left - (performance.now() - started)) / ratio;
      start();
    });
    listeners.add(onChange);
    if (!wasPaused) start();
  });
}
