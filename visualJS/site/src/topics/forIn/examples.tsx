import { ForInExample, type ForInConfig, type ForInProp } from './ForInExample';

// Примеры темы for..in (раздел учебника «Объекты: основы»). Первый — самый простой.

const HOUSE: ForInProp[] = [
  { name: 'street', value: '"Лесная"' },
  { name: 'floors', value: '5' },
  { name: 'color', value: '"белый"' },
];

/** Цикл достаёт ключи — имена свойств. */
const SHOW_KEYS: ForInConfig = { fn: 'showKeys', obj: 'house', props: HOUSE };

/** Значение свойства читается по имени из key: house[key]. */
const SHOW_VALUES: ForInConfig = { fn: 'showValues', obj: 'house', props: HOUSE, printValue: true };

/** Ключи-числа идут по возрастанию, а не так, как написаны в коде. */
const SHOW_ORDER: ForInConfig = {
  fn: 'showOrder',
  obj: 'flats',
  props: [
    { name: '12', value: '"Аня"', quoted: true },
    { name: '3', value: '"Борис"', quoted: true },
    { name: '7', value: '"Вика"', quoted: true },
  ],
  note: 'Ключи-числа объект держит по возрастанию',
};

export const ShowKeys = () => <ForInExample config={SHOW_KEYS} />;
export const ShowValues = () => <ForInExample config={SHOW_VALUES} />;
export const ShowOrder = () => <ForInExample config={SHOW_ORDER} />;
