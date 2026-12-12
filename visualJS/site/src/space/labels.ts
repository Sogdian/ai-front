import * as THREE from 'three';

// Надписи зала рисуются на canvas и кладутся в сцену текстурой.

const SCALE = 2;
const MONO = '"Cascadia Code", "JetBrains Mono", Consolas, monospace';
const SANS = '"Segoe UI", system-ui, sans-serif';

export const COLORS = {
  kw: '#b48cff',
  name: '#4fc3ff',
  punc: '#6f8fa3',
  fn: '#59f0a0',
  text: '#d6ecf7',
  dim: '#5f8aa1',
  line: '#2f86b0',
};

export interface Run {
  text: string;
  color: string;
}

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Табличка над предметом: строка кода (или название) в тёмной рамке. Всегда смотрит на зрителя. */
export function labelSprite(runs: Run[], border: string, worldHeight: number, mono = true): THREE.Sprite {
  const font = `500 ${40 * SCALE}px ${mono ? MONO : SANS}`;
  const pad = 26 * SCALE;
  const h = 76 * SCALE;
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) throw new Error('canvas 2d недоступен');
  measure.font = font;
  const widths = runs.map((r) => measure.measureText(r.text).width);
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + pad * 2);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d недоступен');
  const inset = 3 * SCALE;
  roundRect(ctx, inset, inset, w - inset * 2, h - inset * 2, 8 * SCALE);
  ctx.fillStyle = 'rgba(2, 12, 20, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2 * SCALE;
  ctx.strokeStyle = border;
  ctx.shadowColor = border;
  ctx.shadowBlur = 10 * SCALE;
  ctx.stroke();

  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.shadowBlur = 6 * SCALE;
  let x = pad;
  runs.forEach((r, i) => {
    ctx.fillStyle = r.color;
    ctx.shadowColor = r.color;
    ctx.fillText(r.text, x, h / 2 + 2 * SCALE);
    x += widths[i];
  });

  const material = new THREE.SpriteMaterial({ map: texture(canvas), transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set((worldHeight * w) / h, worldHeight, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Плоская надпись (табличка раздела, надпись на полу). */
export function textPlane(
  text: string,
  opts: { color: string; worldHeight: number; size?: number; spacing?: number; panel?: boolean; sub?: string },
): THREE.Mesh {
  const size = (opts.size ?? 64) * SCALE;
  const font = `600 ${size}px ${SANS}`;
  const subFont = `500 ${size * 0.34}px ${SANS}`;
  const pad = size * 0.7;
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) throw new Error('canvas 2d недоступен');
  measure.font = font;
  measure.letterSpacing = `${(opts.spacing ?? 0) * size}px`;
  const textW = measure.measureText(text).width;
  const w = Math.ceil(textW + pad * 2);
  const h = Math.ceil(size * (opts.sub ? 2.1 : 1.6));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d недоступен');
  if (opts.panel) {
    roundRect(ctx, 4, 4, w - 8, h - 8, 10 * SCALE);
    ctx.fillStyle = 'rgba(2, 12, 20, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2 * SCALE;
    ctx.strokeStyle = COLORS.line;
    ctx.stroke();
  }
  ctx.font = font;
  ctx.letterSpacing = `${(opts.spacing ?? 0) * size}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.color;
  ctx.shadowColor = opts.color;
  ctx.shadowBlur = 14 * SCALE;
  const textY = opts.sub ? h * 0.42 : h / 2;
  ctx.fillText(text, w / 2, textY);
  if (opts.sub) {
    ctx.font = subFont;
    ctx.letterSpacing = `${0.18 * size * 0.34}px`;
    ctx.fillStyle = COLORS.dim;
    ctx.shadowBlur = 0;
    ctx.fillText(opts.sub, w / 2, h * 0.8);
  }

  const material = new THREE.MeshBasicMaterial({ map: texture(canvas), transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry((opts.worldHeight * w) / h, opts.worldHeight), material);
  mesh.renderOrder = 5;
  return mesh;
}

/** Мягкое тёмное пятно под подставкой — вместо настоящей тени. */
export function blobTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d недоступен');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return texture(canvas);
}
