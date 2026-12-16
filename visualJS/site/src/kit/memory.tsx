import { Hover } from './parts';
import type { Doc } from './scene';

// Общие части колонки памяти: где что живёт в движке и в браузере.

export const RAM_DOC: Doc = {
  text:
    'Оперативная память, которую браузер выделил вкладке. Движок JS делит её на два места: стек (записи вызовов) ' +
    'и кучу (объекты). Закрыл вкладку — всё это пропало.',
};

export const STACK_DOC: Doc = {
  text:
    'Стек вызовов: на каждый вызов функции кладётся запись, сверху та, что работает сейчас; закончила — запись снимают. ' +
    'В записи лежат переменные вызова, которые не нужны после него (здесь key). Поэтому они пропадают вместе с записью. ' +
    'Пустой, когда код не выполняется. В DevTools: Sources → точка останова → Call Stack.',
};

export const HEAP_DOC: Doc = {
  text:
    'Куча — место для объектов: объекты, массивы, функции. В переменной лежит не объект, а ссылка на него (@1). ' +
    'Объект живёт, пока на него есть ссылка; потом его убирает сборщик мусора. ' +
    'Здесь же лежит глобальная область: она нужна, пока открыта страница, поэтому не может жить в записи стека. ' +
    'В DevTools: Memory → Heap snapshot.',
};

export const GLOBAL_DOC: Doc = {
  text:
    'Глобальная область — служебный объект движка в куче. В нём переменные, объявленные вне функций и блоков. ' +
    'Создаётся при запуске скрипта и живёт, пока открыта страница. ' +
    'В DevTools: Sources → точка останова → Scope, раздел Script.',
};

/** Подпись «внешняя область» у области видимости. */
export const outerDoc = (outer: string | null): Doc => ({
  text:
    'Имя переменной движок ищет сначала в своей области — той, где стоит строка кода. Не нашёл — идёт во внешнюю: ' +
    'ту, что окружает её в тексте программы. И так до глобальной; не нашёл и там — ReferenceError. ' +
    (outer ? `Для этой области внешняя — ${outer}.` : 'У глобальной области внешней нет: она последняя в цепочке.'),
});

export const DISK_DOC: Doc = {
  text:
    'Диск компьютера, папка профиля браузера. Здесь браузер хранит данные сайтов, которые переживают перезагрузку ' +
    'и закрытие вкладки. Движок JS сюда сам не ходит: код просит браузер через localStorage.',
};

export const heapRefDoc = (n: number): Doc => ({
  code: `@${n}`,
  text: `Номер объекта в куче. Переменная хранит ссылку на объект @${n}, а не сам объект: две переменные могут ссылаться на один объект.`,
});

const STORAGE_DOC: Doc = {
  code: 'localStorage: Storage',
  text:
    'Хранилище браузера, а не память движка JS: пары «строка — строка» для сайта, лежат на диске и переживают ' +
    'перезагрузку и закрытие вкладки. Код берёт их вызовом localStorage.getItem. Код примера сюда не пишет; ' +
    'здесь настройки самого сайта. В DevTools: Application → Local storage.',
};

const SHOWN = 6;

/** localStorage браузера: что в нём лежит прямо сейчас. */
export function LocalStoragePanel() {
  const keys = Object.keys(localStorage).sort();
  return (
    <section className="place">
      <Hover as="h3" className="label place-title" doc={DISK_DOC}>
        <span className="ico">💾</span> Диск · профиль браузера
      </Hover>
      <Hover as="h4" className="label" doc={STORAGE_DOC}>
        <span className="ico">🔑</span> localStorage
      </Hover>
      <div className="storage">
        {keys.length === 0 && <p className="scope-note">пусто</p>}
        {keys.slice(0, SHOWN).map((k) => (
          <Hover key={k} as="div" className="storage-row" doc={{ code: `localStorage.getItem("${k}")`, text: 'Строка' }}>
            <span className="storage-key">{k}</span>
            <span className="storage-val">"{localStorage.getItem(k)}"</span>
          </Hover>
        ))}
        {keys.length > SHOWN && <p className="scope-note">и ещё {keys.length - SHOWN}</p>}
      </div>
    </section>
  );
}
