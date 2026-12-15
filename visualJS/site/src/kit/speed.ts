// Скорость движений сцены: паузы между шагами, полёты значений, огоньки по проводам.
// Уровень: 0 — обычная, каждый шаг «+» ускоряет в √2 раз, «−» замедляет:
// +2 — вдвое быстрее, −2 — вдвое медленнее. Хранится в localStorage.
import { log } from './log';

const STORAGE_KEY = 'jsplaybook.speedLevel';
export const LEVEL_MIN = -6;
export const LEVEL_MAX = 6;

const valid = (v: number) => Number.isInteger(v) && v >= LEVEL_MIN && v <= LEVEL_MAX;

function load(): number {
  const v = Number(localStorage.getItem(STORAGE_KEY) ?? 0);
  return valid(v) ? v : 0;
}

let level = load();

export const getLevel = (): number => level;

/** Во сколько раз быстрее обычного. */
export const getSpeed = (): number => 2 ** (level / 2);

/** Длительность с учётом скорости. */
export const scaled = (ms: number): number => ms / getSpeed();

/** Уровень так, как он стоит в поле: +2, 0, −2. */
export const levelText = (v: number): string => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');

/** Разобрать ввод («2», «+2», «-2», «−2»). Не целое или вне границ — null. */
export function parseLevel(text: string): number | null {
  const v = Number(text.trim().replace('−', '-'));
  return text.trim() !== '' && valid(v) ? v : null;
}

const listeners = new Set<(ratio: number) => void>();

/** Подписка на смену скорости: ratio — во сколько раз стало быстрее. Уже идущие движения пересчитываются сразу. */
export function onSpeedChange(fn: (ratio: number) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setLevel(v: number): void {
  const before = getSpeed();
  level = Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(v)));
  localStorage.setItem(STORAGE_KEY, String(level));
  log('speed', { level, factor: Math.round(getSpeed() * 100) / 100 });
  const ratio = getSpeed() / before;
  if (ratio !== 1) listeners.forEach((l) => l(ratio));
}
