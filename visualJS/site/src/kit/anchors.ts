// Реестр элементов по имени: анимации находят по нему координаты слов кода и ячеек памяти.
type AnchorRef = (el: HTMLElement | null) => (() => void) | undefined;

const elements = new Map<string, HTMLElement>();
const refs = new Map<string, AnchorRef>();

/** ref-колбэк: запоминает элемент под именем id. Для одного id всегда одна и та же функция. */
export function anchor(id: string): AnchorRef {
  let ref = refs.get(id);
  if (!ref) {
    ref = (el) => {
      if (!el) return undefined;
      elements.set(id, el);
      return () => {
        if (elements.get(id) === el) elements.delete(id);
      };
    };
    refs.set(id, ref);
  }
  return ref;
}

export const getAnchor = (id: string): HTMLElement | undefined => elements.get(id);

export const rectOf = (id: string): DOMRect | undefined => elements.get(id)?.getBoundingClientRect();
