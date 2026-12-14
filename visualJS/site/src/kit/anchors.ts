import { useScope } from './scope';

// Реестр элементов по имени: анимации находят по нему координаты слов кода и ячеек памяти.
// Предметов в мире несколько, раскрыты могут быть сразу многие, а имена у них одни и те же
// (tok:for, mem:key…). Поэтому элемент запоминается вместе со своим предметом (data-scope
// ближайшего предка), и каждый предмет ищет элементы только у себя (useAnchors / anchorsOf).
type AnchorRef = (el: HTMLElement | null) => (() => void) | undefined;

const elements = new Map<string, HTMLElement>();
const refs = new Map<string, AnchorRef>();

const keyOf = (scope: string, id: string) => `${scope}\u0000${id}`;

/** Предмет, в котором лежит элемент: data-scope ближайшего предка. */
export const scopeOf = (el: Element): string => el.closest('[data-scope]')?.getAttribute('data-scope') ?? '';

/** ref-колбэк: запоминает элемент под именем id. Для одного id всегда одна и та же функция. */
export function anchor(id: string): AnchorRef {
  let ref = refs.get(id);
  if (!ref) {
    ref = (el) => {
      if (!el) return undefined;
      const key = keyOf(scopeOf(el), id);
      elements.set(key, el);
      return () => {
        if (elements.get(key) === el) elements.delete(key);
      };
    };
    refs.set(id, ref);
  }
  return ref;
}

/** Поиск элементов одного предмета. */
export interface Anchors {
  getAnchor: (id: string) => HTMLElement | undefined;
  rectOf: (id: string) => DOMRect | undefined;
}

const byScope = new Map<string, Anchors>();

/** Элементы предмета scope. Для одного предмета всегда один и тот же объект. */
export function anchorsOf(scope: string): Anchors {
  let found = byScope.get(scope);
  if (!found) {
    const getAnchor = (id: string) => elements.get(keyOf(scope, id));
    found = { getAnchor, rectOf: (id) => getAnchor(id)?.getBoundingClientRect() };
    byScope.set(scope, found);
  }
  return found;
}

/** Элементы предмета, в котором стоит компонент. */
export const useAnchors = (): Anchors => anchorsOf(useScope().id);
