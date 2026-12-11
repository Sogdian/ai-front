import type { ComponentType } from 'react';
import { VariablesScene } from './variables/VariablesScene';

/** Тема сайта. Без Scene — тема в планах, вкладка неактивна. */
export interface Topic {
  id: string;
  title: string;
  Scene?: ComponentType;
}

export const topics: Topic[] = [
  { id: 'variables', title: 'Переменные и функции', Scene: VariablesScene },
  { id: 'objects', title: 'Объекты' },
  { id: 'loops', title: 'Циклы' },
  { id: 'react-props', title: 'React: пропсы' },
];
