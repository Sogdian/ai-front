import type { HoverInfo } from './scene';

/** Подсказка над словом или ячейкой, на которую наведён указатель. */
export function Hint({ info, busy }: { info: HoverInfo | null; busy: boolean }) {
  if (!info) return null;
  const r = info.rect;
  return (
    <div className="hint" style={{ left: r.left + r.width / 2, top: r.top - 12 }}>
      {busy ? 'Подожди: код выполняется' : info.hint}
    </div>
  );
}
