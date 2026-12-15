import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Doc, HoverInfo } from './scene';
import { useScope } from './scope';

interface HintProps {
  info: HoverInfo | null;
  busy: boolean;
  /** Что сказать, пока код выполняется и элемент нажимать нельзя. */
  busyText: string;
}

const EDGE = 8;

/** Подсказка над элементом, на который наведён указатель, как Quick Documentation в WebStorm. У края окна сдвигается внутрь. */
export function Hint({ info, busy, busyText }: HintProps) {
  const { active } = useScope();
  const ref = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !info) return;
    const half = el.offsetWidth / 2;
    const center = info.rect.left + info.rect.width / 2;
    const left = Math.min(Math.max(center, EDGE + half), window.innerWidth - EDGE - half);
    el.style.left = `${left}px`;
  });

  if (!info || !active) return null;
  const r = info.rect;
  const doc: Doc = typeof info.hint === 'string' ? { text: info.hint } : info.hint;
  // Пока код выполняется, нажатие не сработает: вместо действия — что сделать.
  const act = doc.act && busy && !info.live ? busyText : doc.act;
  // Поверх страницы (в body), как и связи: внутри наклонённого предмета координаты сбились бы.
  return createPortal(
    <div ref={ref} className="hint" style={{ left: r.left + r.width / 2, top: r.top - 12 }}>
      {doc.code && <code className="hint-code">{doc.code}</code>}
      <div className="hint-text">{doc.text}</div>
      {act && <div className="hint-act">{act}</div>}
    </div>,
    document.body,
  );
}
