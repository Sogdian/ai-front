// Реестр элементов по имени: анимации находят по нему координаты слов кода и ячеек памяти.
// Предметов в мире несколько, и имена у них одни и те же (tok:for, mem:key…). Поэтому элемент
// запоминается вместе со своим предметом (data-scope ближайшего предка), а координаты отдаются
// для предмета, который сейчас перед зрителем (setActiveScope): выполняется только он.
type AnchorRef = (el: HTMLElement | null) => (() => void) | undefined;

const elements = new Map<string, HTMLElement>();
const refs = new Map<string, AnchorRef>();
let activeScope = '';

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

/** Предмет перед зрителем: его элементы находят getAnchor и rectOf. */
export function setActiveScope(scope: string): void {
  activeScope = scope;
}

export const getAnchor = (id: string): HTMLElement | undefined => elements.get(keyOf(activeScope, id));

export const rectOf = (id: string): DOMRect | undefined => getAnchor(id)?.getBoundingClientRect();
