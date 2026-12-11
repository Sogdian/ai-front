import { createContext, useContext, type PointerEvent } from 'react';

/** На что сейчас наведён указатель: сущность (для связей) и подсказка. */
export interface HoverInfo {
  entity?: string;
  hint: string;
  rect: DOMRect;
}

export interface SceneApi {
  /** Идёт выполнение: клики по коду ждут. */
  busy: boolean;
  hover: (info: HoverInfo | null) => void;
}

export const SceneContext = createContext<SceneApi>({ busy: false, hover: () => undefined });

export const useScene = (): SceneApi => useContext(SceneContext);

/** Обработчики наведения: показать подсказку и связи сущности. */
export function hoverHandlers(api: SceneApi, hint: string | undefined, entity?: string) {
  if (!hint) return {};
  return {
    onPointerEnter: (e: PointerEvent<HTMLElement>) =>
      api.hover({ entity, hint, rect: e.currentTarget.getBoundingClientRect() }),
    onPointerLeave: () => api.hover(null),
  };
}
