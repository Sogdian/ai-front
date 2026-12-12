import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { rectOf } from './anchors';
import { wirePath, type Wire } from './routes';
import { useScope } from './scope';

export interface WireSpec {
  from: string;
  to: string;
  color: string;
}

interface WireView extends Wire {
  key: string;
  color: string;
}

/**
 * Светящиеся связи «слово кода → ячейка памяти» (путь — см. wirePath).
 * Рисуются поверх страницы (в body): предмет мира может быть наклонён, и координаты внутри него сбились бы.
 * У предмета, который не перед зрителем, связей нет.
 */
export function Wires({ wires, edgeId }: { wires: WireSpec[]; edgeId: string }) {
  const { active } = useScope();
  const [views, setViews] = useState<WireView[]>([]);

  useLayoutEffect(() => {
    const compute = () => {
      if (!active) {
        setViews([]);
        return;
      }
      const edge = rectOf(edgeId);
      const next: WireView[] = [];
      for (const w of wires) {
        const a = rectOf(w.from);
        const b = rectOf(w.to);
        if (!a || !b || !edge) continue;
        next.push({ ...wirePath(a, b, edge), key: `${w.from}>${w.to}`, color: w.color });
      }
      setViews(next);
    };

    compute();
    window.addEventListener('resize', compute);
    window.addEventListener('scroll', compute, true);
    return () => {
      window.removeEventListener('resize', compute);
      window.removeEventListener('scroll', compute, true);
    };
  }, [wires, edgeId, active]);

  if (views.length === 0) return null;

  return createPortal(
    <svg className="wires">
      {views.map((v) => (
        <g key={v.key} style={{ color: v.color, filter: `drop-shadow(0 0 3px ${v.color})` }}>
          <path d={v.d} className="wire" stroke="currentColor" />
          <circle cx={v.a[0]} cy={v.a[1]} r={2.5} fill="currentColor" />
          <circle cx={v.b[0]} cy={v.b[1]} r={3.5} fill="currentColor" />
        </g>
      ))}
    </svg>,
    document.body,
  );
}
