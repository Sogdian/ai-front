import type { HoverInfo } from './scene';

interface HintProps {
  info: HoverInfo | null;
  busy: boolean;
  /** Что сказать, пока код выполняется и элемент нажимать нельзя. */
  busyText: string;
}

/** Подсказка над словом или ячейкой, на которую наведён указатель. */
export function Hint({ info, busy, busyText }: HintProps) {
  if (!info) return null;
  const r = info.rect;
  return (
    <div className="hint" style={{ left: r.left + r.width / 2, top: r.top - 12 }}>
      {busy && !info.live ? busyText : info.hint}
    </div>
  );
}
