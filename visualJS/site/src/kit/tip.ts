// Всплывающие подсказки справа от курсора. Подсказки кнопок (атрибут title) показываются так же, своим окошком:
// окно браузера для title ставится, куда решит браузер, его не сдвинуть.

const GAP = 16;
const EDGE = 8;
const DELAY = 350;

/** Где сейчас указатель. */
export const pointer = { x: 0, y: 0 };

/** Поставить окошко подсказки справа от курсора; у края окна — сдвинуть внутрь, у нижнего края — над курсором. */
export function placeAtPointer(el: HTMLElement): void {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const left = Math.min(pointer.x + GAP, window.innerWidth - EDGE - w);
  const below = pointer.y + GAP;
  const top = below + h > window.innerHeight - EDGE ? pointer.y - GAP / 2 - h : below;
  el.style.left = `${Math.max(EDGE, left)}px`;
  el.style.top = `${Math.max(EDGE, top)}px`;
}

let tip: HTMLDivElement | null = null;
let owner: Element | null = null;
let timer = 0;

const hide = () => {
  window.clearTimeout(timer);
  owner = null;
  tip?.remove();
  tip = null;
};

/** Текст подсказки элемента. title переносится в data-tip, чтобы браузер не показал своё окно. */
function textOf(el: Element): string {
  const title = el.getAttribute('title');
  if (title !== null) {
    el.setAttribute('data-tip', title);
    el.removeAttribute('title');
  }
  return el.getAttribute('data-tip') ?? '';
}

export function installTips(): void {
  document.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const el = e.target instanceof Element ? e.target.closest('[title], [data-tip]') : null;
      if (el !== owner) {
        hide();
        if (!el) return;
        owner = el;
        textOf(el);
        timer = window.setTimeout(() => {
          if (owner !== el) return;
          const text = textOf(el);
          if (!text) return;
          tip = document.createElement('div');
          tip.className = 'hint hint-tip';
          tip.textContent = text;
          document.body.appendChild(tip);
          placeAtPointer(tip);
        }, DELAY);
        return;
      }
      // Подпись могла смениться (звук включили) — берём новую.
      if (tip && el) {
        const text = textOf(el);
        if (tip.textContent !== text) tip.textContent = text;
        placeAtPointer(tip);
      }
    },
    true,
  );
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
}
