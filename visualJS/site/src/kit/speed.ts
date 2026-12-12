// Скорость движений сцены: паузы между шагами, полёты значений, огоньки по проводам.
// 1 — обычная, 2 — вдвое быстрее, 0.5 — вдвое медленнее. Хранится в localStorage.
import { log } from './log';

const STORAGE_KEY = 'jsplaybook.speed';
export const SPEED_MIN = 0.1;
export const SPEED_MAX = 10;

function load(): number {
  const v = Number(localStorage.getItem(STORAGE_KEY));
  return Number.isFinite(v) && v >= SPEED_MIN && v <= SPEED_MAX ? v : 1;
}

let speed = load();

export const getSpeed = (): number => speed;

/** Длительность с учётом скорости. */
export const scaled = (ms: number): number => ms / speed;

/** Разобрать ввод («0,5», «2», «1.5»). Вне границ или не число — null. */
export function parseSpeed(text: string): number | null {
  const v = Number(text.trim().replace(',', '.'));
  if (!Number.isFinite(v) || v < SPEED_MIN || v > SPEED_MAX) return null;
  return v;
}

export function setSpeed(v: number): void {
  speed = v;
  localStorage.setItem(STORAGE_KEY, String(v));
  log('speed', { value: v });
}
