import { ForInExample, type ForInConfig, type ForInProp } from './ForInExample';

// Тема for..in (раздел учебника «Объекты: основы»): только главный пример — цикл достаёт ключи.

const HOUSE: ForInProp[] = [
  { name: 'street', value: '"Лесная"' },
  { name: 'floors', value: '5' },
  { name: 'color', value: '"белый"' },
];

/** Цикл достаёт ключи — имена свойств. */
const SHOW_KEYS: ForInConfig = { fn: 'showKeys', obj: 'house', props: HOUSE };

export const ShowKeys = () => <ForInExample config={SHOW_KEYS} />;
