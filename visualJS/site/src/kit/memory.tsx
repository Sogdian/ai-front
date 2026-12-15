import { Hover } from './parts';
import type { Doc } from './scene';

// Общие части колонки памяти: где что живёт в движке и в браузере.

export const STACK_DOC: Doc = {
  text:
    'Стек вызовов: кто кого вызвал. Каждая запись — выполняющаяся функция; сверху та, что работает сейчас, ' +
    'закончила — её снимают. Пустой, когда код не выполняется. В DevTools: Sources → точка останова → Call Stack.',
};

export const SCOPES_DOC: Doc = {
  text:
    'Области видимости: где движок ищет переменную по имени. Сначала в своей области, потом во внешней — до глобальной. ' +
    'В DevTools: Sources → точка останова → панель Scope (разделы Block, Local, Script, Global).',
};

export const GLOBAL_DOC: Doc = {
  text:
    'Глобальная область: переменные, объявленные вне функций и блоков. Создаётся при запуске скрипта и живёт, ' +
    'пока открыта страница. const и let отсюда DevTools показывает в разделе Script.',
};

export const HEAP_DOC: Doc = {
  text:
    'Куча — память движка для объектов: объекты, массивы, функции. В переменной лежит не объект, а ссылка на него (@1). ' +
    'Объект живёт, пока на него есть ссылка; потом его убирает сборщик мусора. В DevTools: Memory → Heap snapshot, ' +
    'там у объектов такие же номера @.',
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
    <section className="mem">
      <Hover as="h3" className="label" doc={STORAGE_DOC}>
        Браузер · localStorage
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
