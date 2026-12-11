// Пути для проводов и полётов. Правило: ничего не идёт поверх текста и других предметов —
// путь проходит по просветам между строками, пустым строкам и свободному краю панели.

export type Pt = [number, number];

export const mid = (r: DOMRect): Pt => [r.left + r.width / 2, r.top + r.height / 2];

/** Ломаная со скруглёнными углами → строка для <path d>. */
export function roundedPath(input: Pt[], radius = 14): string {
  const points = input.filter((p, i) => i === 0 || p[0] !== input[i - 1][0] || p[1] !== input[i - 1][1]);
  if (points.length < 2) return '';
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const [px, py] = points[i - 1];
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    const d1 = Math.hypot(cx - px, cy - py);
    const d2 = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, d1 / 2, d2 / 2);
    const ax = cx + ((px - cx) / d1) * r;
    const ay = cy + ((py - cy) / d1) * r;
    const bx = cx + ((nx - cx) / d2) * r;
    const by = cy + ((ny - cy) / d2) * r;
    d += ` L ${ax} ${ay} Q ${cx} ${cy} ${bx} ${by}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

let probe: SVGPathElement | null = null;

/** Точки вдоль пути через равные расстояния. */
export function samplePath(d: string, count: number): Pt[] {
  if (!probe) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.style.visibility = 'hidden';
    probe = document.createElementNS(ns, 'path');
    svg.appendChild(probe);
    document.body.appendChild(svg);
  }
  probe.setAttribute('d', d);
  const total = probe.getTotalLength();
  const points: Pt[] = [];
  for (let i = 0; i <= count; i += 1) {
    const p = probe.getPointAtLength((total * i) / count);
    points.push([p.x, p.y]);
  }
  return points;
}

export interface Wire {
  d: string;
  /** Начало у слова кода. */
  a: Pt;
  /** Конец у ячейки памяти. */
  b: Pt;
}

/**
 * Провод «слово кода → ячейка»: вниз в просвет под строкой, по просвету к правому краю
 * панели кода, оттуда плавно к левому краю ячейки.
 */
export function wirePath(from: DOMRect, to: DOMRect, edge: DOMRect): Wire {
  const sx = from.left + from.width / 2;
  const sy = from.bottom - 2;
  const gy = from.bottom + 7;
  const ex = Math.max(edge.right - 18, sx + 20);
  const tx = to.left;
  const ty = to.top + to.height / 2;
  const d = [
    `M ${sx} ${sy}`,
    `L ${sx} ${gy - 5}`,
    `Q ${sx} ${gy} ${sx + 5} ${gy}`,
    `L ${ex} ${gy}`,
    `C ${ex + 60} ${gy} ${tx - 70} ${ty} ${tx} ${ty}`,
  ].join(' ');
  return { d, a: [sx, sy], b: [tx, ty] };
}
