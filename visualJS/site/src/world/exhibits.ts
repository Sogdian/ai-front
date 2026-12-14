import type { ComponentType } from 'react';
import { ShowKeys, ShowOrder, ShowValues } from '../topics/forIn/examples';
import { VariablesScene } from '../topics/variables/VariablesScene';

// Что лежит в мире: разделы учебника слева направо, в разделе — темы, в теме — предметы-примеры.

/** Предмет: пример-функция. По умолчанию свёрнут, раскрывается кликом. */
export interface Exhibit {
  id: string;
  /** Первая строка кода: её видно, пока предмет свёрнут. */
  code: string;
  Scene: ComponentType;
}

export interface Topic {
  title: string;
  /** Первый — самый простой пример темы. */
  items: Exhibit[];
}

/** Раздел учебника. */
export interface Zone {
  id: string;
  title: string;
  topics: Topic[];
}

export const zones: Zone[] = [
  {
    id: 'first-steps',
    title: 'Основы JavaScript',
    topics: [
      {
        title: 'Переменные и функции',
        items: [{ id: 'variables', code: 'const name = "Аня"; …', Scene: VariablesScene }],
      },
    ],
  },
  {
    id: 'object-basics',
    title: 'Объекты: основы',
    topics: [
      {
        title: 'Цикл for..in',
        items: [
          { id: 'for-in-keys', code: 'const showKeys = () => { … }', Scene: ShowKeys },
          { id: 'for-in-values', code: 'const showValues = () => { … }', Scene: ShowValues },
          { id: 'for-in-order', code: 'const showOrder = () => { … }', Scene: ShowOrder },
        ],
      },
    ],
  },
];

/** Все предметы по порядку: ← и → переходят по нему. */
export const allItems: Exhibit[] = zones.flatMap((z) => z.topics.flatMap((t) => t.items));
