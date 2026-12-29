/**
 * Procedural art for the 21 fight stages. Each stage paints a static sky, three parallax layers (far ×0.15,
 * mid ×0.35, near ×0.65) and a flat floor strip in world space; `stageRenderer.ts` caches those as canvases
 * and calls the stage's `anim` hooks every frame for the moving bits. Canvas-free apart from the context it
 * is given, and seeded, so every stage looks the same on every visit (and can be painted in Node).
 */
import { STAGE_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { random } from '../engine/prng';
import type { StageId } from '../engine/types';

export type Ctx2D = CanvasRenderingContext2D;

/** Screen y where the floor meets the backdrop. */
export const HORIZON_Y = 220;
/** Extra logical pixels painted around every layer so screen shake never shows an edge. */
export const MARGIN = 12;
/** Layers paint down to here; the floor covers everything below the horizon. */
export const LAYER_H = HORIZON_Y + 4;

export const LAYERS = ['sky', 'far', 'mid', 'near'] as const;
export type LayerId = (typeof LAYERS)[number];
export type AnimSlot = LayerId | 'floor';

export const PARALLAX: Record<LayerId, number> = { sky: 0, far: 0.15, mid: 0.35, near: 0.65 };

/** Layer span wide enough to cover the view at its parallax factor. */
export function spanFor(factor: number): number {
  return VIEW_WIDTH + (STAGE_WIDTH - VIEW_WIDTH) * factor + 40;
}

const FAR_W = spanFor(PARALLAX.far);
const MID_W = spanFor(PARALLAX.mid);
const NEAR_W = spanFor(PARALLAX.near);

/** World-x range of the cached floor strip (wide enough for the projection at both camera extremes). */
export const FLOOR_X0 = -140;
export const FLOOR_X1 = STAGE_WIDTH + 140;
/** The floor strip runs from the horizon to below the view (shake margin). */
export const FLOOR_BOTTOM = VIEW_HEIGHT + MARGIN;
/** Screen y of the fighters' feet, the calm band of every floor. */
const FEET_Y = 236;

/** Horizontal stretch of a floor row: rows near the viewer are wider, so world lines converge. */
export function floorScale(y: number): number {
  return 0.9 + (0.55 * (y - HORIZON_Y)) / (VIEW_HEIGHT - HORIZON_Y);
}

/** Screen x of a world x on floor row `y`. */
export function project(worldX: number, y: number, cameraX: number): number {
  const center = VIEW_WIDTH / 2;
  return center + (worldX - cameraX - center) * floorScale(y);
}

const TAU = Math.PI * 2;

// --- Randomness and colour ----------------------------------------------------------------------------

/** Seeded stream of floats in [0, 1) backed by the engine's mulberry32. */
export function rng(seed: number): () => number {
  const holder = { rngState: seed };
  return () => random(holder);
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

/** `#rrggbb` as an `rgba()` string. */
export function alpha(c: string, a: number): string {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

export const dark = (c: string, t: number) => mix(c, '#000000', t);
export const light = (c: string, t: number) => mix(c, '#ffffff', t);

// --- Primitive shapes ---------------------------------------------------------------------------------

export function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function poly(ctx: Ctx2D, pts: number[], fill: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function circle(ctx: Ctx2D, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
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

/** A hanging wire, rope or vine between two points. */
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

/** Point `t` (0..1) along the `sag` curve. */
export function sagAt(x1: number, y1: number, x2: number, y2: number, drop: number, t: number) {
  const cx = (x1 + x2) / 2;
  const cy = Math.max(y1, y2) + drop;
  const u = 1 - t;
  return [u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2] as const;
}

export function vgrad(ctx: Ctx2D, x: number, y: number, w: number, h: number, top: string, bottom: string) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** A cylinder-ish horizontal shade: light on the left, dark on the right. */
export function hgrad(ctx: Ctx2D, x: number, y: number, w: number, h: number, base: string) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, light(base, 0.2));
  g.addColorStop(0.35, base);
  g.addColorStop(1, dark(base, 0.35));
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

function roundPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

export function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  roundPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundRect(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  lw = 1,
) {
  roundPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

export function label(
  ctx: Ctx2D,
  text: string,
  x: number,
  y: number,
  color: string,
  size = 8,
  font = '"Avenir Next Condensed", "Arial Narrow", sans-serif',
  align: CanvasTextAlign = 'center',
) {
  ctx.font = `bold ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Neon tube lettering without shadowBlur: two soft strokes under a bright core. */
export function neonText(
  ctx: Ctx2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  on = true,
) {
  ctx.font = `bold ${size}px "Avenir Next Condensed", "Arial Narrow", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (on) {
    ctx.strokeStyle = alpha(color, 0.18);
    ctx.lineWidth = 6;
    ctx.strokeText(text, x, y);
    ctx.strokeStyle = alpha(color, 0.4);
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = light(color, 0.45);
  } else ctx.fillStyle = dark(color, 0.55);
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Fills the layer's painted pixels with a colour (atmospheric haze / dimming). */
function hazeOver(ctx: Ctx2D, w: number, color: string, top: number, bottom: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  vgrad(ctx, -MARGIN, 0, w + MARGIN * 2, LAYER_H, alpha(color, top), alpha(color, bottom));
  ctx.restore();
}

// --- Reusable props -----------------------------------------------------------------------------------

export function stars(
  ctx: Ctx2D,
  seed: number,
  count: number,
  x0: number,
  x1: number,
  maxY: number,
  a = 1,
  tint = '#ffffff',
) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = r() * maxY;
    const s = r();
    const fade = 1 - (y / maxY) * 0.7;
    const big = s > 0.9;
    rect(ctx, x, y, big ? 1.4 : 0.8, big ? 1.4 : 0.8, alpha(tint, a * fade * (0.35 + s * 0.65)));
    if (s > 0.975) {
      glow(ctx, x + 0.7, y + 0.7, 5, tint, 0.35 * fade * a);
      line(ctx, x - 3, y + 0.7, x + 4.4, y + 0.7, alpha(tint, 0.35 * fade * a), 0.5);
      line(ctx, x + 0.7, y - 3, x + 0.7, y + 4.4, alpha(tint, 0.35 * fade * a), 0.5);
    }
  }
}

export function sun(ctx: Ctx2D, x: number, y: number, r: number, core: string, halo: string) {
  glow(ctx, x, y, r * 3.6, halo, 0.4);
  glow(ctx, x, y, r * 1.8, core, 0.5);
  circle(ctx, x, y, r, core);
  circle(ctx, x - r * 0.12, y - r * 0.12, r * 0.82, light(core, 0.3));
}

export function moon(ctx: Ctx2D, x: number, y: number, r: number, tint: string, body = '#f1f5f9') {
  glow(ctx, x, y, r * 4, tint, 0.25);
  glow(ctx, x, y, r * 1.8, body, 0.25);
  circle(ctx, x, y, r, body);
  circle(ctx, x + r * 0.25, y + r * 0.1, r * 0.92, mix(body, '#94a3b8', 0.12));
  for (const [cx, cy, cr] of [
    [-0.35, -0.3, 0.22],
    [0.25, 0.3, 0.16],
    [0.1, -0.45, 0.1],
    [-0.2, 0.4, 0.12],
    [0.45, -0.1, 0.09],
  ])
    circle(ctx, x + cx * r, y + cy * r, cr * r, mix(body, '#64748b', 0.25));
}

/** Long flat clouds lit from below. */
export function streakClouds(
  ctx: Ctx2D,
  seed: number,
  n: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  body: string,
  rim: string,
  a = 0.55,
) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    const rx = 30 + r() * 60;
    const ry = 2.5 + r() * 4;
    oval(ctx, x, y, rx, ry, alpha(body, a));
    oval(ctx, x + rx * 0.2, y - ry * 0.6, rx * 0.6, ry * 0.8, alpha(body, a * 0.8));
    oval(ctx, x + rx * 0.05, y + ry * 0.55, rx * 0.85, ry * 0.35, alpha(rim, a * 1.2));
  }
}

/** A puffy cumulus with a shaded underside. */
export function cloud(
  ctx: Ctx2D,
  x: number,
  y: number,
  s: number,
  seed: number,
  body = '#ffffff',
  shade = '#bae6fd',
) {
  const r = rng(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const px = (r() - 0.5) * 60 * s;
    puffs.push([px, -r() * 8 * s - (1 - Math.abs(px) / (30 * s)) * 9 * s, (8 + r() * 8) * s]);
  }
  for (const [px, py, pr] of puffs) circle(ctx, x + px, y + py + 3 * s, pr, shade);
  for (const [px, py, pr] of puffs) circle(ctx, x + px, y + py, pr, body);
  for (const [px, py, pr] of puffs)
    circle(ctx, x + px - pr * 0.25, y + py - pr * 0.3, pr * 0.5, alpha(body, 0.7));
  rect(ctx, x - 34 * s, y + 4 * s, 68 * s, 1, alpha(shade, 0.6));
}

/** Static flock of little "v" birds. */
export function birds(ctx: Ctx2D, seed: number, n: number, x0: number, y0: number, color: string) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) bird(ctx, x0 + r() * 60, y0 + r() * 24, 2.5 + r() * 2, 0.5, color);
}

/** One gull/bird; `flap` in -1..1 lifts the wings. */
export function bird(ctx: Ctx2D, x: number, y: number, s: number, flap: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x - s, y - s * 0.6 * flap);
  ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y);
  ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.6 * flap);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export interface Building {
  x: number;
  w: number;
  h: number;
  base: number;
  color: string;
  lit?: string;
  seed: number;
  roof?: boolean;
  /** Window pitch (default 8×11). */
  wx?: number;
  wy?: number;
}

/** A city block: shaded body, cornice, a window grid with some rooms lit, and an optional rooftop prop. */
export function building(ctx: Ctx2D, b: Building) {
  const { x, w, h, base, color, seed } = b;
  const top = base - h;
  const r = rng(seed);
  rect(ctx, x, top, w, h, color);
  const side = Math.max(2, w * 0.1);
  rect(ctx, x + w - side, top, side, h, dark(color, 0.22));
  rect(ctx, x - 1, top, w + 2, 2, light(color, 0.12));
  if (b.lit) {
    const unlit = dark(color, 0.28);
    const px = b.wx ?? 8;
    const py = b.wy ?? 11;
    for (let wy = top + 6; wy < base - 7; wy += py)
      for (let wx = x + 3.5; wx + 4 < x + w - side - 1; wx += px) {
        const v = r();
        if (v > 0.66) rect(ctx, wx, wy, px * 0.45, py * 0.5, b.lit);
        else if (v > 0.6) {
          rect(ctx, wx, wy, px * 0.45, py * 0.5, b.lit);
          rect(ctx, wx, wy, px * 0.45, py * 0.22, unlit);
        } else rect(ctx, wx, wy, px * 0.45, py * 0.5, unlit);
      }
  }
  if (!b.roof) return;
  const k = r();
  const rx = x + w * (0.2 + r() * 0.5);
  if (k < 0.3) {
    rect(ctx, rx, top - 5, 1.2, 5, color);
    rect(ctx, rx + 9, top - 5, 1.2, 5, color);
    rect(ctx, rx - 1, top - 14, 12, 9, color);
    poly(ctx, [rx - 2, top - 14, rx + 5, top - 18, rx + 12, top - 14], color);
  } else if (k < 0.55) {
    const ah = 12 + r() * 18;
    rect(ctx, rx, top - ah, 1.2, ah, color);
    rect(ctx, rx - 3, top - ah * 0.6, 7.2, 0.8, color);
    glow(ctx, rx + 0.6, top - ah, 3.5, '#ef4444', 0.7);
    rect(ctx, rx - 0.2, top - ah - 0.8, 1.6, 1.6, '#f87171');
  } else if (k < 0.75) {
    rect(ctx, rx, top - 5, 9, 5, color);
    rect(ctx, rx + 11, top - 3, 6, 3, color);
  }
}

/** Round-crowned broadleaf tree. */
export function tree(
  ctx: Ctx2D,
  x: number,
  base: number,
  h: number,
  color: string,
  seed: number,
  trunk?: string,
) {
  const r = rng(seed);
  const w = h * 0.55;
  rect(ctx, x - h * 0.035, base - h * 0.45, h * 0.07, h * 0.45, trunk ?? dark(color, 0.35));
  const cy = base - h * 0.62;
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 9; i++)
    blobs.push([(r() - 0.5) * w * 0.9, (r() - 0.5) * h * 0.45, w * (0.22 + r() * 0.16)]);
  for (const [bx, by, br] of blobs) circle(ctx, x + bx, cy + by + 2, br, dark(color, 0.2));
  for (const [bx, by, br] of blobs) circle(ctx, x + bx, cy + by, br * 0.92, color);
  for (const [bx, by, br] of blobs)
    if (by < 0) circle(ctx, x + bx - br * 0.25, cy + by - br * 0.3, br * 0.45, light(color, 0.12));
}

export function pine(ctx: Ctx2D, x: number, base: number, h: number, w: number, color: string) {
  rect(ctx, x - 1.5, base - h * 0.2, 3, h * 0.2, dark(color, 0.25));
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const y0 = base - h * 0.12 - t * ((h * 0.72) / tiers);
    const th = h * 0.3;
    const tw = w * (1 - t * 0.16);
    poly(
      ctx,
      [x - tw / 2, y0, x - tw / 4, y0 - 2, x, y0 + 1, x + tw / 4, y0 - 2, x + tw / 2, y0, x, y0 - th],
      color,
    );
    poly(ctx, [x, y0 + 1, x + tw / 4, y0 - 2, x + tw / 2, y0, x, y0 - th], dark(color, 0.15));
  }
}

/** Curved palm trunk; returns the crown position so crowns can be drawn separately (they sway). */
export function palmTrunk(
  ctx: Ctx2D,
  x: number,
  base: number,
  h: number,
  lean: number,
  color: string,
  w = 5,
): [number, number] {
  const tx = x + lean;
  const ty = base - h;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.quadraticCurveTo(x + lean * 0.2, base - h * 0.5, tx, ty);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  for (let i = 1; i < 10; i++) {
    const t = i / 10;
    const u = 1 - t;
    const px = u * u * x + 2 * u * t * (x + lean * 0.2) + t * t * tx;
    const py = u * u * base + 2 * u * t * (base - h * 0.5) + t * t * ty;
    line(ctx, px - w * 0.5, py, px + w * 0.5, py - 1, dark(color, 0.3), 0.8);
  }
  ctx.lineCap = 'butt';
  return [tx, ty];
}

export function palmCrown(ctx: Ctx2D, x: number, y: number, s: number, color: string, sway = 0) {
  ctx.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.5 + sway * 0.05;
    const len = (20 + (k % 2) * 5) * s;
    const ex = x + Math.cos(a) * len * 1.2;
    const ey = y + Math.sin(a) * len * 0.35 + len * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + ex) / 2 + sway * 0.3, y - 8 * s, ex + sway * 0.5, ey);
    ctx.strokeStyle = k % 2 ? color : dark(color, 0.18);
    ctx.lineWidth = 3.5 * s;
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  circle(ctx, x - 1, y + 2, 2 * s, '#78350f');
  circle(ctx, x + 2, y + 2.5, 2 * s, '#713f12');
}

/** Street lamp; `lit` adds a static halo. */
export function lamp(
  ctx: Ctx2D,
  x: number,
  base: number,
  h: number,
  color: string,
  bulb: string,
  lit = true,
) {
  rect(ctx, x - 1.5, base - h, 3, h, color);
  rect(ctx, x - 3.5, base - 6, 7, 6, color);
  rect(ctx, x - 2.5, base - h * 0.55, 5, 1.5, light(color, 0.1));
  poly(ctx, [x - 5, base - h, x + 5, base - h, x + 3.5, base - h - 7, x - 3.5, base - h - 7], color);
  rect(ctx, x - 3, base - h - 5.5, 6, 4.5, bulb);
  poly(ctx, [x - 4.5, base - h - 7, x + 4.5, base - h - 7, x, base - h - 11], color);
  if (lit) glow(ctx, x, base - h - 3, 16, bulb, 0.45);
}

/** Pennant flags hanging along a sagging string. */
export function bunting(
  ctx: Ctx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  drop: number,
  colors: string[],
  step = 9,
  size = 5,
) {
  sag(ctx, x1, y1, x2, y2, drop, '#3f3f46', 0.6);
  const n = Math.max(2, Math.floor(Math.abs(x2 - x1) / step));
  for (let i = 1; i < n; i++) {
    const [px, py] = sagAt(x1, y1, x2, y2, drop, i / n);
    const c = colors[i % colors.length];
    poly(ctx, [px - size * 0.5, py, px + size * 0.5, py, px, py + size * 1.2], c);
    poly(ctx, [px, py, px + size * 0.5, py, px, py + size * 1.2], dark(c, 0.15));
  }
}

/** Sky-to-horizon gradient for a layer canvas painted with a MARGIN all round. */
export function skyFill(ctx: Ctx2D, top: string, mid: string, bottom: string, w = VIEW_WIDTH) {
  const g = ctx.createLinearGradient(0, -MARGIN, 0, LAYER_H);
  g.addColorStop(0, top);
  g.addColorStop(0.6, mid);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(-MARGIN, -MARGIN, w + MARGIN * 2, LAYER_H + MARGIN);
}

/** Rolling hill silhouette across a layer. */
export function hills(
  ctx: Ctx2D,
  w: number,
  base: number,
  height: number,
  seed: number,
  fill: string,
  bottom = LAYER_H,
) {
  const r = rng(seed);
  const a = [r() * TAU, r() * TAU, r() * TAU];
  const pts: number[] = [-MARGIN, bottom];
  for (let x = -MARGIN; x <= w + MARGIN; x += 4)
    pts.push(
      x,
      base -
        height *
          (0.6 +
            0.25 * Math.sin(x / 70 + a[0]) +
            0.1 * Math.sin(x / 23 + a[1]) +
            0.05 * Math.sin(x / 9 + a[2])),
    );
  pts.push(w + MARGIN, bottom);
  poly(ctx, pts, fill);
}

/** Brick courses inside a box. */
export function bricks(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  seed: number,
  bw = 14,
  bh = 6,
) {
  const r = rng(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, dark(base, 0.35));
  for (let row = 0, by = y; by < y + h; row++, by += bh)
    for (let bx = x - (row % 2 ? bw / 2 : 0); bx < x + w; bx += bw)
      rect(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, mix(base, r() > 0.5 ? '#000000' : '#ffffff', r() * 0.12));
  ctx.restore();
}

/** Scattered specks for texture. */
export function speckle(
  ctx: Ctx2D,
  seed: number,
  n: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  colors: string[],
  size = 1,
) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const s = size * (0.5 + r());
    rect(ctx, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), s, s * 0.7, colors[i % colors.length]);
  }
}

/** Potted plant with a few leaves. */
export function pottedPlant(ctx: Ctx2D, x: number, base: number, s: number, pot: string, leaf: string) {
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.38;
    oval(
      ctx,
      x + Math.cos(a) * 9 * s,
      base - 12 * s + Math.sin(a) * 9 * s,
      7 * s,
      2.5 * s,
      k % 2 ? leaf : dark(leaf, 0.2),
      a,
    );
  }
  poly(ctx, [x - 6 * s, base - 11 * s, x + 6 * s, base - 11 * s, x + 4.5 * s, base, x - 4.5 * s, base], pot);
  rect(ctx, x - 6.5 * s, base - 12 * s, 13 * s, 2.5 * s, light(pot, 0.12));
}

/** Depth rows for floor seams: denser near the horizon, wider toward the viewer. */
export function depthRows(n: number, from = HORIZON_Y, to = FLOOR_BOTTOM): number[] {
  const out: number[] = [];
  for (let i = 1; i <= n; i++) out.push(from + (to - from) * (i / n) ** 1.35);
  return out;
}

/** World-x span the floor strip covers. */
const FX0 = FLOOR_X0;
const FX1 = FLOOR_X1;
const FW = FX1 - FX0;
const FH = FLOOR_BOTTOM - HORIZON_Y;

