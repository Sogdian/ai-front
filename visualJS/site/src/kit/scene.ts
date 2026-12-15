import { createContext, useContext, type PointerEvent } from 'react';

/** Подсказка как Quick Documentation в WebStorm: строка кода, пояснение, что сделает нажатие. */
export interface Doc {
  /** Сигнатура или кусок кода: `const house: { … }`. */
  code?: string;
  text: string;
  /** Что сделает нажатие. Пока код выполняется, у неработающих элементов заменяется на «подожди». */
  act?: string;
}

export type HintContent = string | Doc;

/** На что сейчас наведён указатель: сущность (для связей) и подсказка. */
export interface HoverInfo {
  entity?: string;
  hint: HintContent;
  rect: DOMRect;
  /** Элемент работает и во время выполнения: его подсказку не заменять на «подожди». */
  live?: boolean;
}

export interface SceneApi {
  /** Идёт выполнение: клики по коду ждут. */
  busy: boolean;
  hover: (info: HoverInfo | null) => void;
}

export const SceneContext = createContext<SceneApi>({ busy: false, hover: () => undefined });

export const useScene = (): SceneApi => useContext(SceneContext);

/** Обработчики наведения: показать подсказку и связи сущности. */
export function hoverHandlers(api: SceneApi, hint: HintContent | undefined, entity?: string, live?: boolean) {
  if (!hint) return {};
  return {
    onPointerEnter: (e: PointerEvent<HTMLElement>) =>
      api.hover({ entity, hint, live, rect: e.currentTarget.getBoundingClientRect() }),
    onPointerLeave: () => api.hover(null),
  };
}
