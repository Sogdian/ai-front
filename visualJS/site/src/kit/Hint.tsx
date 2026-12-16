import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Doc, HoverInfo } from './scene';
import { useScope } from './scope';
import { placeAtPointer } from './tip';

interface HintProps {
  info: HoverInfo | null;
  busy: boolean;
  /** Что сказать, пока код выполняется и элемент нажимать нельзя. */
  busyText: string;
}

/** Подсказка справа от курсора, как Quick Documentation в WebStorm: едет за указателем, у края окна сдвигается внутрь. */
export function Hint({ info, busy, busyText }: HintProps) {
  const { active } = useScope();
  const ref = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (ref.current) placeAtPointer(ref.current);
  });

  useEffect(() => {
    const move = () => {
      if (ref.current) placeAtPointer(ref.current);
    };
    document.addEventListener('pointermove', move);
    return () => document.removeEventListener('pointermove', move);
  }, []);

  if (!info || !active) return null;
  const doc: Doc = typeof info.hint === 'string' ? { text: info.hint } : info.hint;
  // Пока код выполняется, нажатие не сработает: вместо действия — что сделать.
  const act = doc.act && busy && !info.live ? busyText : doc.act;
  // Поверх страницы (в body), как и связи: внутри наклонённого предмета координаты сбились бы.
  return createPortal(
    <div ref={ref} className="hint">
      {doc.code && <code className="hint-code">{doc.code}</code>}
      <div className="hint-text">{doc.text}</div>
      {act && <div className="hint-act">{act}</div>}
    </div>,
    document.body,
  );
}