/** Darkens the band the fighters stand on so they and their shadows read clearly. */
function calmBand(ctx: Ctx2D, strength: number) {
  const g = ctx.createLinearGradient(0, FEET_Y - 12, 0, FEET_Y + 14);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, `rgba(0,0,0,${strength})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(FX0, FEET_Y - 12, FW, 26);
}

/** Long glossy reflection streaks on a floor. */
function sheen(ctx: Ctx2D, seed: number, n: number, color: string, a: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = FX0 + r() * FW;
    const w = 4 + r() * 16;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, alpha(color, 0));
    g.addColorStop(0.5, alpha(color, a * (0.4 + r() * 0.6)));
    g.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, HORIZON_Y, w, FH);
  }
}

/** Planks whose seams run into the screen (converging lines) with staggered butt joints. */
function plankFloor(
  ctx: Ctx2D,
  seed: number,
  pitch: number,
  base: string,
  seam: string,
  vary = 0.08,
  rows = 7,
) {
  const r = rng(seed);
  const ys = [HORIZON_Y, ...depthRows(rows)];
  rect(ctx, FX0, HORIZON_Y, FW, FH, base);
  for (let x = FX0; x < FX1; x += pitch) {
    for (let i = 0; i < ys.length - 1; i++) {
      const tone = mix(base, r() > 0.5 ? '#ffffff' : '#000000', r() * vary);
      rect(ctx, x, ys[i], pitch, ys[i + 1] - ys[i] + 0.5, tone);
    }
    rect(ctx, x, HORIZON_Y, 0.8, FH, seam);
    for (let k = 0; k < 3; k++) {
      const gx = x + 2 + r() * (pitch - 4);
      rect(ctx, gx, HORIZON_Y, 0.4, FH, alpha(seam, 0.25));
    }
  }
  for (let x = FX0; x < FX1; x += pitch)
    for (let i = 1; i < ys.length - 1; i++)
      if (r() > 0.55) rect(ctx, x, ys[i] - 0.3, pitch, 0.8, alpha(seam, 0.8));
}

/** Square tiles in perspective (columns converge, rows compress toward the horizon). */
function tileFloor(
  ctx: Ctx2D,
  seed: number,
  pitch: number,
  rows: number,
  colors: string[],
  grout: string,
  checker = false,
  vary = 0.05,
) {
  const r = rng(seed);
  const ys = [HORIZON_Y, ...depthRows(rows)];
  rect(ctx, FX0, HORIZON_Y, FW, FH, colors[0]);
  for (let c = 0, x = FX0; x < FX1; c++, x += pitch)
    for (let i = 0; i < ys.length - 1; i++) {
      const base = checker ? colors[(c + i) % colors.length] : colors[Math.floor(r() * colors.length)];
      rect(ctx, x, ys[i], pitch, ys[i + 1] - ys[i] + 0.5, mix(base, '#000000', r() * vary));
    }
  for (let x = FX0; x < FX1; x += pitch) rect(ctx, x, HORIZON_Y, 0.7, FH, grout);
  for (const y of ys) rect(ctx, FX0, y - 0.35, FW, 0.7, grout);
}

/** Converging stripe used for painted lines on a floor (world x, from the horizon down). */
function floorLineX(ctx: Ctx2D, x: number, w: number, color: string) {
  rect(ctx, x - w / 2, HORIZON_Y, w, FH, color);
}

/** Calm, shared finish for every floor: a dark lip at the horizon and the darker fighting band. */
function floorFinish(ctx: Ctx2D, band = 0.16) {
  calmBand(ctx, band);
  vgrad(ctx, FX0, HORIZON_Y, FW, 6, 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0)');
  vgrad(ctx, FX0, FLOOR_BOTTOM - 22, FW, 22, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.18)');
}

// --- Stage registry types -----------------------------------------------------------------------------

type Paint = (ctx: Ctx2D, w: number) => void;
type Anim = (ctx: Ctx2D, cameraX: number, frame: number) => void;

export interface StagePainter {
  /** Colour the far and mid layers are hazed toward (usually the horizon). */
  haze: string;
  hazeFar?: number;
  hazeMid?: number;
  sky: Paint;
  far: Paint;
  mid: Paint;
  near: Paint;
  floor: (ctx: Ctx2D) => void;
  /** Per-frame overlays drawn right after the matching cached layer. */
  anim?: Partial<Record<AnimSlot, Anim>>;
}

/** Screen x of a layer-local x. */
const at = (x: number, layer: LayerId, cam: number) => x - cam * PARALLAX[layer];
/** Deterministic per-frame noise in [0, 1). */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Positive modulo. */
const wrap = (v: number, m: number) => ((v % m) + m) % m;

/** A soft light cone hanging from (x, y). */
function cone(
  ctx: Ctx2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  spread: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(angle - spread) * length, y + Math.cos(angle - spread) * length);
  ctx.lineTo(x + Math.sin(angle + spread) * length, y + Math.cos(angle + spread) * length);
  ctx.closePath();
  ctx.fill();
}

type Item = { w: number; h: number; color: string; kind: number };

/** Shelf stock (board games, dollar-store goods) generated once per stage. */
function stock(seed: number, count: number, colors: string[], minH = 8, maxH = 17): Item[] {
  const r = rng(seed);
  return Array.from({ length: count }, () => ({
    w: 4 + r() * 7,
    h: minH + r() * (maxH - minH),
    color: colors[Math.floor(r() * colors.length)],
    kind: Math.floor(r() * 4),
  }));
}

/** A row of boxes/bottles standing on a shelf at `y`. */
function shelfRow(
  ctx: Ctx2D,
  items: Item[],
  x: number,
  y: number,
  width: number,
  from: number,
  goods = false,
) {
  let cx = x;
  for (let i = from; cx < x + width - 3; i++) {
    const it = items[i % items.length];
    const w = Math.min(it.w, x + width - cx);
    const top = y - it.h;
    if (goods && it.kind === 0) {
      // Bottle.
      roundRect(ctx, cx + 0.5, top + 3, w - 1, it.h - 3, 1.5, it.color);
      rect(ctx, cx + w / 2 - 1, top, 2, 3.5, dark(it.color, 0.3));
      rect(ctx, cx + 1, top + it.h * 0.45, w - 2, it.h * 0.25, light(it.color, 0.6));
    } else if (goods && it.kind === 1) {
      // Round thing (ball, plush, roll).
      circle(ctx, cx + w / 2, y - w / 2, w / 2, it.color);
      circle(ctx, cx + w / 2 - 1, y - w / 2 - 1, w / 5, light(it.color, 0.4));
    } else {
      rect(ctx, cx, top, w - 0.8, it.h, it.color);
      rect(ctx, cx, top, w - 0.8, 1.2, light(it.color, 0.25));
      rect(ctx, cx + w - 2, top, 1.2, it.h, dark(it.color, 0.25));
      if (it.kind === 2) rect(ctx, cx + 1, top + it.h * 0.3, w - 3, 2, alpha('#ffffff', 0.55));
      if (it.kind === 3)
        circle(ctx, cx + w / 2 - 0.5, top + it.h * 0.45, Math.min(2, w / 3), alpha('#ffffff', 0.6));
    }
    cx += w;
  }
}

// --- Neon Karaoke Bar (Kavis) -------------------------------------------------------------------------

function karaoke(): StagePainter {
  const pink = '#f472b6';
  const cyan = '#22d3ee';
  return {
    haze: '#4a1772',
    hazeFar: 0.4,
    sky(ctx) {
      skyFill(ctx, '#0b0616', '#24103d', '#4a1772');
      // Lighting truss with can lights.
      rect(ctx, -MARGIN, 4, VIEW_WIDTH + MARGIN * 2, 2, '#3f3f46');
      rect(ctx, -MARGIN, 12, VIEW_WIDTH + MARGIN * 2, 2, '#3f3f46');
      for (let x = -MARGIN; x < VIEW_WIDTH + MARGIN; x += 8) line(ctx, x, 6, x + 8, 12, '#52525b', 0.7);
      for (const x of [30, 110, 250, 330]) {
        rect(ctx, x - 4, 14, 8, 9, '#18181b');
        rect(ctx, x - 3, 22, 6, 1.5, x % 2 ? pink : cyan);
      }
      for (let i = 0; i < 5; i++) oval(ctx, 40 + i * 70, 60 + (i % 2) * 30, 80, 12, alpha('#c084fc', 0.05));
    },
    far(ctx, w) {
      vgrad(ctx, -MARGIN, 26, w + MARGIN * 2, LAYER_H - 26, '#24103d', '#3b1460');
      // Acoustic foam panels.
      for (let y = 34; y < 186; y += 18)
        for (let x = -MARGIN + ((y / 18) % 2) * 9; x < w + MARGIN; x += 18) {
          roundRect(ctx, x + 1, y + 1, 16, 16, 2, '#2c1046');
          poly(ctx, [x + 9, y + 3, x + 15, y + 9, x + 9, y + 15, x + 3, y + 9], '#36125a');
          poly(ctx, [x + 9, y + 3, x + 15, y + 9, x + 9, y + 9], '#40186a');
        }
      // Velvet valance and side drapes every bay.
      for (let x = -MARGIN; x < w + MARGIN; x += 155) {
        for (let k = 0; k < 6; k++)
          vgrad(ctx, x + k * 6, 26, 6, 170, k % 2 ? '#6b1468' : '#86198f', '#3b0a3a');
        for (let k = 0; k < 4; k++)
          vgrad(ctx, x + 120 + k * 6, 26, 6, 170, k % 2 ? '#6b1468' : '#86198f', '#3b0a3a');
      }
      for (let x = -MARGIN; x < w + MARGIN; x += 22) {
        ctx.beginPath();
        ctx.arc(x + 11, 26, 11, 0, Math.PI);
        ctx.fillStyle = '#a21caf';
        ctx.fill();
        rect(ctx, x, 26, 22, 1.5, '#facc15');
      }
      rect(ctx, -MARGIN, 22, w + MARGIN * 2, 5, '#701a75');
      // Gold records on the wall.
      for (const [x, y] of [
        [70, 70],
        [96, 104],
        [330, 66],
        [356, 100],
        [430, 80],
      ]) {
        rect(ctx, x - 12, y - 12, 24, 24, '#18181b');
        rect(ctx, x - 11, y - 11, 22, 22, '#0c0a09');
        circle(ctx, x, y, 9, '#ca8a04');
        circle(ctx, x, y, 3, '#fde047');
        circle(ctx, x - 3, y - 3, 2, alpha('#ffffff', 0.4));
      }
      // LED strip along the wall base.
      rect(ctx, -MARGIN, 192, w + MARGIN * 2, 1.5, alpha(pink, 0.7));
      vgrad(ctx, -MARGIN, 186, w + MARGIN * 2, 6, alpha(pink, 0), alpha(pink, 0.25));
    },
    mid(ctx, w) {
      // Bar with a backlit bottle shelf.
      const bx = 20;
      vgrad(ctx, bx, 98, 120, 52, '#451a03', '#1c0a02');
      glow(ctx, bx + 60, 124, 70, '#f59e0b', 0.25);
      const bottles = stock(
        7,
        30,
        ['#16a34a', '#b45309', '#dc2626', '#e5e7eb', '#7c3aed', '#0891b2'],
        10,
        18,
      );
      for (let row = 0; row < 2; row++) {
        shelfRow(ctx, bottles, bx + 4, 122 + row * 24, 112, row * 9, true);
        rect(ctx, bx + 2, 122 + row * 24, 116, 2, '#78350f');
        rect(ctx, bx + 2, 124 + row * 24, 116, 0.8, alpha('#fde68a', 0.6));
      }
      vgrad(ctx, bx - 8, 160, 136, 64, '#3b0764', '#1e0533');
      rect(ctx, bx - 10, 156, 140, 5, '#a21caf');
      rect(ctx, bx - 10, 156, 140, 1, '#f5d0fe');
      rect(ctx, bx - 8, 200, 136, 1.5, alpha(cyan, 0.8));
      for (let i = 0; i < 4; i++) {
        const gx = bx + 12 + i * 30;
        poly(ctx, [gx - 3, 150, gx + 3, 150, gx + 0.5, 154, gx - 0.5, 154], alpha('#e0f2fe', 0.8));
        rect(ctx, gx - 0.4, 154, 0.8, 2, '#e0f2fe');
        rect(ctx, gx + 14, 176, 2, 44, '#52525b');
        oval(ctx, gx + 15, 176, 7, 2.5, '#be185d');
      }
      // Lyric screen frame (lyrics animate on top).
      const sx = 240;
      line(ctx, sx - 60, 0, sx - 60, 66, '#3f3f46', 1);
      line(ctx, sx + 60, 0, sx + 60, 66, '#3f3f46', 1);
      roundRect(ctx, sx - 84, 62, 168, 92, 3, '#09090b');
      vgrad(ctx, sx - 76, 70, 152, 76, '#1e1b4b', '#312e81');
      ctx.strokeStyle = pink;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 80, 66, 160, 84);
      rect(ctx, sx - 76, 70, 152, 10, alpha('#000000', 0.25));
      label(ctx, '● LIVE  ·  TD KARAOKE', sx, 75, alpha('#f9a8d4', 0.9), 6);
      rect(ctx, sx - 14, 154, 28, 3, '#18181b');
      label(ctx, 'ON AIR', sx, 164, '#ef4444', 7);
      strokeRoundRect(ctx, sx - 16, 159, 32, 10, 2, '#ef4444', 0.8);
      // Booth with a round table.
      const ox = 430;
      vgrad(ctx, ox - 50, 150, 100, 60, '#9d174d', '#500724');
      for (let k = 0; k < 6; k++) rect(ctx, ox - 48 + k * 16, 152, 1, 40, alpha('#000000', 0.3));
      roundRect(ctx, ox - 54, 146, 108, 8, 4, '#be185d');
      rect(ctx, ox - 2, 186, 4, 34, '#27272a');
      oval(ctx, ox, 186, 30, 5, '#18181b');
      oval(ctx, ox, 185, 28, 3.5, '#3f3f46');
      rect(ctx, ox - 12, 176, 5, 9, alpha('#fde047', 0.8));
      rect(ctx, ox + 8, 178, 5, 7, alpha('#22d3ee', 0.8));
      rect(ctx, ox - 1, 170, 2, 14, '#a1a1aa');
      glow(ctx, ox, 172, 26, '#fde68a', 0.35);
      circle(ctx, ox, 170, 3, '#fef3c7');
      bricks(ctx, 500, 40, w - 500 + MARGIN, 180, '#4c1d95', 5);
    },
    near(ctx, w) {
      // Stage riser with marquee bulbs (they chase every frame).
      vgrad(ctx, -MARGIN, 196, w + MARGIN * 2, 28, '#3b0764', '#1e0533');
      rect(ctx, -MARGIN, 196, w + MARGIN * 2, 2, '#e879f9');
      for (let x = -MARGIN; x < w + MARGIN; x += 40) rect(ctx, x, 198, 1, 26, alpha('#000000', 0.35));
      // Neon sign backing board.
      roundRect(ctx, 506, 40, 108, 34, 5, '#0f0a1a');
      strokeRoundRect(ctx, 506, 40, 108, 34, 5, '#3f3f46', 1);
      for (const x of [512, 608]) circle(ctx, x, 46, 1.4, '#71717a');
      line(ctx, 530, 0, 530, 40, '#3f3f46', 0.8);
      line(ctx, 590, 0, 590, 40, '#3f3f46', 0.8);
      for (let x = -40; x < w + MARGIN; x += 210) {
        // Speaker cabinet.
        roundRect(ctx, x, 140, 34, 56, 2, '#0f0f12');
        rect(ctx, x + 2, 142, 30, 52, '#18181b');
        for (let gy = 144; gy < 192; gy += 3) rect(ctx, x + 3, gy, 28, 1, alpha('#3f3f46', 0.5));
        circle(ctx, x + 17, 176, 12, '#27272a');
        circle(ctx, x + 17, 153, 8, '#27272a');
        rect(ctx, x + 6, 192, 22, 1, alpha(pink, 0.4));
        // Mic stand with a coiled cable.
        const mx = x + 110;
        rect(ctx, mx, 148, 2, 48, '#d4d4d8');
        rect(ctx, mx + 0.5, 148, 0.6, 48, '#fafafa');
        line(ctx, mx + 1, 192, mx - 9, 196, '#a1a1aa', 1.5);
        line(ctx, mx + 1, 192, mx + 11, 196, '#a1a1aa', 1.5);
        line(ctx, mx + 1, 150, mx + 9, 142, '#a1a1aa', 1.2);
        oval(ctx, mx + 10, 140, 3.5, 4.5, '#27272a', 0.6);
        oval(ctx, mx + 10.5, 139, 2, 2.5, '#52525b', 0.6);
        sag(ctx, mx + 9, 145, mx + 34, 196, 4, '#18181b', 1);
        // Guitar on a stand.
        const gx = x + 160;
        line(ctx, gx - 6, 196, gx, 176, '#3f3f46', 1.2);
        line(ctx, gx + 6, 196, gx, 176, '#3f3f46', 1.2);
        oval(ctx, gx, 182, 8, 10, '#b91c1c');
        oval(ctx, gx, 170, 6, 7, '#b91c1c');
        circle(ctx, gx, 176, 2.5, '#18181b');
        rect(ctx, gx - 1.2, 140, 2.4, 32, '#78350f');
        rect(ctx, gx - 2, 136, 4, 6, '#18181b');
        oval(ctx, gx - 3, 184, 3, 5, alpha('#ffffff', 0.15));
      }
    },
    floor(ctx) {
      plankFloor(ctx, 11, 14, '#2a1840', '#140a22', 0.1);
      sheen(ctx, 12, 26, pink, 0.12);
      sheen(ctx, 13, 22, cyan, 0.1);
      for (const x of [120, 400, 680]) {
        ctx.save();
        ctx.scale(1, 0.25);
        glow(ctx, x, 252 * 4, 70, x === 400 ? '#fde047' : pink, 0.16);
        ctx.restore();
      }
      rect(ctx, 396, 250, 8, 1.5, alpha('#fde047', 0.5));
      rect(ctx, 399.2, 247, 1.5, 7, alpha('#fde047', 0.5));
      floorFinish(ctx, 0.2);
    },
    anim: {
      far(ctx, cam, frame) {
        const swing = Math.sin(frame / 45) * 0.45;
        const x = (lx: number) => at(lx, 'far', cam);
        cone(ctx, x(80), 22, swing, 260, 0.16, alpha(pink, 0.13));
        cone(ctx, x(390), 22, -swing, 260, 0.16, alpha(cyan, 0.13));
        cone(ctx, x(240), 22, swing * 0.6, 260, 0.12, alpha('#facc15', 0.12));
        // Disco ball.
        const bx = x(250);
        line(ctx, bx, 14, bx, 30, '#71717a', 1);
        circle(ctx, bx, 42, 12, '#a1a1aa');
        for (let i = 0; i < 16; i++) {
          const lit = (i + Math.floor(frame / 6)) % 5 === 0;
          const row = Math.floor(i / 4);
          const col = i % 4;
          rect(
            ctx,
            bx - 8 + col * 4,
            33 + row * 4.5,
            3.2,
            3.8,
            lit ? '#ffffff' : (i + row) % 2 ? '#d4d4d8' : '#71717a',
          );
        }
        circle(ctx, bx - 4, 37, 2, alpha('#ffffff', 0.8));
        for (let i = 0; i < 6; i++) {
          const a = frame / 40 + i * 1.05;
          const fx = bx + Math.cos(a) * (80 + i * 22);
          const fy = 90 + Math.sin(a * 1.3) * 40 + i * 12;
          rect(ctx, fx, fy, 2, 2, alpha(i % 2 ? '#ffffff' : '#f5d0fe', 0.55));
        }
      },
      mid(ctx, cam, frame) {
        const sx = at(240, 'mid', cam);
        if (sx < -100 || sx > VIEW_WIDTH + 100) return;
        ctx.font = 'bold 12px "Avenir Next", sans-serif';
        ctx.textAlign = 'center';
        const lines = ['♪ EU NÃO VOU ♪', 'TE CONTAR PORQUÊ'];
        const progress = (frame % 150) / 150;
        lines.forEach((text, row) => {
          const y = 104 + row * 22;
          ctx.fillStyle = '#e0e7ff';
          ctx.fillText(text, sx, y);
          if (row === Math.floor(frame / 150) % 2) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(sx - 70, y - 12, 140 * progress, 16);
            ctx.clip();
            ctx.fillStyle = '#facc15';
            ctx.fillText(text, sx, y);
            ctx.restore();
          }
        });
        ctx.textAlign = 'left';
        if (Math.floor(frame / 30) % 2) circle(ctx, sx - 52, 75, 1.6, '#ef4444');
      },
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        const flicker = Math.floor(frame / 7) % 13 !== 0;
        neonText(ctx, 'KARAOKE', 560 - off, 58, 20, pink, flicker);
        const thump = frame % 20 < 3 ? 1.5 : 0;
        for (let x = -40; x < NEAR_W; x += 210) {
          const px = x - off;
          if (px < -60 || px > VIEW_WIDTH + 20) continue;
          circle(ctx, px + 17, 176, 9 + thump, '#3f3f46');
          circle(ctx, px + 17, 176, 3 + thump * 0.5, '#18181b');
          circle(ctx, px + 17, 153, 5.5 + thump * 0.5, '#3f3f46');
          circle(ctx, px + 17, 153, 2, '#18181b');
        }
        const step = Math.floor(frame / 8);
        for (let x = -MARGIN + 6; x < NEAR_W; x += 12) {
          const px = x - off;
          if (px < -MARGIN || px > VIEW_WIDTH + MARGIN) continue;
          const on = (Math.floor(x / 12) + step) % 3 === 0;
          rect(ctx, px - 1, 205, 2, 2, on ? '#fef08a' : '#7e22ce');
        }
      },
    },
  };
}

// --- Midnight Mug Café (Flaviane) ---------------------------------------------------------------------

function cafe(): StagePainter {
  const amber = '#f8bc6d';
  const plum = '#411e42';
  return {
    haze: plum,
    hazeFar: 0.28,
    sky(ctx) {
      skyFill(ctx, '#1f0f22', plum, '#6b3550');
      for (let x = -MARGIN; x < VIEW_WIDTH + MARGIN; x += 60) {
        rect(ctx, x, 0, 10, 14, '#2a160f');
        rect(ctx, x, 12, 10, 2, '#4a2a1a');
      }
      rect(ctx, -MARGIN, 0, VIEW_WIDTH + MARGIN * 2, 4, '#1a0d08');
    },
    far(ctx, w) {
      vgrad(ctx, -MARGIN, 14, w + MARGIN * 2, 140, '#5a2a48', '#6b3550');
      for (let y = 22; y < 150; y += 16)
        for (let x = -MARGIN + ((y / 16) % 2) * 10; x < w + MARGIN; x += 20)
          poly(ctx, [x, y - 3, x + 3, y, x, y + 3, x - 3, y], alpha('#f8bc6d', 0.06));
      // Subway-tile wainscot.
      for (let y = 150; y < LAYER_H; y += 5)
        for (let x = -MARGIN + ((y / 5) % 2) * 5; x < w + MARGIN; x += 10)
          rect(ctx, x + 0.4, y + 0.4, 9.2, 4.2, mix('#e7cfb4', '#a85058', 0.35 + ((x * 7 + y) % 5) * 0.02));
      rect(ctx, -MARGIN, 148, w + MARGIN * 2, 3, '#3f1d2e');
      // Arched midnight windows.
      for (const wx of [110, 340]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(wx - 42, 140);
        ctx.lineTo(wx - 42, 64);
        ctx.arc(wx, 64, 42, Math.PI, 0);
        ctx.lineTo(wx + 42, 140);
        ctx.closePath();
        ctx.clip();
        vgrad(ctx, wx - 44, 20, 88, 122, '#070a1f', '#1e2a5a');
        stars(ctx, wx, 40, wx - 44, wx + 44, 90, 0.9);
        if (wx === 110) moon(ctx, wx + 16, 52, 9, '#c7d2fe');
        const r = rng(wx);
        for (let bx = wx - 46; bx < wx + 46; bx += 10 + r() * 6) {
          const bh = 18 + r() * 34;
          building(ctx, {
            x: bx,
            w: 10 + r() * 8,
            h: bh,
            base: 142,
            color: '#111827',
            lit: '#fcd34d',
            seed: bx * 3,
            wx: 4,
            wy: 5,
          });
        }
        ctx.restore();
        ctx.strokeStyle = '#2a160f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(wx - 42, 140);
        ctx.lineTo(wx - 42, 64);
        ctx.arc(wx, 64, 42, Math.PI, 0);
        ctx.lineTo(wx + 42, 140);
        ctx.stroke();
        rect(ctx, wx - 1.5, 22, 3, 118, '#2a160f');
        rect(ctx, wx - 42, 92, 84, 2.5, '#2a160f');
        rect(ctx, wx - 48, 140, 96, 5, '#4a2a1a');
        pottedPlant(ctx, wx - 26, 140, 0.6, '#b45309', '#4d7c0f');
        pottedPlant(ctx, wx + 28, 140, 0.5, '#e7e5e4', '#65a30d');
      }
      // Chalkboard menu.
      const mx = 226;
      roundRect(ctx, mx - 40, 40, 80, 70, 2, '#5b3a1a');
      rect(ctx, mx - 36, 44, 72, 62, '#1f2a24');
      rect(ctx, mx - 36, 44, 72, 62, alpha('#ffffff', 0.03));
      label(ctx, 'MENU', mx, 52, '#fef3c7', 9);
      const items = [
        ['ESPRESSO', '5'],
        ['LATTE', '7'],
        ['MOCHA', '8'],
        ['PÃO DE QUEIJO', '4'],
      ];
      items.forEach(([name, price], i) => {
        label(ctx, name, mx - 32, 64 + i * 10, alpha('#f8fafc', 0.85), 6, undefined, 'left');
        label(ctx, price, mx + 32, 64 + i * 10, '#fcd34d', 6, undefined, 'right');
        for (let d = mx - 2; d < mx + 26; d += 3) rect(ctx, d, 64 + i * 10, 1, 0.6, alpha('#f8fafc', 0.3));
      });
      ctx.strokeStyle = alpha('#f9a8d4', 0.8);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(mx - 31, 98, 6, 5);
      // Mug shelf.
      rect(ctx, 400, 70, 60, 2.5, '#4a2a1a');
      for (let i = 0; i < 5; i++) {
        const c = ['#fef3c7', '#f472b6', '#38bdf8', '#fde047', '#e5e7eb'][i];
        rect(ctx, 404 + i * 11, 62, 7, 8, c);
        ctx.strokeStyle = c;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(412 + i * 11, 66, 2, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
    },
    mid(ctx, w) {
      // Counter.
      vgrad(ctx, 40, 156, 400, 68, '#5b3a1a', '#2a160f');
      for (let x = 44; x < 440; x += 8) rect(ctx, x, 158, 1, 66, alpha('#000000', 0.25));
      rect(ctx, 36, 150, 408, 7, '#e7e5e4');
      rect(ctx, 36, 150, 408, 1.5, '#ffffff');
      rect(ctx, 36, 156, 408, 1, alpha('#000000', 0.3));
      // Espresso machine.
      const ex = 140;
      roundRect(ctx, ex - 26, 116, 52, 34, 3, '#a1a1aa');
      hgrad(ctx, ex - 24, 118, 48, 30, '#d4d4d8');
      rect(ctx, ex - 26, 112, 52, 5, '#3f3f46');
      for (const gx of [ex - 12, ex + 12]) {
        rect(ctx, gx - 4, 136, 8, 4, '#27272a');
        rect(ctx, gx - 1, 140, 2, 3, '#52525b');
        rect(ctx, gx - 3, 144, 6, 6, '#fafaf9');
      }
      circle(ctx, ex - 8, 124, 3.5, '#fafafa');
      circle(ctx, ex - 8, 124, 2.6, '#18181b');
      line(ctx, ex - 8, 124, ex - 6.5, 122.5, '#ef4444', 0.6);
      circle(ctx, ex + 8, 124, 3.5, '#fafafa');
      circle(ctx, ex + 8, 124, 2.6, '#18181b');
      for (let i = 0; i < 4; i++)
        rect(ctx, ex - 20 + i * 11, 106, 8, 6, ['#fef3c7', '#fde68a', '#fef3c7', '#fed7aa'][i]);
      // Grinder.
      poly(ctx, [96, 104, 112, 104, 108, 120, 100, 120], alpha('#78350f', 0.8));
      rect(ctx, 98, 120, 12, 30, '#27272a');
      rect(ctx, 100, 124, 8, 2, '#a1a1aa');
      // Pastry case.
      const px = 250;
      rect(ctx, px - 40, 120, 80, 30, alpha('#e0f2fe', 0.18));
      ctx.strokeStyle = '#d4d4d8';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - 40, 120, 80, 30);
      rect(ctx, px - 40, 134, 80, 1, '#d4d4d8');
      for (let i = 0; i < 4; i++) {
        oval(ctx, px - 28 + i * 18, 131, 6, 3, ['#fbcfe8', '#92400e', '#fde68a', '#fca5a5'][i]);
        rect(ctx, px - 32 + i * 18, 128, 8, 3, ['#f472b6', '#451a03', '#facc15', '#ef4444'][i]);
        oval(ctx, px - 30 + i * 18, 145, 6, 3, '#d97706');
        oval(ctx, px - 30 + i * 18, 144, 4, 1.5, '#fbbf24');
      }
      rect(ctx, px - 36, 121, 20, 1, alpha('#ffffff', 0.5));
      // Register and tip jar.
      roundRect(ctx, 318, 130, 30, 20, 2, '#27272a');
      rect(ctx, 322, 120, 22, 12, '#3f3f46');
      rect(ctx, 324, 122, 18, 7, '#065f46');
      label(ctx, '17.00', 333, 125.5, '#6ee7b7', 5);
      rect(ctx, 362, 136, 10, 14, alpha('#e0f2fe', 0.4));
      rect(ctx, 363, 142, 8, 6, '#16a34a');
      for (let i = 0; i < 3; i++) rect(ctx, 390, 140 - i * 5, 12, 5, i % 2 ? '#fafaf9' : '#e7e5e4');
      // Pendant lamps (glow pulses per frame).
      for (const lx of [100, 220, 340]) {
        line(ctx, lx, 0, lx, 44, '#18181b', 0.8);
        poly(ctx, [lx - 12, 56, lx - 4, 44, lx + 4, 44, lx + 12, 56], '#1c1917');
        rect(ctx, lx - 12, 55, 24, 1.5, '#b45309');
        circle(ctx, lx, 57, 2.5, '#fef3c7');
        glow(ctx, lx, 62, 40, amber, 0.32);
      }
      // Hanging wooden sign.
      line(ctx, 480, 0, 480, 30, '#18181b', 0.6);
      line(ctx, 530, 0, 530, 30, '#18181b', 0.6);
      roundRect(ctx, 470, 30, 70, 26, 3, '#5b3a1a');
      label(ctx, 'MIDNIGHT', 505, 38, '#fde047', 7);
      label(ctx, 'MUG', 505, 48, '#fef3c7', 8);
      for (let i = 0; i < 3; i++)
        roundRect(ctx, 462 + i * 18, 176, 16, 44, 3, ['#a16207', '#854d0e', '#92400e'][i]);
      label(ctx, 'CAFÉ', 488, 196, alpha('#fef3c7', 0.7), 6);
      pottedPlant(ctx, w - 30, 220, 1.6, '#b45309', '#3f6212');
    },
    near(ctx, w) {
      const tables: number[] = [];
      for (let x = 20; x < w + 40; x += 170) tables.push(x);
      tables.forEach((x, n) => {
        // Bentwood chairs.
        for (const cx of [x - 30, x + 30]) {
          const flip = cx < x ? -1 : 1;
          ctx.strokeStyle = '#2a160f';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx + flip * 7, 220);
          ctx.lineTo(cx + flip * 7, 172);
          ctx.quadraticCurveTo(cx + flip * 9, 164, cx + flip * 4, 166);
          ctx.moveTo(cx - flip * 6, 220);
          ctx.lineTo(cx - flip * 6, 196);
          ctx.stroke();
          rect(ctx, cx - 9, 194, 18, 3, '#3b2412');
          oval(ctx, cx + flip * 7, 180, 2.5, 7, '#2a160f');
        }
        // Table, mug and croissant.
        rect(ctx, x - 1.5, 186, 3, 34, '#1c1917');
        oval(ctx, x, 220, 10, 2, '#1c1917');
        oval(ctx, x, 186, 24, 4, '#1c1917');
        oval(ctx, x, 185, 23, 3, '#4a2a1a');
        rect(ctx, x - 5, 176, 9, 9, n % 2 ? '#fef3c7' : '#f9a8d4');
        rect(ctx, x - 5, 176, 9, 1.5, '#78350f');
        ctx.strokeStyle = n % 2 ? '#fef3c7' : '#f9a8d4';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + 5, 180.5, 2.5, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        oval(ctx, x + 14, 184, 7, 1.8, '#f5f5f4');
        oval(ctx, x + 14, 182, 5, 2.5, '#d97706', 0.2);
      });
      // Coat rack and a sleepy cat.
      const cx = 300;
      rect(ctx, cx - 1.5, 120, 3, 100, '#2a160f');
      line(ctx, cx, 124, cx - 9, 118, '#2a160f', 2);
      line(ctx, cx, 124, cx + 9, 118, '#2a160f', 2);
      poly(ctx, [cx + 4, 122, cx + 16, 124, cx + 18, 168, cx + 6, 168], '#7f1d1d');
      oval(ctx, cx - 6, 118, 7, 3, '#1c1917');
      rect(ctx, cx - 4, 112, 4, 6, '#1c1917');
      poly(ctx, [cx - 10, 220, cx + 10, 220, cx, 214], '#2a160f');
      oval(ctx, 220, 192, 9, 4.5, '#f97316');
      circle(ctx, 213, 190, 3.5, '#f97316');
      poly(ctx, [211, 187, 212, 184, 214, 187], '#f97316');
      poly(ctx, [214, 187, 216, 184, 216.5, 188], '#f97316');
      for (let i = 0; i < 3; i++) rect(ctx, 218 + i * 3, 189, 1, 6, '#c2410c');
      pottedPlant(ctx, 460, 220, 1.4, '#78350f', '#4d7c0f');
    },
    floor(ctx) {
      plankFloor(ctx, 21, 16, '#644031', '#341c13', 0.08);
      sheen(ctx, 22, 18, amber, 0.1);
      floorFinish(ctx, 0.18);
    },
    anim: {
      mid(ctx, cam, frame) {
        const ex = at(140, 'mid', cam);
        if (ex > -40 && ex < VIEW_WIDTH + 40)
          for (let i = 0; i < 3; i++) {
            const t = ((frame + i * 20) % 60) / 60;
            circle(
              ctx,
              ex - 12 + Math.sin(t * 6 + i) * 3 + i * 12,
              140 - t * 26,
              2 + t * 4,
              alpha('#fef3c7', 0.35 * (1 - t)),
            );
          }
        for (const lx of [100, 220, 340]) {
          const x = at(lx, 'mid', cam);
          if (x < -40 || x > VIEW_WIDTH + 40) continue;
          circle(ctx, x, 57, 1.6 + Math.sin(frame / 9 + lx) * 0.3, '#ffffff');
        }
      },
      near(ctx, cam, frame) {
        for (let x = 20, n = 0; x < NEAR_W + 40; x += 170, n++) {
          const px = at(x, 'near', cam);
          if (px < -30 || px > VIEW_WIDTH + 30) continue;
          const rise = ((frame + n * 23) % 70) / 70;
          oval(
            ctx,
            px - 1 + Math.sin(rise * 5) * 2,
            174 - rise * 26,
            2 + rise * 4,
            1.5 + rise * 2,
            alpha('#fef3c7', 0.5 * (1 - rise)),
          );
        }
        const tail = Math.sin(frame / 25) * 2;
        line(ctx, at(229, 'near', cam), 193, at(234, 'near', cam), 188 + tail, '#f97316', 1.6);
      },
    },
  };
}

// --- Critical Hit Game Room (Marcelo) ----------------------------------------------------------------

function gameRoom(): StagePainter {
  const games = stock(61, 41, ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7e22ce', '#0f766e', '#ea580c']);
  return {
    haze: '#6b4226',
    hazeFar: 0.28,
    sky(ctx) {
      skyFill(ctx, '#2f1c10', '#6b4226', '#8a5a33');
      rect(ctx, -MARGIN, -MARGIN, VIEW_WIDTH + MARGIN * 2, MARGIN + 8, '#24160b');
    },
    far(ctx, w) {
      vgrad(ctx, -MARGIN, 8, w + MARGIN * 2, LAYER_H - 8, '#7a4e2c', '#6b4226');
      for (let x = -MARGIN; x < w + MARGIN; x += 24) {
        rect(ctx, x, 8, 10, 160, alpha('#000000', 0.08));
        for (let y = 20; y < 160; y += 16)
          poly(ctx, [x + 17, y - 3, x + 20, y, x + 17, y + 3, x + 14, y], alpha('#fde68a', 0.08));
      }
      rect(ctx, -MARGIN, 8, w + MARGIN * 2, 5, '#4a2c16');
      rect(ctx, -MARGIN, 13, w + MARGIN * 2, 1, '#a0703f');
      // Wainscoting.
      rect(ctx, -MARGIN, 164, w + MARGIN * 2, LAYER_H - 164, '#4a2c16');
      rect(ctx, -MARGIN, 162, w + MARGIN * 2, 4, '#5b3a1f');
      for (let x = -MARGIN + 4; x < w + MARGIN; x += 40) {
        rect(ctx, x, 172, 34, 40, '#3f2412');
        ctx.strokeStyle = '#6b4226';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x + 2, 174, 30, 36);
      }
      // Dragon poster.
      rect(ctx, 30, 40, 56, 76, '#1c1917');
      vgrad(ctx, 33, 43, 50, 70, '#7f1d1d', '#1c1917');
      poly(ctx, [40, 96, 52, 70, 62, 78, 74, 58, 68, 84, 78, 100, 58, 92], '#0c0a09');
      poly(ctx, [52, 70, 46, 56, 58, 66], '#0c0a09');
      circle(ctx, 70, 54, 7, alpha('#fb923c', 0.8));
      label(ctx, 'DRAGON QUEST', 58, 106, '#fde68a', 5);
      // Dartboard.
      circle(ctx, 170, 70, 15, '#1c1917');
      for (let k = 0; k < 12; k++) {
        ctx.beginPath();
        ctx.moveTo(170, 70);
        ctx.arc(170, 70, 13, (k / 12) * TAU, ((k + 1) / 12) * TAU);
        ctx.fillStyle = k % 2 ? '#fef3c7' : '#1c1917';
        ctx.fill();
      }
      circle(ctx, 170, 70, 8, '#15803d');
      circle(ctx, 170, 70, 6, '#fef3c7');
      circle(ctx, 170, 70, 2, '#b91c1c');
      line(ctx, 172, 68, 180, 62, '#a1a1aa', 0.8);
      // Shelf of miniatures and a trophy.
      rect(ctx, 330, 76, 80, 3, '#3b2412');
      for (let i = 0; i < 7; i++) {
        const mx = 336 + i * 10;
        const c = ['#94a3b8', '#b91c1c', '#15803d', '#a16207', '#7e22ce', '#0f766e', '#94a3b8'][i];
        rect(ctx, mx - 2, 72, 4, 4, c);
        circle(ctx, mx, 70, 1.8, c);
        rect(ctx, mx - 2.5, 75, 5, 1, '#1c1917');
      }
      poly(ctx, [415, 56, 427, 56, 424, 66, 418, 66], '#eab308');
      rect(ctx, 419, 66, 4, 6, '#ca8a04');
      rect(ctx, 416, 72, 10, 4, '#78350f');
    },
    mid(ctx) {
      // Fantasy map poster with a dotted quest route.
      const mx = 250;
      rect(ctx, mx - 62, 40, 124, 82, '#3f2a17');
      vgrad(ctx, mx - 57, 45, 114, 72, '#efe0b8', '#d9c08c');
      oval(ctx, mx - 22, 78, 28, 19, '#9ab07a');
      oval(ctx, mx + 30, 90, 19, 14, '#9ab07a');
      for (let i = 0; i < 4; i++)
        poly(ctx, [mx - 38 + i * 7, 74, mx - 34 + i * 7, 64, mx - 30 + i * 7, 74], '#6b5a3a');
      for (let i = 0; i < 5; i++)
        circle(ctx, mx - 16 + (i % 3) * 6, 86 + Math.floor(i / 3) * 5, 2.4, '#3f6212');
      sag(ctx, mx - 50, 55, mx + 10, 110, -10, '#60a5fa', 1.2);
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx - 40, 100);
      ctx.quadraticCurveTo(mx, 52, mx + 34, 86);
      ctx.stroke();
      ctx.setLineDash([]);
      label(ctx, '✕', mx + 34, 87, '#b91c1c', 10);
      circle(ctx, mx + 44, 56, 7, alpha('#3f2a17', 0.6));
      line(ctx, mx + 44, 48, mx + 44, 64, '#3f2a17', 0.8);
      line(ctx, mx + 36, 56, mx + 52, 56, '#3f2a17', 0.8);
      label(ctx, 'N', mx + 44, 45, '#3f2a17', 5);
      for (const [cx, cy] of [
        [mx - 62, 40],
        [mx + 58, 40],
        [mx - 62, 118],
        [mx + 58, 118],
      ])
        circle(ctx, cx + 2, cy + 2, 1.5, '#a1a1aa');
      // Hanging lamp shade (its glow breathes per frame).
      const lx = 120;
      rect(ctx, lx - 0.6, 0, 1.2, 30, '#1c1917');
      poly(ctx, [lx - 16, 44, lx - 5, 28, lx + 5, 28, lx + 16, 44], '#14532d');
      rect(ctx, lx - 16, 43, 32, 1.5, '#ca8a04');
      // CRT TV with a retro console.
      const tx = 430;
      rect(ctx, tx - 40, 160, 80, 60, '#3b2412');
      rect(ctx, tx - 36, 166, 72, 22, '#24160b');
      rect(ctx, tx - 20, 178, 30, 8, '#d4d4d8');
      rect(ctx, tx - 18, 180, 8, 4, '#7f1d1d');
      roundRect(ctx, tx - 34, 110, 68, 52, 5, '#3f3f46');
      roundRect(ctx, tx - 30, 114, 52, 42, 6, '#111827');
      circle(ctx, tx + 28, 124, 2, '#18181b');
      circle(ctx, tx + 28, 132, 2, '#18181b');
      for (let i = 0; i < 4; i++) rect(ctx, tx + 25, 140 + i * 3, 6, 1, '#18181b');
      line(ctx, tx - 6, 110, tx - 18, 92, '#71717a', 0.8);
      line(ctx, tx + 2, 110, tx + 14, 94, '#71717a', 0.8);
      // Pennant.
      poly(ctx, [tx - 50, 60, tx + 50, 60, tx, 92], '#7f1d1d');
      poly(ctx, [tx - 50, 60, tx + 50, 60, tx + 46, 63, tx - 46, 63], '#facc15');
      label(ctx, 'CRITICAL HIT', tx, 70, '#fde68a', 8);
      label(ctx, '20', tx, 81, '#fde68a', 7);
      // Beanbag.
      oval(ctx, 520, 206, 26, 16, '#7e22ce');
      oval(ctx, 514, 200, 14, 8, '#9333ea');
      oval(ctx, 510, 196, 5, 3, alpha('#ffffff', 0.15));
    },
    near(ctx, w) {
      for (let x = -30, n = 0; x < w + MARGIN; x += 190, n++) {
        const sx = x;
        rect(ctx, sx, 96, 92, 124, '#3b2412');
        rect(ctx, sx + 5, 101, 82, 119, '#1f130a');
        rect(ctx, sx - 3, 92, 98, 5, '#4a2c16');
        for (let row = 0; row < 3; row++) {
          shelfRow(ctx, games, sx + 6, 132 + row * 34, 80, n * 7 + row * 5);
          rect(ctx, sx + 5, 132 + row * 34, 82, 4, '#3b2412');
          rect(ctx, sx + 5, 132 + row * 34, 82, 0.8, '#6b4226');
        }
        rect(ctx, sx + 2, 101, 3, 119, dark('#3b2412', 0.2));
        // Gaming table with felt, cards, meeples and a dice tower.
        const tx = sx + 140;
        rect(ctx, tx - 30, 186, 4, 34, '#4a2c16');
        rect(ctx, tx + 26, 186, 4, 34, '#4a2c16');
        rect(ctx, tx - 38, 178, 76, 4, '#5b3a1f');
        rect(ctx, tx - 36, 180, 72, 7, '#166534');
        rect(ctx, tx - 36, 186, 72, 2, '#3b2412');
        for (const [mx, c] of [
          [-24, '#facc15'],
          [-18, '#ef4444'],
          [-8, '#3b82f6'],
        ] as const) {
          circle(ctx, tx + mx, 174.5, 1.6, c);
          poly(ctx, [tx + mx - 2.5, 179, tx + mx + 2.5, 179, tx + mx, 175], c);
        }
        rect(ctx, tx + 2, 176, 6, 3, '#f5f5f4');
        rect(ctx, tx + 3, 175, 6, 3, '#e7e5e4');
        rect(ctx, tx - 34, 175, 8, 4, '#fef3c7');
        rect(ctx, tx + 28, 162, 8, 16, '#78350f');
        rect(ctx, tx + 28, 162, 8, 2, '#a16207');
        // Chairs.
        for (const cx of [tx - 50, tx + 50]) {
          rect(ctx, cx - 1, 170, 2.5, 50, '#2a1a0e');
          rect(ctx, cx - 7, 196, 14, 3, '#3b2412');
          rect(ctx, cx + 5, 199, 2, 21, '#2a1a0e');
          rect(ctx, cx - 7, 199, 2, 21, '#2a1a0e');
        }
      }
    },
    floor(ctx) {
      const ys = [HORIZON_Y, ...depthRows(9)];
      rect(ctx, FX0, HORIZON_Y, FW, FH, '#583822');
      for (let x = FX0, c = 0; x < FX1; x += 20, c++)
        for (let i = 0; i < ys.length - 1; i++)
          rect(ctx, x, ys[i], 20, ys[i + 1] - ys[i] + 0.5, (c + i) % 2 ? '#5b3a22' : '#553620');
      for (let x = FX0; x < FX1; x += 20)
        for (let i = 0; i < ys.length; i++) {
          const y = ys[i];
          const h = (ys[i + 1] ?? y + 6) - y;
          poly(ctx, [x, y - h * 0.18, x + 2.5, y, x, y + h * 0.18, x - 2.5, y], alpha('#a16207', 0.45));
          circle(ctx, x + 10, y + h / 2, 0.8, alpha('#7f1d1d', 0.8));
        }
      speckle(
        ctx,
        31,
        1400,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#000000', 0.15), alpha('#d6a35c', 0.1)],
        0.7,
      );
      rect(ctx, FX0, HORIZON_Y + 2, FW, 1.5, alpha('#a16207', 0.5));
      floorFinish(ctx, 0.2);
    },
    anim: {
      mid(ctx, cam, frame) {
        const lx = at(120, 'mid', cam);
        if (lx > -120 && lx < VIEW_WIDTH + 120) {
          glow(ctx, lx, 64, 110, '#fde08a', 0.3 + Math.sin(frame / 9) * 0.03);
          circle(ctx, lx, 44, 3, '#fef9c3');
        }
        const tx = at(430, 'mid', cam);
        if (tx > -50 && tx < VIEW_WIDTH + 50) {
          const scroll = Math.floor(frame / 4) % 52;
          rect(ctx, tx - 28, 116, 48, 38, '#1e3a8a');
          rect(ctx, tx - 28, 140, 48, 14, '#166534');
          for (let i = 0; i < 4; i++) {
            const bx = tx - 28 + wrap(i * 14 - scroll, 52) - 2;
            if (bx < tx + 18) rect(ctx, bx, 134 - (i % 2) * 6, 4, 6 + (i % 2) * 6, '#16a34a');
          }
          const jump = Math.abs(Math.sin(frame / 10)) * 8;
          rect(ctx, tx - 16, 134 - jump, 4, 6, '#ef4444');
          rect(ctx, tx - 28, 116, 48, 38, alpha('#ffffff', 0.04 + (frame % 3) * 0.01));
          for (let y = 116; y < 154; y += 2) rect(ctx, tx - 28, y, 48, 0.5, alpha('#000000', 0.2));
        }
      },
      near(ctx, cam, frame) {
        for (let x = -30, n = 0; x < NEAR_W + MARGIN; x += 190, n++) {
          const tx = at(x + 140, 'near', cam);
          if (tx < -30 || tx > VIEW_WIDTH + 30) continue;
          const roll = frame / 12 + n;
          const bounce = Math.abs(Math.sin(frame / 18 + n)) * 10;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = roll + (k * Math.PI) / 3;
            const px = tx + 16 + Math.cos(a) * 5.5;
            const py = 170 - bounce + Math.sin(a) * 5.5;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = '#e11d48';
          ctx.fill();
          label(ctx, '20', tx + 16, 170 - bounce, '#ffffff', 5, 'sans-serif');
          oval(ctx, tx + 16, 177, 4 - bounce * 0.15, 1, alpha('#000000', 0.3));
        }
      },
    },
  };
}

// --- Riptide Beach (Mariana) --------------------------------------------------------------------------

function beach(): StagePainter {
  const sand = '#f2d29b';
  const palms = [20, 250, 480];
  return {
    haze: '#e0f2fe',
    hazeFar: 0.22,
    hazeMid: 0.06,
    sky(ctx) {
      skyFill(ctx, '#0284c7', '#7dd3fc', '#e0f2fe');
      sun(ctx, 292, 40, 13, '#fffbeb', '#fde047');
      streakClouds(ctx, 3, 5, 0, VIEW_WIDTH, 20, 70, '#ffffff', '#e0f2fe', 0.35);
    },
    far(ctx, w) {
      vgrad(ctx, -MARGIN, 150, w + MARGIN * 2, LAYER_H - 150, '#0369a1', '#14b8a6');
      rect(ctx, -MARGIN, 150, w + MARGIN * 2, 1, alpha('#e0f2fe', 0.7));
      // Distant island with a lighthouse.
      oval(ctx, 120, 152, 70, 12, '#0f766e');
      oval(ctx, 100, 150, 36, 12, '#115e59');
      rect(ctx, 40, 150, 160, 4, '#0f766e');
      for (const [x, h] of [
        [80, 18],
        [96, 22],
        [150, 16],
      ]) {
        line(ctx, x, 150, x + 2, 150 - h, '#134e4a', 1.2);
        palmCrown(ctx, x + 2, 150 - h, 0.35, '#134e4a');
      }
      rect(ctx, 168, 118, 7, 30, '#f8fafc');
      for (let i = 0; i < 3; i++) rect(ctx, 168, 122 + i * 9, 7, 3.5, '#dc2626');
      rect(ctx, 167, 114, 9, 4, '#1e293b');
      poly(ctx, [166, 114, 177, 114, 171.5, 109], '#dc2626');
      // Sailboats.
      for (const [x, s] of [
        [270, 1],
        [400, 0.7],
      ]) {
        poly(ctx, [x - 8 * s, 156, x + 8 * s, 156, x + 6 * s, 160, x - 6 * s, 160], '#1e293b');
        poly(ctx, [x, 155, x, 155 - 20 * s, x + 9 * s, 155], '#f8fafc');
        poly(ctx, [x - 1, 155, x - 1, 155 - 15 * s, x - 8 * s, 155], '#fda4af');
      }
      // Sun glitter.
      const r = rng(41);
      for (let i = 0; i < 40; i++)
        rect(
          ctx,
          300 + (r() - 0.5) * 60 * (1 + r()),
          152 + r() * 40,
          2 + r() * 4,
          0.7,
          alpha('#fffbeb', 0.6),
        );
    },
    mid(ctx, w) {
      vgrad(ctx, -MARGIN, 206, w + MARGIN * 2, LAYER_H - 206, '#e8c487', sand);
      // Rocks with foam.
      for (const [x, s] of [
        [40, 1],
        [70, 0.6],
        [520, 0.9],
      ]) {
        oval(ctx, x, 198, 20 * s, 12 * s, '#57534e');
        oval(ctx, x - 4 * s, 194, 12 * s, 7 * s, '#78716c');
        oval(ctx, x - 7 * s, 191, 5 * s, 2 * s, alpha('#ffffff', 0.25));
        oval(ctx, x, 206, 24 * s, 3, alpha('#ffffff', 0.7));
      }
      // Lifeguard tower.
      const lx = 400;
      for (const dx of [-14, 14]) line(ctx, lx + dx * 0.6, 168, lx + dx, 214, '#f8fafc', 2);
      line(ctx, lx - 10, 190, lx + 10, 200, '#e2e8f0', 1);
      line(ctx, lx + 10, 190, lx - 10, 200, '#e2e8f0', 1);
      rect(ctx, lx - 16, 164, 32, 4, '#f8fafc');
      rect(ctx, lx - 13, 146, 26, 18, '#dc2626');
      rect(ctx, lx - 9, 150, 18, 8, '#7dd3fc');
      poly(ctx, [lx - 17, 147, lx + 17, 147, lx + 12, 140, lx - 12, 140], '#f8fafc');
      rect(ctx, lx + 14, 122, 1, 20, '#475569');
      poly(ctx, [lx + 15, 122, lx + 27, 126, lx + 15, 130], '#facc15');
      label(ctx, '+', lx, 160, '#ffffff', 6, 'sans-serif');
      for (let i = 0; i < 4; i++)
        line(ctx, lx + 18 + i * 2, 214 - i * 12, lx + 26 + i * 2, 214 - i * 12, '#f8fafc', 1);
      // Volleyball net.
      const vx = 230;
      rect(ctx, vx - 40, 174, 1.5, 38, '#78350f');
      rect(ctx, vx + 40, 174, 1.5, 38, '#78350f');
      rect(ctx, vx - 40, 176, 81, 12, alpha('#1e293b', 0.25));
      for (let x = vx - 40; x <= vx + 40; x += 4) line(ctx, x, 176, x, 188, alpha('#1e293b', 0.4), 0.5);
      for (let y = 176; y <= 188; y += 3) line(ctx, vx - 40, y, vx + 40, y, alpha('#1e293b', 0.4), 0.5);
      rect(ctx, vx - 40, 175, 81, 1.5, '#f8fafc');
    },
    near(ctx) {
      for (let n = 0; n < palms.length; n++) {
        const px = palms[n];
        palmTrunk(ctx, px, 218, 108, 8, '#8a5a2b', 6);
        // Black-and-red umbrella, towel, cooler, sandcastle.
        const ux = px + 120;
        rect(ctx, ux, 166, 2, 52, '#e5e7eb');
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.moveTo(ux + 1, 166);
          ctx.arc(ux + 1, 172, 30, Math.PI + (k * Math.PI) / 6, Math.PI + ((k + 1) * Math.PI) / 6);
          ctx.closePath();
          ctx.fillStyle = k % 2 ? '#111827' : '#dc2626';
          ctx.fill();
        }
        for (let k = 0; k <= 6; k++) {
          const a = Math.PI + (k * Math.PI) / 6;
          circle(ctx, ux + 1 + Math.cos(a) * 30, 172 + Math.sin(a) * 30 + 1, 1, '#f8fafc');
        }
        poly(ctx, [ux - 30, 214, ux + 6, 214, ux + 10, 219, ux - 26, 219], '#dc2626');
        for (let k = 0; k < 4; k++) rect(ctx, ux - 26 + k * 9, 214, 3, 5, '#fef2f2');
        roundRect(ctx, ux + 20, 204, 18, 14, 2, '#2563eb');
        rect(ctx, ux + 20, 204, 18, 3, '#f8fafc');
        const cx = px + 190;
        rect(ctx, cx - 12, 206, 24, 12, '#d6a45c');
        rect(ctx, cx - 7, 196, 14, 10, '#d6a45c');
        rect(ctx, cx - 3, 188, 6, 8, '#d6a45c');
        for (let k = 0; k < 4; k++) rect(ctx, cx - 12 + k * 7, 203, 3, 3, '#d6a45c');
        rect(ctx, cx - 6, 210, 4, 8, '#b7853f');
        rect(ctx, cx - 0.5, 178, 1, 10, '#57534e');
        poly(ctx, [cx + 0.5, 178, cx + 7, 180, cx + 0.5, 182], '#dc2626');
        rect(ctx, cx - 12, 206, 24, 1, alpha('#ffffff', 0.25));
        // Surfboard stuck in the sand.
        if (n !== 1) {
          roundRect(ctx, px + 60, 150, 11, 68, 5.5, '#fb7185');
          rect(ctx, px + 65, 152, 1, 64, '#fff1f2');
        }
        circle(ctx, px + 215, 214, 5, '#facc15');
        ctx.beginPath();
        ctx.moveTo(px + 215, 214);
        ctx.arc(px + 215, 214, 5, -Math.PI / 2, Math.PI / 6);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        circle(ctx, px + 213, 212, 1.2, alpha('#ffffff', 0.7));
      }
    },
    floor(ctx) {
      rect(ctx, FX0, HORIZON_Y, FW, FH, sand);
      vgrad(ctx, FX0, HORIZON_Y, FW, FH, '#e8c487', '#f5dcae');
      ctx.lineWidth = 0.6;
      for (let y = HORIZON_Y + 4, i = 0; y < FLOOR_BOTTOM; y += 3 + i * 0.6, i++) {
        ctx.beginPath();
        for (let x = FX0; x <= FX1; x += 6) {
          const yy = y + Math.sin(x / 19 + i * 1.7) * 0.8;
          if (x === FX0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = alpha('#b7853f', 0.22);
        ctx.stroke();
      }
      speckle(
        ctx,
        42,
        1600,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#b7853f', 0.4), alpha('#fffbeb', 0.6), alpha('#92400e', 0.25)],
        0.6,
      );
      const r = rng(43);
      for (let i = 0; i < 26; i++) {
        const x = FX0 + r() * FW;
        const y = r() > 0.5 ? HORIZON_Y + 2 + r() * 6 : 248 + r() * 30;
        const k = r();
        if (k < 0.45) {
          ctx.save();
          ctx.translate(x, y);
          for (let f = 0; f < 5; f++)
            poly(ctx, [0, 1, -3 + f * 1.5, -2, -2 + f * 1.5, -2], f % 2 ? '#fecdd3' : '#fda4af');
          ctx.restore();
        } else if (k < 0.6) {
          ctx.save();
          ctx.translate(x, y);
          for (let f = 0; f < 5; f++) {
            const a = (f / 5) * TAU - Math.PI / 2;
            line(ctx, 0, 0, Math.cos(a) * 3, Math.sin(a) * 1.6, '#f97316', 1.2);
          }
          ctx.restore();
        } else if (k < 0.8) oval(ctx, x, y, 1.6, 0.9, '#e7e5e4');
        else {
          for (let s = 0; s < 4; s++) {
            const fx = x + s * 12;
            oval(ctx, fx, y + (s % 2) * 3, 1.8, 0.9, alpha('#b7853f', 0.45));
          }
        }
      }
      floorFinish(ctx, 0.12);
    },
    anim: {
      sky(ctx, cam, frame) {
        for (let i = 0; i < 4; i++) {
          const x = wrap(i * 150 + frame * 0.12 - cam * 0.05, 520) - 80;
          const y = 52 + i * 14;
          oval(ctx, x, y + 2, 24, 6, alpha('#bae6fd', 0.6));
          oval(ctx, x, y, 24, 7, alpha('#ffffff', 0.85));
          oval(ctx, x + 14, y - 5, 14, 8, alpha('#ffffff', 0.85));
          oval(ctx, x - 10, y - 3, 10, 6, alpha('#ffffff', 0.85));
        }
      },
      far(ctx, cam, frame) {
        ctx.lineWidth = 1;
        for (let row = 0; row < 6; row++) {
          ctx.beginPath();
          const y = 158 + row * 8;
          for (let x = -MARGIN; x <= VIEW_WIDTH + MARGIN; x += 8) {
            const yy = y + Math.sin((x + cam * (0.15 + row * 0.04)) / 16 + frame / 14 + row) * 1.4;
            if (x === -MARGIN) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
          }
          ctx.strokeStyle = alpha('#ffffff', 0.25 + row * 0.06);
          ctx.stroke();
        }
        for (let i = 0; i < 3; i++) {
          const gx = wrap(frame * (0.5 + i * 0.15) + i * 160, 520) - 60;
          const gy = 70 + i * 18 + Math.sin(frame / 15 + i) * 4;
          bird(ctx, gx, gy, 5, Math.sin(frame / 5 + i), '#334155');
        }
      },
      mid(ctx, cam, frame) {
        const surge = Math.sin(frame / 40) * 3;
        const off = cam * PARALLAX.mid;
        ctx.beginPath();
        ctx.moveTo(-MARGIN, 212);
        for (let x = -MARGIN; x <= VIEW_WIDTH + MARGIN; x += 10)
          ctx.lineTo(x, 203 + surge + Math.sin((x + off) / 23 + frame / 30) * 1.2);
        ctx.lineTo(VIEW_WIDTH + MARGIN, 212);
        ctx.closePath();
        ctx.fillStyle = alpha('#d4b07a', 0.55);
        ctx.fill();
        ctx.beginPath();
        for (let x = -MARGIN; x <= VIEW_WIDTH + MARGIN; x += 10) {
          const y = 203 + surge + Math.sin((x + off) / 23 + frame / 30) * 1.2;
          if (x === -MARGIN) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      },
      near(ctx, cam, frame) {
        for (let n = 0; n < palms.length; n++) {
          const x = at(palms[n] + 8, 'near', cam);
          if (x < -60 || x > VIEW_WIDTH + 60) continue;
          palmCrown(ctx, x, 110, 1, '#15803d', Math.sin(frame / 50 + n) * 3);
        }
      },
    },
  };
}

// --- High Voltage Lab (Didigo) -----------------------------------------------------------------------

function lab(): StagePainter {
  const volt = '#93c5fd';
  const coils = [120, 400];
  return {
    haze: '#233785',
    hazeFar: 0.32,
    sky(ctx) {
      skyFill(ctx, '#0a0f22', '#10172d', '#1a2550');
      for (const y of [3, 10]) {
        rect(ctx, -MARGIN, y, VIEW_WIDTH + MARGIN * 2, 4, '#334155');
        rect(ctx, -MARGIN, y, VIEW_WIDTH + MARGIN * 2, 1, '#64748b');
        for (let x = -MARGIN; x < VIEW_WIDTH + MARGIN; x += 48) rect(ctx, x, y - 1, 3, 6, '#1e293b');
      }
      for (const x of [60, 180, 300]) {
        rect(ctx, x - 10, 15, 20, 4, '#1e293b');
        rect(ctx, x - 8, 19, 16, 2, '#e0f2fe');
        glow(ctx, x, 22, 30, '#bfdbfe', 0.2);
      }
    },
    far(ctx, w) {
      for (let y = 22; y < LAYER_H; y += 30)
        for (let x = -MARGIN; x < w + MARGIN; x += 40) {
          rect(ctx, x, y, 40, 30, mix('#1c2a55', '#0f172a', ((x * 3 + y) % 7) / 20));
          rect(ctx, x, y, 40, 0.8, '#2b3d73');
          rect(ctx, x, y, 0.8, 30, '#2b3d73');
          for (const [rx, ry] of [
            [3, 3],
            [37, 3],
            [3, 27],
            [37, 27],
          ])
            circle(ctx, x + rx, y + ry, 0.8, '#475a8f');
        }
      // Vertical pipes.
      for (const x of [20, 210, 440]) {
        hgrad(ctx, x, 20, 7, LAYER_H, '#475569');
        for (let y = 40; y < LAYER_H; y += 50) rect(ctx, x - 1, y, 9, 3, '#334155');
      }
      // Whiteboard with equations.
      rect(ctx, 40, 50, 110, 64, '#94a3b8');
      rect(ctx, 43, 53, 104, 58, '#dbe4f0');
      label(ctx, 'E = mc²', 70, 64, '#1d4ed8', 9, 'serif');
      label(ctx, 'V = I·R', 70, 80, '#b91c1c', 8, 'serif');
      label(ctx, '∮B·dl = μ₀I', 118, 96, '#15803d', 7, 'serif');
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(100, 64);
      for (let k = 0; k < 6; k++) ctx.lineTo(104 + k * 4, k % 2 ? 60 : 68);
      ctx.lineTo(132, 64);
      ctx.lineTo(140, 64);
      ctx.moveTo(132, 58);
      ctx.lineTo(132, 70);
      ctx.moveTo(136, 60);
      ctx.lineTo(136, 68);
      ctx.stroke();
      rect(ctx, 43, 112, 104, 3, '#64748b');
      // Warning signs.
      for (const x of [190, 420]) {
        poly(ctx, [x, 56, x + 14, 80, x - 14, 80], '#facc15');
        poly(ctx, [x, 60, x + 10.5, 78, x - 10.5, 78], '#111827');
        poly(ctx, [x, 62, x + 9, 77, x - 9, 77], '#facc15');
        label(ctx, '⚡', x, 71, '#111827', 9, 'sans-serif');
        label(ctx, 'HIGH VOLTAGE', x, 88, alpha('#facc15', 0.8), 6);
      }
      // Machine bank of dials and lights (lights blink per frame).
      rect(ctx, 270, 60, 120, 140, '#1e293b');
      rect(ctx, 274, 64, 112, 132, '#0f172a');
      for (let i = 0; i < 4; i++) {
        circle(ctx, 290 + i * 26, 82, 9, '#cbd5e1');
        circle(ctx, 290 + i * 26, 82, 7.5, '#f8fafc');
        line(
          ctx,
          290 + i * 26,
          82,
          290 + i * 26 + Math.cos(i * 1.7) * 6,
          82 + Math.sin(i * 1.7) * 6,
          '#dc2626',
          0.8,
        );
      }
      for (let i = 0; i < 6; i++) {
        rect(ctx, 284 + i * 16, 150, 6, 30, '#334155');
        rect(ctx, 284 + i * 16, 160 + (i % 3) * 5, 6, 3, '#94a3b8');
      }
    },
    mid(ctx) {
      sag(ctx, coils[0] + 14, 120, coils[1] - 14, 120, 40, '#0f172a', 2.5);
      sag(ctx, coils[0] + 14, 130, 250, 214, 0, '#1e293b', 2);
      for (const x of coils) {
        // Tesla coil.
        roundRect(ctx, x - 22, 196, 44, 24, 3, '#1e293b');
        rect(ctx, x - 22, 196, 44, 3, '#475569');
        rect(ctx, x - 16, 204, 8, 6, '#facc15');
        rect(ctx, x - 6, 120, 12, 76, '#7c2d12');
        for (let y = 122; y < 194; y += 2.5)
          rect(ctx, x - 6.5, y, 13, 1.4, y % 5 < 2.5 ? '#d97706' : '#b45309');
        for (let y = 122; y < 194; y += 2.5) rect(ctx, x - 6.5, y, 13, 0.6, alpha('#000000', 0.25));
        oval(ctx, x, 112, 26, 9, '#94a3b8');
        oval(ctx, x, 110, 24, 6, '#cbd5e1');
        oval(ctx, x - 8, 108, 9, 2, alpha('#ffffff', 0.7));
        rect(ctx, x - 1, 96, 2, 10, '#cbd5e1');
        circle(ctx, x, 96, 2.5, '#e2e8f0');
      }
      // Server rack (LEDs blink per frame).
      const sx = 250;
      rect(ctx, sx - 22, 80, 44, 140, '#0b1020');
      rect(ctx, sx - 22, 80, 44, 2, '#334155');
      for (let y = 86; y < 214; y += 10) {
        rect(ctx, sx - 19, y, 38, 8, '#1e293b');
        rect(ctx, sx - 19, y, 38, 0.8, '#334155');
        for (let k = 0; k < 8; k++) rect(ctx, sx - 4 + k * 2, y + 3, 1, 3, '#0f172a');
      }
      // Desk with two monitors.
      const dx = 500;
      rect(ctx, dx - 44, 178, 88, 4, '#334155');
      rect(ctx, dx - 40, 182, 3, 38, '#1e293b');
      rect(ctx, dx + 37, 182, 3, 38, '#1e293b');
      for (const mx of [dx - 20, dx + 20]) {
        rect(ctx, mx - 2, 166, 4, 12, '#1e293b');
        rect(ctx, mx - 8, 176, 16, 2, '#1e293b');
        roundRect(ctx, mx - 18, 138, 36, 28, 2, '#0f172a');
        rect(ctx, mx - 16, 140, 32, 24, '#052e16');
      }
      rect(ctx, dx - 14, 174, 28, 4, '#475569');
    },
    near(ctx, w) {
      for (let x = 30, n = 0; x < w + MARGIN; x += 220, n++) {
        // Plasma tube chamber (lightning animates).
        rect(ctx, x - 26, 120, 52, 8, '#334155');
        rect(ctx, x - 26, 206, 52, 14, '#334155');
        rect(ctx, x - 26, 206, 52, 2, '#64748b');
        rect(ctx, x - 22, 128, 44, 78, alpha('#93c5fd', 0.12));
        rect(ctx, x - 22, 128, 3, 78, alpha('#ffffff', 0.22));
        rect(ctx, x + 16, 128, 2, 78, alpha('#ffffff', 0.1));
        for (const bx of [x - 24, x + 22]) rect(ctx, bx, 128, 2, 78, '#475569');
        circle(ctx, x, 130, 4, '#64748b');
        circle(ctx, x, 204, 4, '#64748b');
        label(ctx, `TX-${n + 1}`, x, 213, '#facc15', 6);
        // Workbench with beakers.
        const bx = x + 100;
        rect(ctx, bx - 46, 180, 92, 5, '#475569');
        rect(ctx, bx - 46, 180, 92, 1, '#94a3b8');
        rect(ctx, bx - 42, 185, 3, 35, '#334155');
        rect(ctx, bx + 39, 185, 3, 35, '#334155');
        rect(ctx, bx - 40, 204, 80, 3, '#334155');
        const liquids = ['#22c55e', '#e879f9', '#38bdf8'];
        liquids.forEach((c, i) => {
          const fx = bx - 30 + i * 16;
          poly(
            ctx,
            [fx - 2, 164, fx + 2, 164, fx + 2, 170, fx + 6, 180, fx - 6, 180, fx - 2, 170],
            alpha('#e0f2fe', 0.35),
          );
          poly(ctx, [fx - 4, 175, fx + 4, 175, fx + 6, 180, fx - 6, 180], c);
          glow(ctx, fx, 176, 10, c, 0.25);
        });
        rect(ctx, bx + 18, 168, 20, 12, '#b91c1c');
        rect(ctx, bx + 18, 168, 20, 2, '#ef4444');
        rect(ctx, bx + 25, 165, 6, 3, '#18181b');
        line(ctx, bx + 6, 178, bx + 14, 170, '#a1a1aa', 1.5);
        // Floor cables and a hazard bollard.
        sag(ctx, x + 26, 214, bx - 46, 218, -1, '#020617', 2);
        sag(ctx, bx + 46, 219, x + 194, 214, -2, '#1e3a8a', 1.5);
        rect(ctx, x + 170, 190, 8, 30, '#facc15');
        for (let k = 0; k < 4; k++)
          poly(
            ctx,
            [x + 170, 194 + k * 7, x + 178, 190 + k * 7, x + 178, 193 + k * 7, x + 170, 197 + k * 7],
            '#111827',
          );
        roundRect(ctx, x + 186, 196, 8, 22, 3, '#dc2626');
        rect(ctx, x + 188, 192, 4, 4, '#18181b');
      }
    },
    floor(ctx) {
      rect(ctx, FX0, HORIZON_Y, FW, FH, '#242e50');
      const ys = [HORIZON_Y, ...depthRows(6)];
      for (let x = FX0, c = 0; x < FX1; x += 40, c++)
        for (let i = 0; i < ys.length - 1; i++) {
          const y0 = ys[i];
          const h = ys[i + 1] - y0;
          rect(ctx, x + 0.6, y0 + 0.4, 39, h - 0.4, (c + i) % 2 ? '#2a355d' : '#283258');
          if ((c + i) % 3 === 0) {
            rect(ctx, x + 4, y0 + h * 0.2, 32, h * 0.6, '#151c36');
            for (let gx = x + 6; gx < x + 35; gx += 3) rect(ctx, gx, y0 + h * 0.22, 0.7, h * 0.56, '#3b4a7a');
            glow(ctx, x + 20, y0 + h / 2, 12, volt, 0.08);
          } else
            for (let gx = x + 3; gx < x + 37; gx += 5)
              for (let gy = 0; gy < 3; gy++) {
                const yy = y0 + h * (0.2 + gy * 0.3);
                line(ctx, gx, yy, gx + 2, yy - h * 0.06, alpha('#94a3b8', 0.22), 0.6);
              }
          for (const [rx, ry] of [
            [3, 0.15],
            [37, 0.15],
            [3, 0.85],
            [37, 0.85],
          ])
            circle(ctx, x + rx, y0 + h * ry, 0.6, '#64748b');
        }
      for (let x = FX0; x < FX1; x += 8)
        poly(
          ctx,
          [x, HORIZON_Y + 1, x + 4, HORIZON_Y + 1, x + 6, HORIZON_Y + 4, x + 2, HORIZON_Y + 4],
          alpha('#facc15', 0.6),
        );
      sheen(ctx, 44, 14, volt, 0.08);
      floorFinish(ctx, 0.2);
    },
    anim: {
      far(ctx, cam, frame) {
        const ox = at(270, 'far', cam);
        if (ox < -130 || ox > VIEW_WIDTH + 10) return;
        for (let row = 0; row < 3; row++)
          for (let k = 0; k < 10; k++) {
            const on = noise(k * 7 + row * 31 + Math.floor(frame / 15)) > 0.5;
            rect(
              ctx,
              ox + 14 + k * 10,
              104 + row * 12,
              5,
              4,
              on ? ['#ef4444', '#22c55e', '#facc15'][row] : '#1e293b',
            );
          }
      },
      mid(ctx, cam, frame) {
        const zap = Math.floor(frame / 3);
        for (const [i, cx] of coils.entries()) {
          const x = at(cx, 'mid', cam);
          if (x < -80 || x > VIEW_WIDTH + 80) continue;
          for (let b = 0; b < 3; b++) {
            if (noise(zap * 3 + b + i * 17) < 0.35) continue;
            const a = -Math.PI / 2 + (noise(zap + b * 5 + i) - 0.5) * 2.4;
            ctx.beginPath();
            let px = x;
            let py = 106;
            ctx.moveTo(px, py);
            for (let s = 1; s <= 6; s++) {
              px = x + Math.cos(a) * s * 7 + (noise(zap * 11 + s + b * 3) - 0.5) * 8;
              py = 106 + Math.sin(a) * s * 7 + (noise(zap * 13 + s + b) - 0.5) * 8;
              ctx.lineTo(px, py);
            }
            ctx.strokeStyle = alpha('#bfdbfe', 0.35);
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.strokeStyle = '#eff6ff';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          glow(ctx, x, 106, 34, volt, 0.22 + noise(zap + i) * 0.12);
        }
        const sx = at(250, 'mid', cam);
        if (sx > -30 && sx < VIEW_WIDTH + 30)
          for (let y = 86, row = 0; y < 214; y += 10, row++)
            for (let k = 0; k < 3; k++) {
              const on = noise(row * 9 + k + Math.floor(frame / 10) * 0.37) > 0.4;
              rect(ctx, sx - 16 + k * 4, y + 3, 2, 2, on ? (k === 2 ? '#f59e0b' : '#22c55e') : '#14532d');
            }
        const dx = at(500, 'mid', cam);
        if (dx > -60 && dx < VIEW_WIDTH + 60)
          for (const [j, mx] of [dx - 20, dx + 20].entries()) {
            ctx.beginPath();
            for (let k = 0; k <= 30; k++) {
              const y =
                152 +
                Math.sin(k / (j ? 2 : 3.5) + frame / (j ? 6 : 10)) *
                  (j ? 4 : 7) *
                  (j ? noise(k + frame) * 0.6 + 0.4 : 1);
              if (k === 0) ctx.moveTo(mx - 15 + k, y);
              else ctx.lineTo(mx - 15 + k, y);
            }
            ctx.strokeStyle = j ? '#fbbf24' : '#4ade80';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
      },
      near(ctx, cam, frame) {
        for (let x = 30, n = 0; x < NEAR_W + MARGIN; x += 220, n++) {
          const px = at(x, 'near', cam);
          if (px < -140 || px > VIEW_WIDTH + 30) continue;
          ctx.beginPath();
          ctx.moveTo(px, 132);
          for (let s = 1; s <= 7; s++)
            ctx.lineTo(
              px + Math.sin(frame / 3 + s * 2.1 + n) * 12 * noise(s + Math.floor(frame / 2)),
              132 + s * 10,
            );
          ctx.strokeStyle = alpha('#93c5fd', 0.4);
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.strokeStyle = '#eff6ff';
          ctx.lineWidth = 1;
          ctx.stroke();
          const bx = px + 100;
          for (let i = 0; i < 3; i++) {
            const t = ((frame + i * 17 + n * 9) % 40) / 40;
            circle(
              ctx,
              bx - 30 + i * 16 + Math.sin(t * 9) * 1,
              176 - t * 14,
              0.8 + t * 0.6,
              alpha('#ffffff', 0.7 * (1 - t)),
            );
          }
        }
      },
    },
  };
}

// --- Pumpkin Hollow (Drica) ---------------------------------------------------------------------------

function jackOLantern(ctx: Ctx2D, x: number, y: number, s: number, lit: number) {
  oval(ctx, x, y, 12 * s, 9 * s, '#ea580c');
  oval(ctx, x - 5 * s, y, 5 * s, 8.5 * s, '#f97316');
  oval(ctx, x + 5 * s, y, 5 * s, 8.5 * s, '#f97316');
  oval(ctx, x, y, 4 * s, 9 * s, '#fb923c');
  rect(ctx, x - 1.2 * s, y - 12 * s, 2.4 * s, 4 * s, '#3f6212');
  const face = mix('#7c2d12', '#fef08a', lit);
  poly(ctx, [x - 7 * s, y - 1 * s, x - 3 * s, y - 1 * s, x - 5 * s, y - 5 * s], face);
  poly(ctx, [x + 7 * s, y - 1 * s, x + 3 * s, y - 1 * s, x + 5 * s, y - 5 * s], face);
  poly(
    ctx,
    [
      x - 7 * s,
      y + 2 * s,
      x + 7 * s,
      y + 2 * s,
      x + 4 * s,
      y + 6 * s,
      x + 1 * s,
      y + 4 * s,
      x - 2 * s,
      y + 6 * s,
      x - 5 * s,
      y + 4 * s,
    ],
    face,
  );
}

function pumpkin(ctx: Ctx2D, x: number, y: number, s: number, color: string) {
  oval(ctx, x, y, 9 * s, 6.5 * s, dark(color, 0.15));
  oval(ctx, x - 3.5 * s, y, 4 * s, 6.3 * s, color);
  oval(ctx, x + 3.5 * s, y, 4 * s, 6.3 * s, color);
  oval(ctx, x, y, 3 * s, 6.5 * s, light(color, 0.12));
  rect(ctx, x - 0.8 * s, y - 8.5 * s, 1.6 * s, 3 * s, '#4d7c0f');
}

function pumpkinHollow(): StagePainter {
  const lanterns = [60, 290, 520];
  return {
    haze: '#884267',
    hazeFar: 0.3,
    sky(ctx) {
      skyFill(ctx, '#251c48', '#884267', '#f39750');
      stars(ctx, 61, 60, -MARGIN, VIEW_WIDTH + MARGIN, 90, 0.8);
      moon(ctx, 272, 74, 22, '#fdba74', '#fde3c4');
      streakClouds(ctx, 62, 6, -MARGIN, VIEW_WIDTH, 90, 150, '#5b2a5e', '#f39750', 0.5);
      birds(ctx, 63, 3, 230, 60, '#1c1430');
    },
    far(ctx, w) {
      hills(ctx, w, 186, 40, 64, '#4a2c55');
      hills(ctx, w, 200, 26, 65, '#3b2647');
      // Farmhouse, barn and windmill silhouettes.
      const fx = 120;
      rect(ctx, fx - 20, 158, 40, 28, '#2a1d38');
      poly(ctx, [fx - 24, 158, fx, 140, fx + 24, 158], '#2a1d38');
      rect(ctx, fx - 10, 166, 6, 7, '#fbbf24');
      rect(ctx, fx + 4, 166, 6, 7, '#fbbf24');
      glow(ctx, fx, 170, 20, '#fbbf24', 0.25);
      rect(ctx, fx + 10, 138, 4, 10, '#2a1d38');
      const bx = 190;
      rect(ctx, bx - 22, 156, 44, 32, '#3a1f35');
      poly(ctx, [bx - 26, 158, bx - 16, 142, bx + 16, 142, bx + 26, 158], '#3a1f35');
      line(ctx, bx - 10, 170, bx + 10, 188, '#4c2b45', 1);
      line(ctx, bx + 10, 170, bx - 10, 188, '#4c2b45', 1);
      const wx = 340;
      poly(ctx, [wx - 3, 186, wx - 1.5, 140, wx + 1.5, 140, wx + 3, 186], '#2a1d38');
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2) + 0.4;
        line(ctx, wx, 140, wx + Math.cos(a) * 18, 140 + Math.sin(a) * 18, '#2a1d38', 2.5);
      }
      // Bare trees.
      for (const [x, h] of [
        [40, 60],
        [260, 46],
        [430, 54],
      ]) {
        line(ctx, x, 196, x, 196 - h, '#22172e', 3);
        for (let k = 0; k < 5; k++) {
          const y = 196 - h * (0.5 + k * 0.1);
          const d = (k % 2 ? 1 : -1) * (8 + k * 2);
          line(ctx, x, y, x + d, y - 10, '#22172e', 1.4);
          line(ctx, x + d * 0.7, y - 7, x + d * 0.7 + (d > 0 ? 4 : -4), y - 14, '#22172e', 0.8);
        }
      }
    },
    mid(ctx, w) {
      // Cornfield.
      const r = rng(66);
      for (let x = -MARGIN; x < w + MARGIN; x += 5 + r() * 3) {
        const h = 34 + r() * 18;
        const base = 206;
        line(ctx, x, base, x + (r() - 0.5) * 3, base - h, '#6b5a2a', 1.2);
        for (let k = 0; k < 3; k++) {
          const y = base - h * (0.3 + k * 0.22);
          const d = (k % 2 ? 1 : -1) * (5 + r() * 4);
          sag(ctx, x, y, x + d, y + 3, -3, '#7c6a30', 1);
        }
        if (r() > 0.6) oval(ctx, x + 1, base - h * 0.55, 1.5, 3.5, '#ca8a04');
      }
      vgrad(ctx, -MARGIN, 160, w + MARGIN * 2, 50, alpha('#251c48', 0), alpha('#251c48', 0.35));
      // Fence.
      for (let x = -MARGIN; x < w + MARGIN; x += 34) {
        rect(ctx, x, 184, 4, 36, '#4a3328');
        rect(ctx, x, 184, 4, 1.5, '#6b4a3a');
      }
      rect(ctx, -MARGIN, 190, w + MARGIN * 2, 3, '#5b3f31');
      rect(ctx, -MARGIN, 204, w + MARGIN * 2, 3, '#5b3f31');
      // Hay bales.
      for (const x of [90, 420]) {
        roundRect(ctx, x - 18, 196, 36, 22, 6, '#ca8a04');
        for (let k = 0; k < 6; k++)
          line(ctx, x - 16, 200 + k * 3, x + 16, 200 + k * 3, alpha('#854d0e', 0.6), 0.6);
        oval(ctx, x - 18, 207, 5, 11, '#a16207');
        pumpkin(ctx, x + 8, 190, 0.7, '#f97316');
      }
      // Scarecrow.
      const sx = 250;
      rect(ctx, sx - 1.5, 140, 3, 80, '#5b3f31');
      rect(ctx, sx - 26, 158, 52, 3, '#5b3f31');
      poly(ctx, [sx - 14, 156, sx + 14, 156, sx + 12, 188, sx - 12, 188], '#7c2d12');
      for (let k = 0; k < 3; k++) rect(ctx, sx - 12 + k * 8, 156, 1, 32, '#9a3412');
      poly(ctx, [sx - 26, 158, sx - 14, 156, sx - 14, 166, sx - 24, 166], '#7c2d12');
      poly(ctx, [sx + 26, 158, sx + 14, 156, sx + 14, 166, sx + 24, 166], '#7c2d12');
      for (const d of [-28, 26])
        for (let k = 0; k < 3; k++)
          line(ctx, sx + d, 162, sx + d + (d > 0 ? 3 : -3), 160 + k * 3, '#eab308', 0.8);
      circle(ctx, sx, 148, 8, '#fde68a');
      rect(ctx, sx - 3.5, 146, 2, 2, '#1c1917');
      rect(ctx, sx + 1.5, 146, 2, 2, '#1c1917');
      line(ctx, sx - 3, 152, sx + 3, 152, '#1c1917', 0.8);
      poly(ctx, [sx - 14, 142, sx + 14, 142, sx + 6, 138, sx + 4, 130, sx - 5, 130, sx - 7, 138], '#3f2a1f');
      rect(ctx, sx - 7, 137, 14, 2, '#b91c1c');
      // Crow.
      oval(ctx, sx + 22, 154, 4, 2.5, '#111827');
      circle(ctx, sx + 25, 152, 1.8, '#111827');
      poly(ctx, [sx + 26.5, 152, sx + 29, 152.5, sx + 26.5, 153], '#f59e0b');
    },
    near(ctx, w) {
      const r = rng(67);
      // Vines and pumpkin patch.
      for (let x = -MARGIN; x < w + MARGIN; x += 16)
        sag(ctx, x, 214 + r() * 4, x + 16, 214 + r() * 4, 2, '#3f6212', 1);
      for (let x = -MARGIN; x < w + MARGIN; x += 22 + r() * 18) {
        const k = r();
        oval(ctx, x + 4, 212, 7, 3.5, '#365314', r());
        if (k > 0.35)
          pumpkin(
            ctx,
            x,
            214 - r() * 2,
            0.7 + r() * 0.8,
            ['#f97316', '#ea580c', '#fb923c', '#fbbf24'][Math.floor(r() * 4)],
          );
      }
      for (const x of lanterns) {
        // Lantern post (the jack-o'-lantern hangs and bobs per frame).
        rect(ctx, x - 3, 118, 6, 102, '#302238');
        rect(ctx, x - 31, 118, 34, 3, '#302238');
        line(ctx, x - 4, 128, x - 14, 121, '#302238', 2);
        // Wheelbarrow of pumpkins.
        const wx = x + 110;
        poly(ctx, [wx - 26, 196, wx + 18, 196, wx + 12, 210, wx - 20, 210], '#57534e');
        rect(ctx, wx - 26, 196, 44, 2, '#78716c');
        circle(ctx, wx + 18, 214, 6, '#1c1917');
        circle(ctx, wx + 18, 214, 2, '#78716c');
        line(ctx, wx - 26, 200, wx - 42, 192, '#5b3f31', 2);
        line(ctx, wx - 18, 210, wx - 20, 220, '#44403c', 2);
        pumpkin(ctx, wx - 12, 192, 0.9, '#f97316');
        pumpkin(ctx, wx + 4, 191, 1, '#fb923c');
        pumpkin(ctx, wx - 4, 186, 0.7, '#fbbf24');
      }
      // Signpost.
      const px = 420;
      rect(ctx, px - 2, 170, 4, 50, '#4a3328');
      poly(ctx, [px - 30, 170, px + 26, 170, px + 34, 178, px + 26, 186, px - 30, 186], '#7c4a2a');
      label(ctx, 'PUMPKIN HOLLOW', px, 178, '#fed7aa', 7);
    },
    floor(ctx) {
      vgrad(ctx, FX0, HORIZON_Y, FW, FH, '#4f3536', '#60403e');
      speckle(
        ctx,
        68,
        1500,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#2a1d1f', 0.4), alpha('#8a6352', 0.35)],
        0.8,
      );
      const r = rng(69);
      for (let i = 0; i < 260; i++) {
        const x = FX0 + r() * FW;
        const y = HORIZON_Y + 1 + r() * (FH - 1);
        if (Math.abs(y - FEET_Y) < 6 && r() > 0.3) continue;
        const c = ['#c2410c', '#ea580c', '#b91c1c', '#ca8a04', '#92400e'][Math.floor(r() * 5)];
        oval(ctx, x, y, 2.2 + r() * 1.5, 0.9 + r() * 0.6, alpha(c, 0.85), r() * TAU);
        line(ctx, x - 1.5, y, x + 1.5, y, alpha(dark(c, 0.3), 0.6), 0.3);
      }
      for (let x = FX0; x < FX1; x += 3 + r() * 5) {
        const h = 2 + r() * 4;
        poly(
          ctx,
          [x, HORIZON_Y + 3, x + 1, HORIZON_Y + 3 - h, x + 2, HORIZON_Y + 3],
          r() > 0.5 ? '#3f6212' : '#365314',
        );
      }
      for (let i = 0; i < 40; i++) oval(ctx, FX0 + r() * FW, HORIZON_Y + 4 + r() * FH, 1.2, 0.7, '#78716c');
      floorFinish(ctx, 0.16);
    },
    anim: {
      sky(ctx, _cam, frame) {
        for (let i = 0; i < 3; i++) {
          const x = wrap(frame * (0.4 + i * 0.13) + i * 140, 480) - 60;
          const y = 60 + i * 22 + Math.sin(frame / 11 + i * 2) * 6;
          const f = Math.sin(frame / 3 + i);
          poly(
            ctx,
            [x - 7, y - 3 * f, x - 3, y, x, y - 1, x + 3, y, x + 7, y - 3 * f, x + 2, y + 2, x - 2, y + 2],
            '#1c1430',
          );
        }
      },
      mid(ctx, cam, frame) {
        for (let i = 0; i < 10; i++) {
          const x = wrap(i * 61 + Math.sin(frame / 50 + i) * 20 - cam * PARALLAX.mid, 420) - 30;
          const y = 160 + Math.sin(frame / 37 + i * 1.7) * 18 + (i % 3) * 10;
          const a = 0.5 + 0.5 * Math.sin(frame / 9 + i * 2.3);
          rect(ctx, x, y, 1.5, 1.5, alpha('#fef08a', a));
          if (a > 0.7) rect(ctx, x - 1, y - 1, 3.5, 3.5, alpha('#fef08a', 0.2));
        }
      },
      near(ctx, cam, frame) {
        for (const [i, lx] of lanterns.entries()) {
          const x = at(lx, 'near', cam);
          if (x < -60 || x > VIEW_WIDTH + 40) continue;
          const bob = Math.sin(frame / 25 + i) * 2;
          line(ctx, x - 28, 121, x - 28, 131 + bob, '#1c1917', 0.8);
          const lit = 0.7 + noise(Math.floor(frame / 4) + i * 13) * 0.3;
          glow(ctx, x - 28, 141 + bob, 26, '#fb923c', 0.22 * lit);
          jackOLantern(ctx, x - 28, 141 + bob, 1, lit);
        }
      },
    },
  };
}

// --- $1.99 Store (Astephanie) -------------------------------------------------------------------------

function dollarStore(): StagePainter {
  const goods = stock(81, 53, [
    '#ef4444',
    '#f59e0b',
    '#22c55e',
    '#3b82f6',
    '#a855f7',
    '#ec4899',
    '#14b8a6',
    '#facc15',
  ]);
  const purple = '#7e22ce';
  return {
    haze: '#d4d4d8',
    hazeFar: 0.3,
    hazeMid: 0.2,
    sky(ctx) {
      skyFill(ctx, '#a1a1aa', '#d4d4d8', '#e4e4e7');
    },
    far(ctx, w) {
      // Drop ceiling.
      rect(ctx, -MARGIN, 0, w + MARGIN * 2, 28, '#e4e4e7');
      for (let x = -MARGIN; x < w + MARGIN; x += 30) rect(ctx, x, 0, 1, 28, '#a1a1aa');
      for (const y of [9, 19, 28]) rect(ctx, -MARGIN, y, w + MARGIN * 2, 1, '#a1a1aa');
      speckle(ctx, 82, 300, -MARGIN, w + MARGIN, 0, 28, [alpha('#71717a', 0.3)], 0.6);
      for (let x = 0; x < w + MARGIN; x += 120) {
        rect(ctx, x - 2, 6, 74, 8, '#a1a1aa');
        rect(ctx, x, 8, 70, 5, '#9ca3af');
      }
      vgrad(ctx, -MARGIN, 28, w + MARGIN * 2, LAYER_H - 28, '#f4f4f5', '#d4d4d8');
      rect(ctx, -MARGIN, 150, w + MARGIN * 2, 3, purple);
      // Pegboard walls with hanging goods.
      const r = rng(83);
      for (const px of [-MARGIN, 250]) {
        const pw = 210;
        rect(ctx, px, 46, pw, 104, '#d6b98c');
        for (let y = 50; y < 148; y += 6)
          for (let x = px + 3; x < px + pw; x += 6) rect(ctx, x, y, 1, 1, '#a68558');
        for (let y = 56; y < 140; y += 26)
          for (let x = px + 10; x < px + pw - 10; x += 18) {
            const k = Math.floor(r() * 5);
            const c = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#ec4899', '#a855f7'][Math.floor(r() * 6)];
            line(ctx, x, y, x, y + 3, '#71717a', 0.8);
            if (k === 0) {
              // Blister pack.
              rect(ctx, x - 6, y + 3, 12, 16, '#f8fafc');
              rect(ctx, x - 6, y + 3, 12, 3, c);
              roundRect(ctx, x - 4, y + 8, 8, 9, 2, alpha(c, 0.8));
            } else if (k === 1) {
              // Flip-flops.
              oval(ctx, x - 3, y + 12, 3, 8, c);
              oval(ctx, x + 3, y + 12, 3, 8, c);
              line(ctx, x - 3, y + 6, x - 3, y + 10, '#fafafa', 0.8);
            } else if (k === 2) {
              // Sunglasses.
              rect(ctx, x - 8, y + 5, 16, 1, c);
              oval(ctx, x - 4, y + 8, 3.5, 2.5, '#18181b');
              oval(ctx, x + 4, y + 8, 3.5, 2.5, '#18181b');
            } else if (k === 3) {
              // Spatula / ladle.
              rect(ctx, x - 0.8, y + 3, 1.6, 12, c);
              roundRect(ctx, x - 3.5, y + 14, 7, 7, 1.5, c);
            } else {
              // Plush toy in a bag.
              circle(ctx, x, y + 12, 6, c);
              circle(ctx, x - 4, y + 7, 2, c);
              circle(ctx, x + 4, y + 7, 2, c);
              rect(ctx, x - 2, y + 11, 1, 1, '#18181b');
              rect(ctx, x + 1, y + 11, 1, 1, '#18181b');
            }
          }
      }
      for (const [x, t, c] of [
        [100, 'SALE', '#dc2626'],
        [350, 'EVERYTHING $1.99', '#7e22ce'],
      ] as const) {
        roundRect(ctx, x - 40, 34, 80, 12, 2, c);
        label(ctx, t, x, 40.5, '#fef08a', 8);
      }
      // Security dome and clock.
      circle(ctx, 225, 38, 9, '#52525b');
      circle(ctx, 225, 38, 7.5, '#a1a1aa');
      circle(ctx, 222, 35, 2.5, alpha('#ffffff', 0.8));
      circle(ctx, 455, 60, 8, '#f8fafc');
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(455, 60, 8, 0, TAU);
      ctx.stroke();
      line(ctx, 455, 60, 455, 55, '#18181b', 1);
      line(ctx, 455, 60, 459, 61, '#18181b', 1);
      // Wall shelf below the pegboards.
      rect(ctx, -MARGIN, 150, w + MARGIN * 2, 74, '#c4b5fd');
      for (let x = -MARGIN; x < w + MARGIN; x += 60) rect(ctx, x, 150, 1, 74, alpha('#7e22ce', 0.3));
    },
    mid(ctx) {
      // Purple banner (balloons bob per frame).
      const bx = 240;
      line(ctx, bx - 100, 0, bx - 100, 30, '#71717a', 0.6);
      line(ctx, bx + 100, 0, bx + 100, 30, '#71717a', 0.6);
      rect(ctx, bx - 110, 30, 220, 34, purple);
      rect(ctx, bx - 110, 30, 220, 3, '#a855f7');
      rect(ctx, bx - 110, 61, 220, 3, '#581c87');
      for (let x = bx - 104; x < bx + 106; x += 12) circle(ctx, x, 35, 1, '#fde047');
      label(ctx, '$1.99', bx, 49, '#facc15', 22);
      label(ctx, 'LOJA DE R$ 1,99', bx, 59, '#f5d0fe', 6);
      // Hanging starburst promos.
      for (const [x, t] of [
        [70, 'SALE!'],
        [430, 'NEW!'],
      ] as const) {
        line(ctx, x, 0, x, 70, '#71717a', 0.5);
        const pts: number[] = [];
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * TAU;
          const rr = k % 2 ? 14 : 19;
          pts.push(x + Math.cos(a) * rr, 86 + Math.sin(a) * rr);
        }
        poly(ctx, pts, '#fde047');
        label(ctx, t, x, 86, '#dc2626', 9);
      }
      // Checkout counter.
      const cx = 470;
      rect(ctx, cx - 50, 170, 100, 50, '#a855f7');
      rect(ctx, cx - 50, 166, 100, 5, '#3f3f46');
      rect(ctx, cx - 46, 167, 60, 2, '#18181b');
      roundRect(ctx, cx + 18, 146, 26, 20, 2, '#27272a');
      rect(ctx, cx + 22, 138, 18, 9, '#3f3f46');
      rect(ctx, cx + 24, 140, 14, 5, '#065f46');
      label(ctx, '1,99', cx + 31, 142.5, '#6ee7b7', 4);
      rect(ctx, cx - 72, 150, 18, 70, '#52525b');
      for (let row = 0; row < 5; row++)
        for (let k = 0; k < 3; k++)
          rect(
            ctx,
            cx - 70 + k * 5.5,
            153 + row * 13,
            4.5,
            10,
            ['#ef4444', '#facc15', '#22c55e', '#3b82f6'][(row + k) % 4],
          );
      label(ctx, 'CAIXA', cx, 195, '#fdf4ff', 8);
    },
    near(ctx, w) {
      for (let x = -20, n = 0; x < w + MARGIN; x += 140, n++) {
        const sx = x;
        rect(ctx, sx, 92, 108, 128, '#9ca3af');
        rect(ctx, sx + 4, 96, 100, 124, '#e5e7eb');
        rect(ctx, sx + 4, 96, 100, 124, alpha('#000000', 0.03));
        rect(ctx, sx - 2, 88, 112, 6, purple);
        label(ctx, ['TOYS', 'KITCHEN', 'BEAUTY', 'PARTY', 'SCHOOL'][n % 5], sx + 54, 91, '#fef08a', 5);
        for (let row = 0; row < 4; row++) {
          const y = 122 + row * 27;
          shelfRow(ctx, goods, sx + 6, y, 96, n * 11 + row * 7, true);
          rect(ctx, sx + 4, y, 100, 3, '#6b7280');
          rect(ctx, sx + 4, y, 100, 0.8, '#d1d5db');
          rect(ctx, sx + 37, y + 3, 20, 6, '#fde047');
          label(ctx, '$1.99', sx + 47, y + 6.2, '#111827', 5, 'sans-serif');
        }
        // Soft wash keeps the busy shelves behind the fighters.
        rect(ctx, sx + 4, 96, 100, 124, alpha('#f4f4f5', 0.35));
        // Bargain bin with balls, and stacked buckets.
        const bx = sx + 122;
        for (let k = 0; k < 7; k++)
          circle(
            ctx,
            bx - 10 + (k % 4) * 7,
            196 - Math.floor(k / 4) * 5,
            4,
            ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#ec4899'][k % 5],
          );
        poly(ctx, [bx - 15, 198, bx + 15, 198, bx + 12, 220, bx - 12, 220], '#a1a1aa');
        for (let k = 0; k < 4; k++) rect(ctx, bx - 13 + k * 8, 200, 1, 20, '#71717a');
        rect(ctx, bx - 15, 198, 30, 2, '#d4d4d8');
        if (n % 2) {
          for (let k = 0; k < 3; k++)
            poly(
              ctx,
              [bx + 20, 206 - k * 6, bx + 34, 206 - k * 6, bx + 32, 220 - k * 6, bx + 22, 220 - k * 6],
              ['#f472b6', '#38bdf8', '#a3e635'][k],
            );
        }
      }
    },
    floor(ctx) {
      tileFloor(ctx, 84, 24, 7, ['#e4e4e7', '#d4d4d8'], '#a1a1aa', true, 0.04);
      speckle(
        ctx,
        85,
        1200,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#71717a', 0.25), alpha('#ffffff', 0.5)],
        0.6,
      );
      sheen(ctx, 86, 24, '#ffffff', 0.35);
      const r = rng(87);
      for (let i = 0; i < 30; i++) {
        const x = FX0 + r() * FW;
        const y = HORIZON_Y + 4 + r() * (FH - 6);
        line(ctx, x, y, x + 4 + r() * 8, y + (r() - 0.5) * 1.5, alpha('#52525b', 0.25), 0.5);
      }
      floorFinish(ctx, 0.12);
    },
    anim: {
      far(ctx, cam, frame) {
        const off = cam * PARALLAX.far;
        for (let x = 0, k = 0; x < FAR_W + MARGIN; x += 120, k++) {
          const sx = x - off;
          if (sx < -80 || sx > VIEW_WIDTH + 10) continue;
          const broken = k % 4 === 2;
          const on = !broken || (frame % 53 > 8 && noise(Math.floor(frame / 3)) > 0.15);
          rect(ctx, sx, 8, 70, 5, on ? '#f8fafc' : '#9ca3af');
          if (on) {
            rect(ctx, sx - 2, 13, 74, 3, alpha('#e0f2fe', 0.35));
            rect(ctx, sx + 4, 16, 62, 4, alpha('#e0f2fe', 0.15));
          }
        }
      },
      mid(ctx, cam, frame) {
        const bx = at(240, 'mid', cam);
        for (const [dx, color] of [
          [-128, '#a855f7'],
          [128, '#ec4899'],
          [-140, '#facc15'],
        ] as const) {
          const by = 46 + Math.sin(frame / 20 + dx) * 4 + (dx === -140 ? 8 : 0);
          sag(ctx, bx + dx, by + 10, bx + dx + (dx > 0 ? -8 : 8), 66, 2, '#52525b', 0.6);
          oval(ctx, bx + dx, by, 9, 11, color);
          oval(ctx, bx + dx - 3, by - 4, 2.5, 3.5, alpha('#ffffff', 0.5));
          poly(ctx, [bx + dx - 1.5, by + 11, bx + dx + 1.5, by + 11, bx + dx, by + 13], color);
        }
      },
      near(ctx, cam, frame) {
        const cx = wrap(frame * 0.5 - cam * PARALLAX.near, 700) - 110;
        rect(ctx, cx + 2, 196, 26, 10, alpha('#a1a1aa', 0.25));
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx, 192, 30, 14);
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (let k = 1; k < 6; k++) {
          ctx.moveTo(cx + k * 5, 192);
          ctx.lineTo(cx + k * 5, 206);
        }
        ctx.moveTo(cx, 199);
        ctx.lineTo(cx + 30, 199);
        ctx.stroke();
        line(ctx, cx, 192, cx - 6, 186, '#52525b', 1.5);
        rect(ctx, cx - 9, 185, 6, 2.5, '#dc2626');
        line(ctx, cx + 4, 206, cx + 26, 206, '#52525b', 1.5);
        circle(ctx, cx + 5, 212, 2.5, '#27272a');
        circle(ctx, cx + 25, 212, 2.5, '#27272a');
        line(ctx, cx + 5, 206, cx + 5, 210, '#52525b', 1);
        line(ctx, cx + 25, 206, cx + 25, 210, '#52525b', 1);
        rect(ctx, cx + 8, 187, 6, 6, '#f472b6');
        circle(ctx, cx + 20, 189, 3.5, '#facc15');
      },
    },
  };
}

// --- Sunrise Pilates Loft (Maris) ---------------------------------------------------------------------

function pilates(): StagePainter {
  const windows = [90, 280, 470];
  const wall = '#9a5866';
  const archPath = (ctx: Ctx2D, x: number) => {
    ctx.beginPath();
    ctx.moveTo(x - 52, 196);
    ctx.lineTo(x - 52, 86);
    ctx.arc(x, 86, 52, Math.PI, 0);
    ctx.lineTo(x + 52, 196);
    ctx.closePath();
  };
  return {
    haze: '#ffd1ad',
    hazeFar: 0.4,
    hazeMid: 0.06,
    sky(ctx) {
      skyFill(ctx, '#703c69', '#d97576', '#ffd1ad');
      sun(ctx, 196, 176, 22, '#fff7ed', '#fdba74');
      for (let i = 0; i < 9; i++) {
        ctx.save();
        ctx.translate(196, 176);
        ctx.rotate(-Math.PI + (i / 8) * Math.PI);
        poly(ctx, [0, -26, 6, -200, -6, -200], alpha('#fff7ed', 0.06));
        ctx.restore();
      }
      streakClouds(ctx, 91, 8, -MARGIN, VIEW_WIDTH, 40, 140, '#f9a8d4', '#fed7aa', 0.45);
    },
    far(ctx, w) {
      const r = rng(92);
      for (let x = -MARGIN; x < w + MARGIN; x += 12 + r() * 16) {
        const bw = 14 + r() * 22;
        building(ctx, {
          x,
          w: bw,
          h: 30 + r() * 60,
          base: 200,
          color: mix('#8c4a60', '#ffd1ad', 0.25),
          lit: alpha('#fde68a', 0.6),
          seed: Math.floor(x) + 920,
          roof: r() > 0.5,
          wx: 6,
          wy: 8,
        });
      }
      hills(ctx, w, 214, 16, 93, mix('#703c69', '#ffd1ad', 0.3));
    },
    mid(ctx, w) {
      bricks(ctx, -MARGIN, 0, w + MARGIN * 2, LAYER_H, wall, 94, 16, 7);
      vgrad(ctx, -MARGIN, 0, w + MARGIN * 2, LAYER_H, alpha('#703c69', 0.25), alpha('#703c69', 0));
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      for (const x of windows) {
        archPath(ctx, x);
        ctx.fillStyle = '#000000';
        ctx.fill();
      }
      ctx.restore();
      for (const x of windows) {
        archPath(ctx, x);
        ctx.strokeStyle = '#3f2a33';
        ctx.lineWidth = 4;
        ctx.stroke();
        for (const dx of [-26, 0, 26]) rect(ctx, x + dx - 1, 34, 2, 162, '#3f2a33');
        for (const y of [86, 120, 158]) rect(ctx, x - 52, y - 1, 104, 2, '#3f2a33');
        rect(ctx, x - 58, 196, 116, 5, '#e7d3c4');
        rect(ctx, x - 58, 200, 116, 2, '#a1887f');
        pottedPlant(ctx, x - 36, 196, 0.6, '#f5f5f4', '#4d7c0f');
        pottedPlant(ctx, x + 38, 196, 0.5, '#d97706', '#65a30d');
        // Light shafts falling into the room.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        poly(ctx, [x - 50, 120, x + 50, 120, x + 92, LAYER_H, x - 8, LAYER_H], alpha('#ffd1ad', 0.08));
        ctx.restore();
      }
      // Macramé plant hangers and a barre between windows.
      for (const x of [185, 375]) {
        line(ctx, x, 0, x, 50, '#f5f5f4', 0.8);
        line(ctx, x, 50, x - 7, 68, '#f5f5f4', 0.8);
        line(ctx, x, 50, x + 7, 68, '#f5f5f4', 0.8);
        poly(ctx, [x - 8, 66, x + 8, 66, x + 6, 76, x - 6, 76], '#e7e5e4');
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 2 + (k - 2.5) * 0.4;
          sag(ctx, x, 66, x + Math.cos(a) * 16, 66 + Math.sin(a) * 22, 2, '#4d7c0f', 1.5);
        }
        rect(ctx, x - 30, 150, 60, 2, '#d6b38a');
        rect(ctx, x - 26, 150, 2, 10, '#a1887f');
        rect(ctx, x + 24, 150, 2, 10, '#a1887f');
      }
      label(ctx, 'SUNRISE PILATES', 375, 112, alpha('#ffe4e6', 0.75), 8);
    },
    near(ctx, w) {
      for (let x = 30, n = 0; x < w + MARGIN; x += 210, n++) {
        // Reformer.
        const y = 196;
        rect(ctx, x - 40, y, 80, 5, '#93334e');
        rect(ctx, x - 40, y, 80, 1, '#be5b77');
        rect(ctx, x - 36, y + 5, 4, 19, '#4a1d2a');
        rect(ctx, x + 32, y + 5, 4, 19, '#4a1d2a');
        rect(ctx, x - 26, y - 5, 30, 5, '#f5e6da');
        rect(ctx, x - 26, y - 7, 8, 3, '#f5e6da');
        line(ctx, x + 30, y, x + 34, y - 16, '#d4d4d8', 2);
        line(ctx, x + 34, y - 16, x + 40, y - 16, '#d4d4d8', 2);
        for (let k = 0; k < 4; k++) line(ctx, x + 6 + k * 3, y + 2, x + 6 + k * 3, y + 4, '#a1a1aa', 0.6);
        line(ctx, x - 40, y - 24, x - 40, y, '#a1a1aa', 1);
        sag(ctx, x - 40, y - 22, x - 26, y - 4, 2, '#18181b', 0.8);
        // Swiss ball and rolled mats.
        const bx = x + 70;
        oval(ctx, bx, 218, 14, 2, alpha('#000000', 0.2));
        circle(ctx, bx, 204, 14, n % 2 ? '#c4b5fd' : '#f9a8d4');
        circle(ctx, bx - 5, 198, 5, alpha('#ffffff', 0.35));
        const mx = x + 110;
        for (let k = 0; k < 3; k++) {
          const c = ['#2dd4bf', '#a78bfa', '#fb7185'][(k + n) % 3];
          rect(ctx, mx + k * 9, 190, 8, 30, c);
          oval(ctx, mx + k * 9 + 4, 190, 4, 2, light(c, 0.2));
          oval(ctx, mx + k * 9 + 4, 190, 1.5, 0.8, dark(c, 0.2));
        }
        poly(ctx, [mx - 3, 202, mx + 29, 202, mx + 27, 220, mx - 1, 220], '#d6b38a');
        for (let k = 0; k < 5; k++) line(ctx, mx - 2, 205 + k * 3, mx + 28, 205 + k * 3, '#a1887f', 0.5);
        // Dumbbells.
        for (let k = 0; k < 3; k++) {
          const dx = x + 160 + k * 10;
          rect(ctx, dx - 3, 216, 6, 1.5, '#71717a');
          circle(ctx, dx - 3, 217, 2.5, ['#fb7185', '#a78bfa', '#2dd4bf'][k]);
          circle(ctx, dx + 3, 217, 2.5, ['#fb7185', '#a78bfa', '#2dd4bf'][k]);
        }
        if (n % 2 === 0) {
          // Fiddle-leaf fig.
          rect(ctx, x + 186, 196, 14, 24, '#e7d3c4');
          line(ctx, x + 193, 196, x + 193, 140, '#5b3a1a', 1.5);
          for (let k = 0; k < 9; k++)
            oval(
              ctx,
              x + 193 + (k % 2 ? 7 : -7),
              146 + k * 6,
              7,
              4,
              k % 2 ? '#3f6212' : '#4d7c0f',
              k % 2 ? 0.5 : -0.5,
            );
        }
      }
    },
    floor(ctx) {
      plankFloor(ctx, 95, 18, '#b06a55', '#7a4236', 0.08);
      // Light patches from the windows.
      for (const x of [120, 400, 680])
        poly(
          ctx,
          [x - 60, HORIZON_Y, x + 40, HORIZON_Y, x + 80, FLOOR_BOTTOM, x - 20, FLOOR_BOTTOM],
          alpha('#ffd1ad', 0.12),
        );
      // Mats laid out on the floor.
      const mats: [number, number, number, string][] = [
        [40, 222, 229, '#2dd4bf'],
        [300, 222, 229, '#a78bfa'],
        [560, 222, 229, '#fb7185'],
        [170, 252, 268, '#a78bfa'],
        [460, 252, 268, '#2dd4bf'],
        [740, 252, 268, '#fb7185'],
      ];
      for (const [x, y0, y1, c] of mats) {
        rect(ctx, x, y0, 70, y1 - y0, mix(c, '#7a4236', 0.4));
        rect(ctx, x, y0, 70, 0.8, mix(c, '#ffffff', 0.15));
        for (let k = 1; k < 4; k++) rect(ctx, x, y0 + ((y1 - y0) * k) / 4, 70, 0.4, alpha('#000000', 0.12));
      }
      sheen(ctx, 96, 14, '#fff7ed', 0.12);
      floorFinish(ctx, 0.14);
    },
    anim: {
      sky(ctx, _cam, frame) {
        for (let i = 0; i < 3; i++) {
          const x = wrap(frame * (0.35 + i * 0.1) + i * 110, 460) - 50;
          bird(
            ctx,
            x,
            70 + i * 12 + Math.sin(frame / 20 + i) * 3,
            3,
            Math.sin(frame / 6 + i),
            alpha('#703c69', 0.8),
          );
        }
      },
      mid(ctx, cam, frame) {
        for (const wx of windows) {
          const x = at(wx, 'mid', cam);
          if (x < -80 || x > VIEW_WIDTH + 120) continue;
          for (let i = 0; i < 6; i++) {
            const t = wrap(frame / 400 + i / 6, 1);
            const px = x - 20 + t * 80 + Math.sin(frame / 40 + i * 2) * 6;
            const py = 130 + i * 12 + Math.sin(frame / 31 + i) * 6;
            rect(ctx, px, py, 1, 1, alpha('#fff7ed', 0.5 * Math.sin(t * Math.PI)));
          }
        }
      },
    },
  };
}

// --- Big Top Circus (Bia) -----------------------------------------------------------------------------

function circus(): StagePainter {
  const gold = '#facc15';
  const crowd = (() => {
    const r = rng(101);
    const heads: { x: number; y: number; c: string; s: string; p: number }[] = [];
    for (let row = 0; row < 4; row++)
      for (let x = -MARGIN + (row % 2) * 6; x < MID_W + MARGIN; x += 11 + r() * 3)
        heads.push({
          x,
          y: 136 + row * 18,
          c: mix(
            ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7', '#f97316', '#ec4899'][
              Math.floor(r() * 7)
            ],
            '#1e1b4b',
            0.45,
          ),
          s: mix(
            ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'][Math.floor(r() * 5)],
            '#1e1b4b',
            0.35,
          ),
          p: r() * TAU,
        });
    return heads;
  })();
  return {
    haze: '#1e3a8a',
    hazeFar: 0.35,
    hazeMid: 0.12,
    sky(ctx) {
      skyFill(ctx, '#0b1020', '#1e3a8a', '#7f1d1d');
    },
    far(ctx, w) {
      const apexX = w / 2;
      const apexY = -60;
      for (let k = -14; k <= 14; k++) {
        const x0 = apexX + k * 26;
        const x1 = apexX + (k + 1) * 26;
        poly(
          ctx,
          [apexX, apexY, x0 * 1.2 - apexX * 0.2, LAYER_H, x1 * 1.2 - apexX * 0.2, LAYER_H],
          k % 2 ? '#991b1b' : '#1e3a8a',
        );
      }
      for (let k = -14; k <= 14; k++)
        line(ctx, apexX, apexY, apexX + k * 26 * 1.2, LAYER_H, alpha('#000000', 0.25), 0.8);
      // Scalloped valance with fringe.
      for (let x = -MARGIN, k = 0; x < w + MARGIN; x += 24, k++) {
        ctx.beginPath();
        ctx.arc(x + 12, 20, 12, 0, Math.PI);
        ctx.fillStyle = k % 2 ? '#b91c1c' : '#1d4ed8';
        ctx.fill();
        for (let f = 0; f < 6; f++) line(ctx, x + 2 + f * 4, 28, x + 2 + f * 4, 34, gold, 0.6);
      }
      rect(ctx, -MARGIN, 14, w + MARGIN * 2, 6, gold);
      // Strings of bulbs (they twinkle per frame).
      for (let x = -MARGIN; x < w + MARGIN; x += 90) sag(ctx, x, 40, x + 90, 40, 18, '#1f2937', 0.6);
    },
    mid(ctx, w) {
      // Bleachers.
      for (let row = 0; row < 5; row++) {
        const y = 140 + row * 18;
        rect(ctx, -MARGIN, y, w + MARGIN * 2, 18, row % 2 ? '#1e1b4b' : '#232059');
        rect(ctx, -MARGIN, y, w + MARGIN * 2, 2, '#3730a3');
      }
      vgrad(ctx, -MARGIN, 128, w + MARGIN * 2, 14, alpha('#0b1020', 0), alpha('#0b1020', 0.6));
      // Center pole, rigging and trapeze platforms.
      for (const px of [130, 430]) {
        hgrad(ctx, px - 4, 0, 8, LAYER_H, '#e5e7eb');
        for (let y = 0; y < LAYER_H; y += 14)
          poly(ctx, [px - 4, y, px + 4, y + 6, px + 4, y + 10, px - 4, y + 4], '#dc2626');
        rect(ctx, px - 18, 60, 36, 4, '#a16207');
        rect(ctx, px - 18, 60, 36, 1, gold);
        line(ctx, px - 18, 64, px, 80, '#78350f', 1);
        line(ctx, px + 18, 64, px, 80, '#78350f', 1);
      }
      sag(ctx, 130, 50, 430, 50, 16, '#a16207', 0.8);
      // Rope ladder.
      line(ctx, 150, 64, 150, 200, '#d6b38a', 0.8);
      line(ctx, 158, 64, 158, 200, '#d6b38a', 0.8);
      for (let y = 70; y < 200; y += 8) line(ctx, 150, y, 158, y, '#d6b38a', 0.8);
      bunting(ctx, -MARGIN, 108, 130, 100, 16, ['#ef4444', gold, '#3b82f6'], 10, 5);
      bunting(ctx, 130, 100, 430, 100, 22, ['#ef4444', gold, '#3b82f6'], 10, 5);
      bunting(ctx, 430, 100, w + MARGIN, 108, 16, ['#ef4444', gold, '#3b82f6'], 10, 5);
    },
    near(ctx, w) {
      // Ring curb.
      rect(ctx, -MARGIN, 200, w + MARGIN * 2, LAYER_H - 200, '#b91c1c');
      for (let x = -MARGIN; x < w + MARGIN; x += 30) {
        rect(ctx, x, 200, 15, LAYER_H - 200, '#f8fafc');
        const sx = x + 22;
        const pts: number[] = [];
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + (k / 10) * TAU;
          const rr = k % 2 ? 1.8 : 4;
          pts.push(sx + Math.cos(a) * rr, 211 + Math.sin(a) * rr);
        }
        poly(ctx, pts, gold);
      }
      rect(ctx, -MARGIN, 198, w + MARGIN * 2, 3, gold);
      for (let x = 60, n = 0; x < w + MARGIN; x += 230, n++) {
        // Star pedestal.
        poly(ctx, [x - 18, 200, x + 18, 200, x + 14, 168, x - 14, 168], n % 2 ? '#1d4ed8' : '#dc2626');
        oval(ctx, x, 168, 15, 4, gold);
        oval(ctx, x, 167, 13, 3, light(gold, 0.3));
        rect(ctx, x - 16, 186, 32, 2, gold);
        label(ctx, '★', x, 180, gold, 11, 'sans-serif');
        // Juggling pins and balls on a stand.
        const jx = x + 80;
        rect(ctx, jx - 14, 190, 28, 10, '#3f3f46');
        for (let k = 0; k < 3; k++) {
          oval(ctx, jx - 8 + k * 8, 182, 2.5, 6, '#f8fafc');
          oval(ctx, jx - 8 + k * 8, 180, 2.7, 1.2, '#dc2626');
          circle(ctx, jx - 8 + k * 8, 175.5, 1.5, '#f8fafc');
        }
        // Big star ball and a hoop.
        const bx = x + 140;
        circle(ctx, bx, 186, 13, '#2563eb');
        poly(ctx, [bx - 13, 186, bx + 13, 186, bx + 10, 180, bx - 10, 180], '#facc15');
        circle(ctx, bx - 4, 181, 3, alpha('#ffffff', 0.35));
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(bx + 30, 184, 6, 15, 0, 0, TAU);
        ctx.stroke();
      }
    },
    floor(ctx) {
      vgrad(ctx, FX0, HORIZON_Y, FW, FH, '#b8834a', '#d6a35c');
      speckle(
        ctx,
        102,
        2200,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#7c4a1a', 0.35), alpha('#fde68a', 0.4), alpha('#92400e', 0.25)],
        0.7,
      );
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.ellipse(400, 330, 300 + i * 60, 80 + i * 8, 0, Math.PI, TAU);
        ctx.strokeStyle = alpha('#7c4a1a', 0.18);
        ctx.stroke();
      }
      // Painted ring edge along the back.
      rect(ctx, FX0, HORIZON_Y, FW, 4, '#991b1b');
      for (let x = FX0; x < FX1; x += 16) rect(ctx, x, HORIZON_Y, 8, 4, '#b91c1c');
      rect(ctx, FX0, HORIZON_Y + 4, FW, 0.8, gold);
      rect(ctx, FX0, FLOOR_BOTTOM - 8, FW, 8, '#991b1b');
      rect(ctx, FX0, FLOOR_BOTTOM - 8, FW, 0.8, gold);
      floorFinish(ctx, 0.18);
    },
    anim: {
      far(ctx, cam, frame) {
        const off = cam * PARALLAX.far;
        for (let x = -MARGIN; x < FAR_W + MARGIN; x += 90)
          for (let k = 1; k < 9; k++) {
            const [px, py] = sagAt(x, 40, x + 90, 40, 18, k / 9);
            const sx = px - off;
            if (sx < -4 || sx > VIEW_WIDTH + 4) continue;
            const on = (k + Math.floor(frame / 12) + Math.floor(x / 90)) % 3 !== 0;
            circle(ctx, sx, py + 1.5, 1.4, on ? ['#fde047', '#f87171', '#93c5fd'][k % 3] : '#3f3f46');
          }
      },
      mid(ctx, cam, frame) {
        const off = cam * PARALLAX.mid;
        for (const h of crowd) {
          const x = h.x - off;
          if (x < -8 || x > VIEW_WIDTH + 8) continue;
          const hop = Math.max(0, Math.sin(frame / 14 + h.p)) * 3;
          rect(ctx, x - 4, h.y - 2 - hop, 8, 9, h.c);
          circle(ctx, x, h.y - 6 - hop, 3.2, h.s);
          if (hop > 2.5) {
            line(ctx, x - 4, h.y - 1 - hop, x - 6, h.y - 8 - hop, h.s, 1.2);
            line(ctx, x + 4, h.y - 1 - hop, x + 6, h.y - 8 - hop, h.s, 1.2);
          }
        }
        // Trapeze swinging between the platforms.
        const tx = at(280, 'mid', cam);
        const swing = Math.sin(frame / 40) * 0.35;
        const ex = tx + Math.sin(swing) * 56;
        const ey = 40 + Math.cos(swing) * 56;
        line(ctx, tx - 10, 40, ex - 10, ey, '#fde68a', 1);
        line(ctx, tx + 10, 40, ex + 10, ey, '#fde68a', 1);
        rect(ctx, ex - 12, ey - 1, 24, 3, gold);
        // Sweeping spotlight.
        const beam = Math.sin(frame / 70) * 0.5;
        const sx = at(280, 'mid', cam);
        ctx.fillStyle = alpha('#fef9c3', 0.1);
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + Math.sin(beam - 0.15) * 240, 230);
        ctx.lineTo(sx + Math.sin(beam + 0.15) * 240, 230);
        ctx.closePath();
        ctx.fill();
      },
    },
  };
}

// --- Floodlit Pitch (Alessia) -------------------------------------------------------------------------

function pitch(): StagePainter {
  const towers = [60, 400];
  const poles = [40, 360, 640];
  const fans = (() => {
    const r = rng(111);
    const out: { x: number; y: number; c: string }[] = [];
    for (let row = 0; row < 7; row++)
      for (let x = -MARGIN; x < FAR_W + MARGIN; x += 4 + r() * 2)
        out.push({
          x,
          y: 128 + row * 8 + r() * 2,
          c: ['#f9a8d4', '#f8fafc', '#38bdf8', '#facc15', '#ec4899'][Math.floor(r() * 5)],
        });
    return out;
  })();
  const floodHead = (ctx: Ctx2D, x: number, y: number, s: number, on: boolean) => {
    rect(ctx, x - 14 * s, y - 2 * s, 28 * s, 14 * s, '#1f2937');
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++)
        rect(ctx, x - 12 * s + c * 6.5 * s, y + r * 4.2 * s, 5 * s, 3.4 * s, on ? '#f8fafc' : '#475569');
  };
  return {
    haze: '#1d4ed8',
    hazeFar: 0.3,
    hazeMid: 0.1,
    sky(ctx) {
      skyFill(ctx, '#0f172a', '#1d4ed8', '#38bdf8');
      stars(ctx, 112, 110, -MARGIN, VIEW_WIDTH + MARGIN, 120, 0.8);
      moon(ctx, 300, 40, 10, '#bae6fd');
    },
    far(ctx, w) {
      // Stadium bowl.
      poly(ctx, [-MARGIN, 120, w + MARGIN, 120, w + MARGIN, LAYER_H, -MARGIN, LAYER_H], '#14213d');
      rect(ctx, -MARGIN, 112, w + MARGIN * 2, 10, '#0f172a');
      for (let x = -MARGIN; x < w + MARGIN; x += 20) rect(ctx, x, 104, 2, 10, '#334155');
      rect(ctx, -MARGIN, 104, w + MARGIN * 2, 2, '#334155');
      for (const f of fans) {
        rect(ctx, f.x, f.y, 2.6, 3, alpha(f.c, 0.55));
        rect(ctx, f.x + 0.5, f.y - 1.6, 1.6, 1.6, alpha('#fcd5b5', 0.5));
      }
      for (let row = 0; row < 7; row++)
        rect(ctx, -MARGIN, 131 + row * 8, w + MARGIN * 2, 0.6, alpha('#000000', 0.3));
      // Supporters' banners.
      for (const [x, c, t] of [
        [80, '#ec4899', 'ALE!'],
        [330, '#f8fafc', 'GO PINK'],
      ] as const) {
        rect(ctx, x - 26, 160, 52, 12, c);
        label(ctx, t, x, 166, c === '#f8fafc' ? '#db2777' : '#fdf2f8', 7);
      }
      // Scoreboard.
      const sx = 230;
      rect(ctx, sx - 2, 90, 4, 20, '#334155');
      rect(ctx, sx - 40, 58, 80, 34, '#0b1220');
      rect(ctx, sx - 40, 58, 80, 2, '#475569');
      label(ctx, 'HOME', sx - 20, 66, '#f9a8d4', 6);
      label(ctx, 'AWAY', sx + 20, 66, '#93c5fd', 6);
      label(ctx, '2', sx - 20, 80, '#fde047', 14, 'monospace');
      label(ctx, '1', sx + 20, 80, '#fde047', 14, 'monospace');
      label(ctx, "89'", sx, 80, '#f8fafc', 6, 'monospace');
      // Floodlight towers.
      for (const x of towers) {
        poly(ctx, [x - 2, LAYER_H, x + 2, LAYER_H, x + 1, 40, x - 1, 40], '#334155');
        for (let y = 50; y < 200; y += 12) {
          line(ctx, x - 3, y, x + 3, y + 12, '#334155', 0.5);
          line(ctx, x + 3, y, x - 3, y + 12, '#334155', 0.5);
        }
        floodHead(ctx, x, 28, 0.8, true);
        glow(ctx, x, 32, 50, '#e0f2fe', 0.35);
      }
      vgrad(ctx, -MARGIN, 190, w + MARGIN * 2, 34, alpha('#0f172a', 0), alpha('#0f172a', 0.4));
    },
    mid(ctx, w) {
      // Light beams from the towers onto the pitch.
      for (const x of [60, 300, 520]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        poly(ctx, [x - 10, 0, x + 10, 0, x + 90, LAYER_H, x - 70, LAYER_H], alpha('#e0f2fe', 0.04));
        ctx.restore();
      }
      // Perimeter ad boards.
      const ads: [string, string, string][] = [
        ['TD FIGHT', '#db2777', '#fdf2f8'],
        ['FLIPERAMA', '#1d4ed8', '#fde047'],
        ['GOOOL!', '#16a34a', '#f8fafc'],
        ['ARCADE', '#f97316', '#111827'],
        ['TD FIGHT', '#7c3aed', '#f5d0fe'],
      ];
      for (let x = -MARGIN, k = 0; x < w + MARGIN; x += 90, k++) {
        const [t, raw, fg] = ads[k % ads.length];
        const bg = mix(raw, '#0f172a', 0.3);
        rect(ctx, x, 196, 90, 18, bg);
        rect(ctx, x, 196, 90, 2, light(bg, 0.3));
        rect(ctx, x, 212, 90, 2, dark(bg, 0.4));
        rect(ctx, x, 196, 0.8, 18, '#0f172a');
        label(ctx, t, x + 45, 205.5, alpha(fg, 0.85), 10);
      }
      // Dugouts.
      for (const x of [150, 420]) {
        poly(ctx, [x - 30, 196, x - 26, 176, x + 26, 176, x + 30, 196], alpha('#bae6fd', 0.35));
        rect(ctx, x - 30, 194, 60, 2, '#94a3b8');
        line(ctx, x - 26, 176, x - 30, 196, '#94a3b8', 1);
        line(ctx, x + 26, 176, x + 30, 196, '#94a3b8', 1);
        for (let k = 0; k < 5; k++) {
          rect(ctx, x - 20 + k * 10, 186, 6, 8, '#ec4899');
          circle(ctx, x - 17 + k * 10, 183, 2.5, '#fcd5b5');
        }
      }
      rect(ctx, -MARGIN, 214, w + MARGIN * 2, LAYER_H - 214, '#166534');
    },
    near(ctx, w) {
      for (const x of poles) {
        rect(ctx, x - 2.5, 40, 5, LAYER_H - 40, '#475569');
        rect(ctx, x - 2.5, 40, 1.5, LAYER_H - 40, '#64748b');
        rect(ctx, x - 6, LAYER_H - 8, 12, 8, '#334155');
        line(ctx, x, 48, x - 4, 40, '#475569', 2);
        line(ctx, x, 48, x + 4, 40, '#475569', 2);
      }
      // Goals at both ends.
      for (const [gx, dir] of [
        [130, -1],
        [w - 110, 1],
      ] as const) {
        const front = gx;
        const back = gx + dir * 18;
        ctx.strokeStyle = alpha('#f8fafc', 0.45);
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (let y = 172; y < 220; y += 4) {
          ctx.moveTo(front, y);
          ctx.lineTo(back, y + 4);
        }
        for (let t = 0; t <= 1; t += 0.2) {
          ctx.moveTo(front + (back - front) * t, 168 + t * 6);
          ctx.lineTo(front + (back - front) * t, 220);
        }
        ctx.stroke();
        rect(ctx, front - 1.5, 166, 3, 54, '#f8fafc');
        line(ctx, front, 167, back, 174, '#e2e8f0', 1.5);
        line(ctx, back, 174, back, 220, '#e2e8f0', 1.2);
      }
      // Corner flag, cones and a ball.
      line(ctx, 250, 220, 250, 194, '#f8fafc', 1);
      poly(ctx, [250, 194, 262, 197, 250, 201], '#f472b6');
      for (let k = 0; k < 4; k++) {
        const cx = 300 + k * 20;
        poly(ctx, [cx - 4, 220, cx + 4, 220, cx, 210], '#f97316');
        rect(ctx, cx - 2, 214, 4, 1.5, '#fff7ed');
      }
      circle(ctx, 400, 215, 5, '#f8fafc');
      for (const [dx, dy] of [
        [0, 0],
        [-3, -2],
        [3, 2],
      ])
        circle(ctx, 400 + dx, 215 + dy, 1.4, '#111827');
      // Water bottles crate.
      rect(ctx, 520, 206, 22, 14, '#2563eb');
      for (let k = 0; k < 4; k++) roundRect(ctx, 522 + k * 5, 198, 4, 10, 1, '#e0f2fe');
    },
    floor(ctx) {
      for (let x = FX0, k = 0; x < FX1; x += 40, k++)
        rect(ctx, x, HORIZON_Y, 40, FH, k % 2 ? '#16a34a' : '#15803d');
      speckle(
        ctx,
        113,
        2600,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#052e16', 0.35), alpha('#4ade80', 0.3)],
        0.8,
      );
      const r = rng(114);
      for (let i = 0; i < 900; i++) {
        const x = FX0 + r() * FW;
        const y = HORIZON_Y + 2 + r() * FH;
        line(
          ctx,
          x,
          y,
          x + (r() - 0.5),
          y - 1.5 - r() * 1.5,
          alpha(r() > 0.5 ? '#86efac' : '#14532d', 0.35),
          0.4,
        );
      }
      // Pitch markings: touchline, halfway line, centre circle.
      const lc = alpha('#f8fafc', 0.75);
      rect(ctx, FX0, HORIZON_Y + 2, FW, 1, lc);
      floorLineX(ctx, 400, 1.6, lc);
      ctx.strokeStyle = lc;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(400, 252, 70, 26, 0, 0, TAU);
      ctx.stroke();
      circle(ctx, 400, 252, 2, lc);
      // Penalty boxes.
      for (const x of [0, 800]) {
        const d = x === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x, HORIZON_Y + 2);
        ctx.lineTo(x + d * 90, HORIZON_Y + 2);
        ctx.lineTo(x + d * 90, FLOOR_BOTTOM);
        ctx.stroke();
      }
      floorFinish(ctx, 0.16);
    },
    anim: {
      far(ctx, cam, frame) {
        const off = cam * PARALLAX.far;
        for (let i = 0; i < 4; i++) {
          const n = Math.floor(frame / 9) + i * 31;
          if (noise(n) > 0.6) continue;
          const f = fans[Math.floor(noise(n + 7) * fans.length)];
          const x = f.x - off;
          circle(ctx, x + 1, f.y, 2, alpha('#ffffff', 0.85));
          line(ctx, x - 3, f.y, x + 5, f.y, alpha('#ffffff', 0.4), 0.5);
        }
      },
      near(ctx, cam, frame) {
        const on = frame % 240 < 200;
        for (const px of poles) {
          const x = at(px, 'near', cam);
          if (x < -40 || x > VIEW_WIDTH + 40) continue;
          floodHead(ctx, x, 28, 1, on);
          if (on) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            poly(ctx, [x - 14, 42, x + 14, 42, x + 40, 236, x - 40, 236], alpha('#e0f2fe', 0.05));
            ctx.restore();
          }
        }
      },
    },
  };
}

// --- Sunny Playground (Liana) -------------------------------------------------------------------------

function playground(): StagePainter {
  const flowers = ['#f472b6', '#fde047', '#f8fafc', '#c084fc', '#fb923c'];
  return {
    haze: '#bae6fd',
    hazeFar: 0.32,
    hazeMid: 0.08,
    sky(ctx) {
      skyFill(ctx, '#7dd3fc', '#bae6fd', '#f0abfc');
      sun(ctx, 60, 40, 15, '#fef9c3', '#fde047');
      // Rainbow.
      const bands = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#a78bfa'];
      ctx.lineWidth = 4;
      for (let k = 0; k < bands.length; k++) {
        ctx.strokeStyle = alpha(bands[k], 0.32);
        ctx.beginPath();
        ctx.arc(250, 230, 150 - k * 4, Math.PI, TAU);
        ctx.stroke();
      }
    },
    far(ctx, w) {
      hills(ctx, w, 180, 40, 121, '#86efac');
      hills(ctx, w, 196, 26, 122, '#4ade80');
      const r = rng(123);
      for (let x = 20; x < w; x += 70 + r() * 40) {
        // Little houses.
        const c = ['#fde68a', '#fbcfe8', '#bfdbfe', '#ddd6fe'][Math.floor(r() * 4)];
        const y = 186 - r() * 10;
        rect(ctx, x, y, 22, 14, c);
        poly(ctx, [x - 3, y, x + 11, y - 10, x + 25, y], '#f87171');
        rect(ctx, x + 4, y + 4, 4, 4, '#7dd3fc');
        rect(ctx, x + 14, y + 6, 4, 8, '#a16207');
      }
      for (let x = -MARGIN; x < w + MARGIN; x += 24 + r() * 20)
        tree(ctx, x, 204 + r() * 6, 22 + r() * 10, '#22c55e', Math.floor(x) + 1230);
    },
    mid(ctx, w) {
      // Picket fence.
      for (let x = -MARGIN; x < w + MARGIN; x += 8)
        poly(ctx, [x, 210, x, 186, x + 3, 182, x + 6, 186, x + 6, 210], '#fdf2f8');
      rect(ctx, -MARGIN, 190, w + MARGIN * 2, 3, '#f5d0fe');
      rect(ctx, -MARGIN, 202, w + MARGIN * 2, 3, '#f5d0fe');
      const r = rng(124);
      for (let x = 10; x < w + MARGIN; x += 120 + r() * 60)
        tree(
          ctx,
          x,
          196,
          70 + r() * 20,
          ['#4ade80', '#22c55e', '#86efac'][Math.floor(r() * 3)],
          Math.floor(x) + 1240,
          '#92400e',
        );
      // Playhouse.
      const hx = 300;
      rect(ctx, hx - 26, 150, 52, 50, '#fde047');
      poly(ctx, [hx - 32, 150, hx, 120, hx + 32, 150], '#f472b6');
      poly(ctx, [hx, 120, hx + 32, 150, hx + 26, 150], '#db2777');
      roundRect(ctx, hx - 8, 172, 16, 28, 6, '#a78bfa');
      rect(ctx, hx - 20, 158, 10, 10, '#bae6fd');
      rect(ctx, hx + 10, 158, 10, 10, '#bae6fd');
      line(ctx, hx - 15, 158, hx - 15, 168, '#f8fafc', 1);
      line(ctx, hx + 15, 158, hx + 15, 168, '#f8fafc', 1);
      label(ctx, 'PLAY', hx, 140, '#fdf2f8', 7);
      // Sandbox with bucket.
      rect(ctx, 420, 196, 60, 10, '#fde68a');
      rect(ctx, 418, 194, 64, 3, '#f97316');
      poly(ctx, [440, 190, 450, 190, 448, 198, 442, 198], '#38bdf8');
      rect(ctx, -MARGIN, 210, w + MARGIN * 2, LAYER_H - 210, '#86efac');
    },
    near(ctx, w) {
      for (let x = 20, n = 0; x < w + MARGIN; x += 330, n++) {
        // Slide with ladder.
        const sx = x;
        line(ctx, sx, 220, sx, 150, '#f472b6', 3);
        line(ctx, sx + 16, 220, sx + 16, 150, '#f472b6', 3);
        for (let y = 158; y < 220; y += 9) line(ctx, sx, y, sx + 16, y, '#fbcfe8', 2);
        rect(ctx, sx - 3, 146, 24, 5, '#a78bfa');
        line(ctx, sx - 3, 138, sx - 3, 150, '#a78bfa', 2);
        line(ctx, sx + 21, 138, sx + 21, 150, '#a78bfa', 2);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx + 20, 148);
        ctx.quadraticCurveTo(sx + 44, 156, sx + 60, 214);
        ctx.lineTo(sx + 72, 216);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.lineCap = 'butt';
        // Swing frame (seat swings per frame).
        const wx = sx + 120;
        line(ctx, wx - 20, 220, wx - 6, 120, '#38bdf8', 3);
        line(ctx, wx + 8, 220, wx - 6, 120, '#38bdf8', 3);
        line(ctx, wx + 46, 220, wx + 60, 120, '#38bdf8', 3);
        line(ctx, wx + 74, 220, wx + 60, 120, '#38bdf8', 3);
        line(ctx, wx - 8, 120, wx + 62, 120, '#0ea5e9', 4);
        // Seesaw pivot (beam tilts per frame).
        const px = sx + 230;
        poly(ctx, [px - 8, 220, px + 8, 220, px, 202], '#f97316');
        // Spring rider.
        const rx = sx + 290;
        ctx.strokeStyle = '#71717a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k <= 8; k++) ctx.lineTo(rx + (k % 2 ? 4 : -4), 220 - k * 2);
        ctx.stroke();
        oval(ctx, rx, 194, 14, 8, n % 2 ? '#4ade80' : '#facc15');
        circle(ctx, rx + 12, 186, 6, n % 2 ? '#4ade80' : '#facc15');
        circle(ctx, rx + 14, 185, 1, '#111827');
        rect(ctx, rx - 2, 184, 3, 6, '#f472b6');
        // Flower beds.
        for (let k = 0; k < 9; k++) {
          const fx = sx + 80 + k * 4 + (k % 2) * 2;
          line(ctx, fx, 220, fx, 212 - (k % 3) * 2, '#16a34a', 0.8);
          circle(ctx, fx, 211 - (k % 3) * 2, 1.8, flowers[(k + n) % flowers.length]);
        }
      }
    },
    floor(ctx) {
      tileFloor(
        ctx,
        125,
        30,
        6,
        ['#f9a8d4', '#d8b4fe', '#93c5fd', '#fde68a'],
        alpha('#ffffff', 0.5),
        true,
        0.04,
      );
      speckle(
        ctx,
        126,
        1800,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#000000', 0.08), alpha('#ffffff', 0.25)],
        0.6,
      );
      // Grass tufts at the back edge.
      const r = rng(127);
      for (let i = 0; i < 260; i++) {
        const x = FX0 + r() * FW;
        line(ctx, x, HORIZON_Y + 3, x + (r() - 0.5) * 2, HORIZON_Y - 0.5, '#4ade80', 0.7);
      }
      floorFinish(ctx, 0.12);
    },
    anim: {
      sky(ctx, _cam, frame) {
        for (let i = 0; i < 3; i++) {
          const x = wrap(frame * (0.12 + i * 0.05) + i * 150, VIEW_WIDTH + 140) - 70;
          cloud(ctx, x, 40 + i * 22, 0.7 - i * 0.12, 128 + i, '#ffffff', '#e9d5ff');
        }
      },
      mid(ctx, cam, frame) {
        // Kite on a string from behind the fence.
        const kx = at(160, 'mid', cam) + Math.sin(frame / 50) * 10;
        const ky = 60 + Math.cos(frame / 37) * 6;
        sag(ctx, kx, ky + 10, at(200, 'mid', cam), 196, 20, alpha('#f8fafc', 0.7), 0.5);
        poly(ctx, [kx, ky - 10, kx + 8, ky, kx, ky + 12, kx - 8, ky], '#f472b6');
        poly(ctx, [kx, ky - 10, kx + 8, ky, kx, ky], '#fde047');
        for (let k = 0; k < 4; k++) {
          const tx = kx + Math.sin(frame / 10 + k) * 3;
          circle(ctx, tx, ky + 16 + k * 5, 1.2, ['#38bdf8', '#a78bfa'][k % 2]);
        }
      },
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        for (let x = 20; x < NEAR_W + MARGIN; x += 330) {
          // Swing.
          const wx = x + 120 - off;
          for (const [sx, ph] of [
            [wx + 8, 0],
            [wx + 38, 1.3],
          ] as const) {
            const a = Math.sin(frame / 30 + ph) * 0.4;
            const ex = sx + Math.sin(a) * 70;
            const ey = 121 + Math.cos(a) * 70;
            line(ctx, sx - 5, 121, ex - 5, ey, '#64748b', 0.8);
            line(ctx, sx + 5, 121, ex + 5, ey, '#64748b', 0.8);
            rect(ctx, ex - 7, ey, 14, 3, '#f97316');
          }
          // Seesaw.
          const px = x + 230 - off;
          const t = Math.sin(frame / 45) * 0.18;
          ctx.save();
          ctx.translate(px, 202);
          ctx.rotate(t);
          rect(ctx, -40, -2.5, 80, 5, '#a78bfa');
          rect(ctx, -38, -9, 3, 7, '#f472b6');
          rect(ctx, 35, -9, 3, 7, '#f472b6');
          ctx.restore();
        }
        // Butterflies.
        for (let i = 0; i < 3; i++) {
          const bx = wrap(frame * 0.4 + i * 140 - off * 0.2, VIEW_WIDTH + 60) - 30;
          const by = 150 + Math.sin(frame / 25 + i * 2) * 20 + i * 10;
          const fl = Math.abs(Math.sin(frame / 4 + i)) * 3 + 1;
          oval(ctx, bx - 2, by, fl, 2.5, flowers[i]);
          oval(ctx, bx + 2, by, fl, 2.5, flowers[i]);
          rect(ctx, bx - 0.4, by - 2, 0.8, 4, '#1f2937');
        }
      },
    },
  };
}

// --- Children's Clinic (Mateus) -----------------------------------------------------------------------

function clinic(): StagePainter {
  const fish = [0, 1, 2].map((i) => ({ c: ['#f97316', '#facc15', '#f472b6'][i], p: i * 2.1 }));
  return {
    haze: '#e2e8f0',
    hazeFar: 0.25,
    hazeMid: 0.06,
    sky(ctx) {
      skyFill(ctx, '#cbd5e1', '#e2e8f0', '#f8fafc');
    },
    far(ctx, w) {
      // Ceiling tiles with recessed lights.
      rect(ctx, -MARGIN, 0, w + MARGIN * 2, 26, '#f1f5f9');
      for (let x = -MARGIN; x < w + MARGIN; x += 28) rect(ctx, x, 0, 0.8, 26, '#cbd5e1');
      for (const y of [12, 26]) rect(ctx, -MARGIN, y, w + MARGIN * 2, 0.8, '#cbd5e1');
      for (let x = 30; x < w + MARGIN; x += 112) {
        rect(ctx, x, 13, 54, 12, '#f8fafc');
        rect(ctx, x + 2, 15, 50, 8, '#e0f2fe');
        glow(ctx, x + 27, 30, 40, '#ffffff', 0.4);
      }
      // Wall with dado rail, cloud wallpaper and height chart.
      vgrad(ctx, -MARGIN, 26, w + MARGIN * 2, LAYER_H - 26, '#f8fafc', '#e2e8f0');
      for (let x = -MARGIN + 10, k = 0; x < w + MARGIN; x += 50, k++)
        cloud(ctx, x, 54 + (k % 2) * 16, 0.32, 1300 + k, '#ffffff', '#dbeafe');
      rect(ctx, -MARGIN, 140, w + MARGIN * 2, LAYER_H - 140, '#bae6fd');
      rect(ctx, -MARGIN, 138, w + MARGIN * 2, 3, '#38bdf8');
      for (let x = -MARGIN; x < w + MARGIN; x += 14)
        rect(ctx, x, 141, 0.8, LAYER_H - 141, alpha('#0284c7', 0.15));
      // Giraffe height chart.
      const gx = 60;
      rect(ctx, gx, 50, 10, 90, '#fde047');
      for (let k = 0; k < 7; k++) circle(ctx, gx + 3 + (k % 2) * 4, 60 + k * 11, 2.2, '#f59e0b');
      oval(ctx, gx + 10, 46, 10, 6, '#fde047');
      circle(ctx, gx + 14, 44, 1.2, '#111827');
      line(ctx, gx + 6, 40, gx + 5, 35, '#a16207', 1);
      line(ctx, gx + 10, 40, gx + 10, 35, '#a16207', 1);
      for (let y = 56; y < 140; y += 6) rect(ctx, gx - 6, y, y % 18 === 2 ? 5 : 3, 0.6, '#475569');
      // Eye chart.
      const ex = 200;
      rect(ctx, ex - 16, 44, 32, 48, '#ffffff');
      rect(ctx, ex - 16, 44, 32, 1, '#94a3b8');
      const rows = ['E', 'F P', 'T O Z', 'L P E D', 'P E C F D'];
      for (let k = 0; k < rows.length; k++)
        label(ctx, rows[k], ex, 52 + k * 8, '#111827', 8 - k * 1.2, 'monospace');
      // Window with a tree outside.
      const wx = 330;
      rect(ctx, wx - 36, 44, 72, 60, '#e2e8f0');
      vgrad(ctx, wx - 32, 48, 64, 52, '#7dd3fc', '#bae6fd');
      tree(ctx, wx + 10, 104, 50, '#4ade80', 1310);
      rect(ctx, wx - 1, 48, 2, 52, '#e2e8f0');
      rect(ctx, wx - 32, 73, 64, 2, '#e2e8f0');
      rect(ctx, wx - 40, 104, 80, 4, '#f8fafc');
      // Red-cross sign.
      rect(ctx, 430, 52, 34, 34, '#ffffff');
      rect(ctx, 443, 57, 8, 24, '#ef4444');
      rect(ctx, 435, 65, 24, 8, '#ef4444');
    },
    mid(ctx) {
      // Reception desk.
      const dx = 120;
      roundRect(ctx, dx - 60, 160, 120, 60, 4, '#38bdf8');
      rect(ctx, dx - 64, 156, 128, 6, '#f8fafc');
      for (let k = 0; k < 6; k++)
        circle(
          ctx,
          dx - 50 + k * 20,
          190,
          6,
          ['#fde047', '#f472b6', '#4ade80', '#a78bfa', '#fb923c', '#f87171'][k],
        );
      label(ctx, 'RECEPTION', dx, 172, '#f8fafc', 8);
      rect(ctx, dx + 20, 138, 26, 18, '#334155');
      rect(ctx, dx + 22, 140, 22, 14, '#93c5fd');
      rect(ctx, dx + 31, 156, 4, 2, '#334155');
      // Jar of lollipops.
      rect(ctx, dx - 40, 142, 14, 14, alpha('#e0f2fe', 0.7));
      for (let k = 0; k < 4; k++) {
        line(ctx, dx - 36 + k * 3, 148, dx - 38 + k * 3, 136, '#f8fafc', 0.6);
        circle(ctx, dx - 38 + k * 3, 135, 2, ['#f87171', '#4ade80', '#facc15', '#a78bfa'][k]);
      }
      // Fish tank stand (fish swim per frame).
      const tx = 300;
      rect(ctx, tx - 40, 186, 80, 34, '#0369a1');
      rect(ctx, tx - 42, 128, 84, 58, '#475569');
      vgrad(ctx, tx - 40, 132, 80, 52, '#67e8f9', '#0891b2');
      for (let k = 0; k < 5; k++) {
        const px = tx - 30 + k * 15;
        sag(ctx, px, 184, px + Math.sin(k) * 4, 154 + (k % 2) * 8, -2, '#16a34a', 2);
      }
      for (let k = 0; k < 8; k++)
        circle(ctx, tx - 34 + k * 9, 182, 3, ['#fde68a', '#fcd34d', '#e7e5e4'][k % 3]);
      rect(ctx, tx - 40, 132, 80, 1.5, alpha('#ffffff', 0.6));
      // Waiting chairs.
      for (let k = 0; k < 4; k++) {
        const cx = 410 + k * 26;
        roundRect(ctx, cx - 10, 176, 20, 16, 3, '#2563eb');
        rect(ctx, cx - 10, 190, 20, 5, '#3b82f6');
        line(ctx, cx - 8, 195, cx - 8, 220, '#94a3b8', 1.5);
        line(ctx, cx + 8, 195, cx + 8, 220, '#94a3b8', 1.5);
      }
    },
    near(ctx, w) {
      for (let x = 40, n = 0; x < w + MARGIN; x += 260, n++) {
        // Toy corner: blocks, ball and a teddy.
        const bx = x;
        const blocks = ['#ef4444', '#facc15', '#3b82f6', '#22c55e'];
        for (let k = 0; k < 4; k++) {
          const bxx = bx + (k % 3) * 12 + (k === 3 ? 6 : 0);
          const by = k === 3 ? 196 : 208;
          rect(ctx, bxx, by, 12, 12, blocks[(k + n) % 4]);
          label(ctx, 'ABCD'[k], bxx + 6, by + 6.5, '#ffffff', 8);
        }
        const tx = bx + 70;
        oval(ctx, tx, 208, 11, 12, '#b45309');
        circle(ctx, tx, 190, 9, '#b45309');
        circle(ctx, tx - 7, 183, 3.5, '#b45309');
        circle(ctx, tx + 7, 183, 3.5, '#b45309');
        oval(ctx, tx, 193, 4, 3, '#fcd34d');
        circle(ctx, tx - 3, 188, 1, '#111827');
        circle(ctx, tx + 3, 188, 1, '#111827');
        oval(ctx, tx - 9, 218, 5, 3, '#92400e');
        oval(ctx, tx + 9, 218, 5, 3, '#92400e');
        poly(ctx, [tx - 4, 199, tx + 4, 199, tx, 203], '#ef4444');
        circle(ctx, bx + 100, 212, 8, '#f472b6');
        rect(ctx, bx + 92, 211, 16, 2, '#fde047');
        // IV-pole style coat stand with a little lab coat and a stethoscope.
        const sx = bx + 150;
        rect(ctx, sx - 1, 120, 2, 100, '#94a3b8');
        rect(ctx, sx - 10, 218, 20, 2, '#94a3b8');
        poly(ctx, [sx - 9, 128, sx + 9, 128, sx + 12, 170, sx - 12, 170], '#f8fafc');
        line(ctx, sx, 128, sx, 170, '#cbd5e1', 0.8);
        sag(ctx, sx - 6, 132, sx + 6, 132, 12, '#334155', 1);
        circle(ctx, sx + 6, 146, 2, '#94a3b8');
        // Potted plant.
        pottedPlant(ctx, bx + 200, 220, 1.1, '#38bdf8', '#22c55e');
      }
    },
    floor(ctx) {
      tileFloor(ctx, 131, 22, 7, ['#e2e8f0', '#dbeafe'], '#cbd5e1', true, 0.03);
      speckle(
        ctx,
        132,
        1400,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#64748b', 0.18), alpha('#38bdf8', 0.15)],
        0.6,
      );
      sheen(ctx, 133, 20, '#ffffff', 0.3);
      // Hopscotch.
      const hx = 200;
      const cells: [number, number, number][] = [
        [0, 262, 276],
        [0, 248, 262],
        [-1, 236, 248],
        [1, 236, 248],
        [0, 226, 236],
      ];
      ctx.strokeStyle = alpha('#f472b6', 0.6);
      ctx.lineWidth = 0.8;
      for (const [d, y0, y1] of cells) {
        const cx = hx + d * 18;
        ctx.strokeRect(cx - 9, y0, 18, y1 - y0);
        rect(
          ctx,
          cx - 8.5,
          y0 + 0.5,
          17,
          y1 - y0 - 1,
          alpha(['#fde047', '#93c5fd', '#f9a8d4'][(y0 + d) % 3], 0.35),
        );
      }
      // Coloured wayfinding stripes.
      for (const [y, c] of [
        [228, '#38bdf8'],
        [231, '#4ade80'],
      ] as const)
        rect(ctx, FX0, y, FW, 1.2, alpha(c, 0.5));
      floorFinish(ctx, 0.1);
    },
    anim: {
      far(ctx, cam, frame) {
        // Bobbing alphabet dots over the wall.
        const off = cam * PARALLAX.far;
        const letters = 'ABCDEFG';
        for (let k = 0; k < letters.length; k++) {
          const x = 110 + k * 46 - off;
          if (x < -10 || x > VIEW_WIDTH + 10) continue;
          const y = 122 + Math.sin(frame / 25 + k) * 3;
          circle(
            ctx,
            x,
            y,
            6,
            ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'][k],
          );
          label(ctx, letters[k], x, y + 0.5, '#ffffff', 8);
        }
      },
      mid(ctx, cam, frame) {
        const tx = at(300, 'mid', cam);
        if (tx < -60 || tx > VIEW_WIDTH + 60) return;
        for (const f of fish) {
          const t = frame / 90 + f.p;
          const fx = tx + Math.sin(t) * 28;
          const fy = 150 + f.p * 6 + Math.sin(t * 2.3) * 3;
          const dir = Math.cos(t) >= 0 ? 1 : -1;
          oval(ctx, fx, fy, 4, 2.4, f.c);
          poly(ctx, [fx - dir * 3, fy, fx - dir * 7, fy - 2.5, fx - dir * 7, fy + 2.5], f.c);
          circle(ctx, fx + dir * 2, fy - 0.5, 0.6, '#111827');
        }
        for (let k = 0; k < 4; k++) {
          const by = 182 - wrap(frame * 0.4 + k * 13, 50);
          circle(ctx, tx + 24 + Math.sin(frame / 10 + k) * 1.5, by, 1, alpha('#ffffff', 0.7));
        }
      },
    },
  };
}

// --- Backyard BBQ -------------------------------------------------------------------------------------

function backyard(): StagePainter {
  const lights = ['#fde047', '#f472b6', '#67e8f9'];
  return {
    haze: '#f97368',
    hazeFar: 0.35,
    hazeMid: 0.12,
    sky(ctx) {
      skyFill(ctx, '#7c3aed', '#f97368', '#f59e0b');
      sun(ctx, 330, 128, 24, '#fef3c7', '#fde68a');
      streakClouds(ctx, 141, 10, -MARGIN, VIEW_WIDTH + MARGIN, 30, 120, '#fb7185', '#fde68a', 0.5);
      stars(ctx, 142, 30, -MARGIN, VIEW_WIDTH + MARGIN, 50, 0.5);
    },
    far(ctx, w) {
      hills(ctx, w, 176, 40, 143, '#7c5a8c');
      hills(ctx, w, 192, 28, 144, '#8a6292');
      const r = rng(145);
      for (let x = 10; x < w + MARGIN; x += 50 + r() * 50) {
        const c = mix(['#9f7aa8', '#a77d8b', '#8b6f9f'][Math.floor(r() * 3)], '#f97368', 0.15);
        const y = 190 - r() * 6;
        rect(ctx, x, y, 20, 14, c);
        poly(ctx, [x - 2, y, x + 10, y - 9, x + 22, y], dark(c, 0.2));
        if (r() > 0.4) rect(ctx, x + 4, y + 4, 4, 4, '#fde68a');
        if (r() > 0.5) rect(ctx, x + 12, y + 4, 4, 4, '#fde68a');
      }
      for (let x = -MARGIN; x < w + MARGIN; x += 30 + r() * 30)
        pine(ctx, x, 208, 20 + r() * 16, 10 + r() * 4, '#5b4a6e');
    },
    mid(ctx, w) {
      const r = rng(146);
      for (let x = -MARGIN; x < w + MARGIN; x += 40 + r() * 40)
        tree(
          ctx,
          x,
          200,
          60 + r() * 40,
          ['#3f5a3a', '#4b6a40', '#36502f'][Math.floor(r() * 3)],
          Math.floor(x) + 1460,
        );
      // House with a lit porch.
      const hx = 360;
      rect(ctx, hx - 60, 120, 120, 80, '#c2876a');
      for (let y = 124; y < 200; y += 5) rect(ctx, hx - 60, y, 120, 0.6, alpha('#000000', 0.15));
      poly(ctx, [hx - 70, 122, hx, 80, hx + 70, 122], '#5b3a2e');
      poly(ctx, [hx, 80, hx + 70, 122, hx + 60, 122], '#4a2f25');
      rect(ctx, hx + 30, 84, 12, 26, '#7c4a3a');
      for (const dx of [-40, 20]) {
        rect(ctx, dx + hx, 136, 20, 20, '#fde68a');
        rect(ctx, dx + hx + 9.5, 136, 1, 20, '#7c4a3a');
        rect(ctx, dx + hx, 145.5, 20, 1, '#7c4a3a');
        rect(ctx, dx + hx - 3, 136, 3, 20, '#3f5a3a');
        rect(ctx, dx + hx + 20, 136, 3, 20, '#3f5a3a');
      }
      rect(ctx, hx - 10, 166, 18, 34, '#7c2d12');
      circle(ctx, hx + 4, 184, 1, '#fde047');
      glow(ctx, hx - 1, 160, 20, '#fde68a', 0.4);
      vgrad(ctx, -MARGIN, 196, w + MARGIN * 2, LAYER_H - 196, '#4f7a37', '#3f6b2e');
    },
    near(ctx, w) {
      // Wooden fence.
      for (let x = -MARGIN, k = 0; x < w + MARGIN; x += 14, k++) {
        const c = k % 2 ? '#b4794a' : '#a86d40';
        poly(ctx, [x, 220, x, 170, x + 6, 166, x + 12, 170, x + 12, 220], c);
        rect(ctx, x + 11, 170, 1, 50, dark(c, 0.3));
        circle(ctx, x + 6, 176, 0.6, '#3b2414');
        circle(ctx, x + 6, 208, 0.6, '#3b2414');
        if (k % 3 === 0) line(ctx, x + 3, 182, x + 3, 196, alpha('#3b2414', 0.25), 0.4);
      }
      rect(ctx, -MARGIN, 178, w + MARGIN * 2, 4, '#8b5a32');
      rect(ctx, -MARGIN, 204, w + MARGIN * 2, 4, '#8b5a32');
      // Sunflowers, picnic table and a cooler.
      for (let x = 40; x < w + MARGIN; x += 240) {
        for (let k = 0; k < 3; k++) {
          const fx = x + k * 12;
          const fy = 162 - (k % 2) * 10;
          line(ctx, fx, 220, fx, fy, '#3f6212', 1.5);
          oval(ctx, fx - 4, fy + 20, 4, 1.8, '#4d7c0f', -0.5);
          for (let p = 0; p < 10; p++) {
            const a = (p / 10) * TAU;
            oval(ctx, fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 3, 1.4, '#facc15', a);
          }
          circle(ctx, fx, fy, 3.5, '#78350f');
        }
        const tx = x + 90;
        rect(ctx, tx - 34, 196, 68, 5, '#b91c1c');
        for (let k = 0; k < 8; k++) rect(ctx, tx - 34 + k * 8.5, 196, 4.25, 5, '#f8fafc');
        line(ctx, tx - 26, 201, tx - 32, 220, '#7c4a2a', 2.5);
        line(ctx, tx + 26, 201, tx + 32, 220, '#7c4a2a', 2.5);
        rect(ctx, tx - 40, 208, 80, 3, '#8b5a32');
        circle(ctx, tx - 10, 194, 3, '#fde68a');
        rect(ctx, tx + 4, 189, 5, 7, '#16a34a');
        rect(ctx, tx + 12, 190, 4, 6, '#dc2626');
        const cx = x + 160;
        roundRect(ctx, cx - 12, 204, 24, 16, 2, '#2563eb');
        rect(ctx, cx - 12, 204, 24, 4, '#f8fafc');
        rect(ctx, cx - 4, 202, 8, 2, '#94a3b8');
      }
    },
    floor(ctx) {
      for (let x = FX0, k = 0; x < FX1; x += 32, k++)
        rect(ctx, x, HORIZON_Y, 32, FH, k % 2 ? '#5f9b45' : '#578f3f');
      speckle(
        ctx,
        147,
        2400,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#1a2e05', 0.35), alpha('#a3e635', 0.3)],
        0.8,
      );
      const r = rng(148);
      for (let i = 0; i < 900; i++) {
        const x = FX0 + r() * FW;
        const y = HORIZON_Y + 2 + r() * FH;
        line(ctx, x, y, x + (r() - 0.5), y - 2, alpha(r() > 0.5 ? '#a3e635' : '#365314', 0.4), 0.4);
      }
      // Stepping stones and a few dandelions.
      for (let x = -60, k = 0; x < FX1; x += 90, k++) {
        const y = k % 2 ? 254 : 262;
        oval(ctx, x, y + 1, 16, 5, alpha('#000000', 0.2));
        oval(ctx, x, y, 16, 5, '#a8a29e');
        oval(ctx, x - 3, y - 1.5, 9, 2.5, '#d6d3d1');
      }
      for (let i = 0; i < 40; i++)
        circle(ctx, FX0 + r() * FW, HORIZON_Y + 4 + r() * (FH - 6), 0.9, r() > 0.5 ? '#fde047' : '#f8fafc');
      floorFinish(ctx, 0.16);
    },
    anim: {
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        ctx.strokeStyle = '#2b1d14';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        const start = -off - wrap(-off, 60);
        for (let x = start; x < VIEW_WIDTH + 60; x += 60) {
          ctx.moveTo(x, 150);
          ctx.quadraticCurveTo(x + 30, 166, x + 60, 150);
        }
        ctx.stroke();
        for (let lx = Math.floor(off / 12) * 12 + 6; lx - off < VIEW_WIDTH + 10; lx += 12) {
          const x = lx - off;
          const sg = Math.sin(((lx % 60) / 60) * Math.PI) * 8;
          const idx = Math.floor(lx / 12);
          const on = (idx + Math.floor(frame / 20)) % 3 !== 0;
          rect(ctx, x - 0.6, 150 + sg, 1.2, 1.5, '#2b1d14');
          if (on) circle(ctx, x, 153 + sg, 4, alpha(lights[idx % 3], 0.18));
          oval(ctx, x, 153 + sg, 1.6, 2.2, on ? lights[idx % 3] : '#5b4636');
        }
      },
      floor(ctx, cam, frame) {
        const gx = 620 - cam;
        if (gx < -60 || gx > VIEW_WIDTH + 20) return;
        // Kettle grill with tongs and glowing coals.
        line(ctx, gx + 6, 208, gx + 2, 230, '#27272a', 2);
        line(ctx, gx + 28, 208, gx + 32, 230, '#27272a', 2);
        line(ctx, gx + 17, 208, gx + 17, 226, '#27272a', 2);
        circle(ctx, gx + 2, 231, 2, '#18181b');
        circle(ctx, gx + 32, 231, 2, '#18181b');
        ctx.beginPath();
        ctx.ellipse(gx + 17, 198, 19, 12, 0, 0, Math.PI);
        ctx.fillStyle = '#1f1f23';
        ctx.fill();
        oval(ctx, gx + 17, 198, 19, 3, '#3f3f46');
        oval(ctx, gx + 17, 198, 17, 2.2, '#7c2d12');
        for (let k = 0; k < 5; k++) {
          const hot = 0.6 + 0.4 * Math.sin(frame / 7 + k * 1.7);
          circle(ctx, gx + 6 + k * 5, 198, 1.4, mix('#7c2d12', '#fb923c', hot));
        }
        rect(ctx, gx + 6, 195, 10, 2.5, '#7f1d1d');
        rect(ctx, gx + 19, 195, 9, 2.5, '#9a3412');
        rect(ctx, gx + 13, 202, 8, 2, '#52525b');
        for (let i = 0; i < 4; i++) {
          const t = ((frame + i * 19) % 75) / 75;
          circle(
            ctx,
            gx + 17 + Math.sin(t * 6 + i) * 4,
            192 - t * 40,
            3 + t * 5,
            alpha('#f5f5f4', 0.35 * (1 - t)),
          );
        }
      },
    },
  };
}

// --- Rooftop Arcade -----------------------------------------------------------------------------------

function rooftop(): StagePainter {
  const skyline = (seed: number, w: number, base: number, minH: number, maxH: number) => {
    const r = rng(seed);
    const out: Building[] = [];
    for (let x = -MARGIN - 10; x < w + MARGIN; ) {
      const bw = 16 + r() * 30;
      out.push({
        x,
        w: bw,
        h: minH + r() * (maxH - minH),
        base,
        color: '',
        seed: seed * 100 + out.length,
        roof: r() > 0.6,
      });
      x += bw + r() * 4;
    }
    return out;
  };
  const far = skyline(151, FAR_W, 200, 40, 120);
  const mid = skyline(152, MID_W, 206, 30, 90);
  return {
    haze: '#db2777',
    hazeFar: 0.3,
    hazeMid: 0.14,
    sky(ctx) {
      skyFill(ctx, '#0f0a2e', '#4c1d95', '#db2777');
      stars(ctx, 153, 120, -MARGIN, VIEW_WIDTH + MARGIN, 140, 0.8);
      moon(ctx, 60, 44, 9, '#f5d0fe');
      streakClouds(ctx, 154, 6, -MARGIN, VIEW_WIDTH + MARGIN, 120, 180, '#7e22ce', '#f472b6', 0.35);
    },
    far(ctx) {
      for (const [i, b] of far.entries()) {
        building(ctx, {
          ...b,
          color: ['#1e1b4b', '#24205a', '#2e1065'][i % 3],
          lit: alpha('#fde68a', 0.55),
          wx: 6,
          wy: 8,
        });
        if (b.h > 100) {
          line(ctx, b.x + b.w / 2, b.base - b.h, b.x + b.w / 2, b.base - b.h - 18, '#1e1b4b', 1);
        }
      }
    },
    mid(ctx, w) {
      for (const [i, b] of mid.entries()) {
        const c = ['#312e81', '#3b0764', '#1e3a8a'][i % 3];
        building(ctx, { ...b, color: c, lit: '#fbbf24' });
        rect(ctx, b.x, b.base - b.h, b.w, 1.5, light(c, 0.2));
      }
      // Billboard and water towers.
      const bx = 140;
      rect(ctx, bx - 2, 110, 2, 40, '#1e1b4b');
      rect(ctx, bx + 58, 110, 2, 40, '#1e1b4b');
      rect(ctx, bx - 6, 72, 72, 40, '#0f172a');
      vgrad(ctx, bx - 4, 74, 68, 36, '#22d3ee', '#7c3aed');
      label(ctx, 'TD FIGHT', bx + 30, 86, '#fdf4ff', 12);
      label(ctx, 'NOW PLAYING', bx + 30, 101, '#fde047', 7);
      for (const tx of [330, 480]) {
        line(ctx, tx - 10, 170, tx - 8, 140, '#1e1b4b', 1.5);
        line(ctx, tx + 10, 170, tx + 8, 140, '#1e1b4b', 1.5);
        line(ctx, tx - 9, 155, tx + 9, 145, '#1e1b4b', 0.8);
        rect(ctx, tx - 12, 118, 24, 24, '#4c1d95');
        for (let k = 0; k < 6; k++) rect(ctx, tx - 12 + k * 4, 118, 0.6, 24, alpha('#000000', 0.3));
        poly(ctx, [tx - 14, 118, tx, 106, tx + 14, 118], '#3b0764');
      }
      vgrad(ctx, -MARGIN, 200, w + MARGIN * 2, LAYER_H - 200, alpha('#0f0a2e', 0), alpha('#0f0a2e', 0.5));
    },
    near(ctx, w) {
      // Parapet wall + railing.
      rect(ctx, -MARGIN, 206, w + MARGIN * 2, LAYER_H - 206, '#374151');
      rect(ctx, -MARGIN, 204, w + MARGIN * 2, 3, '#6b7280');
      for (let x = -MARGIN; x < w + MARGIN; x += 18)
        rect(ctx, x, 207, 0.8, LAYER_H - 207, alpha('#000000', 0.25));
      // Arcade booth (sign flickers per frame).
      const ax = 180;
      rect(ctx, ax - 70, 132, 140, 72, '#111827');
      rect(ctx, ax - 70, 132, 140, 3, '#374151');
      rect(ctx, ax - 64, 140, 128, 30, '#1f1033');
      for (let k = 0; k < 4; k++) {
        const cx = ax - 54 + k * 30;
        rect(ctx, cx, 174, 22, 30, ['#7c3aed', '#db2777', '#0891b2', '#16a34a'][k]);
        rect(ctx, cx + 3, 177, 16, 11, '#0f172a');
        rect(ctx, cx + 4, 178, 14, 9, ['#a5f3fc', '#fbcfe8', '#fde68a', '#bbf7d0'][k]);
        rect(ctx, cx + 2, 190, 18, 4, '#1f2937');
        circle(ctx, cx + 6, 191.5, 1.3, '#ef4444');
        circle(ctx, cx + 12, 191.5, 1, '#facc15');
        circle(ctx, cx + 15, 191.5, 1, '#22d3ee');
        rect(ctx, cx + 9, 197, 4, 3, '#facc15');
      }
      // AC units, vents and a satellite dish.
      for (const vx of [420, 520, 640]) {
        rect(ctx, vx, 184, 30, 22, '#4b5563');
        rect(ctx, vx - 2, 182, 34, 3, '#6b7280');
        circle(ctx, vx + 15, 195, 8, '#374151');
        for (let k = 0; k < 4; k++)
          line(
            ctx,
            vx + 15,
            195,
            vx + 15 + Math.cos(k * 1.57 + 0.4) * 7,
            195 + Math.sin(k * 1.57 + 0.4) * 7,
            '#6b7280',
            1.5,
          );
      }
      const dx = 590;
      line(ctx, dx, 204, dx, 176, '#6b7280', 2);
      ctx.beginPath();
      ctx.ellipse(dx + 4, 168, 12, 16, -0.5, -Math.PI / 2, Math.PI / 2);
      ctx.fillStyle = '#d1d5db';
      ctx.fill();
      line(ctx, dx + 4, 168, dx - 8, 162, '#9ca3af', 1);
      // Pipes.
      rect(ctx, -MARGIN, 196, 100, 3, '#57534e');
      rect(ctx, 270, 196, 120, 3, '#57534e');
      for (const px of [20, 60, 300, 360]) rect(ctx, px, 194, 4, 7, '#44403c');
    },
    floor(ctx) {
      vgrad(ctx, FX0, HORIZON_Y, FW, FH, '#3f4753', '#4b5563');
      speckle(
        ctx,
        155,
        3000,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#111827', 0.35), alpha('#9ca3af', 0.25)],
        0.7,
      );
      // Tar seams and patches.
      const r = rng(156);
      for (let x = FX0; x < FX1; x += 60 + r() * 20) rect(ctx, x, HORIZON_Y, 1.2, FH, alpha('#111827', 0.5));
      for (let i = 0; i < 14; i++) {
        const x = FX0 + r() * FW;
        const y = HORIZON_Y + 6 + r() * (FH - 10);
        oval(ctx, x, y, 12 + r() * 16, 2 + r() * 3, alpha('#1f2937', 0.5));
      }
      // Roof vents with mushroom caps.
      for (const [x, y] of [
        [80, 226],
        [330, 268],
        [560, 228],
        [760, 264],
      ]) {
        rect(ctx, x - 5, y - 6, 10, 6, '#6b7280');
        oval(ctx, x, y - 6, 8, 2.5, '#9ca3af');
        oval(ctx, x, y, 7, 1.5, alpha('#000000', 0.3));
      }
      // Faded helipad-style H marking.
      ctx.strokeStyle = alpha('#fde047', 0.25);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(400, 256, 60, 20, 0, 0, TAU);
      ctx.stroke();
      floorFinish(ctx, 0.16);
    },
    anim: {
      sky(ctx, _cam, frame) {
        const x = wrap(frame * 0.08, VIEW_WIDTH + 120) - 60;
        const y = 70 + Math.sin(frame / 120) * 3;
        oval(ctx, x, y, 22, 7, '#4c1d95');
        oval(ctx, x - 2, y - 2, 18, 3, '#6d28d9');
        rect(ctx, x - 6, y + 6, 12, 3, '#2e1065');
        poly(ctx, [x + 18, y, x + 28, y - 6, x + 28, y + 6], '#3b0764');
        rect(ctx, x - 12, y - 2, 24, 4, alpha('#f472b6', 0.6 + 0.3 * Math.sin(frame / 10)));
      },
      far(ctx, cam, frame) {
        const off = cam * PARALLAX.far;
        for (const b of far) {
          if (b.h <= 100) continue;
          const x = b.x + b.w / 2 - off;
          if (x < -4 || x > VIEW_WIDTH + 4) continue;
          if ((frame + b.seed) % 90 < 45) circle(ctx, x, b.base - b.h - 18, 1.6, '#ef4444');
        }
      },
      mid(ctx, cam, frame) {
        const off = cam * PARALLAX.mid;
        for (let i = 0; i < 8; i++) {
          const b = mid[(i * 5 + Math.floor(frame / 120)) % mid.length];
          const x = b.x + 4 + ((i * 7) % Math.max(1, b.w - 8)) - off;
          const y = b.base - b.h + 6 + ((i * 11) % Math.max(1, b.h - 12));
          if (noise(i + Math.floor(frame / 60)) > 0.5) rect(ctx, x, y, 3, 4, alpha('#fde68a', 0.8));
        }
      },
      near(ctx, cam, frame) {
        const x = at(180, 'near', cam);
        if (x < -90 || x > VIEW_WIDTH + 90) return;
        const flicker = Math.floor(frame / 8) % 9 !== 0;
        neonText(ctx, 'ARCADE', x, 152, 22, '#f472b6', flicker);
        label(ctx, '★ INSERT COIN ★', x, 166, frame % 60 < 40 ? '#22d3ee' : '#0e7490', 9);
        for (let k = 0; k < 4; k++) {
          const cx = x - 54 + k * 30;
          const phase = (frame / 6 + k * 13) % 30;
          rect(ctx, cx + 6 + (phase % 10), 181 + Math.floor(phase / 10) * 2, 2, 2, '#0f172a');
        }
      },
    },
  };
}

// --- Sunset Boardwalk ---------------------------------------------------------------------------------

function boardwalk(): StagePainter {
  const ferrisX = 380;
  const palms = [30, 220, 410, 600];
  return {
    haze: '#f472b6',
    hazeFar: 0.25,
    hazeMid: 0.1,
    sky(ctx) {
      skyFill(ctx, '#6d28d9', '#f472b6', '#fb923c');
      streakClouds(ctx, 161, 10, -MARGIN, VIEW_WIDTH + MARGIN, 30, 150, '#c026d3', '#fde68a', 0.5);
      glow(ctx, 240, 176, 110, '#fde68a', 0.35);
      ctx.beginPath();
      ctx.arc(240, 176, 34, Math.PI, 0);
      ctx.fillStyle = '#fde68a';
      ctx.fill();
      for (let k = 0; k < 4; k++) rect(ctx, 200, 160 + k * 4, 80, 1 + k * 0.3, alpha('#f472b6', 0.5));
      // Ocean (wave lines are animated).
      vgrad(ctx, -MARGIN, 176, VIEW_WIDTH + MARGIN * 2, LAYER_H - 176, '#1e3a8a', '#312e81');
      for (let k = 0; k < 14; k++)
        rect(ctx, 220 - k * 3, 178 + k * 3, 40 + k * 6, 1, alpha('#fde68a', 0.35 - k * 0.02));
    },
    far(ctx) {
      // Fishing pier on stilts out to sea.
      rect(ctx, -MARGIN, 170, 150, 3, '#3b0764');
      for (let x = -MARGIN; x < 138; x += 10) rect(ctx, x, 173, 1.5, 14, '#3b0764');
      rect(ctx, 126, 160, 14, 10, '#3b0764');
      poly(ctx, [124, 160, 133, 154, 142, 160], '#3b0764');
      circle(ctx, 133, 165, 1.2, '#fde68a');
      // Distant sailboats and headland.
      hills(ctx, FAR_W, 176, 14, 162, mix('#6d28d9', '#f472b6', 0.4), 178);
      for (const [x, s] of [
        [260, 1],
        [380, 0.7],
      ] as const) {
        poly(ctx, [x - 8 * s, 186, x + 8 * s, 186, x + 6 * s, 189, x - 6 * s, 189], '#1f1b2e');
        poly(ctx, [x, 186, x, 172 - 4 * s, x + 7 * s, 186], alpha('#fdf4ff', 0.8));
      }
    },
    mid(ctx, w) {
      // Rollercoaster.
      ctx.strokeStyle = '#312e81';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = -MARGIN; x <= 230; x += 3) {
        const y = 140 + Math.sin(x / 30) * 26 + Math.sin(x / 11) * 4;
        if (x === -MARGIN) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      for (let x = -MARGIN; x <= 230; x += 12) {
        const y = 140 + Math.sin(x / 30) * 26 + Math.sin(x / 11) * 4;
        line(ctx, x, y, x, 204, alpha('#312e81', 0.8), 0.8);
        if (x % 24 === 0) line(ctx, x, y + 6, x + 12, 204, alpha('#312e81', 0.5), 0.5);
      }
      // Ferris wheel legs (wheel turns per frame).
      line(ctx, ferrisX - 32, 204, ferrisX, 120, '#312e81', 3);
      line(ctx, ferrisX + 32, 204, ferrisX, 120, '#312e81', 3);
      rect(ctx, ferrisX - 40, 200, 80, 4, '#312e81');
      // Stalls.
      for (const [x, c, t] of [
        [250, '#ef4444', 'SNACKS'],
        [470, '#0ea5e9', 'GAMES'],
      ] as const) {
        rect(ctx, x - 26, 176, 52, 28, '#fde68a');
        rect(ctx, x - 22, 180, 44, 12, '#7c2d12');
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.arc(x - 26 + k * 10.4 + 5.2, 176, 5.2, 0, Math.PI);
          ctx.fillStyle = k % 2 ? '#f8fafc' : c;
          ctx.fill();
        }
        rect(ctx, x - 28, 166, 56, 10, c);
        for (let k = 0; k < 6; k += 2) rect(ctx, x - 28 + k * 9.33, 166, 9.33, 10, '#f8fafc');
        label(ctx, t, x, 186, '#fde68a', 7);
      }
      rect(ctx, -MARGIN, 204, w + MARGIN * 2, LAYER_H - 204, '#7c2d12');
      rect(ctx, -MARGIN, 204, w + MARGIN * 2, 1.5, '#a16207');
    },
    near(ctx, w) {
      for (const px of palms) {
        const [tx, ty] = palmTrunk(ctx, px, 222, 90, 10, '#1f1b2e', 5);
        palmCrown(ctx, tx, ty, 1.1, '#1f1b2e');
      }
      // Railing with lamps and bunting.
      rect(ctx, -MARGIN, 196, w + MARGIN * 2, 3, '#6b3d0a');
      rect(ctx, -MARGIN, 207, w + MARGIN * 2, 2, '#6b3d0a');
      for (let x = -MARGIN; x < w + MARGIN; x += 24) rect(ctx, x, 196, 3, 26, '#5b3208');
      for (let x = 100; x < w + MARGIN; x += 200) {
        lamp(ctx, x, 222, 70, '#1f1b2e', '#fde68a', true);
        bunting(ctx, x, 154, x + 200, 154, 18, ['#f472b6', '#facc15', '#22d3ee', '#a78bfa'], 10, 5);
      }
      // Food cart with an umbrella.
      const fx = 520;
      roundRect(ctx, fx - 24, 178, 48, 30, 3, '#f8fafc');
      rect(ctx, fx - 24, 186, 48, 4, '#ef4444');
      label(ctx, 'CHURROS', fx, 198, '#ef4444', 7);
      circle(ctx, fx - 16, 212, 6, '#1f1b2e');
      circle(ctx, fx + 16, 212, 6, '#1f1b2e');
      line(ctx, fx, 178, fx, 140, '#1f1b2e', 1.5);
      for (let k = 0; k < 6; k++)
        poly(ctx, [fx, 132, fx - 30 + k * 10, 146, fx - 20 + k * 10, 146], k % 2 ? '#fde047' : '#ef4444');
    },
    floor(ctx) {
      plankFloor(ctx, 163, 14, '#a16207', '#5b3208', 0.1, 6);
      const r = rng(164);
      for (let i = 0; i < 260; i++)
        circle(ctx, FX0 + r() * FW, HORIZON_Y + 2 + r() * (FH - 2), 0.5, alpha('#3b1d06', 0.6));
      sheen(ctx, 165, 18, '#fde68a', 0.15);
      floorFinish(ctx, 0.16);
    },
    anim: {
      sky(ctx, cam, frame) {
        ctx.strokeStyle = alpha('#fde68a', 0.5);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let row = 0; row < 5; row++) {
          const y = 182 + row * 8;
          for (let x = -MARGIN; x <= VIEW_WIDTH + MARGIN; x += 8) {
            const yy = y + Math.sin((x + cam * (0.2 + row * 0.1)) / 14 + frame / 20 + row) * 1.5;
            if (x === -MARGIN) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
          }
        }
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const x = wrap(frame * (0.3 + i * 0.07) + i * 130, VIEW_WIDTH + 80) - 40;
          bird(ctx, x, 60 + i * 14 + Math.sin(frame / 22 + i) * 4, 3.5, Math.sin(frame / 7 + i), '#3b0764');
        }
      },
      mid(ctx, cam, frame) {
        const fx = at(ferrisX, 'mid', cam);
        if (fx < -70 || fx > VIEW_WIDTH + 70) return;
        ctx.strokeStyle = '#312e81';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx, 120, 46, 0, TAU);
        ctx.moveTo(fx + 40, 120);
        ctx.arc(fx, 120, 40, 0, TAU);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + frame / 240;
          ctx.moveTo(fx, 120);
          ctx.lineTo(fx + Math.cos(a) * 46, 120 + Math.sin(a) * 46);
        }
        ctx.stroke();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + frame / 240;
          const on = (i + Math.floor(frame / 15)) % 4 !== 0;
          circle(ctx, fx + Math.cos(a) * 46, 120 + Math.sin(a) * 46, 1.3, on ? '#fde68a' : '#6d28d9');
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + frame / 240;
          const cx = fx + Math.cos(a) * 46;
          const cy = 120 + Math.sin(a) * 46;
          line(ctx, cx, cy, cx, cy + 2, '#312e81', 1);
          roundRect(ctx, cx - 4, cy + 2, 8, 7, 2, ['#f472b6', '#facc15', '#22d3ee'][i % 3]);
        }
        circle(ctx, fx, 120, 4, '#4c1d95');
      },
    },
  };
}

// --- Downtown Street ----------------------------------------------------------------------------------

function downtown(): StagePainter {
  const cars = [
    [90, '#2563eb'],
    [470, '#dc2626'],
    [700, '#16a34a'],
  ] as const;
  return {
    haze: '#64748b',
    hazeFar: 0.32,
    hazeMid: 0.12,
    sky(ctx) {
      skyFill(ctx, '#1e293b', '#475569', '#94a3b8');
      streakClouds(ctx, 171, 12, -MARGIN, VIEW_WIDTH + MARGIN, 20, 130, '#334155', '#fda4af', 0.5);
    },
    far(ctx, w) {
      const r = rng(172);
      for (let x = -MARGIN - 10; x < w + MARGIN; ) {
        const bw = 18 + r() * 34;
        const h = 50 + r() * 100;
        building(ctx, {
          x,
          w: bw,
          h,
          base: 210,
          color: ['#334155', '#3b4252', '#2b3646'][Math.floor(r() * 3)],
          lit: alpha('#fef3c7', 0.6),
          seed: Math.floor(x) + 1720,
          roof: r() > 0.5,
          wx: 6,
          wy: 8,
        });
        if (h > 130) line(ctx, x + bw / 2, 210 - h, x + bw / 2, 190 - h, '#334155', 1);
        x += bw + r() * 3;
      }
    },
    mid(ctx, w) {
      const r = rng(173);
      for (let x = -MARGIN - 10, k = 0; x < w + MARGIN; k++) {
        const bw = 50 + r() * 30;
        const h = 90 + r() * 60;
        const c = ['#57534e', '#4b5563', '#52525b', '#6b4f45'][k % 4];
        if (k % 2) bricks(ctx, x, 214 - h, bw, h, c, 1730 + k, 10, 4);
        else rect(ctx, x, 214 - h, bw, h, c);
        rect(ctx, x, 214 - h, bw, 3, light(c, 0.15));
        for (let fy = 214 - h + 12; fy < 190; fy += 22)
          for (let fx = x + 6; fx < x + bw - 10; fx += 14) {
            const lit = r() > 0.6;
            rect(ctx, fx, fy, 8, 11, lit ? '#fde68a' : '#1e293b');
            if (lit) rect(ctx, fx, fy, 8, 4, alpha('#f59e0b', 0.4));
            rect(ctx, fx - 1, fy + 11, 10, 1.5, dark(c, 0.3));
          }
        // Fire escape.
        if (k % 3 === 1) {
          for (let fy = 214 - h + 30; fy < 190; fy += 26) {
            rect(ctx, x + 6, fy, bw - 12, 1.5, '#1f2937');
            for (let rx = x + 6; rx < x + bw - 6; rx += 4) rect(ctx, rx, fy - 6, 0.6, 6, '#1f2937');
            rect(ctx, x + 6, fy - 6, bw - 12, 0.6, '#1f2937');
            line(ctx, x + 10, fy, x + bw - 14, fy + 26, '#1f2937', 1);
          }
        }
        x += bw + 2;
      }
      rect(ctx, -MARGIN, 200, w + MARGIN * 2, LAYER_H - 200, '#27272a');
    },
    near(ctx, w) {
      // Sidewalk.
      rect(ctx, -MARGIN, 214, w + MARGIN * 2, LAYER_H - 214, '#71717a');
      for (let x = -MARGIN; x < w + MARGIN; x += 20) rect(ctx, x, 214, 0.8, LAYER_H - 214, '#52525b');
      // Shopfronts.
      const shops: [string, string, string][] = [
        ['#7f1d1d', '#ef4444', 'PIZZA'],
        ['#92400e', '#f59e0b', 'BAKERY'],
        ['#78350f', '#22c55e', 'BOOKS'],
        ['#7c2d12', '#38bdf8', 'LAUNDRY'],
        ['#7f1d1d', '#a855f7', 'RECORDS'],
      ];
      for (let x = -MARGIN, k = 0; x < w + MARGIN; x += 136, k++) {
        const [c, aw, t] = shops[k % shops.length];
        bricks(ctx, x, 110, 132, 104, c, 1740 + k, 12, 5);
        rect(ctx, x + 4, 124, 124, 14, '#18181b');
        label(ctx, t, x + 66, 131.5, light(aw, 0.4), 10);
        rect(ctx, x + 10, 158, 70, 56, '#0f172a');
        vgrad(ctx, x + 12, 160, 66, 52, alpha('#fde68a', 0.45), alpha('#fde68a', 0.15));
        rect(ctx, x + 44, 160, 1.5, 52, '#18181b');
        for (let g = 0; g < 5; g++)
          rect(ctx, x + 16 + g * 12, 196, 8, 16, alpha(['#f472b6', '#facc15', '#a3e635'][g % 3], 0.4));
        rect(ctx, x + 90, 162, 28, 52, '#3f2a1f');
        rect(ctx, x + 94, 166, 20, 18, alpha('#fde68a', 0.35));
        circle(ctx, x + 112, 190, 1.2, '#facc15');
        // Striped awning.
        for (let s = 0; s < 10; s++)
          poly(
            ctx,
            [x + 6 + s * 12, 142, x + 18 + s * 12, 142, x + 20 + s * 12, 156, x + 4 + s * 12, 156],
            s % 2 ? '#f8fafc' : aw,
          );
        for (let s = 0; s < 10; s++) {
          ctx.beginPath();
          ctx.arc(x + 12 + s * 12, 156, 6, 0, Math.PI);
          ctx.fillStyle = s % 2 ? '#f8fafc' : aw;
          ctx.fill();
        }
        rect(ctx, x + 132, 110, 4, 104, '#3f3f46');
      }
      // Traffic light pole, hydrant and a trash can.
      const tx = 300;
      rect(ctx, tx - 1.5, 120, 3, 100, '#27272a');
      roundRect(ctx, tx - 6, 104, 12, 32, 2, '#18181b');
      for (let k = 0; k < 3; k++) circle(ctx, tx, 110 + k * 10, 3.5, '#3f3f46');
      const hx = 250;
      roundRect(ctx, hx - 5, 204, 10, 16, 3, '#dc2626');
      rect(ctx, hx - 7, 210, 14, 3, '#b91c1c');
      circle(ctx, hx, 203, 4, '#dc2626');
      roundRect(ctx, 590, 196, 16, 24, 2, '#3f6212');
      rect(ctx, 589, 196, 18, 3, '#365314');
    },
    floor(ctx) {
      vgrad(ctx, FX0, HORIZON_Y, FW, FH, '#36363c', '#3f3f46');
      speckle(
        ctx,
        174,
        3000,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#18181b', 0.4), alpha('#a1a1aa', 0.25)],
        0.7,
      );
      // Curb + gutter at the back.
      rect(ctx, FX0, HORIZON_Y, FW, 3, '#a1a1aa');
      rect(ctx, FX0, HORIZON_Y + 3, FW, 1.5, '#52525b');
      // Lane markings.
      for (let x = FX0; x < FX1; x += 70) rect(ctx, x, 254, 26, 2.2, alpha('#facc15', 0.7));
      rect(ctx, FX0, 226, FW, 1, alpha('#f8fafc', 0.35));
      // Manhole, cracks and puddles reflecting the shop lights.
      oval(ctx, 400, 266, 18, 5, '#27272a');
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.ellipse(400, 266, 15, 4, 0, 0, TAU);
      ctx.stroke();
      const r = rng(175);
      for (let i = 0; i < 18; i++) {
        let x = FX0 + r() * FW;
        let y = HORIZON_Y + 6 + r() * (FH - 8);
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (r() - 0.3) * 10;
          y += (r() - 0.5) * 3;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = alpha('#18181b', 0.5);
        ctx.stroke();
      }
      for (const [x, y, rx] of [
        [120, 244, 26],
        [520, 262, 34],
        [760, 240, 20],
        [-60, 266, 30],
      ]) {
        oval(ctx, x, y, rx, rx * 0.18, alpha('#1e293b', 0.7));
        oval(ctx, x - rx * 0.2, y - 0.5, rx * 0.5, rx * 0.06, alpha('#fde68a', 0.25));
        oval(ctx, x + rx * 0.3, y, rx * 0.25, rx * 0.05, alpha('#f472b6', 0.2));
      }
      floorFinish(ctx, 0.14);
    },
    anim: {
      sky(ctx, _cam, frame) {
        const x = wrap(frame * 0.18, VIEW_WIDTH + 80) - 40;
        const y = 40 + x * 0.04;
        rect(ctx, x - 4, y, 8, 1, alpha('#cbd5e1', 0.6));
        if (frame % 50 < 6) circle(ctx, x - 4, y, 1.2, '#ef4444');
        if ((frame + 25) % 50 < 6) circle(ctx, x + 4, y, 1.2, '#f8fafc');
      },
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        const tx = 300 - off;
        if (tx > -10 && tx < VIEW_WIDTH + 10) {
          const phase = Math.floor(frame / 120) % 3;
          const cols = ['#ef4444', '#facc15', '#22c55e'];
          const idx = [0, 2, 1][phase];
          circle(ctx, tx, 110 + idx * 10, 3.2, cols[idx]);
          circle(ctx, tx, 110 + idx * 10, 6, alpha(cols[idx], 0.25));
        }
        for (const [x, color] of cars) {
          const cx = x - off;
          if (cx < -70 || cx > VIEW_WIDTH + 10) continue;
          oval(ctx, cx + 28, 221, 30, 2.5, alpha('#000000', 0.35));
          roundRect(ctx, cx, 204, 56, 14, 3, color);
          poly(ctx, [cx + 10, 205, cx + 14, 194, cx + 42, 194, cx + 48, 205], color);
          poly(ctx, [cx + 14, 204, cx + 16, 196, cx + 27, 196, cx + 27, 204], '#93c5fd');
          poly(ctx, [cx + 29, 204, cx + 29, 196, cx + 41, 196, cx + 45, 204], '#93c5fd');
          rect(ctx, cx + 2, 210, 52, 1, dark(color, 0.3));
          rect(ctx, cx + 52, 207, 4, 3, '#fde68a');
          rect(ctx, cx, 207, 3, 3, '#ef4444');
          for (const wx of [12, 44]) {
            circle(ctx, cx + wx, 219, 5, '#111111');
            circle(ctx, cx + wx, 219, 2, '#71717a');
          }
        }
      },
      floor(ctx, cam, frame) {
        const lx = 400 - cam;
        if (lx < -80 || lx > VIEW_WIDTH + 60) return;
        const on = frame % 97 > 6 && frame % 97 < 90;
        if (on) {
          const g = ctx.createRadialGradient(lx - 12, 124, 2, lx - 12, 170, 80);
          g.addColorStop(0, 'rgba(253, 230, 138, 0.45)');
          g.addColorStop(1, 'rgba(253, 230, 138, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(lx - 18, 124);
          ctx.lineTo(lx - 60, 236);
          ctx.lineTo(lx + 36, 236);
          ctx.lineTo(lx - 6, 124);
          ctx.fill();
          oval(ctx, lx - 12, 236, 46, 5, alpha('#fde68a', 0.12));
        }
        rect(ctx, lx, 120, 4, 112, '#1f2937');
        rect(ctx, lx - 2, 222, 8, 10, '#111827');
        rect(ctx, lx - 14, 118, 18, 4, '#1f2937');
        poly(ctx, [lx - 18, 121, lx - 4, 121, lx - 6, 126, lx - 16, 126], '#1f2937');
        rect(ctx, lx - 15, 125, 8, 2, on ? '#fef08a' : '#57534e');
      },
    },
  };
}

// --- Tree-Top Groove (bonus canopy) -------------------------------------------------------------------

function canopy(): StagePainter {
  const leafColors = ['#a3e635', '#65a30d', '#facc15'];
  const foliage = (ctx: Ctx2D, x: number, y: number, rx: number, ry: number, seed: number, c: string) => {
    const r = rng(seed);
    for (let i = 0; i < 12; i++)
      circle(
        ctx,
        x + (r() - 0.5) * rx * 2,
        y + (r() - 0.5) * ry * 2,
        (rx + ry) * (0.18 + r() * 0.14),
        dark(c, 0.2),
      );
    for (let i = 0; i < 12; i++)
      circle(ctx, x + (r() - 0.5) * rx * 1.8, y + (r() - 0.6) * ry * 1.8, (rx + ry) * (0.14 + r() * 0.12), c);
    for (let i = 0; i < 8; i++)
      circle(ctx, x + (r() - 0.5) * rx * 1.6, y - r() * ry, (rx + ry) * (0.05 + r() * 0.06), light(c, 0.15));
  };
  return {
    haze: '#8ac547',
    hazeFar: 0.4,
    hazeMid: 0.14,
    sky(ctx) {
      skyFill(ctx, '#092f38', '#327d45', '#8ac547');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 6; k++) {
        const x = 40 + k * 60;
        poly(ctx, [x, -MARGIN, x + 16, -MARGIN, x + 70, LAYER_H, x + 30, LAYER_H], alpha('#fef9c3', 0.05));
      }
      ctx.restore();
    },
    far(ctx, w) {
      const r = rng(181);
      for (let x = -MARGIN; x < w + MARGIN; x += 28 + r() * 24) {
        const tw = 6 + r() * 6;
        rect(ctx, x, 0, tw, LAYER_H, '#1f5137');
        rect(ctx, x, 0, tw * 0.3, LAYER_H, '#2b6544');
      }
      for (let x = -MARGIN; x < w + MARGIN; x += 40)
        foliage(ctx, x, 20 + r() * 20, 40, 22, 1810 + x, '#245a3b');
      for (let x = -MARGIN; x < w + MARGIN; x += 30) foliage(ctx, x, 200, 26, 14, 1830 + x, '#2c6b41');
    },
    mid(ctx, w) {
      // Big trunks with vines, a rope bridge and a treehouse.
      const trunks = [30, 220, 450];
      for (const x of trunks) {
        hgrad(ctx, x - 14, 0, 28, LAYER_H, '#4a3420');
        for (let y = 10; y < LAYER_H; y += 9) line(ctx, x - 12, y, x + 12, y + 3, alpha('#2b1d10', 0.4), 0.6);
        poly(ctx, [x - 14, LAYER_H, x - 28, LAYER_H, x - 14, LAYER_H - 20], '#3b2918');
        poly(ctx, [x + 14, LAYER_H, x + 28, LAYER_H, x + 14, LAYER_H - 20], '#3b2918');
        for (let k = 0; k < 3; k++) {
          const vx = x - 10 + k * 10;
          ctx.beginPath();
          ctx.moveTo(vx, 0);
          for (let y = 0; y < 160; y += 10) ctx.lineTo(vx + Math.sin(y / 18 + k) * 4, y);
          ctx.strokeStyle = '#3f6212';
          ctx.lineWidth = 1;
          ctx.stroke();
          for (let y = 10; y < 160; y += 14)
            oval(ctx, vx + Math.sin(y / 18 + k) * 4 + 3, y, 3, 1.5, '#65a30d', 0.6);
        }
      }
      // Rope bridge between the first two trunks.
      sag(ctx, 44, 100, 206, 100, 24, '#a16207', 1);
      sag(ctx, 44, 120, 206, 120, 24, '#a16207', 1.2);
      for (let k = 1; k < 18; k++) {
        const [px, py] = sagAt(44, 120, 206, 120, 24, k / 18);
        const [tx, ty] = sagAt(44, 100, 206, 100, 24, k / 18);
        line(ctx, tx, ty, px, py, alpha('#a16207', 0.7), 0.5);
        rect(ctx, px - 3, py - 1, 6, 2, '#78350f');
      }
      // Treehouse.
      const hx = 450;
      rect(ctx, hx - 40, 108, 80, 4, '#5b3a1a');
      rect(ctx, hx - 32, 72, 64, 36, '#a16207');
      for (let y = 74; y < 108; y += 5) rect(ctx, hx - 32, y, 64, 0.6, alpha('#3b2414', 0.5));
      poly(ctx, [hx - 40, 74, hx, 48, hx + 40, 74], '#7c2d12');
      poly(ctx, [hx, 48, hx + 40, 74, hx + 32, 74], '#5b1f0c');
      rect(ctx, hx - 22, 82, 14, 12, '#fde68a');
      rect(ctx, hx + 8, 84, 12, 24, '#3b2414');
      label(ctx, 'NO GROWN-UPS', hx, 102, '#fde68a', 5);
      line(ctx, hx - 40, 112, hx - 48, 140, '#5b3a1a', 2);
      // Ladder down.
      line(ctx, hx - 30, 112, hx - 30, LAYER_H, '#a16207', 1);
      line(ctx, hx - 22, 112, hx - 22, LAYER_H, '#a16207', 1);
      for (let y = 118; y < LAYER_H; y += 9) line(ctx, hx - 30, y, hx - 22, y, '#a16207', 1);
      for (let x = -MARGIN; x < w + MARGIN; x += 50) foliage(ctx, x, 8, 34, 20, 1850 + x, '#327d45');
    },
    near(ctx, w) {
      // Walkway rope railing on posts with ferns and mushrooms.
      for (let x = -MARGIN; x < w + MARGIN; x += 80) {
        rect(ctx, x - 3, 170, 6, 54, '#5b3a1a');
        rect(ctx, x - 3, 170, 2, 54, '#7c5230');
        oval(ctx, x, 170, 4, 1.5, '#7c5230');
        sag(ctx, x, 176, x + 80, 176, 10, '#d6b38a', 1.5);
        sag(ctx, x, 196, x + 80, 196, 8, '#d6b38a', 1.2);
      }
      const r = rng(182);
      for (let x = 20; x < w + MARGIN; x += 70 + r() * 50) {
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI / 2 + (k - 3) * 0.35;
          ctx.beginPath();
          ctx.moveTo(x, 222);
          ctx.quadraticCurveTo(
            x + Math.cos(a) * 14,
            222 + Math.sin(a) * 26,
            x + Math.cos(a) * 26,
            222 + Math.sin(a) * 18,
          );
          ctx.strokeStyle = k % 2 ? '#4d7c0f' : '#65a30d';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        if (r() > 0.5) {
          rect(ctx, x + 20, 214, 2, 8, '#fef3c7');
          ctx.beginPath();
          ctx.arc(x + 21, 214, 5, Math.PI, 0);
          ctx.fillStyle = '#dc2626';
          ctx.fill();
          circle(ctx, x + 19, 212, 0.8, '#ffffff');
          circle(ctx, x + 23, 211, 0.8, '#ffffff');
        }
      }
      // Hanging lanterns.
      for (let x = 120; x < w + MARGIN; x += 200) {
        line(ctx, x, 0, x, 60, '#3f6212', 1);
        roundRect(ctx, x - 5, 60, 10, 14, 3, '#facc15');
        glow(ctx, x, 67, 18, '#fde68a', 0.35);
        rect(ctx, x - 6, 59, 12, 2, '#5b3a1a');
      }
      foliage(ctx, -MARGIN + 20, 0, 60, 26, 1870, '#2c6b41');
      foliage(ctx, w - 30, 0, 60, 26, 1871, '#2c6b41');
    },
    floor(ctx) {
      plankFloor(ctx, 183, 16, '#6b4a2b', '#2b1d10', 0.12, 6);
      const r = rng(184);
      for (let i = 0; i < 160; i++) {
        const x = FX0 + r() * FW;
        const y = HORIZON_Y + 2 + r() * (FH - 3);
        oval(ctx, x, y, 2, 0.9, alpha(leafColors[i % 3], 0.6), r() * 3);
      }
      for (let i = 0; i < 30; i++) {
        const x = FX0 + r() * FW;
        oval(ctx, x, HORIZON_Y + 4 + r() * (FH - 8), 10 + r() * 14, 2.5, alpha('#a3e635', 0.12));
      }
      floorFinish(ctx, 0.18);
    },
    anim: {
      mid(ctx, cam, frame) {
        const off = cam * PARALLAX.mid;
        for (let i = 0; i < 14; i++) {
          const bx = wrap(i * 67 + Math.sin(frame / 31 + i) * 9 - off, VIEW_WIDTH + 40) - 20;
          const by = 120 + ((i * 29) % 90) + Math.sin(frame / 20 + i * 1.3) * 11;
          const a = 0.5 + 0.5 * Math.sin(frame / 12 + i * 2.1);
          circle(ctx, bx, by, 3.5, alpha('#d9f99d', 0.15 * a));
          circle(ctx, bx, by, 1.1, alpha('#ecfccb', 0.4 + 0.6 * a));
        }
      },
      near(ctx, cam, frame) {
        for (let i = 0; i < 5; i++) {
          const t = wrap(frame / (260 + i * 30) + i * 0.21, 1);
          const x =
            wrap(i * 97 - cam * PARALLAX.near * 0.5, VIEW_WIDTH + 40) - 20 + Math.sin(t * 12 + i) * 10;
          const y = -10 + t * 240;
          oval(ctx, x, y, 2.6, 1.2, leafColors[i % 3], Math.sin(t * 20 + i));
        }
      },
    },
  };
}

// --- Tides Port (harbor) ------------------------------------------------------------------------------

function harbor(): StagePainter {
  const cranes = [120, 520];
  const containerColors = ['#dc2626', '#2563eb', '#f59e0b', '#16a34a', '#0d9488', '#ea580c', '#7c3aed'];
  return {
    haze: '#63e6d6',
    hazeFar: 0.35,
    hazeMid: 0.12,
    sky(ctx) {
      skyFill(ctx, '#12436b', '#177c96', '#63e6d6');
      sun(ctx, 290, 50, 12, '#fefce8', '#fde68a');
      for (let k = 0; k < 4; k++)
        cloud(ctx, 30 + k * 95, 40 + (k % 2) * 30, 0.6, 1900 + k, '#ecfeff', '#99f6e4');
    },
    far(ctx, w) {
      const r = rng(191);
      for (let x = -MARGIN; x < w + MARGIN; ) {
        const bw = 10 + r() * 20;
        building(ctx, {
          x,
          w: bw,
          h: 14 + r() * 40,
          base: 182,
          color: mix('#194f60', '#63e6d6', 0.25),
          lit: alpha('#ecfeff', 0.5),
          seed: Math.floor(x) + 1910,
          wx: 5,
          wy: 7,
        });
        x += bw + r() * 4;
      }
      hills(ctx, w, 186, 10, 192, mix('#194f60', '#63e6d6', 0.15));
      // Lighthouse on a rock.
      const lx = 380;
      oval(ctx, lx, 186, 22, 6, '#1e3a4c');
      poly(ctx, [lx - 7, 182, lx + 7, 182, lx + 4, 130, lx - 4, 130], '#f8fafc');
      for (let k = 0; k < 3; k++)
        poly(
          ctx,
          [
            lx - 6.5 + k * 1,
            172 - k * 16,
            lx + 6.5 - k * 1,
            172 - k * 16,
            lx + 6 - k,
            166 - k * 16,
            lx - 6 + k,
            166 - k * 16,
          ],
          '#dc2626',
        );
      rect(ctx, lx - 6, 120, 12, 10, '#1e293b');
      rect(ctx, lx - 4, 122, 8, 6, '#fde68a');
      poly(ctx, [lx - 7, 120, lx + 7, 120, lx, 112], '#dc2626');
      // Sea.
      vgrad(ctx, -MARGIN, 186, w + MARGIN * 2, LAYER_H - 186, '#177c96', '#0e5e78');
      for (let i = 0; i < 40; i++)
        rect(ctx, -MARGIN + r() * (w + MARGIN * 2), 188 + r() * 30, 6 + r() * 10, 0.7, alpha('#ccfbf1', 0.4));
    },
    mid(ctx, w) {
      // Container yard on the quay.
      const r = rng(193);
      for (let x = -MARGIN; x < w + MARGIN; x += 40) {
        const stacks = 1 + Math.floor(r() * 4);
        for (let k = 0; k < stacks; k++) {
          const c = containerColors[Math.floor(r() * containerColors.length)];
          const y = 200 - (k + 1) * 14;
          rect(ctx, x, y, 38, 13.5, c);
          for (let rr = x + 2; rr < x + 37; rr += 3) rect(ctx, rr, y + 1, 1, 11.5, dark(c, 0.2));
          rect(ctx, x, y, 38, 1, light(c, 0.2));
        }
      }
      // Gantry cranes.
      for (const x of cranes) {
        const c = '#f59e0b';
        line(ctx, x - 20, 200, x - 20, 70, c, 3);
        line(ctx, x + 20, 200, x + 20, 70, c, 3);
        for (let y = 80; y < 200; y += 20) {
          line(ctx, x - 20, y, x + 20, y + 20, alpha(c, 0.7), 1);
          line(ctx, x + 20, y, x - 20, y + 20, alpha(c, 0.7), 1);
        }
        rect(ctx, x - 70, 66, 140, 6, c);
        for (let k = 0; k < 14; k++) line(ctx, x - 70 + k * 10, 72, x - 65 + k * 10, 66, dark(c, 0.3), 0.6);
        rect(ctx, x + 22, 54, 20, 12, '#1e293b');
        rect(ctx, x + 24, 56, 8, 6, '#bae6fd');
        line(ctx, x - 50, 72, x - 50, 110, '#1f2937', 0.8);
        rect(ctx, x - 62, 110, 24, 4, '#1f2937');
      }
      // Moored ship.
      const sx = 320;
      poly(ctx, [sx - 70, 176, sx + 80, 176, sx + 70, 202, sx - 64, 202], '#1e3a8a');
      rect(ctx, sx - 70, 176, 150, 4, '#f8fafc');
      rect(ctx, sx - 66, 194, 136, 2, '#dc2626');
      rect(ctx, sx + 30, 150, 36, 26, '#f8fafc');
      for (let k = 0; k < 4; k++) rect(ctx, sx + 33 + k * 8, 156, 5, 4, '#1e293b');
      rect(ctx, sx + 44, 134, 10, 16, '#dc2626');
      rect(ctx, sx + 44, 134, 10, 3, '#1e293b');
      for (let k = 0; k < 5; k++) rect(ctx, sx - 60 + k * 18, 164, 16, 12, containerColors[(k * 3) % 7]);
      label(ctx, 'TIDES', sx - 20, 188, '#f8fafc', 7);
      // Quay wall.
      rect(ctx, -MARGIN, 200, w + MARGIN * 2, LAYER_H - 200, '#475569');
      rect(ctx, -MARGIN, 200, w + MARGIN * 2, 2, '#94a3b8');
      for (let x = -MARGIN; x < w + MARGIN; x += 24) rect(ctx, x, 202, 1, LAYER_H - 202, '#334155');
    },
    near(ctx, w) {
      // Dock crane (hook bobs per frame), bollards, crates, nets and buoys.
      for (let x = 40, n = 0; x < w + MARGIN; x += 240, n++) {
        hgrad(ctx, x - 8, 118, 16, 102, '#23455b');
        rect(ctx, x - 8, 118, 50, 6, '#23455b');
        line(ctx, x - 8, 130, x + 6, 118, '#1b3646', 2);
        line(ctx, x, 118, x + 20, 100, '#1b3646', 1);
        line(ctx, x + 20, 100, x + 40, 118, '#1b3646', 1);
        rect(ctx, x - 12, 210, 24, 10, '#1b3646');
        rect(ctx, x - 5, 140, 10, 10, '#fde047');
        rect(ctx, x - 3, 142, 6, 4, '#0f172a');
        // Crates.
        const cx = x + 70;
        for (const [dx, dy, s] of [
          [0, 0, 22],
          [24, 0, 18],
          [8, -20, 18],
        ] as const) {
          const y = 220 - s + dy;
          rect(ctx, cx + dx, y, s, s, '#a16207');
          rect(ctx, cx + dx, y, s, 2, '#ca8a04');
          line(ctx, cx + dx, y, cx + dx + s, y + s, '#78350f', 1);
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx + dx + 0.5, y + 0.5, s - 1, s - 1);
        }
        label(ctx, 'FRAGILE', cx + 11, 210, alpha('#7f1d1d', 0.8), 4);
        // Bollard with rope.
        const bx = x + 140;
        rect(ctx, bx - 5, 206, 10, 14, '#1f2937');
        oval(ctx, bx, 206, 7, 2.5, '#374151');
        sag(ctx, bx, 210, bx + 40, 222, 6, '#d6b38a', 1.5);
        // Fishing net and buoys.
        const nx = x + 170;
        ctx.strokeStyle = alpha('#94a3b8', 0.7);
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          ctx.moveTo(nx + k * 5, 196);
          ctx.lineTo(nx + 6 + k * 4, 220);
          ctx.moveTo(nx, 196 + k * 4);
          ctx.lineTo(nx + 28, 198 + k * 4);
        }
        ctx.stroke();
        circle(ctx, nx + 6, 216, 4, '#f97316');
        circle(ctx, nx + 18, 218, 3.5, '#f8fafc');
        rect(ctx, nx + 15, 217, 7, 1.5, '#dc2626');
        if (n % 2) {
          rect(ctx, nx + 34, 202, 10, 18, '#0d9488');
          oval(ctx, nx + 39, 202, 5, 1.6, '#14b8a6');
        }
      }
      // Overhead lifebuoy rail.
      for (let x = 210; x < w + MARGIN; x += 240) {
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, 180, 7, 0, TAU);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          ctx.strokeStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(x, 180, 7, k * 1.57, k * 1.57 + 0.5);
          ctx.stroke();
        }
      }
    },
    floor(ctx) {
      for (let x = FX0, k = 0; x < FX1; x += 20, k++)
        rect(ctx, x, HORIZON_Y, 20, FH, k % 2 ? '#335f65' : '#2f5860');
      plankFloor(ctx, 194, 20, '#3a6168', '#1b3a40', 0.12, 5);
      const r = rng(195);
      for (let x = FX0; x < FX1; x += 20)
        for (const y of depthRows(5)) {
          circle(ctx, x + 3, y - 2, 0.6, '#94a3b8');
          circle(ctx, x + 17, y - 2, 0.6, '#94a3b8');
        }
      // Wet patches and rope coil.
      for (let i = 0; i < 12; i++)
        oval(ctx, FX0 + r() * FW, HORIZON_Y + 6 + r() * (FH - 8), 14 + r() * 16, 2.5, alpha('#0e4f5c', 0.4));
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = '#d6b38a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(700, 262, 14 - k * 3, 4 - k * 0.8, 0, 0, TAU);
        ctx.stroke();
      }
      // Yellow safety edge at the back.
      for (let x = FX0; x < FX1; x += 12)
        poly(
          ctx,
          [x, HORIZON_Y, x + 6, HORIZON_Y, x + 9, HORIZON_Y + 3, x + 3, HORIZON_Y + 3],
          alpha('#facc15', 0.7),
        );
      floorFinish(ctx, 0.16);
    },
    anim: {
      sky(ctx, _cam, frame) {
        for (let i = 0; i < 4; i++) {
          const x = wrap(frame * (0.4 + i * 0.08) + i * 90, VIEW_WIDTH + 80) - 40;
          bird(ctx, x, 60 + i * 10 + Math.sin(frame / 18 + i) * 5, 4, Math.sin(frame / 6 + i * 2), '#f8fafc');
        }
      },
      far(ctx, cam, frame) {
        const lx = at(380, 'far', cam);
        const a = frame / 40;
        const dir = Math.cos(a);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        poly(
          ctx,
          [lx, 125, lx + dir * 120, 115, lx + dir * 120, 135],
          alpha('#fef9c3', 0.12 * Math.abs(dir)),
        );
        ctx.restore();
        ctx.strokeStyle = alpha('#ccfbf1', 0.5);
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let row = 0; row < 4; row++) {
          const y = 192 + row * 8;
          for (let x = -MARGIN; x <= VIEW_WIDTH + MARGIN; x += 8) {
            const yy = y + Math.sin((x + cam * (0.15 + row * 0.05)) / 12 + frame / 24 + row * 1.7) * 1.2;
            if (x === -MARGIN) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
          }
        }
        ctx.stroke();
      },
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        for (let x = 40; x < NEAR_W + MARGIN; x += 240) {
          const hx = x + 32 - off;
          if (hx < -20 || hx > VIEW_WIDTH + 20) continue;
          const hy = 155 + Math.sin(frame / 55) * 8;
          line(ctx, hx, 124, hx, hy, '#1b3646', 1.2);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(hx, hy + 4, 3.5, -Math.PI * 0.2, Math.PI * 1.1);
          ctx.stroke();
          rect(ctx, hx - 3, hy - 2, 6, 3, '#facc15');
        }
      },
    },
  };
}

// --- Black-Thorn Ruins --------------------------------------------------------------------------------

function ruins(): StagePainter {
  const thorns = (ctx: Ctx2D, x: number, y: number, len: number, seed: number) => {
    const r = rng(seed);
    ctx.strokeStyle = '#0f0b12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let px = x;
    let py = y;
    ctx.moveTo(px, py);
    const spikes: number[] = [];
    for (let k = 0; k < len; k++) {
      px += (r() - 0.5) * 10;
      py -= 4 + r() * 4;
      ctx.lineTo(px, py);
      spikes.push(px, py);
    }
    ctx.stroke();
    for (let k = 0; k < spikes.length; k += 2) {
      const d = k % 4 ? 1 : -1;
      poly(
        ctx,
        [spikes[k], spikes[k + 1], spikes[k] + d * 4, spikes[k + 1] - 1, spikes[k], spikes[k + 1] - 1.5],
        '#0f0b12',
      );
    }
  };
  return {
    haze: '#853752',
    hazeFar: 0.38,
    hazeMid: 0.15,
    sky(ctx) {
      skyFill(ctx, '#141420', '#3b263c', '#853752');
      stars(ctx, 201, 90, -MARGIN, VIEW_WIDTH + MARGIN, 140, 0.6, '#fecdd3');
      moon(ctx, 250, 64, 20, '#fb7185', '#fecdd3');
      streakClouds(ctx, 202, 7, -MARGIN, VIEW_WIDTH + MARGIN, 60, 160, '#1f1726', '#fb7185', 0.5);
    },
    far(ctx, w) {
      // Jagged mountains and a broken castle.
      const r = rng(203);
      const pts: number[] = [-MARGIN, LAYER_H];
      for (let x = -MARGIN; x <= w + MARGIN; x += 18) pts.push(x, 150 + r() * 40);
      pts.push(w + MARGIN, LAYER_H);
      poly(ctx, pts, '#2a1d2e');
      const cx = 140;
      rect(ctx, cx - 40, 120, 80, 70, '#201925');
      for (const [dx, h] of [
        [-44, 100],
        [36, 80],
        [-6, 120],
      ]) {
        rect(ctx, cx + dx, 190 - h, 12, h, '#201925');
        for (let k = 0; k < 3; k++) rect(ctx, cx + dx + k * 4.5, 186 - h, 3, 4, '#201925');
        rect(ctx, cx + dx + 4, 200 - h, 3, 6, alpha('#fb7185', 0.6));
      }
      poly(ctx, [cx + 10, 120, cx + 40, 120, cx + 40, 140, cx + 26, 128], '#2a1d2e');
      for (let k = 0; k < 3; k++) rect(ctx, cx - 30 + k * 18, 150, 4, 8, alpha('#fb7185', 0.4));
      hills(ctx, w, 206, 14, 204, '#251b2b');
    },
    mid(ctx, w) {
      // Broken colonnade with thorn vines and a statue.
      for (let x = 10, k = 0; x < w + MARGIN; x += 70, k++) {
        const h = k % 3 === 1 ? 60 : 110 - (k % 2) * 20;
        const top = 210 - h;
        rect(ctx, x - 8, top, 16, h, '#3a2c3a');
        for (let f = 0; f < 3; f++) rect(ctx, x - 6 + f * 5, top + 6, 1, h - 10, alpha('#000000', 0.25));
        rect(ctx, x - 11, top, 22, 5, '#46364a');
        rect(ctx, x - 11, 205, 22, 5, '#46364a');
        if (k % 3 === 1) poly(ctx, [x - 11, top, x + 11, top, x + 6, top - 6, x - 2, top - 3], '#3a2c3a');
        thorns(ctx, x - 6, 210, 10 + (k % 3) * 3, 2050 + k);
      }
      rect(ctx, 10 - 11, 96, 151, 8, '#46364a');
      rect(ctx, 290, 92, 150, 8, '#46364a');
      // Hooded statue.
      const sx = 230;
      rect(ctx, sx - 14, 190, 28, 20, '#46364a');
      poly(ctx, [sx - 10, 190, sx + 10, 190, sx + 6, 138, sx - 6, 138], '#3a2c3a');
      circle(ctx, sx, 134, 7, '#3a2c3a');
      poly(ctx, [sx - 8, 134, sx + 8, 134, sx, 124], '#3a2c3a');
      circle(ctx, sx - 2, 135, 1, '#fb7185');
      circle(ctx, sx + 2, 135, 1, '#fb7185');
      line(ctx, sx + 6, 150, sx + 18, 120, '#2a1d2e', 2);
      vgrad(ctx, -MARGIN, 190, w + MARGIN * 2, LAYER_H - 190, alpha('#853752', 0), alpha('#853752', 0.35));
    },
    near(ctx, w) {
      // Gothic arches, tombstones and dead trees (braziers flicker per frame).
      for (let x = 60, n = 0; x < w + MARGIN; x += 220, n++) {
        rect(ctx, x - 29, 126, 14, 98, '#201925');
        rect(ctx, x + 17, 126, 14, 98, '#201925');
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#201925';
        ctx.beginPath();
        ctx.arc(x + 1, 128, 23, Math.PI, 0);
        ctx.stroke();
        for (let k = 0; k < 7; k++) {
          const a = Math.PI + (k / 6) * Math.PI;
          line(
            ctx,
            x + 1 + Math.cos(a) * 17,
            128 + Math.sin(a) * 17,
            x + 1 + Math.cos(a) * 29,
            128 + Math.sin(a) * 29,
            '#2e2433',
            0.8,
          );
        }
        for (let y = 134; y < 224; y += 8) {
          rect(ctx, x - 29, y, 14, 0.8, '#2e2433');
          rect(ctx, x + 17, y, 14, 0.8, '#2e2433');
        }
        thorns(ctx, x + 24, 224, 14, 2080 + n);
        // Tombstones.
        for (const [dx, h] of [
          [70, 22],
          [96, 16],
        ] as const) {
          const tx = x + dx;
          ctx.beginPath();
          ctx.moveTo(tx - 8, 222);
          ctx.lineTo(tx - 8, 222 - h);
          ctx.arc(tx, 222 - h, 8, Math.PI, 0);
          ctx.lineTo(tx + 8, 222);
          ctx.fillStyle = '#3a2c3a';
          ctx.fill();
          rect(ctx, tx - 0.8, 222 - h - 4, 1.6, 10, '#201925');
          rect(ctx, tx - 4, 222 - h - 1, 8, 1.6, '#201925');
        }
        // Brazier on a stand.
        const bx = x + 140;
        line(ctx, bx - 6, 222, bx, 196, '#1a1420', 2);
        line(ctx, bx + 6, 222, bx, 196, '#1a1420', 2);
        poly(ctx, [bx - 10, 190, bx + 10, 190, bx + 6, 198, bx - 6, 198], '#2e2433');
        rect(ctx, bx - 11, 189, 22, 2, '#46364a');
        // Dead tree.
        if (n % 2 === 0) {
          const tx = x + 190;
          line(ctx, tx, 224, tx + 2, 150, '#140f17', 4);
          line(ctx, tx + 1, 180, tx - 20, 156, '#140f17', 2);
          line(ctx, tx + 2, 166, tx + 22, 146, '#140f17', 2);
          line(ctx, tx - 12, 164, tx - 16, 150, '#140f17', 1);
          line(ctx, tx + 14, 154, tx + 24, 156, '#140f17', 1);
        }
      }
    },
    floor(ctx) {
      tileFloor(ctx, 205, 34, 6, ['#3d3039', '#352a33', '#41323c'], '#1a1420', false, 0.1);
      speckle(
        ctx,
        206,
        1600,
        FX0,
        FX1,
        HORIZON_Y,
        FLOOR_BOTTOM,
        [alpha('#000000', 0.3), alpha('#fecdd3', 0.08)],
        0.7,
      );
      const r = rng(207);
      ctx.strokeStyle = alpha('#0f0b12', 0.8);
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 30; i++) {
        let x = FX0 + r() * FW;
        let y = HORIZON_Y + 4 + r() * (FH - 6);
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          x += (r() - 0.5) * 12;
          y += (r() - 0.4) * 4;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 70; i++) {
        const x = FX0 + r() * FW;
        line(
          ctx,
          x,
          HORIZON_Y + 2 + r() * FH,
          x + (r() - 0.5) * 2,
          HORIZON_Y + r() * FH,
          alpha('#4d3b3f', 0.6),
          0.6,
        );
      }
      for (let i = 0; i < 18; i++)
        oval(ctx, FX0 + r() * FW, HORIZON_Y + 6 + r() * (FH - 8), 6 + r() * 8, 2, alpha('#3f6212', 0.25));
      floorFinish(ctx, 0.2);
    },
    anim: {
      sky(ctx, _cam, frame) {
        for (let i = 0; i < 3; i++) {
          const t = frame / 70 + i * 2;
          const x = 250 + Math.cos(t) * (40 + i * 20) + Math.sin(t * 0.7) * 10;
          const y = 70 + Math.sin(t * 1.3) * 16 + i * 6;
          const f = Math.sin(frame / 3 + i) * 3;
          poly(
            ctx,
            [x, y, x - 6, y - 2 + f, x - 3, y + 1, x, y + 2, x + 3, y + 1, x + 6, y - 2 + f],
            '#140f17',
          );
        }
      },
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        for (let x = 60; x < NEAR_W + MARGIN; x += 220) {
          const ax = x + 1 - off;
          if (ax > -40 && ax < VIEW_WIDTH + 40) {
            const h = 7 + Math.sin(frame / 6) * 1.5;
            const sway = Math.sin(frame / 9 + x) * 0.8;
            circle(ctx, ax, 162, 9, alpha('#fb7185', 0.1));
            poly(ctx, [ax - 3, 164, ax + sway, 164 - h, ax + 3, 164, ax, 166.5], '#f43f5e');
            poly(
              ctx,
              [ax - 1.5, 164.5, ax + sway * 0.6, 164 - h * 0.55, ax + 1.5, 164.5, ax, 166],
              '#fde68a',
            );
          }
          const bx = x + 140 - off;
          if (bx < -30 || bx > VIEW_WIDTH + 30) continue;
          const f = Math.sin(frame / 4 + x) * 1.5;
          circle(ctx, bx, 186, 16, alpha('#fb7185', 0.08));
          poly(
            ctx,
            [bx - 8, 190, bx + 8, 190, bx + 3 + f, 178, bx, 172 - f, bx - 3 + f * 0.5, 180],
            '#f97316',
          );
          poly(ctx, [bx - 4, 190, bx + 4, 190, bx + 1 + f * 0.5, 182, bx, 179 - f], '#fde68a');
          for (let k = 0; k < 3; k++) {
            const t = wrap(frame / 50 + k / 3 + x * 0.01, 1);
            circle(ctx, bx + Math.sin(t * 9 + k) * 5, 186 - t * 50, 0.9, alpha('#fdba74', 1 - t));
          }
        }
      },
      floor(ctx, cam, frame) {
        for (let i = 0; i < 3; i++) {
          const x = wrap(frame * (0.15 + i * 0.05) - cam * 0.8 + i * 160, VIEW_WIDTH + 200) - 100;
          oval(ctx, x, 224 + i * 4, 80, 4, alpha('#fecdd3', 0.05));
        }
      },
    },
  };
}

// --- Amethyst Sanctum ---------------------------------------------------------------------------------

function sanctum(): StagePainter {
  const crystal = (ctx: Ctx2D, x: number, base: number, h: number, w: number, c: string, lean = 0) => {
    poly(
      ctx,
      [
        x - w / 2,
        base,
        x - w / 2 + lean,
        base - h * 0.8,
        x + lean,
        base - h,
        x + w / 2 + lean,
        base - h * 0.8,
        x + w / 2,
        base,
      ],
      c,
    );
    poly(ctx, [x + lean, base - h, x + w / 2 + lean, base - h * 0.8, x + w / 2, base, x, base], dark(c, 0.2));
    line(ctx, x - w / 4 + lean * 0.5, base - h * 0.7, x - w / 4, base - 2, alpha('#ffffff', 0.35), 0.7);
  };
  return {
    haze: '#9770d8',
    hazeFar: 0.35,
    hazeMid: 0.12,
    sky(ctx) {
      skyFill(ctx, '#231646', '#593997', '#9770d8');
      glow(ctx, 90, 60, 90, '#c084fc', 0.3);
      glow(ctx, 280, 100, 70, '#f0abfc', 0.25);
      stars(ctx, 211, 120, -MARGIN, VIEW_WIDTH + MARGIN, 160, 0.8, '#f5f3ff');
    },
    far(ctx, w) {
      const r = rng(212);
      for (let x = -MARGIN; x < w + MARGIN; x += 18 + r() * 20)
        crystal(
          ctx,
          x,
          210,
          40 + r() * 90,
          12 + r() * 14,
          mix('#35215d', '#9770d8', 0.3 + r() * 0.2),
          (r() - 0.5) * 8,
        );
      hills(ctx, w, 210, 12, 213, '#35215d');
    },
    mid(ctx, w) {
      // Columned hall with a rose window.
      const rx = 250;
      circle(ctx, rx, 80, 40, '#35215d');
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        poly(
          ctx,
          [
            rx,
            80,
            rx + Math.cos(a) * 34,
            80 + Math.sin(a) * 34,
            rx + Math.cos(a + 0.5) * 34,
            80 + Math.sin(a + 0.5) * 34,
          ],
          alpha(['#e9d5ff', '#c084fc', '#f0abfc', '#a78bfa'][k % 4], 0.6),
        );
      }
      ctx.strokeStyle = '#35215d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        ctx.moveTo(rx, 80);
        ctx.lineTo(rx + Math.cos(a) * 34, 80 + Math.sin(a) * 34);
      }
      ctx.stroke();
      circle(ctx, rx, 80, 8, '#e9d5ff');
      for (let x = -MARGIN + 20; x < w + MARGIN; x += 90) {
        if (Math.abs(x - rx) < 50) continue;
        hgrad(ctx, x - 9, 40, 18, 170, '#4a3275');
        rect(ctx, x - 13, 36, 26, 6, '#5b3f8c');
        rect(ctx, x - 13, 204, 26, 6, '#5b3f8c');
        for (let f = 0; f < 3; f++) rect(ctx, x - 6 + f * 5, 44, 1, 160, alpha('#1e1038', 0.35));
      }
      rect(ctx, -MARGIN, 30, w + MARGIN * 2, 6, '#5b3f8c');
      const r = rng(214);
      for (let x = 0; x < w; x += 60 + r() * 40)
        for (let k = 0; k < 3; k++)
          crystal(
            ctx,
            x + k * 7 - 7,
            212,
            14 + r() * 16,
            6 + r() * 4,
            ['#a855f7', '#c084fc', '#7c3aed'][k],
            (k - 1) * 3,
          );
    },
    near(ctx, w) {
      for (let x = 60, n = 0; x < w + MARGIN; x += 200, n++) {
        // Pedestal (crystal floats per frame).
        rect(ctx, x - 18, 179, 36, 41, '#35215d');
        rect(ctx, x - 22, 176, 44, 5, '#4a3275');
        rect(ctx, x - 22, 216, 44, 6, '#4a3275');
        for (let k = 0; k < 3; k++) rect(ctx, x - 12 + k * 10, 186, 4, 26, alpha('#e9d5ff', 0.15));
        label(ctx, '✦', x, 199, alpha('#e9d5ff', 0.6), 9, 'sans-serif');
        // Candle cluster.
        const cx = x + 70;
        for (let k = 0; k < 4; k++) {
          const h = 10 + ((k * 7) % 9);
          rect(ctx, cx + k * 6, 222 - h, 4, h, '#f5f3ff');
          rect(ctx, cx + k * 6 + 3, 222 - h, 1, h, '#ddd6fe');
        }
        // Large crystal cluster.
        const kx = x + 130;
        crystal(ctx, kx - 10, 222, 30, 12, '#7c3aed', -4);
        crystal(ctx, kx, 222, 46, 16, '#a855f7', 0);
        crystal(ctx, kx + 12, 222, 26, 11, '#c084fc', 5);
        glow(ctx, kx, 200, 26, '#e9d5ff', 0.18);
        if (n % 2) {
          // Hanging chain censer.
          line(ctx, x + 100, 0, x + 100, 80, '#4a3275', 1);
          poly(ctx, [x + 94, 80, x + 106, 80, x + 103, 90, x + 97, 90], '#5b3f8c');
          glow(ctx, x + 100, 86, 12, '#f0abfc', 0.35);
        }
      }
    },
    floor(ctx) {
      tileFloor(ctx, 215, 28, 6, ['#483762', '#36274f'], '#7c5ab8', true, 0.05);
      // Inlaid diamonds at tile corners.
      const ys = [HORIZON_Y, ...depthRows(6)];
      for (let x = FX0; x < FX1; x += 28)
        for (const y of ys.slice(1, -1))
          poly(ctx, [x - 2, y, x, y - 1.2, x + 2, y, x, y + 1.2], alpha('#e9d5ff', 0.5));
      sheen(ctx, 216, 26, '#e9d5ff', 0.18);
      // Runic circle.
      ctx.strokeStyle = alpha('#e9d5ff', 0.3);
      ctx.lineWidth = 1;
      for (const rr of [80, 66]) {
        ctx.beginPath();
        ctx.ellipse(400, 254, rr, rr * 0.28, 0, 0, TAU);
        ctx.stroke();
      }
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        circle(ctx, 400 + Math.cos(a) * 73, 254 + Math.sin(a) * 20.5, 1, alpha('#f0abfc', 0.5));
      }
      floorFinish(ctx, 0.16);
    },
    anim: {
      far(ctx, cam, frame) {
        const off = cam * PARALLAX.far;
        for (let i = 0; i < 12; i++) {
          const x = wrap(i * 53 - off, VIEW_WIDTH + 20) - 10;
          const y = 100 + ((i * 37) % 100);
          const a = Math.max(0, Math.sin(frame / 18 + i * 1.7));
          if (a < 0.2) continue;
          line(ctx, x - 2.5 * a, y, x + 2.5 * a, y, alpha('#f5f3ff', a), 0.6);
          line(ctx, x, y - 2.5 * a, x, y + 2.5 * a, alpha('#f5f3ff', a), 0.6);
        }
      },
      near(ctx, cam, frame) {
        const off = cam * PARALLAX.near;
        for (let x = 60; x < NEAR_W + MARGIN; x += 200) {
          const sx = x - off;
          if (sx < -40 || sx > VIEW_WIDTH + 140) continue;
          const y = 134 + Math.sin(frame / 26 + x) * 9;
          circle(ctx, sx, y, 22, alpha('#c084fc', 0.1));
          poly(ctx, [sx, y - 25, sx + 15, y, sx, y + 25, sx - 15, y], '#a855f7');
          poly(ctx, [sx, y - 25, sx + 15, y, sx, y + 25], '#7e22ce');
          poly(ctx, [sx, y - 25, sx - 6, y - 2, sx, y + 4], alpha('#f5f3ff', 0.4));
          ctx.strokeStyle = '#e9d5ff';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx, y - 25);
          ctx.lineTo(sx + 15, y);
          ctx.lineTo(sx, y + 25);
          ctx.lineTo(sx - 15, y);
          ctx.closePath();
          ctx.stroke();
          for (let k = 0; k < 4; k++) {
            const cx = sx + 70 + k * 6 + 2;
            const h = 10 + ((k * 7) % 9);
            const fl = Math.sin(frame / 5 + k * 2) * 0.6;
            oval(ctx, cx, 222 - h - 3, 1.4, 2.6 + fl, '#fde68a');
          }
        }
      },
    },
  };
}

// --- Cosmic Mind (boss) -------------------------------------------------------------------------------

function cosmic(): StagePainter {
  const pillarData = (() => {
    const holder = { rngState: 51 };
    return Array.from({ length: 9 }, (_, i) => ({
      x: random(holder) * MID_W,
      y: 40 + random(holder) * 110,
      w: 10 + random(holder) * 16,
      h: 30 + random(holder) * 50,
      color: ['#6d28d9', '#4338ca', '#a21caf'][i % 3],
    }));
  })();
  return {
    haze: '#1e1b4b',
    hazeFar: 0.15,
    hazeMid: 0.08,
    sky(ctx) {
      skyFill(ctx, '#030014', '#1e1b4b', '#3b0764');
      const r = rng(221);
      for (let i = 0; i < 7; i++)
        glow(ctx, r() * VIEW_WIDTH, r() * 200, 50 + r() * 70, ['#7c3aed', '#db2777', '#2563eb'][i % 3], 0.18);
      stars(ctx, 222, 160, -MARGIN, VIEW_WIDTH + MARGIN, 210, 0.8, '#e0e7ff');
      // Spiral galaxy.
      ctx.save();
      ctx.translate(70, 50);
      ctx.rotate(-0.4);
      ctx.scale(1, 0.45);
      glow(ctx, 0, 0, 30, '#f5d0fe', 0.45);
      for (let k = 0; k < 120; k++) {
        const a = k * 0.18;
        const rr = k * 0.22;
        circle(ctx, Math.cos(a) * rr, Math.sin(a) * rr, 0.7, alpha('#f5d0fe', 0.6 - k / 240));
        circle(ctx, -Math.cos(a) * rr, -Math.sin(a) * rr, 0.7, alpha('#c4b5fd', 0.6 - k / 240));
      }
      ctx.restore();
    },
    far(ctx, w) {
      stars(ctx, 223, 90, -MARGIN, w + MARGIN, 200, 1, '#e0e7ff');
      // Ringed planet.
      const px = 330;
      const py = 70;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.3);
      ctx.strokeStyle = alpha('#f0abfc', 0.5);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 9, 0, Math.PI, TAU);
      ctx.stroke();
      ctx.restore();
      circle(ctx, px, py, 22, '#4c1d95');
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 22, 0, TAU);
      ctx.clip();
      vgrad(ctx, px - 22, py - 22, 44, 44, alpha('#c084fc', 0.5), alpha('#1e1b4b', 0));
      for (let k = 0; k < 5; k++) rect(ctx, px - 22, py - 14 + k * 7, 44, 2, alpha('#a21caf', 0.4));
      circle(ctx, px + 8, py + 6, 26, alpha('#030014', 0.45));
      ctx.restore();
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.3);
      ctx.strokeStyle = alpha('#f0abfc', 0.6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 9, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    },
    mid(ctx) {
      for (const p of pillarData) {
        glow(ctx, p.x + p.w / 2, p.y + p.h / 2, p.h * 0.8, '#c084fc', 0.18);
        poly(
          ctx,
          [
            p.x,
            p.y + 6,
            p.x + p.w / 2,
            p.y - 4,
            p.x + p.w,
            p.y + 6,
            p.x + p.w,
            p.y + p.h - 6,
            p.x + p.w / 2,
            p.y + p.h + 6,
            p.x,
            p.y + p.h - 6,
          ],
          p.color,
        );
        poly(
          ctx,
          [
            p.x + p.w / 2,
            p.y - 4,
            p.x + p.w,
            p.y + 6,
            p.x + p.w,
            p.y + p.h - 6,
            p.x + p.w / 2,
            p.y + p.h + 6,
          ],
          dark(p.color, 0.25),
        );
        line(ctx, p.x + 2, p.y + 6, p.x + 2, p.y + p.h - 6, alpha('#f5d0fe', 0.5), 0.6);
        for (let k = 1; k < 4; k++) rect(ctx, p.x, p.y + (p.h * k) / 4, p.w, 0.6, alpha('#c084fc', 0.5));
      }
    },
    near(ctx, w) {
      // Floating shards and an eye-like portal.
      const r = rng(224);
      for (let i = 0; i < 14; i++) {
        const x = r() * w;
        const y = 120 + r() * 90;
        const s = 3 + r() * 6;
        poly(
          ctx,
          [x, y - s * 1.6, x + s, y, x, y + s * 1.6, x - s, y],
          ['#4c1d95', '#6d28d9', '#a21caf'][i % 3],
        );
        line(ctx, x, y - s * 1.6, x, y + s * 1.6, alpha('#f5d0fe', 0.4), 0.5);
      }
      const ex = 320;
      glow(ctx, ex, 120, 50, '#c084fc', 0.3);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(ex, 120, 34, 14, 0, 0, TAU);
      ctx.stroke();
      oval(ctx, ex, 120, 32, 12, alpha('#1e1b4b', 0.8));
    },
    floor(ctx) {
      tileFloor(ctx, 225, 40, 6, ['#1e1b4b', '#2e1065'], alpha('#a855f7', 0.6), true, 0.03);
      vgrad(ctx, FX0, HORIZON_Y, FW, FH, alpha('#030014', 0.2), alpha('#4c1d95', 0.25));
      speckle(ctx, 226, 600, FX0, FX1, HORIZON_Y, FLOOR_BOTTOM, [alpha('#e0e7ff', 0.4)], 0.5);
      floorFinish(ctx, 0.14);
    },
    anim: {
      sky(ctx, cam, frame) {
        const pulse = 0.18 + Math.sin(frame / 30) * 0.08;
        const x = 240 - cam * 0.2;
        const g = ctx.createRadialGradient(x, 200, 10, x, 200, 160);
        g.addColorStop(0, `rgba(216, 180, 254, ${pulse})`);
        g.addColorStop(1, 'rgba(216, 180, 254, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-MARGIN, -MARGIN, VIEW_WIDTH + MARGIN * 2, LAYER_H + MARGIN);
      },
      far(ctx, cam, frame) {
        const off = cam * PARALLAX.far;
        for (let i = 0; i < 16; i++) {
          const x = wrap(i * 71 - off, VIEW_WIDTH + 20) - 10;
          const y = (i * 53) % 200;
          const a = Math.max(0, Math.sin(frame / 15 + i * 2.3));
          rect(ctx, x, y, 1.5, 1.5, alpha('#ffffff', a));
        }
        const sx = wrap(frame * 3, 1400) - 200;
        if (sx > -20 && sx < VIEW_WIDTH + 20)
          line(ctx, sx, 20 + sx * 0.2, sx - 24, 20 + sx * 0.2 - 6, alpha('#f5d0fe', 0.7), 1);
      },
      near(ctx, cam, frame) {
        const ex = at(320, 'near', cam);
        if (ex < -50 || ex > VIEW_WIDTH + 50) return;
        const p = 0.5 + 0.5 * Math.sin(frame / 30);
        oval(ctx, ex, 120, 10 + p * 2, 10 + p * 2, '#f0abfc');
        oval(ctx, ex + Math.sin(frame / 50) * 3, 120, 3, 8, '#030014');
      },
      floor(ctx, cam, frame) {
        ctx.globalAlpha = 0.18 + 0.1 * Math.sin(frame / 20);
        ctx.fillStyle = '#c084fc';
        const ys = [HORIZON_Y, ...depthRows(6)];
        ctx.beginPath();
        for (let row = 0; row < ys.length - 1; row++) {
          const y0 = ys[row];
          const y1 = ys[row + 1];
          for (let wx = -400 + (row % 2) * 40; wx <= STAGE_WIDTH + 400; wx += 80) {
            const a = project(wx, y0, cam);
            const b = project(wx + 40, y0, cam);
            if (b < -MARGIN * 2 || a > VIEW_WIDTH + MARGIN * 2) continue;
            ctx.moveTo(a, y0);
            ctx.lineTo(b, y0);
            ctx.lineTo(project(wx + 40, y1, cam), y1);
            ctx.lineTo(project(wx, y1, cam), y1);
            ctx.closePath();
          }
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      },
    },
  };
}

// --- Registry -----------------------------------------------------------------------------------------

const FACTORIES: Record<StageId, () => StagePainter> = {
  kavis: karaoke,
  flaviane: cafe,
  marcelo: gameRoom,
  mariana: beach,
  didigo: lab,
  drica: pumpkinHollow,
  astephanie: dollarStore,
  maris: pilates,
  bia: circus,
  alessia: pitch,
  liana: playground,
  mateus: clinic,
  backyard,
  rooftop,
  boardwalk,
  downtown,
  canopy,
  harbor,
  ruins,
  sanctum,
  cosmic,
};

const painters = new Map<StageId, StagePainter>();

export function stagePainter(id: StageId): StagePainter {
  let p = painters.get(id);
  if (!p) {
    p = FACTORIES[id]();
    painters.set(id, p);
  }
  return p;
}

/** Logical width of a layer canvas (sky covers the view). */
export function layerWidth(layer: LayerId): number {
  return layer === 'sky' ? VIEW_WIDTH : spanFor(PARALLAX[layer]);
}

/**
 * Paints one static layer in layer-local coordinates (x from -MARGIN to width+MARGIN, y from 0 or -MARGIN for
 * the sky to LAYER_H). Far and mid layers are hazed toward the horizon colour so fighters stay in front.
 */
export function paintLayer(ctx: Ctx2D, id: StageId, layer: LayerId) {
  const p = stagePainter(id);
  const w = layerWidth(layer);
  p[layer](ctx, w);
  if (layer === 'far') hazeOver(ctx, w, p.haze, (p.hazeFar ?? 0.28) * 0.7, p.hazeFar ?? 0.28);
  if (layer === 'mid') hazeOver(ctx, w, p.haze, (p.hazeMid ?? 0.12) * 0.6, p.hazeMid ?? 0.12);
}

/** Paints the floor strip in world x / screen y (x ∈ [FLOOR_X0, FLOOR_X1], y ∈ [HORIZON_Y, FLOOR_BOTTOM]). */
export function paintFloor(ctx: Ctx2D, id: StageId) {
  stagePainter(id).floor(ctx);
}

/** Per-frame overlay for a slot, if the stage has one. */
export function stageAnim(id: StageId, slot: AnimSlot): Anim | undefined {
  return stagePainter(id).anim?.[slot];
}
