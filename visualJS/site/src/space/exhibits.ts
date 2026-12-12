import type { ComponentType } from 'react';
import { ShowKeys, ShowOrder, ShowValues } from '../topics/forIn/examples';
import { VariablesScene } from '../topics/variables/VariablesScene';

// Что лежит в зале. Координаты в метрах: x — вправо, z — к зрителю (вход у z ≈ 8).

/** Раздел учебника: площадка на полу и табличка с названием за ней. */
export interface Zone {
  id: string;
  title: string;
  x: number;
  z: number;
  w: number;
  d: number;
}

/** Предмет на подставке: клик — подойти, бутон раскрывается, пример открывается на весь экран. */
export interface Exhibit {
  id: string;
  zone: string;
  /** fn — пример-функция, над ним её объявление; topic — тема целиком (ещё не переделана в функцию). */
  kind: 'fn' | 'topic';
  label: string;
  x: number;
  z: number;
  Scene: ComponentType;
}

/** Табличка у пола перед группой предметов одной темы. */
export interface FloorLabel {
  text: string;
  x: number;
  z: number;
}

export const zones: Zone[] = [
  { id: 'first-steps', title: 'Основы JavaScript', x: -5.5, z: -2, w: 4.6, d: 5 },
  { id: 'object-basics', title: 'Объекты: основы', x: 4.6, z: -2, w: 9.2, d: 5 },
];

export const exhibits: Exhibit[] = [
  { id: 'variables', zone: 'first-steps', kind: 'topic', label: 'Переменные и функции', x: -5.5, z: -1.6, Scene: VariablesScene },
  { id: 'for-in-keys', zone: 'object-basics', kind: 'fn', label: 'showKeys', x: 1.9, z: -1.3, Scene: ShowKeys },
  { id: 'for-in-values', zone: 'object-basics', kind: 'fn', label: 'showValues', x: 4.6, z: -2, Scene: ShowValues },
  { id: 'for-in-order', zone: 'object-basics', kind: 'fn', label: 'showOrder', x: 7.3, z: -1.3, Scene: ShowOrder },
];

export const floorLabels: FloorLabel[] = [{ text: 'Цикл for..in', x: 4.6, z: 0.1 }];
