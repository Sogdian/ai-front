import type { ComponentType } from 'react';
import { ForInScene } from './forIn/ForInScene';
import { VariablesScene } from './variables/VariablesScene';

/** Тема сайта. Без Scene — тема в планах, вкладка неактивна. */
export interface Topic {
  id: string;
  title: string;
  Scene?: ComponentType;
}

export const topics: Topic[] = [
  { id: 'variables', title: 'Переменные и функции', Scene: VariablesScene },
  { id: 'for-in', title: 'Цикл for..in', Scene: ForInScene },
  { id: 'objects', title: 'Объекты' },
  { id: 'loops', title: 'Циклы' },
  { id: 'react-props', title: 'React: пропсы' },
];
