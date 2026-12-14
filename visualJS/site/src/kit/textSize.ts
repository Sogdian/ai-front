// Размер шрифта кода и высота строки, как в настройках IDE. Действуют на код и консоль всех примеров:
// ставятся CSS-переменными --code-size и --code-lh на <html>. Хранятся в localStorage.
import { log } from './log';

const SIZE_KEY = 'jsplaybook.codeSize';
const LH_KEY = 'jsplaybook.codeLineHeight';

/** Размер шрифта, px. По умолчанию компактный, как в IDE. */
export const SIZE_MIN = 10;
export const SIZE_MAX = 28;
export const SIZE_DEFAULT = 14;

/** Высота строки — во сколько раз выше шрифта. */
export const LH_MIN = 1;
export const LH_MAX = 3;
export const LH_STEP = 0.1;
export const LH_DEFAULT = 1.5;

const round1 = (v: number) => Math.round(v * 10) / 10;

function load(key: string, min: number, max: number, fallback: number): number {
  const raw = localStorage.getItem(key);
  const v = raw === null ? NaN : Number(raw);
  return Number.isFinite(v) && v >= min && v <= max ? v : fallback;
}

let size = load(SIZE_KEY, SIZE_MIN, SIZE_MAX, SIZE_DEFAULT);
let lineHeight = load(LH_KEY, LH_MIN, LH_MAX, LH_DEFAULT);

function apply(): void {
  const root = document.documentElement.style;
  root.setProperty('--code-size', `${size}px`);
  root.setProperty('--code-lh', String(lineHeight));
  // Слова кода сдвинулись: провода и подсказки пересчитываются по событию resize.
  window.dispatchEvent(new Event('resize'));
}
apply();

export const getCodeSize = (): number => size;
export const getLineHeight = (): number => lineHeight;

export const sizeText = (v: number): string => String(v);
export const lineHeightText = (v: number): string => v.toFixed(1).replace('.', ',');

/** Разобрать ввод размера: целое число в границах, иначе null. */
export function parseSize(text: string): number | null {
  const v = Number(text.trim());
  return text.trim() !== '' && Number.isInteger(v) && v >= SIZE_MIN && v <= SIZE_MAX ? v : null;
}

/** Разобрать ввод высоты строки («1,5» или «1.5»): число в границах, иначе null. */
export function parseLineHeight(text: string): number | null {
  const v = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(v) && v >= LH_MIN && v <= LH_MAX ? round1(v) : null;
}

export function setCodeSize(v: number): void {
  size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(v)));
  localStorage.setItem(SIZE_KEY, String(size));
  apply();
  log('codeSize', { size });
}

export function setLineHeight(v: number): void {
  lineHeight = Math.min(LH_MAX, Math.max(LH_MIN, round1(v)));
  localStorage.setItem(LH_KEY, String(lineHeight));
  apply();
  log('codeLineHeight', { lineHeight });
}
