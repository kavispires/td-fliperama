/** Small Canvas 2D helpers shared by the backdrops, track, car and riders. */

export type Ctx2D = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;

export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** A deterministic stream of hash values: each call returns the next one. */
export function rng(seed: number): () => number {
  let i = 0;
  return () => hash(seed * 13.7 + i++ * 7.31);
}

function rgb(c: string): [number, number, number] {
  const n = Number.parseInt(c.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Linear blend of two `#rrggbb` colours. */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  const ch = (i: number) =>
    Math.round(x[i] + (y[i] - x[i]) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

/** `#rrggbb` with an alpha channel. */
export function alpha(c: string, a: number): string {
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return `${c.slice(0, 7)}${v.toString(16).padStart(2, '0')}`;
}

export const dark = (c: string, t: number) => mix(c, '#000000', t);
export const light = (c: string, t: number) => mix(c, '#ffffff', t);

export function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function poly(ctx: Ctx2D, pts: readonly number[], fill: string, stroke?: string, width = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function circle(
  ctx: Ctx2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke?: string,
  width = 1,
) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function oval(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function line(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number, color: string, w = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

/** A hanging wire or garland between two points. */
export function sag(
  ctx: Ctx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  drop: number,
  color: string,
  w = 1,
) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + drop, x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

export function vgrad(ctx: Ctx2D, x: number, y: number, w: number, h: number, stops: readonly string[]) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  stops.forEach((c, i) => {
    g.addColorStop(i / Math.max(1, stops.length - 1), c);
  });
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function glow(ctx: Ctx2D, x: number, y: number, r: number, color: string, a = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function roundRect(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function text(
  ctx: Ctx2D,
  value: string,
  x: number,
  y: number,
  color: string,
  size = 8,
  align: CanvasTextAlign = 'center',
  weight = 'bold',
) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

/** Diagonal hazard stripes clipped to a box. */
export function hazard(ctx: Ctx2D, x: number, y: number, w: number, h: number, a: string, b: string) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, a);
  for (let sx = x - h; sx < x + w; sx += 8)
    poly(ctx, [sx, y + h, sx + h, y, sx + h + 4, y, sx + 4, y + h], b);
  ctx.restore();
}

/** A 5-point star. */
export function star(ctx: Ctx2D, x: number, y: number, r: number, fill: string, stroke?: string) {
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  poly(ctx, pts, fill, stroke);
}

/** A fresh offscreen canvas at `res`× for `w`×`h` logical pixels (null outside the browser). */
export function offscreen(w: number, h: number, res: number): [HTMLCanvasElement, Ctx2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * res);
  c.height = Math.ceil(h * res);
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.scale(res, res);
  return [c, ctx];
}
