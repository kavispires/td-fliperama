/**
 * Procedural parallax art for the 12 biomes (spec §8): a sky gradient, far silhouettes, mid props and the floor
 * band, each a seamless 480 px tile. Canvas-free apart from the context it is given, so the template script
 * can paint it in Node.
 */
import { FLOOR_Y, HEADROOM, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import type { StageId } from '../engine/types';
import type { Ctx2D } from './procedural';

/** Width of one procedural tile (logical px). */
export const TILE = VIEW_WIDTH;
/** Screen y of the floor line. */
export const FLOOR_SCREEN = FLOOR_Y + HEADROOM;

export type Palette = {
  skyTop: string;
  skyBottom: string;
  far: string;
  mid: string;
  ground: string;
  line: string;
  glow: string;
};

export const PALETTES: Record<StageId, Palette> = {
  street: {
    skyTop: '#312e81',
    skyBottom: '#f97316',
    far: '#3b0764',
    mid: '#1e1b4b',
    ground: '#3f3f46',
    line: '#a1a1aa',
    glow: '#fde68a',
  },
  store: {
    skyTop: '#1e293b',
    skyBottom: '#475569',
    far: '#334155',
    mid: '#1e293b',
    ground: '#cbd5e1',
    line: '#94a3b8',
    glow: '#fef08a',
  },
  parking: {
    skyTop: '#18181b',
    skyBottom: '#3f3f46',
    far: '#27272a',
    mid: '#52525b',
    ground: '#57534e',
    line: '#facc15',
    glow: '#fde047',
  },
  feira: {
    skyTop: '#38bdf8',
    skyBottom: '#fde68a',
    far: '#c2410c',
    mid: '#7c2d12',
    ground: '#78716c',
    line: '#d6d3d1',
    glow: '#fef3c7',
  },
  sewer: {
    skyTop: '#052e16',
    skyBottom: '#14532d',
    far: '#1c1917',
    mid: '#44403c',
    ground: '#292524',
    line: '#4ade80',
    glow: '#4ade80',
  },
  cave: {
    skyTop: '#020617',
    skyBottom: '#164e63',
    far: '#0f172a',
    mid: '#1e293b',
    ground: '#334155',
    line: '#67e8f9',
    glow: '#22d3ee',
  },
  wood: {
    skyTop: '#022c22',
    skyBottom: '#4d7c0f',
    far: '#14532d',
    mid: '#052e16',
    ground: '#3f2a14',
    line: '#65a30d',
    glow: '#bef264',
  },
  metro: {
    skyTop: '#0f172a',
    skyBottom: '#1f2937',
    far: '#334155',
    mid: '#e2e8f0',
    ground: '#292524',
    line: '#84cc16',
    glow: '#f1f5f9',
  },
  junkyard: {
    skyTop: '#431407',
    skyBottom: '#ea580c',
    far: '#7c2d12',
    mid: '#292524',
    ground: '#57381f',
    line: '#a16207',
    glow: '#fb923c',
  },
  factory: {
    skyTop: '#0c0a09',
    skyBottom: '#1e3a8a',
    far: '#1e293b',
    mid: '#334155',
    ground: '#3f3f46',
    line: '#facc15',
    glow: '#60a5fa',
  },
  obra: {
    skyTop: '#4c1d95',
    skyBottom: '#f97316',
    far: '#2e1065',
    mid: '#57534e',
    ground: '#78350f',
    line: '#f59e0b',
    glow: '#fbbf24',
  },
  tower: {
    skyTop: '#020617',
    skyBottom: '#581c87',
    far: '#1e1b4b',
    mid: '#0f172a',
    ground: '#27272a',
    line: '#a855f7',
    glow: '#e879f9',
  },
};

/** Deterministic hash noise so every tile paints the same way every time. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** A deterministic stream of hash values: each call returns the next one. */
function rng(seed: number): () => number {
  let i = 0;
  return () => hash(seed * 13.7 + i++ * 7.31);
}

const TAU = Math.PI * 2;

// --- Colour helpers -------------------------------------------------------------------------------------

function rgb(c: string): [number, number, number] {
  const n = Number.parseInt(c.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Linear blend of two `#rrggbb` colours. */
function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  const ch = (i: number) =>
    Math.round(x[i] + (y[i] - x[i]) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

/** `#rrggbb` with an alpha channel. */
function alpha(c: string, a: number): string {
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return `${c.slice(0, 7)}${v.toString(16).padStart(2, '0')}`;
}

const dark = (c: string, t: number) => mix(c, '#000000', t);
const light = (c: string, t: number) => mix(c, '#ffffff', t);

// --- Shape helpers --------------------------------------------------------------------------------------

/**
 * Paints `fn` at x and x ± TILE so shapes crossing the tile edge wrap seamlessly. Every layer goes through
 * this once; painters must not nest it.
 */
function tiled(ctx: Ctx2D, fn: () => void) {
  for (const dx of [-TILE, 0, TILE]) {
    ctx.save();
    ctx.translate(dx, 0);
    fn();
    ctx.restore();
  }
}

function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function poly(ctx: Ctx2D, pts: number[], fill: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function circle(ctx: Ctx2D, x: number, y: number, r: number, fill: string) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function oval(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number, color: string, w = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

/** A hanging wire or vine between two points. */
function sag(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number, drop: number, color: string, w = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + drop, x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function vgrad(ctx: Ctx2D, x: number, y: number, w: number, h: number, top: string, bottom: string) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** A cylinder-ish horizontal shade: light on the left, dark on the right. */
function hgrad(ctx: Ctx2D, x: number, y: number, w: number, h: number, base: string) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, light(base, 0.18));
  g.addColorStop(0.35, base);
  g.addColorStop(1, dark(base, 0.35));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function glow(ctx: Ctx2D, x: number, y: number, r: number, color: string, a = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Diagonal hazard stripes clipped to a box. */
function hazard(ctx: Ctx2D, x: number, y: number, w: number, h: number, a = '#facc15', b = '#111827') {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  rect(ctx, x, y, w, h, a);
  for (let sx = x - h; sx < x + w; sx += 12)
    poly(ctx, [sx, y + h, sx + h, y, sx + h + 6, y, sx + 6, y + h], b);
  ctx.restore();
}

function label(
  ctx: Ctx2D,
  text: string,
  x: number,
  y: number,
  color: string,
  size = 8,
  align: CanvasTextAlign = 'center',
) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Periodic ridge line: sines whose periods divide the tile, plus tile-periodic jagged noise. */
function ridgeY(x: number, base: number, height: number, seed: number, jag: number): number {
  const u = (x / TILE) * TAU;
  const n = hash(Math.round(((x % TILE) + TILE) % TILE) + seed * 1000);
  return (
    base -
    height -
    height * 0.3 * Math.sin(u * 2 + seed) -
    height * 0.18 * Math.sin(u * 5 + seed * 2) -
    n * jag
  );
}

function ridge(
  ctx: Ctx2D,
  base: number,
  height: number,
  seed: number,
  jag: number,
  fill: string,
  bottom = base,
) {
  const pts: number[] = [];
  for (let x = 0; x <= TILE; x += 6) pts.push(x, ridgeY(x, base, height, seed, jag));
  pts.push(TILE, bottom, 0, bottom);
  poly(ctx, pts, fill);
}

// --- Shared props ---------------------------------------------------------------------------------------

function stars(ctx: Ctx2D, seed: number, count: number, maxY: number, a: number) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * TILE;
    const y = r() * maxY;
    const s = r();
    const fade = 1 - (y / maxY) * 0.75;
    const big = s > 0.9;
    rect(ctx, x, y, big ? 1.6 : 1, big ? 1.6 : 1, alpha('#ffffff', a * fade * (0.35 + s * 0.65)));
    if (s > 0.97) {
      glow(ctx, x + 0.8, y + 0.8, 5, '#ffffff', 0.35 * fade);
      line(ctx, x - 3, y + 0.8, x + 4.6, y + 0.8, alpha('#ffffff', 0.4 * fade), 0.5);
      line(ctx, x + 0.8, y - 3, x + 0.8, y + 4.6, alpha('#ffffff', 0.4 * fade), 0.5);
    }
  }
}

function sun(ctx: Ctx2D, x: number, y: number, r: number, core: string, halo: string) {
  glow(ctx, x, y, r * 3.4, halo, 0.4);
  glow(ctx, x, y, r * 1.7, core, 0.45);
  circle(ctx, x, y, r, core);
  circle(ctx, x - r * 0.15, y - r * 0.15, r * 0.8, light(core, 0.25));
}

function moon(ctx: Ctx2D, x: number, y: number, r: number, tint: string) {
  glow(ctx, x, y, r * 4, tint, 0.25);
  glow(ctx, x, y, r * 1.8, '#f8fafc', 0.25);
  circle(ctx, x, y, r, '#f1f5f9');
  circle(ctx, x + r * 0.25, y + r * 0.1, r * 0.92, '#e2e8f0');
  for (const [cx, cy, cr] of [
    [-0.35, -0.3, 0.22],
    [0.25, 0.3, 0.16],
    [0.1, -0.45, 0.1],
    [-0.2, 0.4, 0.12],
    [0.45, -0.1, 0.09],
  ])
    circle(ctx, x + cx * r, y + cy * r, cr * r, '#cbd5e1');
}

function streakClouds(
  ctx: Ctx2D,
  seed: number,
  n: number,
  y0: number,
  y1: number,
  body: string,
  rim: string,
) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * TILE;
    const y = y0 + r() * (y1 - y0);
    const rx = 40 + r() * 80;
    const ry = 3 + r() * 5;
    oval(ctx, x, y, rx, ry, alpha(body, 0.55));
    oval(ctx, x + rx * 0.2, y - ry * 0.6, rx * 0.6, ry * 0.8, alpha(body, 0.45));
    oval(ctx, x + rx * 0.05, y + ry * 0.55, rx * 0.85, ry * 0.35, alpha(rim, 0.7));
  }
}

function puffyCloud(ctx: Ctx2D, x: number, y: number, s: number, seed: number) {
  const r = rng(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const px = (r() - 0.5) * 70 * s;
    puffs.push([px, -r() * 10 * s - (1 - Math.abs(px) / (35 * s)) * 10 * s, (9 + r() * 10) * s]);
  }
  for (const [px, py, pr] of puffs) circle(ctx, x + px, y + py + 3, pr, '#bae6fd');
  for (const [px, py, pr] of puffs) circle(ctx, x + px, y + py, pr, '#ffffff');
  for (const [px, py, pr] of puffs) circle(ctx, x + px - pr * 0.25, y + py - pr * 0.3, pr * 0.5, '#ffffffaa');
}

function birds(ctx: Ctx2D, seed: number, n: number, x0: number, y0: number, color: string) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * 70;
    const y = y0 + r() * 30;
    const s = 3 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x - s, y - s * 0.5);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

type Building = {
  x: number;
  w: number;
  h: number;
  base: number;
  color: string;
  lit?: string;
  seed: number;
  roof?: boolean;
};

/** A city block: shaded body, cornice, a window grid with some rooms lit, and an optional rooftop prop. */
function building(ctx: Ctx2D, b: Building) {
  const { x, w, h, base, color, seed } = b;
  const top = base - h;
  rect(ctx, x, top, w, h, color);
  rect(ctx, x + w - Math.max(3, w * 0.1), top, Math.max(3, w * 0.1), h, dark(color, 0.22));
  rect(ctx, x - 1, top, w + 2, 2.5, light(color, 0.14));
  if (b.lit) {
    const unlit = dark(color, 0.3);
    for (let wy = top + 7; wy < base - 8; wy += 11)
      for (let wx = x + 4; wx + 5 < x + w - Math.max(3, w * 0.1) - 2; wx += 8) {
        const v = hash(seed * 7 + wx * 3.1 + wy * 7.7);
        if (v > 0.62) rect(ctx, wx, wy, 4, 6, b.lit);
        else if (v > 0.55) {
          rect(ctx, wx, wy, 4, 6, b.lit);
          rect(ctx, wx, wy, 4, 3, unlit);
        } else rect(ctx, wx, wy, 4, 6, unlit);
      }
  }
  if (!b.roof) return;
  const k = hash(seed + 0.5);
  const rx = x + w * (0.2 + hash(seed + 1.5) * 0.5);
  if (k < 0.3) {
    // Water tank on legs.
    rect(ctx, rx, top - 6, 1.5, 6, color);
    rect(ctx, rx + 10, top - 6, 1.5, 6, color);
    rect(ctx, rx - 1, top - 16, 14, 10, color);
    poly(ctx, [rx - 2, top - 16, rx + 6, top - 21, rx + 14, top - 16], color);
  } else if (k < 0.5) {
    // Antenna mast with a red light.
    const ah = 16 + hash(seed + 2.5) * 22;
    rect(ctx, rx, top - ah, 1.5, ah, color);
    rect(ctx, rx - 4, top - ah * 0.6, 9.5, 1, color);
    rect(ctx, rx - 3, top - ah * 0.35, 7.5, 1, color);
    glow(ctx, rx + 0.7, top - ah, 4, '#ef4444', 0.7);
    rect(ctx, rx - 0.3, top - ah - 1, 2, 2, '#f87171');
  } else if (k < 0.7) {
    // AC boxes.
    rect(ctx, rx, top - 6, 10, 6, color);
    rect(ctx, rx + 12, top - 4, 7, 4, color);
  } else if (k < 0.82) {
    // Billboard frame.
    rect(ctx, rx, top - 8, 1.5, 8, color);
    rect(ctx, rx + 16, top - 8, 1.5, 8, color);
    rect(ctx, rx - 3, top - 20, 24, 12, color);
  }
}

function skyscraper(ctx: Ctx2D, b: Building) {
  building(ctx, { ...b, roof: false });
  const { x, w, h, base, color, seed } = b;
  const top = base - h;
  const k = hash(seed + 3.3);
  if (k < 0.35) {
    poly(ctx, [x + 2, top, x + w / 2, top - w * 0.6, x + w - 2, top], color);
    rect(ctx, x + w / 2 - 0.7, top - w * 0.6 - 18, 1.4, 18, color);
    glow(ctx, x + w / 2, top - w * 0.6 - 18, 4, '#ef4444', 0.8);
  } else if (k < 0.7) {
    rect(ctx, x + w * 0.15, top - 10, w * 0.7, 10, color);
    rect(ctx, x + w * 0.3, top - 18, w * 0.4, 8, color);
    if (b.lit) rect(ctx, x + w * 0.15, top - 2, w * 0.7, 1.2, b.lit);
  } else {
    poly(ctx, [x, top, x + w, top - 14, x + w, top], color);
  }
  if (b.lit && hash(seed + 4.4) > 0.5) rect(ctx, x + 1, top + 4, 1.2, h - 10, b.lit);
}

function pine(ctx: Ctx2D, x: number, base: number, h: number, w: number, color: string) {
  rect(ctx, x - 2, base - h * 0.22, 4, h * 0.22, dark(color, 0.25));
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const y0 = base - h * 0.14 - t * ((h * 0.72) / tiers);
    const th = h * 0.3;
    const tw = w * (1 - t * 0.16);
    poly(
      ctx,
      [
        x - tw / 2,
        y0,
        x - tw / 4,
        y0 - 3,
        x,
        y0 + 1,
        x + tw / 4,
        y0 - 3,
        x + tw / 2,
        y0,
        x + tw * 0.12,
        y0 - th * 0.8,
        x,
        y0 - th,
        x - tw * 0.12,
        y0 - th * 0.8,
      ],
      color,
    );
  }
}

function stalactite(ctx: Ctx2D, x: number, top: number, w: number, h: number, color: string, rim?: string) {
  poly(
    ctx,
    [x - w / 2, top, x - w * 0.22, top + h * 0.55, x, top + h, x + w * 0.2, top + h * 0.5, x + w / 2, top],
    color,
  );
  if (rim) line(ctx, x - w * 0.42, top, x - w * 0.05, top + h * 0.9, rim, 1);
}

function stalagmite(ctx: Ctx2D, x: number, base: number, w: number, h: number, color: string, rim?: string) {
  poly(
    ctx,
    [
      x - w / 2,
      base,
      x - w * 0.2,
      base - h * 0.5,
      x,
      base - h,
      x + w * 0.22,
      base - h * 0.55,
      x + w / 2,
      base,
    ],
    color,
  );
  if (rim) line(ctx, x - w * 0.4, base, x - w * 0.04, base - h * 0.9, rim, 1);
}

function crystal(ctx: Ctx2D, x: number, y: number, s: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  poly(ctx, [-s * 0.3, 0, -s * 0.3, -s * 0.85, 0, -s * 1.15, s * 0.3, -s * 0.85, s * 0.3, 0], color);
  poly(ctx, [0, 0, 0, -s * 1.15, s * 0.3, -s * 0.85, s * 0.3, 0], dark(color, 0.3));
  line(ctx, -s * 0.18, -s * 0.1, -s * 0.18, -s * 0.8, alpha('#ffffff', 0.6), 1);
  ctx.restore();
}

// --- Sky (static) ---------------------------------------------------------------------------------------

function paintSky(ctx: Ctx2D, id: StageId, p: Palette) {
  const F = FLOOR_SCREEN;
  const sky = ctx.createLinearGradient(0, 0, 0, F);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.62, mix(p.skyTop, p.skyBottom, 0.58));
  sky.addColorStop(1, p.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, TILE, VIEW_HEIGHT);
  switch (id) {
    case 'street':
      stars(ctx, 1, 70, 150, 0.8);
      sun(ctx, 360, 262, 30, '#fed7aa', '#fb923c');
      streakClouds(ctx, 2, 9, 120, 240, '#9d4edd', '#fdba74');
      birds(ctx, 3, 4, 250, 170, '#3b0764');
      break;
    case 'feira': {
      glow(ctx, 400, 54, 140, '#fef9c3', 0.6);
      ctx.save();
      ctx.translate(400, 54);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        poly(ctx, [0, -30, 9, -150, -9, -150], alpha('#fef9c3', 0.18));
      }
      ctx.restore();
      sun(ctx, 400, 54, 22, '#fef9c3', '#fde047');
      puffyCloud(ctx, 90, 70, 1.1, 4);
      puffyCloud(ctx, 250, 120, 0.8, 5);
      puffyCloud(ctx, 440, 170, 0.6, 6);
      puffyCloud(ctx, 30, 190, 0.5, 7);
      birds(ctx, 8, 5, 160, 60, '#334155');
      break;
    }
    case 'wood':
      stars(ctx, 9, 90, 180, 0.7);
      moon(ctx, 360, 70, 20, '#d9f99d');
      for (let i = 0; i < 4; i++) oval(ctx, 120 * i + 60, 120 + i * 8, 90, 5, alpha('#d9f99d', 0.08));
      break;
    case 'junkyard':
      sun(ctx, 150, 236, 54, '#fed7aa', '#f97316');
      for (let i = 0; i < 6; i++)
        oval(ctx, (i * 97) % TILE, 150 + i * 22, 160, 6 + (i % 3) * 3, alpha('#7c2d12', 0.28));
      streakClouds(ctx, 10, 6, 60, 130, '#7c2d12', '#fb923c');
      birds(ctx, 11, 3, 300, 90, '#1c0a00');
      break;
    case 'obra':
      stars(ctx, 12, 40, 100, 0.6);
      sun(ctx, 250, 290, 38, '#fde68a', '#f97316');
      streakClouds(ctx, 13, 8, 90, 230, '#7e22ce', '#fb923c');
      break;
    case 'tower':
      stars(ctx, 14, 170, 250, 1);
      moon(ctx, 90, 72, 26, '#e879f9');
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 150 + i * 12);
        for (let x = 0; x <= TILE; x += 24)
          ctx.lineTo(x, 150 + i * 12 + Math.sin((x / TILE) * TAU * 2 + i) * 14);
        ctx.strokeStyle = alpha(i % 2 ? '#e879f9' : '#22d3ee', 0.07);
        ctx.lineWidth = 12;
        ctx.stroke();
      }
      break;
    case 'factory':
      stars(ctx, 15, 40, 120, 0.5);
      for (const [x, lean] of [
        [110, -0.35],
        [330, 0.3],
      ]) {
        const g = ctx.createLinearGradient(0, F, 0, 0);
        g.addColorStop(0, alpha('#bfdbfe', 0.3));
        g.addColorStop(1, alpha('#bfdbfe', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 4, F);
        ctx.lineTo(x + lean * F - 30, 0);
        ctx.lineTo(x + lean * F + 30, 0);
        ctx.lineTo(x + 4, F);
        ctx.fill();
      }
      for (let i = 0; i < 5; i++) oval(ctx, (i * 113) % TILE, 200 + i * 20, 170, 9, alpha('#1e3a8a', 0.35));
      break;
    case 'cave': {
      const r = rng(16);
      glow(ctx, 300, 0, 220, '#67e8f9', 0.12);
      for (let i = 0; i < 60; i++) {
        const x = r() * TILE;
        const y = 40 + r() * 260;
        glow(ctx, x, y, 4, p.glow, 0.5 * r());
        rect(ctx, x, y, 1, 1, alpha('#cffafe', 0.6));
      }
      for (let y = 80; y < F; y += 26 + (y % 7)) oval(ctx, TILE / 2, y, 300, 2, alpha('#0e7490', 0.25));
      break;
    }
    case 'sewer': {
      // Damp brick back wall.
      for (let y = 0; y < F; y += 12)
        for (let x = (y / 12) % 2 ? -13 : 0; x < TILE; x += 26) {
          const v = hash(x * 3.7 + y * 1.3);
          rect(
            ctx,
            x + 1,
            y + 1,
            24,
            10,
            mix(mix(p.skyTop, p.skyBottom, y / F), v > 0.5 ? '#1c1917' : '#3f6212', 0.18 + v * 0.18),
          );
        }
      const r = rng(17);
      for (let i = 0; i < 9; i++) {
        const x = r() * TILE;
        vgrad(ctx, x, 0, 6 + r() * 10, 120 + r() * 160, alpha('#022c22', 0.6), alpha('#022c22', 0));
      }
      vgrad(ctx, 0, 0, TILE, 70, alpha('#000000', 0.5), alpha('#000000', 0));
      break;
    }
    case 'store':
      for (let x = 0; x < TILE; x += 48) rect(ctx, x, 0, 1, F, alpha('#000000', 0.18));
      for (let x = 24; x < TILE; x += 48) rect(ctx, x, 0, 1, F, alpha('#ffffff', 0.05));
      rect(ctx, 0, 250, TILE, 3, alpha('#ffffff', 0.08));
      break;
    case 'parking': {
      const r = rng(18);
      for (let i = 0; i < 260; i++)
        rect(ctx, r() * TILE, r() * F, 1, 1, alpha(r() > 0.5 ? '#000000' : '#ffffff', 0.12));
      for (let y = 90; y < F; y += 40) rect(ctx, 0, y, TILE, 1, alpha('#000000', 0.25));
      for (let y = 110; y < F; y += 40)
        for (let x = 20; x < TILE; x += 40) circle(ctx, x, y, 1.2, alpha('#000000', 0.3));
      break;
    }
    case 'metro':
      vgrad(ctx, 0, F - 120, TILE, 120, alpha('#475569', 0), alpha('#475569', 0.25));
      break;
  }
}

// --- Far layers (parallax 0.15) -----------------------------------------------------------------------

function paintFar(ctx: Ctx2D, id: StageId, p: Palette) {
  const base = FLOOR_SCREEN - 20;
  const haze = (t: number) => mix(p.far, p.skyBottom, t);
  switch (id) {
    case 'street': {
      const r = rng(20);
      for (let i = 0; i < 9; i++)
        building(ctx, {
          x: i * 54 + r() * 16,
          w: 36 + r() * 24,
          h: 110 + r() * 100,
          base,
          color: haze(0.5),
          lit: alpha(p.glow, 0.25),
          seed: 40 + i,
          roof: true,
        });
      for (let i = 0; i < 8; i++)
        building(ctx, {
          x: i * 60 + r() * 14,
          w: 40 + r() * 22,
          h: 55 + r() * 80,
          base,
          color: p.far,
          lit: alpha(p.glow, 0.85),
          seed: 90 + i,
          roof: true,
        });
      break;
    }
    case 'tower': {
      const r = rng(21);
      for (let i = 0; i < 9; i++)
        skyscraper(ctx, {
          x: i * 54 + r() * 18,
          w: 28 + r() * 22,
          h: 170 + r() * 110,
          base,
          color: haze(0.45),
          lit: alpha(p.glow, 0.22),
          seed: 140 + i,
        });
      for (let i = 0; i < 7; i++)
        skyscraper(ctx, {
          x: i * 68 + r() * 18,
          w: 34 + r() * 24,
          h: 100 + r() * 120,
          base,
          color: p.far,
          lit: alpha(p.glow, 0.75),
          seed: 170 + i,
        });
      break;
    }
    case 'feira':
      paintFeiraFar(ctx, p, base);
      break;
    case 'wood': {
      const r = rng(22);
      for (let i = 0; i < 16; i++)
        pine(ctx, i * 30 + r() * 16, base + 20, 130 + r() * 90, 30 + r() * 18, haze(0.55));
      vgrad(
        ctx,
        0,
        base - 110,
        TILE,
        130,
        alpha(light(p.skyBottom, 0.2), 0),
        alpha(light(p.skyBottom, 0.2), 0.45),
      );
      for (let i = 0; i < 11; i++)
        pine(ctx, i * 44 + r() * 20, base + 20, 90 + r() * 90, 36 + r() * 22, p.far);
      break;
    }
    case 'junkyard':
      paintJunkFar(ctx, p, base);
      break;
    case 'factory':
      paintFactoryFar(ctx, p, base);
      break;
    case 'cave': {
      const r = rng(23);
      for (let i = 0; i < 16; i++)
        stalagmite(ctx, i * 30 + r() * 14, base + 20, 14 + r() * 16, 30 + r() * 70, haze(0.45));
      for (let i = 0; i < 5; i++) {
        const x = 40 + i * 96 + r() * 30;
        glow(ctx, x, base - 4, 26, p.glow, 0.25);
        for (let k = 0; k < 3; k++)
          crystal(ctx, x + (k - 1) * 5, base + 4, 9 + r() * 6, (k - 1) * 0.4, alpha(p.glow, 0.55));
      }
      for (let i = 0; i < 20; i++)
        stalactite(ctx, i * 24 + r() * 10, 0, 10 + r() * 12, 50 + r() * 90, haze(0.35));
      ridge(ctx, 0, -34, 24, 10, p.far, 0);
      for (let i = 0; i < 12; i++) {
        const x = i * 40 + r() * 20;
        const h = 30 + r() * 70;
        stalactite(ctx, x, 20, 12 + r() * 14, h, p.far, alpha(p.line, 0.25));
        glow(ctx, x, 20 + h + 3, 4, p.glow, 0.7);
        circle(ctx, x, 20 + h + 3, 1.2, light(p.glow, 0.4));
      }
      break;
    }
    case 'sewer':
      paintSewerFar(ctx, p, base);
      break;
    case 'metro':
      paintMetroFar(ctx, p, base);
      break;
    case 'obra':
      paintObraFar(ctx, p, base);
      break;
    case 'store':
      paintStoreFar(ctx, p);
      break;
    case 'parking':
      paintParkingFar(ctx, p, base);
      break;
  }
}

/** A hillside of tiny houses behind a row of colonial sobrados and the church tower. */
function paintFeiraFar(ctx: Ctx2D, p: Palette, base: number) {
  const hill = mix('#65a30d', p.skyBottom, 0.45);
  const hillY = (x: number) =>
    base - 90 - 22 * Math.sin((x / TILE) * TAU) - 12 * Math.sin((x / TILE) * TAU * 3 + 1);
  const pts: number[] = [];
  for (let x = 0; x <= TILE; x += 8) pts.push(x, hillY(x));
  pts.push(TILE, base, 0, base);
  poly(ctx, pts, hill);
  const r = rng(25);
  const pastel = ['#fca5a5', '#fcd34d', '#93c5fd', '#86efac', '#f9a8d4', '#fdba74', '#e5e7eb'];
  for (let i = 0; i < 90; i++) {
    const hx = r() * TILE;
    const hy = hillY(hx) + 4 + r() * 70;
    const w = 6 + r() * 5;
    const c = mix(pastel[Math.floor(r() * pastel.length)], p.skyBottom, 0.35);
    rect(ctx, hx, hy - 6, w, 7, c);
    rect(ctx, hx, hy - 7, w, 1.5, mix('#9a3412', p.skyBottom, 0.4));
    rect(ctx, hx + 2, hy - 4, 1.5, 2, alpha('#1e293b', 0.5));
  }
  // Church.
  const cx = 250;
  const wall = mix('#f5f5f4', p.skyBottom, 0.15);
  rect(ctx, cx - 14, base - 150, 28, 150, wall);
  rect(ctx, cx + 8, base - 150, 6, 150, dark(wall, 0.12));
  poly(ctx, [cx - 17, base - 150, cx, base - 178, cx + 17, base - 150], mix('#9a3412', p.skyBottom, 0.2));
  rect(ctx, cx - 1, base - 194, 2, 18, '#78716c');
  rect(ctx, cx - 6, base - 188, 12, 2, '#78716c');
  ctx.beginPath();
  ctx.moveTo(cx - 6, base - 120);
  ctx.lineTo(cx - 6, base - 132);
  ctx.arc(cx, base - 132, 6, Math.PI, 0);
  ctx.lineTo(cx + 6, base - 120);
  ctx.fillStyle = '#44403c';
  ctx.fill();
  circle(ctx, cx, base - 128, 3, '#ca8a04');
  circle(ctx, cx, base - 96, 6, '#e7e5e4');
  line(ctx, cx, base - 96, cx, base - 100, '#44403c', 1);
  line(ctx, cx, base - 96, cx + 3, base - 96, '#44403c', 1);
  // Sobrados.
  const facades = ['#ea580c', '#0e7490', '#be123c', '#ca8a04', '#15803d', '#7c3aed'];
  for (let i = 0; i < 6; i++) {
    const x = i * 80 + r() * 8 + (i === 3 ? 14 : 0);
    const w = 52 + r() * 14;
    const h = 60 + r() * 44;
    if (Math.abs(x + w / 2 - cx) < 40) continue;
    const c = mix(facades[i], p.skyBottom, 0.3);
    const top = base - h;
    rect(ctx, x, top, w, h, c);
    rect(ctx, x, base - 14, w, 14, dark(c, 0.15));
    rect(ctx, x - 3, top - 2, w + 6, 3, '#f5f5f4');
    poly(ctx, [x - 4, top - 2, x + w / 2, top - 16, x + w + 4, top - 2], mix('#9a3412', p.skyBottom, 0.15));
    for (let ty = top - 12; ty < top; ty += 3.5) line(ctx, x, ty, x + w, ty, alpha('#7c2d12', 0.35), 0.6);
    const floors = Math.floor((h - 14) / 24);
    for (let f = 0; f < floors; f++)
      for (let k = 0; k < 3; k++) {
        const wx = x + 6 + k * ((w - 18) / 2);
        const wy = top + 8 + f * 24;
        rect(ctx, wx - 1, wy - 1, 8, 13, '#f5f5f4');
        rect(ctx, wx, wy, 6, 11, hash(i * 10 + f * 3 + k) > 0.5 ? '#1f2937' : '#0f766e');
        rect(ctx, wx - 3, wy, 2.5, 11, '#15803d');
        if (f === 0 && k === 1) {
          rect(ctx, wx - 4, wy + 11, 14, 1, '#1f2937');
          for (let b = 0; b < 5; b++) rect(ctx, wx - 4 + b * 3.3, wy + 7, 0.8, 4, '#1f2937');
        }
      }
  }
}

function paintJunkFar(ctx: Ctx2D, p: Palette, base: number) {
  ridge(ctx, base, 70, 31, 14, mix(p.far, p.skyBottom, 0.5));
  // Crane with a magnet.
  const cx = 380;
  const c = mix(p.far, p.skyBottom, 0.25);
  rect(ctx, cx, base - 120, 12, 120, c);
  for (let y = base - 120; y < base; y += 10) {
    line(ctx, cx, y, cx + 12, y + 10, mix(p.far, p.skyBottom, 0.45), 1);
  }
  line(ctx, cx + 6, base - 120, cx - 90, base - 200, c, 5);
  line(ctx, cx + 6, base - 120, cx + 30, base - 112, c, 4);
  rect(ctx, cx + 22, base - 116, 18, 14, c);
  line(ctx, cx - 90, base - 200, cx - 90, base - 130, c, 1);
  oval(ctx, cx - 90, base - 126, 14, 5, c);
  rect(ctx, cx - 3, base - 136, 18, 16, c);
  // Junk piles with car shells, tyres and stray bars sticking out.
  const front = p.far;
  const hole = mix(p.far, p.skyBottom, 0.35);
  const fy = (x: number) => ridgeY(x, base, 34, 32, 0);
  const r = rng(33);
  for (let i = 0; i < 14; i++) {
    const x = r() * TILE;
    const y = fy(x);
    const kind = r();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((r() - 0.5) * 0.9);
    if (kind < 0.35) {
      roundRect(ctx, -18, -10, 36, 10, 3, front);
      poly(ctx, [-10, -10, -6, -18, 8, -18, 12, -10], front);
      rect(ctx, -5, -16, 5, 5, hole);
      rect(ctx, 2, -16, 5, 5, hole);
      circle(ctx, -10, 0, 4, hole);
      circle(ctx, 10, 0, 4, hole);
    } else if (kind < 0.6) {
      circle(ctx, 0, -6, 8, front);
      circle(ctx, 0, -6, 3, hole);
    } else if (kind < 0.8) {
      rect(ctx, -1, -34, 2.5, 34, front);
      rect(ctx, -5, -34, 10, 2, front);
    } else {
      rect(ctx, -6, -20, 12, 20, front);
      rect(ctx, -4, -14, 8, 1, hole);
    }
    ctx.restore();
  }
  ridge(ctx, base, 34, 32, 8, front);
  for (let x = 0; x < TILE; x += 120) {
    rect(ctx, x + 60, base - 150, 2, 150, mix(p.far, p.skyBottom, 0.2));
    rect(ctx, x + 52, base - 146, 18, 2, mix(p.far, p.skyBottom, 0.2));
    sag(ctx, x + 52, base - 145, x + 172, base - 145, 16, alpha('#1c0a00', 0.6), 0.8);
    sag(ctx, x + 70, base - 145, x + 190, base - 145, 16, alpha('#1c0a00', 0.6), 0.8);
  }
}

function paintFactoryFar(ctx: Ctx2D, p: Palette, base: number) {
  const back = mix(p.far, p.skyBottom, 0.4);
  const r = rng(34);
  // Sawtooth-roofed halls.
  for (let i = 0; i < 5; i++) {
    const x = i * 100 + r() * 16;
    const w = 80 + r() * 20;
    const top = base - 55 - r() * 30;
    rect(ctx, x, top, w, base - top, back);
    for (let tx = x; tx + 16 <= x + w; tx += 16) {
      poly(ctx, [tx, top, tx + 13, top - 12, tx + 13, top], back);
      rect(ctx, tx + 11, top - 10, 2, 10, alpha(p.glow, 0.45));
    }
  }
  // Gas spheres.
  for (const gx of [150, 410]) {
    for (const lx of [-18, -6, 6, 18]) rect(ctx, gx + lx, base - 30, 2, 30, back);
    circle(ctx, gx, base - 44, 26, mix(p.far, p.skyBottom, 0.25));
    ctx.beginPath();
    ctx.arc(gx, base - 44, 22, Math.PI * 1.1, Math.PI * 1.45);
    ctx.strokeStyle = alpha('#93c5fd', 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
    rect(ctx, gx - 26, base - 45, 52, 1.5, dark(p.far, 0.2));
  }
  // Smokestacks with plumes.
  for (const [sx, h, w] of [
    [50, 200, 16],
    [215, 160, 14],
    [300, 220, 18],
  ]) {
    const top = base - h;
    const smoke = mix('#94a3b8', p.skyBottom, 0.45);
    for (let k = 0; k < 12; k++)
      circle(ctx, sx + k * 7 + Math.sin(k) * 3, top - 6 - k * 5, 5 + k * 1.6, alpha(smoke, 0.32 - k * 0.022));
    poly(ctx, [sx - w / 2, base, sx - w / 2 + 3, top, sx + w / 2 - 3, top, sx + w / 2, base], p.far);
    rect(ctx, sx - w / 2 + 2, top + 8, w - 4, 6, mix('#b91c1c', p.far, 0.45));
    rect(ctx, sx - w / 2 + 2, top + 22, w - 4, 6, mix('#b91c1c', p.far, 0.45));
    rect(ctx, sx - w / 2 + 1, top - 3, w - 2, 4, dark(p.far, 0.2));
    for (let y = top + 34; y < base; y += 10) rect(ctx, sx - 1, y, 2, 5, alpha('#ffffff', 0.08));
    glow(ctx, sx, top + 2, 6, '#ef4444', 0.8);
  }
  for (let i = 0; i < 6; i++)
    building(ctx, {
      x: i * 80 + r() * 20,
      w: 50 + r() * 20,
      h: 30 + r() * 40,
      base,
      color: p.far,
      lit: alpha('#93c5fd', 0.7),
      seed: 230 + i,
      roof: true,
    });
}

/** Big tunnel mouths with dripping outflow pipes. */
function paintSewerFar(ctx: Ctx2D, p: Palette, base: number) {
  rect(ctx, 0, 0, TILE, 34, p.far);
  for (let x = 0; x < TILE; x += 40) {
    rect(ctx, x, 34, 10, 10, dark(p.far, 0.2));
    rect(ctx, x, 34, 10, 2, alpha('#4ade80', 0.25));
  }
  const brick = mix(p.far, '#57534e', 0.5);
  for (let k = 0; k < 3; k++) {
    const cx = k * 160 + 80;
    const cy = base - 50;
    ctx.beginPath();
    ctx.moveTo(cx - 52, base);
    ctx.lineTo(cx - 52, cy);
    ctx.arc(cx, cy, 52, Math.PI, 0);
    ctx.lineTo(cx + 52, base);
    ctx.closePath();
    const g = ctx.createRadialGradient(cx, cy + 20, 4, cx, cy + 20, 70);
    g.addColorStop(0, '#000000');
    g.addColorStop(1, dark(p.far, 0.3));
    ctx.fillStyle = g;
    ctx.fill();
    glow(ctx, cx, cy + 18, 10, '#4ade80', 0.25);
    ctx.beginPath();
    ctx.moveTo(cx - 56, base);
    ctx.lineTo(cx - 56, cy);
    ctx.arc(cx, cy, 56, Math.PI, 0);
    ctx.lineTo(cx + 56, base);
    ctx.strokeStyle = brick;
    ctx.lineWidth = 9;
    ctx.stroke();
    for (let a = Math.PI; a <= TAU + 0.01; a += Math.PI / 10)
      line(
        ctx,
        cx + Math.cos(a) * 51,
        cy + Math.sin(a) * 51,
        cx + Math.cos(a) * 61,
        cy + Math.sin(a) * 61,
        dark(p.far, 0.2),
        1,
      );
    for (let y = cy + 8; y < base; y += 8) {
      line(ctx, cx - 61, y, cx - 51, y, dark(p.far, 0.2), 1);
      line(ctx, cx + 51, y, cx + 61, y, dark(p.far, 0.2), 1);
    }
    // Outflow pipe between mouths.
    const px = cx + 80;
    rect(ctx, px - 7, 34, 14, 86, '#292524');
    rect(ctx, px - 9, 116, 18, 6, '#44403c');
    rect(ctx, px - 5, 34, 3, 86, alpha('#ffffff', 0.08));
    vgrad(ctx, px - 3, 122, 6, base - 122, alpha('#4ade80', 0.7), alpha('#4ade80', 0.15));
    oval(ctx, px, base - 2, 12, 3, alpha('#4ade80', 0.4));
  }
}

/** A tiled tunnel wall with arched platform openings receding into the dark. */
function paintMetroFar(ctx: Ctx2D, p: Palette, base: number) {
  rect(ctx, 0, 30, TILE, base - 30, p.far);
  for (let y = 34; y < base; y += 10)
    for (let x = (y / 10) % 2 ? 0 : 10; x < TILE; x += 20) {
      const v = hash(x * 1.7 + y * 3.1);
      rect(ctx, x, y, 19, 9, mix('#3b4a5f', v > 0.5 ? '#64748b' : '#1e293b', v * 0.35));
      rect(ctx, x, y, 19, 1, alpha('#ffffff', 0.06));
    }
  // Colour band with the line's name.
  rect(ctx, 0, 52, TILE, 12, '#15803d');
  rect(ctx, 0, 52, TILE, 2, '#4ade80');
  for (let x = 40; x < TILE; x += 240) label(ctx, 'LINHA VERDE', x + 60, 58.5, '#f0fdf4', 7);
  const r = rng(35);
  for (let i = 0; i < 8; i++)
    vgrad(ctx, r() * TILE, 64, 4 + r() * 6, 60 + r() * 90, alpha('#0f172a', 0.4), alpha('#0f172a', 0));
  for (let x = 20; x < TILE; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - 60);
    ctx.arc(x + 40, base - 60, 40, Math.PI, 0);
    ctx.lineTo(x + 80, base);
    ctx.closePath();
    const g = ctx.createRadialGradient(x + 40, base - 40, 2, x + 40, base - 40, 70);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(1, '#020617');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 40, base - 60, 42, Math.PI, 0);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();
    rect(ctx, x + 10, base - 18, 60, 4, '#1e293b');
    rect(ctx, x + 10, base - 14, 60, 14, '#0b1220');
    if (x === 260) {
      glow(ctx, x + 32, base - 28, 16, '#fef9c3', 0.5);
      glow(ctx, x + 48, base - 28, 16, '#fef9c3', 0.5);
      circle(ctx, x + 32, base - 28, 2, '#fef9c3');
      circle(ctx, x + 48, base - 28, 2, '#fef9c3');
    } else glow(ctx, x + 40, base - 40, 8, '#94a3b8', 0.3);
  }
  rect(ctx, 0, 22, TILE, 10, '#020617');
}

/** Crane silhouettes and half-built floors against the twilight. */
function paintObraFar(ctx: Ctx2D, p: Palette, base: number) {
  const r = rng(36);
  for (let i = 0; i < 9; i++)
    building(ctx, {
      x: i * 54 + r() * 16,
      w: 34 + r() * 20,
      h: 60 + r() * 70,
      base,
      color: mix(p.far, p.skyBottom, 0.5),
      lit: alpha(p.glow, 0.25),
      seed: 260 + i,
      roof: true,
    });
  // Half-built skeletons: columns, slabs, some brick infill, rebar on top, a safety net.
  for (let i = 0; i < 4; i++) {
    const x = i * 120 + 10 + r() * 20;
    const floors = 3 + Math.floor(r() * 4);
    const w = 56;
    const top = base - floors * 22;
    for (let f = 0; f < floors; f++) {
      const y = base - (f + 1) * 22;
      rect(ctx, x - 2, y, w + 4, 3, p.far);
      if (f < floors - 2) rect(ctx, x + 2, y + 3, w - 4, 19, alpha(mix('#9a3412', p.far, 0.55), 0.9));
    }
    for (let c = 0; c <= 3; c++) rect(ctx, x + c * ((w - 3) / 3), top, 3, base - top, p.far);
    for (let c = 0; c <= 3; c++)
      for (let k = 0; k < 3; k++) rect(ctx, x + c * ((w - 3) / 3) + k, top - 7, 0.6, 7, p.far);
    rect(ctx, x + w + 2, top + 10, 10, base - top - 10, alpha('#16a34a', 0.18));
  }
  // Tower cranes.
  for (const cx of [90, 330]) {
    const c = p.far;
    ctx.strokeStyle = c;
    ctx.lineWidth = 1.5;
    for (let y = 26; y < base; y += 12) {
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx + 10, y + 12);
      ctx.moveTo(cx + 10, y);
      ctx.lineTo(cx, y + 12);
      ctx.stroke();
    }
    rect(ctx, cx - 1, 20, 2, base - 20, c);
    rect(ctx, cx + 9, 20, 2, base - 20, c);
    rect(ctx, cx - 60, 16, 150, 3, c);
    rect(ctx, cx - 60, 24, 150, 1.5, c);
    for (let x = cx - 60; x < cx + 90; x += 8) line(ctx, x, 18, x + 8, 25, c, 1);
    poly(ctx, [cx - 2, 16, cx + 5, 0, cx + 12, 16], c);
    line(ctx, cx + 5, 0, cx + 88, 17, c, 0.8);
    line(ctx, cx + 5, 0, cx - 58, 17, c, 0.8);
    rect(ctx, cx - 60, 25, 16, 14, c);
    rect(ctx, cx + 11, 26, 12, 10, c);
    rect(ctx, cx + 13, 28, 8, 5, alpha(p.glow, 0.7));
    rect(ctx, cx + 66, 25, 6, 3, c);
    rect(ctx, cx + 68.5, 28, 1, 46, c);
    poly(ctx, [cx + 64, 74, cx + 74, 74, cx + 69, 80], c);
    rect(ctx, cx + 50, 80, 38, 4, c);
    glow(ctx, cx + 5, 0, 5, '#ef4444', 0.8);
  }
}

/** Ceiling trusses, a ventilation duct and hanging lamps and aisle signs. */
function paintStoreFar(ctx: Ctx2D, p: Palette) {
  rect(ctx, 0, 0, TILE, 54, p.far);
  rect(ctx, 0, 54, TILE, 2, dark(p.far, 0.3));
  rect(ctx, 0, 58, TILE, 2, '#64748b');
  rect(ctx, 0, 72, TILE, 2, '#64748b');
  for (let x = 0; x < TILE; x += 12) line(ctx, x, 60, x + 6, 72, '#64748b', 1);
  for (let x = 6; x < TILE; x += 12) line(ctx, x, 72, x + 6, 60, '#64748b', 1);
  // Duct.
  vgrad(ctx, 0, 24, TILE, 16, '#cbd5e1', '#64748b');
  for (let x = 0; x < TILE; x += 40) rect(ctx, x, 23, 3, 18, '#94a3b8');
  for (let x = 30; x < TILE; x += 120) {
    rect(ctx, x, 40, 14, 6, '#94a3b8');
    for (let k = 0; k < 4; k++) rect(ctx, x + 1, 41 + k * 1.4, 12, 0.6, '#475569');
  }
  // Lamps.
  for (let x = 20; x < TILE; x += 80) {
    line(ctx, x + 4, 74, x + 4, 92, '#475569', 1);
    line(ctx, x + 36, 74, x + 36, 92, '#475569', 1);
    rect(ctx, x, 92, 40, 4, '#e2e8f0');
    rect(ctx, x + 2, 96, 36, 2, p.glow);
    const g = ctx.createLinearGradient(0, 98, 0, 200);
    g.addColorStop(0, alpha(p.glow, 0.22));
    g.addColorStop(1, alpha(p.glow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + 2, 98);
    ctx.lineTo(x - 20, 200);
    ctx.lineTo(x + 60, 200);
    ctx.lineTo(x + 38, 98);
    ctx.fill();
  }
  // Aisle signs.
  const signs = ['1 BEBIDAS', '2 PADARIA', '3 LIMPEZA'];
  for (let k = 0; k < 3; k++) {
    const x = 60 + k * 160;
    line(ctx, x + 6, 74, x + 6, 110, '#475569', 1);
    line(ctx, x + 50, 74, x + 50, 110, '#475569', 1);
    roundRect(ctx, x, 110, 56, 16, 2, '#1d4ed8');
    rect(ctx, x, 110, 56, 2, '#60a5fa');
    label(ctx, signs[k], x + 28, 118.5, '#eff6ff', 7);
  }
}

/** Concrete ceiling beams, pipes, caged lamps and a hazy row of parked cars. */
function paintParkingFar(ctx: Ctx2D, p: Palette, base: number) {
  // Distant pillars and cars.
  const back = mix(p.far, p.skyBottom, 0.35);
  for (let x = 0; x < TILE; x += 60) rect(ctx, x + 20, 60, 14, base - 60, back);
  const r = rng(37);
  for (let x = 0; x < TILE; x += 60) {
    const cx = x + 38 + r() * 4;
    roundRect(
      ctx,
      cx,
      base - 14,
      36,
      10,
      3,
      mix(back, ['#1d4ed8', '#be123c', '#a16207', '#e5e7eb'][Math.floor(r() * 4)], 0.3),
    );
    poly(ctx, [cx + 7, base - 14, cx + 11, base - 22, cx + 26, base - 22, cx + 30, base - 14], back);
    circle(ctx, cx + 8, base - 4, 3.5, dark(back, 0.4));
    circle(ctx, cx + 28, base - 4, 3.5, dark(back, 0.4));
  }
  rect(ctx, 0, 0, TILE, 50, p.far);
  rect(ctx, 0, 48, TILE, 2, light(p.far, 0.08));
  for (let x = 0; x < TILE; x += 80) {
    rect(ctx, x, 50, 14, 14, dark(p.far, 0.15));
    rect(ctx, x, 62, 14, 2, light(p.far, 0.1));
  }
  // Pipes with hangers.
  vgrad(ctx, 0, 68, TILE, 5, '#a1a1aa', '#52525b');
  vgrad(ctx, 0, 76, TILE, 4, '#ef4444', '#7f1d1d');
  for (let x = 40; x < TILE; x += 80) rect(ctx, x, 50, 1, 30, '#71717a');
  // Caged lamps with light cones.
  for (let x = 0; x < TILE; x += 80) {
    const lx = x + 50;
    rect(ctx, lx - 10, 82, 20, 5, '#3f3f46');
    rect(ctx, lx - 8, 86, 16, 3, p.glow);
    for (let k = -8; k <= 8; k += 4) rect(ctx, lx + k, 85, 0.6, 5, '#27272a');
    const g = ctx.createLinearGradient(0, 89, 0, 220);
    g.addColorStop(0, alpha(p.glow, 0.25));
    g.addColorStop(1, alpha(p.glow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lx - 8, 89);
    ctx.lineTo(lx - 36, 220);
    ctx.lineTo(lx + 36, 220);
    ctx.lineTo(lx + 8, 89);
    ctx.fill();
  }
}

// --- Mid layers (parallax 0.45) -----------------------------------------------------------------------

const PRODUCT_COLOURS = [
  '#ef4444',
  '#f59e0b',
  '#22c55e',
  '#3b82f6',
  '#e879f9',
  '#f8fafc',
  '#14b8a6',
  '#a16207',
];

function paintMid(ctx: Ctx2D, id: StageId, p: Palette) {
  const F = FLOOR_SCREEN;
  switch (id) {
    case 'street':
      paintStreetMid(ctx, p, F);
      break;
    case 'store':
      paintStoreMid(ctx, F);
      break;
    case 'parking':
      paintParkingMid(ctx, p, F);
      break;
    case 'feira':
      paintFeiraMid(ctx, F);
      break;
    case 'sewer':
      paintSewerMid(ctx, p, F);
      break;
    case 'cave':
      paintCaveMid(ctx, p, F);
      break;
    case 'wood':
      paintWoodMid(ctx, p, F);
      break;
    case 'metro':
      paintMetroMid(ctx, p, F);
      break;
    case 'junkyard':
      paintJunkMid(ctx, F);
      break;
    case 'factory':
      paintFactoryMid(ctx, p, F);
      break;
    case 'obra':
      paintObraMid(ctx, F);
      break;
    case 'tower':
      paintTowerMid(ctx, p, F);
      break;
  }
}

function awning(ctx: Ctx2D, x: number, y: number, w: number, stripe: string, base = '#fafaf9') {
  const n = Math.max(4, Math.round(w / 12));
  const sw = w / n;
  poly(ctx, [x + 4, y - 10, x + w - 4, y - 10, x + w, y + 8, x, y + 8], base);
  for (let k = 0; k < n; k += 2) {
    const a = x + k * sw;
    poly(
      ctx,
      [x + 4 + (k * (w - 8)) / n, y - 10, x + 4 + ((k + 1) * (w - 8)) / n, y - 10, a + sw, y + 8, a, y + 8],
      stripe,
    );
  }
  for (let k = 0; k < n; k++) {
    ctx.beginPath();
    ctx.arc(x + k * sw + sw / 2, y + 8, sw / 2, 0, Math.PI);
    ctx.fillStyle = k % 2 ? base : stripe;
    ctx.fill();
  }
  rect(ctx, x, y + 8, w, 1, alpha('#000000', 0.25));
  rect(ctx, x + 2, y + 8 + sw / 2, w - 4, 3, alpha('#000000', 0.18));
}

function paintStreetMid(ctx: Ctx2D, p: Palette, F: number) {
  const shops: [string, string][] = [
    ['PADARIA', '#dc2626'],
    ['BAR DO ZÉ', '#16a34a'],
    ['FARMÁCIA', '#2563eb'],
    ['LANCHES', '#f59e0b'],
  ];
  for (let i = 0; i < 4; i++) {
    const x = i * 120 + 10;
    const w = 96;
    const h = 120 + hash(i + 40) * 50;
    const top = F - h;
    const wall = i % 2 ? p.mid : mix(p.mid, '#7c2d12', 0.25);
    rect(ctx, x, top, w, h, wall);
    for (let y = top + 6; y < F; y += 6) rect(ctx, x, y, w, 0.7, alpha('#000000', 0.18));
    for (let y = top + 6; y < F; y += 12)
      for (let bx = x + ((y / 6) % 2 ? 6 : 12); bx < x + w; bx += 12)
        rect(ctx, bx, y - 6, 0.7, 6, alpha('#000000', 0.12));
    rect(ctx, x + w - 5, top, 5, h, dark(wall, 0.25));
    rect(ctx, x - 3, top - 4, w + 6, 5, light(wall, 0.2));
    for (let dx = x; dx < x + w; dx += 6) rect(ctx, dx, top + 1, 3, 2, dark(wall, 0.2));
    // Upper floors.
    for (let wy = top + 14; wy < F - 78; wy += 28)
      for (let k = 0; k < 3; k++) {
        const wx = x + 10 + k * 28;
        const lit = hash(i * 31 + wy * 0.7 + k * 5) > 0.45;
        rect(ctx, wx - 2, wy - 2, 22, 20, light(wall, 0.15));
        rect(ctx, wx, wy, 18, 16, lit ? p.glow : '#0f172a');
        if (lit) {
          rect(ctx, wx, wy, 18, 16, alpha('#f97316', 0.25));
          rect(ctx, wx + 2, wy + 3, 5, 13, alpha('#7c2d12', 0.6));
        }
        rect(ctx, wx + 8.5, wy, 1, 16, light(wall, 0.15));
        rect(ctx, wx - 3, wy + 17, 24, 2.5, light(wall, 0.25));
        const extra = hash(i * 13 + wy + k * 2.3);
        if (extra > 0.75) {
          for (let f = 0; f < 3; f++)
            circle(ctx, wx + 3 + f * 6, wy + 15, 3, ['#16a34a', '#15803d', '#22c55e'][f]);
          rect(ctx, wx, wy + 15, 18, 3, '#9a3412');
        } else if (extra < 0.2) {
          rect(ctx, wx + 2, wy + 19, 14, 9, '#cbd5e1');
          for (let g = 0; g < 4; g++) rect(ctx, wx + 3, wy + 20.5 + g * 2, 12, 0.7, '#64748b');
        }
      }
    // Shop front.
    rect(ctx, x + 4, F - 62, w - 8, 12, '#111827');
    rect(ctx, x + 4, F - 62, w - 8, 1, shops[i][1]);
    glow(ctx, x + w / 2, F - 56, 30, shops[i][1], 0.35);
    label(ctx, shops[i][0], x + w / 2, F - 55.5, light(shops[i][1], 0.5), 8);
    awning(ctx, x + 2, F - 42, w - 4, shops[i][1]);
    const g = ctx.createLinearGradient(0, F - 32, 0, F);
    g.addColorStop(0, alpha(p.glow, 0.9));
    g.addColorStop(1, alpha('#f97316', 0.7));
    ctx.fillStyle = g;
    ctx.fillRect(x + 44, F - 32, 46, 28);
    for (let k = 0; k < 5; k++)
      rect(ctx, x + 47 + k * 9, F - 14 - (k % 2) * 6, 6, 10 + (k % 2) * 6, alpha('#7c2d12', 0.55));
    rect(ctx, x + 42, F - 4, 50, 4, '#52525b');
    rect(ctx, x + 66, F - 32, 1.5, 28, '#3f3f46');
    rect(ctx, x + 10, F - 34, 26, 34, '#0f172a');
    rect(ctx, x + 13, F - 31, 20, 12, alpha(p.glow, 0.35));
    circle(ctx, x + 31, F - 15, 1.3, '#facc15');
    // Graffiti tag.
    const gc = ['#f472b6', '#22d3ee', '#a3e635', '#fb923c'][i];
    ctx.beginPath();
    const gy = F - 76 + hash(i + 9) * 8;
    ctx.moveTo(x + 14, gy);
    for (let k = 1; k < 8; k++) ctx.lineTo(x + 14 + k * 7, gy + (k % 2 ? -6 : 4) + hash(i * 9 + k) * 4);
    ctx.strokeStyle = gc;
    ctx.lineWidth = 2;
    ctx.stroke();
    circle(ctx, x + 66, gy - 2, 3, gc);
  }
  // Street lamps in the alleys, with wires sagging between them.
  for (let k = 0; k < 4; k++) {
    const lx = 118 + k * 120;
    sag(ctx, lx + 1, F - 136, lx + 121, F - 136, 18, '#0f0a1e', 1);
    sag(ctx, lx + 1, F - 130, lx + 121, F - 130, 14, '#0f0a1e', 1);
  }
  for (let k = 0; k < 4; k++) {
    const lx = 118 + k * 120;
    const g = ctx.createLinearGradient(0, F - 120, 0, F);
    g.addColorStop(0, alpha(p.glow, 0.25));
    g.addColorStop(1, alpha(p.glow, 0.03));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lx + 10, F - 120);
    ctx.lineTo(lx - 14, F);
    ctx.lineTo(lx + 38, F);
    ctx.lineTo(lx + 18, F - 120);
    ctx.fill();
    rect(ctx, lx, F - 140, 3, 140, '#18181b');
    rect(ctx, lx - 2, F - 10, 7, 10, '#27272a');
    sag(ctx, lx + 1.5, F - 138, lx + 16, F - 126, -10, '#18181b', 2);
    poly(ctx, [lx + 8, F - 126, lx + 22, F - 126, lx + 19, F - 121, lx + 11, F - 121], '#27272a');
    glow(ctx, lx + 15, F - 120, 26, p.glow, 0.55);
    rect(ctx, lx + 11, F - 122, 8, 2, light(p.glow, 0.5));
    rect(ctx, lx - 6, F - 100, 15, 10, '#1d4ed8');
    rect(ctx, lx - 5, F - 99, 13, 8, alpha('#ffffff', 0.15));
  }
}

function product(ctx: Ctx2D, x: number, shelf: number, seed: number): number {
  const kind = hash(seed);
  const c = PRODUCT_COLOURS[Math.floor(hash(seed + 1) * PRODUCT_COLOURS.length)];
  if (kind < 0.3) {
    const h = 14 + hash(seed + 2) * 4;
    rect(ctx, x, shelf - h + 4, 6, h - 4, c);
    rect(ctx, x + 1.5, shelf - h, 3, 4, c);
    rect(ctx, x + 1.5, shelf - h - 1, 3, 1.5, '#f8fafc');
    rect(ctx, x, shelf - h * 0.55, 6, 4, '#f8fafc');
    rect(ctx, x + 1, shelf - h + 5, 1, h - 7, alpha('#ffffff', 0.4));
    return 7;
  }
  if (kind < 0.65) {
    const w = 9 + hash(seed + 2) * 5;
    const h = 11 + hash(seed + 3) * 7;
    rect(ctx, x, shelf - h, w, h, c);
    rect(ctx, x, shelf - h, w, 2, light(c, 0.3));
    rect(ctx, x + 2, shelf - h * 0.6, w - 4, 3, '#f8fafc');
    rect(ctx, x + w - 2, shelf - h, 2, h, dark(c, 0.25));
    return w + 1;
  }
  if (kind < 0.85) {
    for (let k = 0; k < 2; k++) {
      rect(ctx, x + k * 7, shelf - 9, 6, 9, c);
      rect(ctx, x + k * 7, shelf - 9, 6, 1.5, '#e2e8f0');
      rect(ctx, x + k * 7, shelf - 6, 6, 2, light(c, 0.4));
    }
    return 14;
  }
  poly(
    ctx,
    [x, shelf, x + 1, shelf - 12, x + 3, shelf - 15, x + 9, shelf - 15, x + 11, shelf - 12, x + 12, shelf],
    c,
  );
  rect(ctx, x + 3, shelf - 10, 6, 4, '#facc15');
  return 13;
}

function paintStoreMid(ctx: Ctx2D, F: number) {
  rect(ctx, 0, 140, TILE, 14, '#dc2626');
  rect(ctx, 0, 140, TILE, 2, '#f87171');
  rect(ctx, 0, 152, TILE, 2, '#7f1d1d');
  for (let x = 0; x < TILE; x += 160) label(ctx, 'SUPERMERCADO ★ OFERTAS', x + 80, 147.5, '#fef2f2', 8);
  const aisles = ['#0ea5e9', '#16a34a', '#f59e0b', '#a855f7'];
  for (let i = 0; i < 4; i++) {
    const x = i * 120 + 8;
    const top = F - 140;
    rect(ctx, x, top, 104, 140, '#64748b');
    for (let py = top + 6; py < F - 10; py += 6)
      for (let px = x + 8; px < x + 100; px += 6) rect(ctx, px, py, 1, 1, alpha('#0f172a', 0.25));
    rect(ctx, x, top, 5, 140, '#475569');
    rect(ctx, x + 99, top, 5, 140, '#334155');
    roundRect(ctx, x + 10, top - 18, 84, 14, 2, aisles[i]);
    rect(ctx, x + 10, top - 18, 84, 2, light(aisles[i], 0.4));
    label(ctx, ['BEBIDAS', 'MASSAS', 'DOCES', 'LIMPEZA'][i], x + 52, top - 10.5, '#ffffff', 8);
    for (let s = 0; s < 5; s++) {
      const shelf = top + 24 + s * 24;
      let px = x + 6;
      let k = 0;
      while (px < x + 86) {
        px += product(ctx, px, shelf, i * 97 + s * 13 + k * 3.1);
        k++;
      }
      rect(ctx, x + 4, shelf, 96, 4, '#cbd5e1');
      rect(ctx, x + 4, shelf + 4, 96, 1, '#334155');
      for (let tx = x + 10; tx < x + 96; tx += 22) {
        rect(ctx, tx, shelf + 0.5, 10, 3, hash(tx + s) > 0.8 ? '#fde047' : '#f8fafc');
        rect(ctx, tx + 2, shelf + 1.5, 6, 1, '#0f172a');
      }
    }
    rect(ctx, x + 4, F - 10, 96, 10, '#334155');
    // Hanging promo star.
    if (i % 2 === 0) {
      const sx = x + 104 + 8;
      line(ctx, sx, 154, sx, 176, '#475569', 1);
      const pts: number[] = [];
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const rr = k % 2 ? 9 : 14;
        pts.push(sx + Math.cos(a) * rr, 190 + Math.sin(a) * rr);
      }
      poly(ctx, pts, '#fde047');
      label(ctx, '-50%', sx, 190.5, '#b91c1c', 7);
    }
  }
}

function car(ctx: Ctx2D, x: number, floor: number, w: number, color: string) {
  oval(ctx, x + w / 2, floor - 1, w * 0.55, 3, alpha('#000000', 0.45));
  roundRect(ctx, x, floor - 20, w, 14, 4, color);
  rect(ctx, x + 2, floor - 13, w - 4, 1.5, light(color, 0.25));
  poly(
    ctx,
    [x + w * 0.18, floor - 20, x + w * 0.3, floor - 32, x + w * 0.72, floor - 32, x + w * 0.85, floor - 20],
    dark(color, 0.1),
  );
  const g = ctx.createLinearGradient(0, floor - 31, 0, floor - 21);
  g.addColorStop(0, '#bfdbfe');
  g.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.22, floor - 21);
  ctx.lineTo(x + w * 0.32, floor - 30);
  ctx.lineTo(x + w * 0.7, floor - 30);
  ctx.lineTo(x + w * 0.81, floor - 21);
  ctx.fill();
  rect(ctx, x + w * 0.5, floor - 30, 2, 9, dark(color, 0.1));
  rect(ctx, x + w - 4, floor - 18, 4, 3, '#fef08a');
  rect(ctx, x, floor - 18, 3, 3, '#ef4444');
  for (const wx of [x + w * 0.22, x + w * 0.78]) {
    circle(ctx, wx, floor - 6, 6, '#111827');
    circle(ctx, wx, floor - 6, 3, '#9ca3af');
    circle(ctx, wx, floor - 6, 1, '#4b5563');
  }
}

function paintParkingMid(ctx: Ctx2D, p: Palette, F: number) {
  for (let x = 30; x < TILE; x += 160) {
    poly(ctx, [x - 8, 40, x + 42, 40, x + 34, 54, x, 54], '#71717a');
    hgrad(ctx, x, 54, 34, F - 54, '#8a8a93');
    for (let y = 80; y < F; y += 30) rect(ctx, x, y, 34, 0.8, alpha('#000000', 0.15));
    hazard(ctx, x, F - 72, 34, 16);
    circle(ctx, x + 17, 100, 12, '#fafafa');
    circle(ctx, x + 17, 100, 10, '#1d4ed8');
    label(ctx, `P${Math.round(x / 160) + 1}`, x + 17, 100.5, '#ffffff', 11);
    rect(ctx, x + 22, F - 46, 9, 16, '#dc2626');
    rect(ctx, x + 24, F - 44, 5, 8, '#fecaca');
  }
  // Exit sign.
  for (let x = 120; x < TILE; x += 320) {
    line(ctx, x + 6, 40, x + 6, 120, '#52525b', 1);
    line(ctx, x + 40, 40, x + 40, 120, '#52525b', 1);
    glow(ctx, x + 23, 126, 34, '#22c55e', 0.4);
    roundRect(ctx, x, 120, 46, 13, 2, '#15803d');
    label(ctx, 'SAÍDA →', x + 23, 127, '#f0fdf4', 8);
  }
  const colours = ['#1d4ed8', '#be123c', '#15803d', '#e5e7eb', '#a16207', '#7c3aed'];
  for (let k = 0; k < 3; k++) car(ctx, 92 + k * 160, F - 2, 64, colours[(k * 2 + 1) % colours.length]);
  // Pipe along the ceiling with brackets.
  vgrad(ctx, 0, 36, TILE, 6, '#d4d4d8', '#52525b');
  for (let x = 0; x < TILE; x += 40) rect(ctx, x, 34, 3, 10, '#3f3f46');
  rect(ctx, 0, 30, TILE, 2, alpha(p.line, 0.8));
}

function paintFeiraMid(ctx: Ctx2D, F: number) {
  for (let i = 0; i < 3; i++) {
    const x = i * 160 + 14;
    const stripe = ['#dc2626', '#2563eb', '#16a34a'][i];
    rect(ctx, x, F - 112, 4, 112, '#44403c');
    rect(ctx, x + 128, F - 112, 4, 112, '#44403c');
    rect(ctx, x + 1, F - 112, 1, 112, alpha('#ffffff', 0.2));
    rect(ctx, x + 2, F - 108, 128, 60, alpha('#000000', 0.12));
    awning(ctx, x - 4, F - 116, 140, stripe);
    // Hanging bananas, a garlic braid and plastic bags.
    for (let k = 0; k < 4; k++) oval(ctx, x + 20 + k * 5, F - 86, 2.5, 9, '#facc15', 0.35);
    rect(ctx, x + 22, F - 98, 1, 6, '#78350f');
    for (let k = 0; k < 5; k++) circle(ctx, x + 112, F - 94 + k * 6, 3, '#f5f5f4');
    line(ctx, x + 112, F - 98, x + 112, F - 70, '#a16207', 1);
    oval(ctx, x + 66, F - 84, 5, 7, alpha('#f8fafc', 0.8));
    line(ctx, x + 66, F - 98, x + 66, F - 91, '#a8a29e', 1);
    // Price board.
    rect(ctx, x + 84, F - 96, 22, 14, '#d6b98c');
    label(ctx, i === 1 ? 'R$3' : 'R$2', x + 95, F - 88.5, '#7f1d1d', 8);
    // Table with cloth and produce mounds.
    rect(ctx, x + 6, F - 56, 120, 10, ['#fef3c7', '#e0f2fe', '#dcfce7'][i]);
    for (let k = 0; k < 120; k += 8) rect(ctx, x + 6 + k, F - 56, 4, 10, alpha(stripe, 0.18));
    rect(ctx, x + 6, F - 46, 120, 2, alpha('#000000', 0.2));
    const fruit = [
      ['#f97316', '#fb923c'],
      ['#ef4444', '#f87171'],
      ['#84cc16', '#a3e635'],
      ['#facc15', '#fde047'],
      ['#7c3aed', '#a78bfa'],
    ];
    for (let m = 0; m < 4; m++) {
      const mx = x + 22 + m * 29;
      const [c, hi] = fruit[(i + m) % fruit.length];
      for (let row = 0; row < 3; row++)
        for (let k = 0; k <= 3 - row; k++) {
          const fx = mx - (3 - row) * 3 + k * 6;
          const fy = F - 59 - row * 5;
          circle(ctx, fx, fy, 3.4, c);
          circle(ctx, fx - 1, fy - 1, 1.2, hi);
        }
    }
    if (i === 0) {
      oval(ctx, x + 112, F - 62, 9, 7, '#166534');
      for (let k = -6; k <= 6; k += 3)
        line(ctx, x + 112 + k, F - 68, x + 112 + k * 0.8, F - 56, '#4ade80', 1);
    } else if (i === 1) {
      for (let k = 0; k < 3; k++) {
        oval(ctx, x + 108 + k * 6, F - 63, 3.5, 6, '#ca8a04');
        poly(ctx, [x + 106 + k * 6, F - 68, x + 108 + k * 6, F - 75, x + 110 + k * 6, F - 68], '#16a34a');
      }
    } else {
      for (let k = 0; k < 6; k++)
        circle(ctx, x + 104 + (k % 3) * 6, F - 61 - Math.floor(k / 3) * 5, 4, '#16a34a');
      for (let k = 0; k < 3; k++) circle(ctx, x + 104 + k * 6, F - 62, 1.5, '#86efac');
    }
    // Crates under the table.
    for (let k = 0; k < 4; k++) {
      const cx = x + 10 + k * 30;
      rect(ctx, cx, F - 34, 26, 34, '#d6b98c');
      for (let s = 0; s < 3; s++) rect(ctx, cx, F - 32 + s * 11, 26, 2, '#a16207');
      rect(ctx, cx, F - 34, 2, 34, '#92400e');
      rect(ctx, cx + 24, F - 34, 2, 34, '#92400e');
      if (k % 2 === 0)
        for (let f = 0; f < 3; f++)
          circle(ctx, cx + 7 + f * 6, F - 36, 3.5, ['#ef4444', '#f97316', '#84cc16'][(f + k + i) % 3]);
    }
  }
}

function paintSewerMid(ctx: Ctx2D, p: Palette, F: number) {
  // Main pipe with flanges and rivets.
  const pipe = '#57534e';
  vgrad(ctx, 0, 62, TILE, 16, light(pipe, 0.2), dark(pipe, 0.4));
  for (let x = 0; x < TILE; x += 80) {
    vgrad(ctx, x, 59, 8, 22, light(pipe, 0.3), dark(pipe, 0.45));
    for (let r = 0; r < 3; r++) circle(ctx, x + 4, 63 + r * 7, 1, '#a8a29e');
  }
  for (let x = 0; x < TILE; x += 22) oval(ctx, x + hash(x) * 10, 79, 3, 1.5, alpha('#4ade80', 0.5));
  for (let x = 0; x < TILE; x += 160) {
    const cx = x + 80;
    // Stone arch with voussoirs and a keystone.
    ctx.beginPath();
    ctx.arc(cx, F - 30, 70, Math.PI, 0);
    ctx.lineWidth = 20;
    ctx.strokeStyle = p.mid;
    ctx.stroke();
    for (let a = Math.PI; a <= TAU + 0.01; a += Math.PI / 9)
      line(
        ctx,
        cx + Math.cos(a) * 60,
        F - 30 + Math.sin(a) * 60,
        cx + Math.cos(a) * 80,
        F - 30 + Math.sin(a) * 80,
        dark(p.mid, 0.35),
        1.5,
      );
    ctx.beginPath();
    ctx.arc(cx, F - 30, 79, Math.PI, 0);
    ctx.lineWidth = 2;
    ctx.strokeStyle = light(p.mid, 0.15);
    ctx.stroke();
    poly(ctx, [cx - 9, F - 112, cx + 9, F - 112, cx + 6, F - 90, cx - 6, F - 90], light(p.mid, 0.1));
    for (const side of [-1, 1]) {
      const px = cx + side * 70 - 10;
      rect(ctx, px, F - 30, 20, 30, p.mid);
      for (let y = F - 24; y < F; y += 8) rect(ctx, px, y, 20, 1, dark(p.mid, 0.35));
    }
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + (k / 6) * Math.PI;
      circle(
        ctx,
        cx + Math.cos(a) * 78,
        F - 30 + Math.sin(a) * 78 - 2,
        3 + hash(x + k) * 3,
        alpha('#15803d', 0.75),
      );
    }
    // Vertical pipe dropping into an outlet that drips slime.
    const vx = x + 150;
    vgrad(ctx, vx - 5, 78, 10, 60, dark(pipe, 0.1), dark(pipe, 0.3));
    hgrad(ctx, vx - 5, 78, 10, 60, pipe);
    rect(ctx, vx - 7, 134, 14, 6, '#78716c');
    vgrad(ctx, vx - 2.5, 140, 5, F - 154, alpha(p.glow, 0.85), alpha(p.glow, 0.25));
    for (let k = 0; k < 3; k++) oval(ctx, vx, 160 + k * 40, 2.5, 3.5, alpha(p.glow, 0.8));
    // Grate.
    rect(ctx, x + 26, F - 30, 28, 22, '#0c0a09');
    for (let b = 0; b < 6; b++) rect(ctx, x + 27 + b * 5, F - 30, 1.5, 22, '#57534e');
    rect(ctx, x + 25, F - 32, 30, 3, '#78716c');
    // Ladder.
    rect(ctx, x + 116, 82, 2, F - 96, '#78716c');
    rect(ctx, x + 128, 82, 2, F - 96, '#78716c');
    for (let y = 92; y < F - 14; y += 10) rect(ctx, x + 116, y, 14, 1.5, '#a8a29e');
  }
  // Glowing slime channel with ripples.
  vgrad(ctx, 0, F - 14, TILE, 10, alpha(p.glow, 0.7), alpha('#14532d', 0.9));
  for (let x = 0; x < TILE; x += 18)
    oval(ctx, x + hash(x + 3) * 10, F - 10 + hash(x) * 4, 5, 0.8, alpha('#bbf7d0', 0.6));
  glow(ctx, 120, F - 10, 50, p.glow, 0.15);
  glow(ctx, 360, F - 10, 50, p.glow, 0.15);
}

function paintCaveMid(ctx: Ctx2D, p: Palette, F: number) {
  const rock = p.mid;
  const rim = alpha(p.line, 0.35);
  const r = rng(50);
  // Columns where a stalactite met a stalagmite.
  for (const cx of [100, 340]) {
    const pts: number[] = [];
    for (let y = 0; y <= F; y += 10)
      pts.push(cx - 16 - Math.sin(y * 0.05) * 5 - (y < 40 || y > F - 50 ? 12 : 0), y);
    for (let y = F; y >= 0; y -= 10)
      pts.push(cx + 16 + Math.sin(y * 0.07 + 1) * 5 + (y < 40 || y > F - 50 ? 12 : 0), y);
    poly(ctx, pts, rock);
    for (let y = 20; y < F; y += 14 + (y % 5))
      line(ctx, cx - 18, y, cx + 18, y + 3, alpha('#000000', 0.25), 1);
    line(ctx, cx - 12, 0, cx - 14, F, rim, 1.5);
  }
  for (let i = 0; i < 7; i++) {
    const x = i * 70 + r() * 30;
    stalactite(ctx, x, 0, 18 + r() * 18, 50 + r() * 70, rock, rim);
  }
  // Crystal clusters.
  for (let i = 0; i < 5; i++) {
    const x = 30 + i * 96 + r() * 30;
    const c = [p.glow, '#a78bfa', '#67e8f9', '#f0abfc', p.glow][i];
    glow(ctx, x, F - 12, 40, c, 0.35);
    const n = 3 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++)
      crystal(ctx, x + (k - n / 2) * 6, F, 14 + r() * 16, (k - n / 2) * 0.3 + (r() - 0.5) * 0.2, c);
  }
  // Floor stalagmites and glowing mushrooms.
  for (let i = 0; i < 8; i++)
    stalagmite(ctx, i * 60 + 50 + r() * 20, F, 12 + r() * 10, 20 + r() * 26, rock, rim);
  for (let i = 0; i < 6; i++) {
    const x = r() * TILE;
    glow(ctx, x, F - 6, 12, '#a3e635', 0.4);
    rect(ctx, x - 0.8, F - 6, 1.6, 6, '#ecfccb');
    oval(ctx, x, F - 6, 4, 2.4, '#a3e635');
  }
}

function paintWoodMid(ctx: Ctx2D, p: Palette, F: number) {
  const bark = '#1c1917';
  const leaf = p.mid;
  for (let i = 0; i < 5; i++) {
    const x = i * 96 + hash(i + 11) * 30;
    const w = 18 + hash(i + 12) * 8;
    poly(ctx, [x - 10, F, x, F - 26, x + w, F - 26, x + w + 10, F], bark);
    rect(ctx, x, 30, w, F - 50, bark);
    for (let k = 0; k < 4; k++) rect(ctx, x + 3 + k * (w / 4), 40, 1, F - 60, alpha('#57534e', 0.5));
    rect(ctx, x + w - 4, 30, 4, F - 50, alpha('#000000', 0.35));
    oval(ctx, x + w / 2, F - 90 - hash(i) * 60, 3, 5, '#0c0a09');
    line(ctx, x + w / 2, 110, x + w + 28, 80, bark, 5);
    // Canopy clusters.
    const r = rng(60 + i);
    for (let k = 0; k < 9; k++)
      circle(ctx, x + w / 2 + (r() - 0.5) * 90, 30 + (r() - 0.5) * 50, 20 + r() * 16, dark(leaf, 0.2));
    for (let k = 0; k < 7; k++)
      circle(ctx, x + w / 2 + (r() - 0.5) * 80, 22 + (r() - 0.5) * 40, 16 + r() * 12, leaf);
    for (let k = 0; k < 6; k++)
      circle(ctx, x + w / 2 + (r() - 0.6) * 70, 12 + (r() - 0.5) * 30, 7 + r() * 6, light(leaf, 0.12));
    // Vines.
    for (let k = 0; k < 2; k++) {
      const vx = x + w / 2 + (k ? 30 : -34);
      const len = 60 + r() * 80;
      ctx.beginPath();
      ctx.moveTo(vx, 40);
      ctx.bezierCurveTo(vx + 8, 40 + len * 0.3, vx - 8, 40 + len * 0.6, vx + 2, 40 + len);
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (let l = 10; l < len; l += 12)
        oval(
          ctx,
          vx + Math.sin(l * 0.1) * 5 + (l % 24 ? 3 : -3),
          40 + l,
          3,
          1.6,
          '#15803d',
          l % 24 ? 0.6 : -0.6,
        );
    }
  }
  // Ferns and mushrooms at the base.
  const r = rng(70);
  for (let i = 0; i < 9; i++) {
    const fx = r() * TILE;
    for (let k = -3; k <= 3; k++) {
      const a = -Math.PI / 2 + k * 0.35;
      const len = 18 + r() * 10;
      const ex = fx + Math.cos(a) * len;
      const ey = F + Math.sin(a) * len;
      ctx.beginPath();
      ctx.moveTo(fx, F);
      ctx.quadraticCurveTo(fx + Math.cos(a) * len * 0.6, F + Math.sin(a) * len * 0.9, ex + k * 3, ey + 6);
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }
  for (let i = 0; i < 5; i++) {
    const mx = r() * TILE;
    rect(ctx, mx - 1, F - 6, 2, 6, '#f5f5f4');
    oval(ctx, mx, F - 6, 5, 3, '#dc2626');
    circle(ctx, mx - 2, F - 7, 0.8, '#ffffff');
    circle(ctx, mx + 2, F - 7.5, 0.8, '#ffffff');
  }
  // Fireflies.
  for (let i = 0; i < 26; i++) {
    const fx = r() * TILE;
    const fy = 90 + r() * (F - 110);
    glow(ctx, fx, fy, 6, p.glow, 0.6);
    rect(ctx, fx - 0.5, fy - 0.5, 1.2, 1.2, '#f7fee7');
  }
}

function paintMetroMid(ctx: Ctx2D, p: Palette, F: number) {
  for (let x = 0; x < TILE; x += 80) {
    const on = hash(x + 5) > 0.25;
    rect(ctx, x + 18, 38, 44, 3, '#475569');
    rect(ctx, x + 20, 41, 40, 3, on ? p.glow : '#64748b');
    if (on) glow(ctx, x + 40, 46, 30, p.glow, 0.25);
  }
  for (let x = 60; x < TILE; x += 240) {
    // Tiled column.
    rect(ctx, x, F - 160, 22, 160, '#cbd5e1');
    for (let y = F - 160; y < F; y += 8) rect(ctx, x, y, 22, 0.8, '#94a3b8');
    rect(ctx, x + 11, F - 160, 0.8, 160, '#94a3b8');
    rect(ctx, x + 17, F - 160, 5, 160, alpha('#000000', 0.2));
    rect(ctx, x, F - 80, 22, 6, '#15803d');
    rect(ctx, x - 5, F - 166, 32, 8, '#334155');
    // Hanging station sign.
    line(ctx, x + 48, 44, x + 48, 70, '#475569', 1);
    line(ctx, x + 112, 44, x + 112, 70, '#475569', 1);
    roundRect(ctx, x + 40, 70, 80, 20, 2, '#1e3a8a');
    rect(ctx, x + 44, 76, 10, 8, '#fbbf24');
    label(ctx, 'M', x + 49, 80.5, '#1e3a8a', 7);
    label(ctx, 'ESTAÇÃO SÉ', x + 88, 80.5, '#e2e8f0', 8);
    // Bench, ad board, bin, vending machine.
    const bx = x + 50;
    rect(ctx, bx, F - 22, 60, 4, '#a16207');
    rect(ctx, bx, F - 32, 60, 3, '#a16207');
    rect(ctx, bx + 4, F - 18, 3, 18, '#334155');
    rect(ctx, bx + 53, F - 18, 3, 18, '#334155');
    const ax = x + 130;
    rect(ctx, ax, F - 110, 50, 70, '#111827');
    const g = ctx.createLinearGradient(0, F - 106, 0, F - 44);
    g.addColorStop(0, '#f472b6');
    g.addColorStop(1, '#7c3aed');
    ctx.fillStyle = g;
    ctx.fillRect(ax + 3, F - 107, 44, 64);
    circle(ctx, ax + 25, F - 86, 12, '#fde047');
    label(ctx, 'GUARANÁ', ax + 25, F - 56, '#ffffff', 7);
    rect(ctx, ax + 6, F - 40, 3, 40, '#111827');
    rect(ctx, ax + 41, F - 40, 3, 40, '#111827');
    rect(ctx, x + 190, F - 22, 14, 22, '#15803d');
    rect(ctx, x + 189, F - 24, 16, 3, '#166534');
    rect(ctx, x + 205, F - 64, 26, 64, '#b91c1c');
    rect(ctx, x + 208, F - 60, 14, 40, alpha('#fef9c3', 0.8));
    for (let k = 0; k < 4; k++) rect(ctx, x + 210, F - 57 + k * 10, 10, 6, PRODUCT_COLOURS[k]);
    rect(ctx, x + 224, F - 56, 4, 10, '#111827');
    glow(ctx, x + 215, F - 40, 22, '#fef9c3', 0.25);
  }
  for (let x = 0; x < TILE; x += 20) rect(ctx, x, F - 6, 14, 3, '#facc15');
}

function paintJunkMid(ctx: Ctx2D, F: number) {
  // Chain-link fence with barbed wire.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, F - 96, TILE, 96);
  ctx.clip();
  ctx.strokeStyle = alpha('#a8a29e', 0.45);
  ctx.lineWidth = 0.7;
  for (let x = -96; x < TILE + 96; x += 8) {
    if (x > 250 && x < 300) continue;
    ctx.beginPath();
    ctx.moveTo(x, F - 92);
    ctx.lineTo(x + 92, F);
    ctx.moveTo(x + 92, F - 92);
    ctx.lineTo(x, F);
    ctx.stroke();
  }
  ctx.restore();
  for (let x = 0; x < TILE; x += 80) {
    rect(ctx, x, F - 100, 3, 100, '#78716c');
    rect(ctx, x - 1, F - 100, 5, 2, '#57534e');
  }
  rect(ctx, 0, F - 94, TILE, 2, '#78716c');
  for (let x = 0; x < TILE; x += 6) {
    ctx.beginPath();
    ctx.arc(x + 3, F - 100, 3, 0, TAU);
    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  // Wrecked cars.
  for (let k = 0; k < 2; k++) {
    const x = 30 + k * 240;
    const body = ['#b91c1c', '#1d4ed8'][k];
    const rust = '#92400e';
    oval(ctx, x + 40, F - 1, 46, 3, alpha('#000000', 0.5));
    roundRect(ctx, x, F - 24, 82, 16, 4, body);
    poly(ctx, [x + 14, F - 24, x + 24, F - 38, x + 60, F - 38, x + 70, F - 24], dark(body, 0.15));
    rect(ctx, x + 26, F - 36, 15, 11, '#1c1917');
    rect(ctx, x + 44, F - 36, 14, 11, '#1c1917');
    line(ctx, x + 28, F - 34, x + 38, F - 27, '#a8a29e', 0.7);
    line(ctx, x + 34, F - 35, x + 31, F - 26, '#a8a29e', 0.7);
    for (let s = 0; s < 6; s++)
      circle(
        ctx,
        x + 8 + hash(k * 10 + s) * 66,
        F - 20 + hash(k * 10 + s + 5) * 12,
        2 + hash(s) * 3,
        alpha(rust, 0.85),
      );
    circle(ctx, x + 18, F - 8, 7, '#1c1917');
    circle(ctx, x + 18, F - 8, 3, '#57534e');
    rect(ctx, x + 56, F - 10, 14, 10, '#78716c');
    rect(ctx, x + 56, F - 10, 14, 2, '#a8a29e');
    poly(ctx, [x + 80, F - 22, x + 90, F - 28, x + 88, F - 20], '#a8a29e');
  }
  // Tyre stacks.
  for (const tx of [150, 400]) {
    for (let k = 0; k < 4; k++) {
      const ty = F - 5 - k * 9;
      oval(ctx, tx, ty, 16, 6, '#1c1917');
      oval(ctx, tx, ty - 1, 16, 5, '#292524');
      oval(ctx, tx, ty - 2, 7, 2.5, '#0c0a09');
      for (let t = -12; t <= 12; t += 4) rect(ctx, tx + t, ty + 2, 1, 2, '#44403c');
    }
  }
  // Oil drums and a fridge.
  for (const [dx, c, tipped] of [
    [198, '#1d4ed8', false],
    [218, '#b45309', false],
    [350, '#15803d', true],
  ] as const) {
    if (tipped) {
      roundRect(ctx, dx, F - 16, 26, 16, 2, c);
      for (let k = 6; k < 26; k += 8) rect(ctx, dx + k, F - 16, 1.5, 16, dark(c, 0.3));
      oval(ctx, dx + 26, F - 8, 3, 8, dark(c, 0.4));
      oval(ctx, dx + 34, F - 1, 10, 2, alpha('#0c0a09', 0.8));
    } else {
      hgrad(ctx, dx, F - 26, 18, 26, c);
      for (let k = 6; k < 26; k += 9) rect(ctx, dx, F - 26 + k, 18, 1.5, dark(c, 0.3));
      oval(ctx, dx + 9, F - 26, 9, 2.5, dark(c, 0.2));
    }
  }
  ctx.save();
  ctx.translate(126, F);
  ctx.rotate(-0.2);
  roundRect(ctx, -10, -40, 20, 40, 3, '#e7e5e4');
  rect(ctx, -10, -26, 20, 1.5, '#a8a29e');
  rect(ctx, 6, -36, 1.5, 8, '#78716c');
  circle(ctx, -3, -12, 3, alpha('#92400e', 0.8));
  ctx.restore();
}

function paintFactoryMid(ctx: Ctx2D, p: Palette, F: number) {
  // Catwalk with railing and hazard band.
  rect(ctx, 0, 100, TILE, 6, '#64748b');
  hazard(ctx, 0, 106, TILE, 6);
  rect(ctx, 0, 78, TILE, 2, '#94a3b8');
  rect(ctx, 0, 89, TILE, 1.5, '#94a3b8');
  for (let x = 0; x < TILE; x += 24) rect(ctx, x, 78, 2, 22, '#94a3b8');
  for (let x = 0; x < TILE; x += 160) {
    rect(ctx, x + 2, 112, 10, F - 112, '#475569');
    rect(ctx, x, 112, 14, 3, '#334155');
    for (let y = 130; y < F - 10; y += 30) circle(ctx, x + 7, y, 2.5, '#1e293b');
  }
  for (let i = 0; i < 3; i++) {
    const x = i * 160 + 30;
    // Boiler.
    const bc = '#64748b';
    hgrad(ctx, x, F - 140, 70, 140, bc);
    oval(ctx, x + 35, F - 140, 35, 8, light(bc, 0.15));
    for (let y = F - 120; y < F; y += 28) {
      rect(ctx, x, y, 70, 3, dark(bc, 0.25));
      for (let rx = x + 4; rx < x + 70; rx += 8) circle(ctx, rx, y + 1.5, 0.9, light(bc, 0.35));
    }
    // Furnace hatch with glowing fire.
    roundRect(ctx, x + 18, F - 60, 34, 26, 4, '#1e293b');
    const g = ctx.createRadialGradient(x + 35, F - 44, 2, x + 35, F - 44, 18);
    g.addColorStop(0, '#fde68a');
    g.addColorStop(0.5, '#f97316');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.fillRect(x + 21, F - 57, 28, 20);
    for (let b = 0; b < 5; b++) rect(ctx, x + 22 + b * 6, F - 57, 1.5, 20, '#1e293b');
    glow(ctx, x + 35, F - 46, 40, '#f97316', 0.3);
    // Gauge and valve.
    circle(ctx, x + 56, F - 104, 8, '#334155');
    circle(ctx, x + 56, F - 104, 6.5, '#f8fafc');
    line(ctx, x + 56, F - 104, x + 60, F - 108, '#dc2626', 1);
    rect(ctx, x + 52.5, F - 99, 1, 2, '#0f172a');
    ctx.beginPath();
    ctx.arc(x + 14, F - 104, 7, 0, TAU);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.stroke();
    line(ctx, x + 7, F - 104, x + 21, F - 104, '#dc2626', 1.5);
    line(ctx, x + 14, F - 111, x + 14, F - 97, '#dc2626', 1.5);
    // Pipe up to the catwalk, with a steam puff.
    hgrad(ctx, x + 40, 112, 10, F - 252, '#94a3b8');
    rect(ctx, x + 38, 140, 14, 4, '#475569');
    for (let k = 0; k < 4; k++)
      circle(ctx, x + 76 + k * 4, F - 150 - k * 8, 5 + k * 2, alpha('#e2e8f0', 0.25 - k * 0.05));
    // Beacon.
    rect(ctx, x + 30, F - 152, 10, 4, '#334155');
    oval(ctx, x + 35, F - 154, 4, 4, '#f97316');
    glow(ctx, x + 35, F - 154, 14, '#f97316', 0.6);
  }
  // Conveyor with crates.
  rect(ctx, 0, F - 16, TILE, 5, '#1e293b');
  for (let x = 4; x < TILE; x += 16) circle(ctx, x, F - 8, 3, '#475569');
  for (let x = 110; x < TILE; x += 160) {
    rect(ctx, x, F - 30, 18, 14, '#a16207');
    line(ctx, x, F - 30, x + 18, F - 16, '#78350f', 1);
    line(ctx, x + 18, F - 30, x, F - 16, '#78350f', 1);
    rect(ctx, x + 22, F - 26, 12, 10, '#a16207');
  }
  rect(ctx, 0, F - 4, TILE, 4, alpha(p.glow, 0.3));
}

function paintObraMid(ctx: Ctx2D, F: number) {
  for (let i = 0; i < 3; i++) {
    const x = i * 160 + 20;
    // Concrete pillar with rebar.
    hgrad(ctx, x, F - 160, 22, 160, '#a8a29e');
    for (let k = 0; k < 4; k++)
      line(ctx, x + 3 + k * 5, F - 160, x + 1 + k * 6, F - 178 - (k % 2) * 4, '#7c2d12', 1.2);
    for (let y = F - 150; y < F; y += 40) rect(ctx, x, y, 22, 1, alpha('#000000', 0.2));
    // Scaffolding with planks.
    for (let y = F - 150; y < F; y += 36) {
      rect(ctx, x + 30, y, 70, 3, '#d97706');
      line(ctx, x + 30, y, x + 100, y + 36, '#d97706', 1.5);
      rect(ctx, x + 28, y - 4, 74, 4, '#a16207');
      for (let pk = x + 28; pk < x + 102; pk += 12) rect(ctx, pk, y - 4, 0.8, 4, '#78350f');
    }
    rect(ctx, x + 30, F - 154, 3, 154, '#d97706');
    rect(ctx, x + 98, F - 154, 3, 154, '#d97706');
    // Tarp.
    const tarp = i % 2 ? '#2563eb' : '#ea580c';
    poly(
      ctx,
      [x + 36, F - 110, x + 92, F - 110, x + 88, F - 90, x + 86, F - 70, x + 64, F - 74, x + 40, F - 76],
      tarp,
    );
    for (let k = 0; k < 3; k++)
      line(ctx, x + 48 + k * 14, F - 108, x + 46 + k * 14, F - 76, dark(tarp, 0.25), 1);
    for (let k = 0; k < 3; k++) circle(ctx, x + 40 + k * 24, F - 108, 1.2, '#e5e7eb');
    // Hazard tape between pillar and scaffold.
    ctx.save();
    ctx.setLineDash([5, 5]);
    sag(ctx, x + 22, F - 40, x + 160, F - 40, 8, '#dc2626', 2);
    ctx.lineDashOffset = 5;
    sag(ctx, x + 22, F - 40, x + 160, F - 40, 8, '#f8fafc', 2);
    ctx.restore();
    // Brick pallet.
    rect(ctx, x + 106, F - 4, 42, 4, '#78350f');
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4 - r; k++) {
        rect(ctx, x + 108 + k * 10 + r * 5, F - 10 - r * 6, 9, 5, '#b45309');
        rect(ctx, x + 108 + k * 10 + r * 5, F - 10 - r * 6, 9, 1, '#d97706');
      }
    // Cone.
    poly(ctx, [x + 150, F, x + 155, F - 16, x + 159, F - 16, x + 164, F], '#f97316');
    rect(ctx, x + 152, F - 9, 10, 3, '#f8fafc');
    rect(ctx, x + 148, F - 2, 18, 2, '#c2410c');
  }
  // Cement mixer and a wheelbarrow.
  const mx = 248;
  rect(ctx, mx - 2, F - 18, 30, 4, '#475569');
  circle(ctx, mx + 2, F - 6, 6, '#111827');
  circle(ctx, mx + 2, F - 6, 2.5, '#9ca3af');
  ctx.save();
  ctx.translate(mx + 14, F - 32);
  ctx.rotate(-0.5);
  oval(ctx, 0, 0, 16, 12, '#f97316');
  for (let k = -10; k <= 10; k += 6) line(ctx, k, -11, k + 4, 11, '#c2410c', 2);
  oval(ctx, 15, 0, 3, 7, '#292524');
  ctx.restore();
  line(ctx, mx + 24, F - 18, mx + 34, F, '#475569', 2);
  poly(ctx, [404, F - 18, 432, F - 18, 426, F - 8, 410, F - 8], '#16a34a');
  line(ctx, 430, F - 14, 446, F - 6, '#78350f', 2);
  circle(ctx, 410, F - 5, 4, '#111827');
  oval(ctx, 418, F - 18, 12, 3, '#a8a29e');
}

function paintTowerMid(ctx: Ctx2D, p: Palette, F: number) {
  // Antenna mast with blinking lights.
  for (let x = 40; x < TILE; x += 240) {
    rect(ctx, x, F - 160, 3, 160, '#a1a1aa');
    rect(ctx, x + 10, F - 160, 3, 160, '#a1a1aa');
    for (let y = F - 160; y < F; y += 12) {
      line(ctx, x, y, x + 13, y + 12, '#71717a', 1);
      line(ctx, x + 13, y, x, y + 12, '#71717a', 1);
    }
    rect(ctx, x + 5, F - 200, 2, 40, '#a1a1aa');
    rect(ctx, x - 8, F - 140, 30, 2, '#a1a1aa');
    oval(ctx, x - 8, F - 136, 4, 8, '#e4e4e7');
    for (const y of [F - 200, F - 140, F - 90]) {
      glow(ctx, x + 6, y, 10, '#ef4444', 0.8);
      circle(ctx, x + 6, y, 1.6, '#fecaca');
    }
  }
  // Rooftop water tank.
  const wx = 110;
  for (const lx of [4, 30, 56]) rect(ctx, wx + lx, F - 30, 3, 30, '#52525b');
  line(ctx, wx + 4, F - 30, wx + 59, F - 2, '#52525b', 1);
  line(ctx, wx + 59, F - 30, wx + 4, F - 2, '#52525b', 1);
  hgrad(ctx, wx, F - 78, 64, 48, '#71717a');
  for (let y = F - 70; y < F - 30; y += 10) rect(ctx, wx, y, 64, 1.5, '#3f3f46');
  poly(ctx, [wx - 3, F - 78, wx + 32, F - 94, wx + 67, F - 78], '#52525b');
  // Neon billboard.
  const nx = 210;
  rect(ctx, nx + 6, F - 40, 3, 40, '#3f3f46');
  rect(ctx, nx + 92, F - 40, 3, 40, '#3f3f46');
  roundRect(ctx, nx, F - 92, 100, 52, 4, '#18181b');
  glow(ctx, nx + 50, F - 66, 70, p.glow, 0.25);
  ctx.strokeStyle = p.glow;
  ctx.lineWidth = 2;
  ctx.strokeRect(nx + 4, F - 88, 92, 44);
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = p.glow;
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#fdf4ff';
  ctx.fillText('TD', nx + 50, F - 70);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 8px sans-serif';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('FLIPERAMA', nx + 50, F - 52);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // AC units with fan grilles.
  for (const ax of [330, 372]) {
    rect(ctx, ax, F - 28, 36, 28, '#a1a1aa');
    rect(ctx, ax, F - 28, 36, 2, '#d4d4d8');
    circle(ctx, ax + 18, F - 14, 10, '#3f3f46');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4;
      line(ctx, ax + 18, F - 14, ax + 18 + Math.cos(a) * 9, F - 14 + Math.sin(a) * 9, '#71717a', 2);
    }
  }
  // Satellite dish and vent pipes.
  ctx.save();
  ctx.translate(440, F - 30);
  ctx.rotate(-0.5);
  oval(ctx, 0, 0, 14, 6, '#e4e4e7');
  line(ctx, 0, 0, 10, -8, '#71717a', 1);
  ctx.restore();
  rect(ctx, 438, F - 26, 3, 26, '#52525b');
  for (const vx of [190, 300]) {
    rect(ctx, vx, F - 22, 6, 22, '#52525b');
    poly(ctx, [vx - 4, F - 22, vx + 3, F - 30, vx + 10, F - 22], '#71717a');
  }
  // Railing along the roof edge.
  rect(ctx, 0, F - 18, TILE, 2, '#71717a');
  for (let x = 0; x < TILE; x += 16) rect(ctx, x, F - 18, 1.5, 18, '#71717a');
}

// --- Floor --------------------------------------------------------------------------------------------

function speckle(ctx: Ctx2D, seed: number, n: number, y0: number, h: number, colors: string[], size = 1.5) {
  const r = rng(seed);
  for (let i = 0; i < n; i++)
    rect(ctx, r() * TILE, y0 + r() * h, size, size * 0.7, colors[i % colors.length]);
}

function crack(ctx: Ctx2D, x: number, y: number, seed: number, color: string) {
  const r = rng(seed);
  ctx.beginPath();
  ctx.moveTo(x, y);
  let cx = x;
  let cy = y;
  for (let k = 0; k < 5; k++) {
    cx += 3 + r() * 6;
    cy += (r() - 0.4) * 5;
    ctx.lineTo(cx, cy);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function paintGround(ctx: Ctx2D, id: StageId, p: Palette) {
  const F = FLOOR_SCREEN;
  const H = VIEW_HEIGHT - F;
  vgrad(ctx, 0, F, TILE, H, light(p.ground, 0.06), dark(p.ground, 0.3));
  const shade = alpha('#000000', 0.25);
  const hi = alpha('#ffffff', 0.12);
  switch (id) {
    case 'street':
      rect(ctx, 0, F, TILE, 6, '#71717a');
      for (let x = 0; x < TILE; x += 40) rect(ctx, x, F, 1, 6, '#52525b');
      rect(ctx, 0, F + 6, TILE, 1.5, '#27272a');
      speckle(ctx, 1, 220, F + 8, H - 8, [shade, hi]);
      for (let x = 0; x < TILE; x += 80) rect(ctx, x + 10, F + 18, 30, 2.5, alpha(p.line, 0.85));
      crack(ctx, 70, F + 12, 2, shade);
      crack(ctx, 300, F + 24, 3, shade);
      oval(ctx, 200, F + 14, 7, 2.5, '#27272a');
      oval(ctx, 200, F + 14, 5, 1.8, '#52525b');
      oval(ctx, 400, F + 22, 22, 3, alpha('#1e1b4b', 0.6));
      oval(ctx, 404, F + 21.5, 9, 1, alpha(p.glow, 0.5));
      break;
    case 'store':
      for (let x = 0; x < TILE; x += 40)
        for (let k = 0; k < 2; k++)
          rect(
            ctx,
            x,
            F + 2 + k * 14,
            40,
            14,
            (x / 40 + k) % 2 ? alpha('#ffffff', 0.18) : alpha('#000000', 0.05),
          );
      for (let x = 0; x < TILE; x += 40) rect(ctx, x, F + 2, 1, H, alpha('#000000', 0.2));
      rect(ctx, 0, F + 16, TILE, 1, alpha('#000000', 0.2));
      for (let x = 20; x < TILE; x += 80)
        poly(ctx, [x, F + 4, x + 16, F + 4, x + 30, F + H, x + 14, F + H], alpha('#ffffff', 0.15));
      break;
    case 'parking':
      speckle(ctx, 4, 200, F + 2, H - 2, [shade, hi]);
      for (let x = 0; x < TILE; x += 80) rect(ctx, x + 10, F + 15, 26, 3, p.line);
      for (let x = 30; x < TILE; x += 160) {
        oval(ctx, x + 60, F + 10, 16, 3, alpha('#0c0a09', 0.4));
        oval(ctx, x + 64, F + 9.5, 6, 1, alpha('#a78bfa', 0.25));
      }
      poly(
        ctx,
        [240, F + 24, 256, F + 24, 256, F + 21, 264, F + 26, 256, F + 31, 256, F + 28, 240, F + 28],
        alpha('#f8fafc', 0.5),
      );
      break;
    case 'feira':
      for (let y = F + 3; y < VIEW_HEIGHT; y += 7)
        for (let x = (y / 7) % 2 ? 0 : 5; x < TILE; x += 10) {
          const v = hash(x * 1.3 + y * 2.1);
          roundRect(ctx, x + 0.5, y, 9, 6, 2.5, mix('#8a8380', '#57534e', v * 0.6));
          rect(ctx, x + 2, y + 0.5, 5, 1, alpha('#ffffff', 0.15));
        }
      for (const [x, c] of [
        [60, '#ef4444'],
        [190, '#facc15'],
        [330, '#f97316'],
      ] as const)
        circle(ctx, x, F + 12, 2.5, c);
      oval(ctx, 260, F + 20, 4, 1.5, '#16a34a', 0.4);
      break;
    case 'sewer':
      for (let x = 0; x < TILE; x += 30) {
        rect(ctx, x, F + 2, 29, 12, mix(p.ground, '#57534e', hash(x) * 0.4));
        rect(ctx, x, F + 2, 29, 1, hi);
      }
      rect(ctx, 0, F, TILE, 3, alpha(p.glow, 0.6));
      for (let x = 0; x < TILE; x += 20)
        circle(ctx, x + hash(x) * 10, F + 2, 2 + hash(x + 1) * 2, alpha('#15803d', 0.8));
      oval(ctx, 140, F + 22, 24, 3, alpha(p.glow, 0.25));
      oval(ctx, 380, F + 24, 16, 2.5, alpha(p.glow, 0.25));
      speckle(ctx, 5, 120, F + 16, H - 16, [shade]);
      break;
    case 'cave': {
      speckle(ctx, 6, 160, F + 2, H - 2, [shade, hi]);
      const r = rng(7);
      for (let i = 0; i < 26; i++)
        oval(ctx, r() * TILE, F + 3 + r() * (H - 5), 2 + r() * 4, 1 + r() * 2, mix(p.ground, '#64748b', r()));
      for (const x of [80, 250, 410]) {
        crack(ctx, x, F + 10, x, alpha(p.glow, 0.8));
        glow(ctx, x + 12, F + 10, 14, p.glow, 0.25);
      }
      for (const x of [160, 340]) crystal(ctx, x, F + 8, 5, 0.3, alpha(p.glow, 0.7));
      break;
    }
    case 'wood': {
      const r = rng(8);
      speckle(ctx, 9, 120, F + 4, H - 4, [shade, alpha('#a16207', 0.4)]);
      for (let x = 0; x < TILE; x += 4) {
        const h = 3 + hash(x) * 6;
        poly(ctx, [x, F + 2, x + 1.5, F - h, x + 3, F + 2], hash(x + 1) > 0.5 ? '#3f6212' : '#4d7c0f');
      }
      for (let i = 0; i < 14; i++)
        oval(
          ctx,
          r() * TILE,
          F + 6 + r() * (H - 8),
          2.5,
          1.2,
          ['#a16207', '#b45309', '#65a30d'][i % 3],
          r() * 3,
        );
      sag(ctx, 100, F + 4, 150, F + 6, 4, '#292524', 2.5);
      sag(ctx, 330, F + 5, 370, F + 3, 3, '#292524', 2);
      break;
    }
    case 'metro':
      speckle(ctx, 10, 260, F + 2, H - 2, ['#57534e', '#78716c', '#1c1917'], 1.8);
      for (let x = 0; x < TILE; x += 24) {
        rect(ctx, x, F + 6, 10, 26, '#44403c');
        rect(ctx, x, F + 6, 10, 1.5, '#57534e');
      }
      vgrad(ctx, 0, F + 9, TILE, 4, '#d6d3d1', '#57534e');
      vgrad(ctx, 0, F + 25, TILE, 4, '#d6d3d1', '#57534e');
      for (let x = 0; x < TILE; x += 24) {
        circle(ctx, x + 2, F + 11, 0.8, '#1c1917');
        circle(ctx, x + 2, F + 27, 0.8, '#1c1917');
      }
      for (let x = 0; x < TILE; x += 40)
        rect(ctx, x + hash(x) * 30, F + 15 + hash(x + 1) * 8, 6, 2, alpha(p.line, 0.6));
      break;
    case 'junkyard': {
      speckle(ctx, 11, 160, F + 2, H - 2, [shade, alpha('#a16207', 0.4)]);
      for (let x = 0; x < TILE; x += 10) {
        rect(ctx, x, F + 14, 6, 2, alpha('#000000', 0.15));
        rect(ctx, x + 3, F + 22, 6, 2, alpha('#000000', 0.15));
      }
      const r = rng(12);
      for (let i = 0; i < 12; i++) {
        const x = r() * TILE;
        const y = F + 4 + r() * (H - 8);
        if (i % 3 === 0) {
          rect(ctx, x, y, 5, 3, '#a8a29e');
          rect(ctx, x, y, 5, 1, '#d6d3d1');
        } else if (i % 3 === 1) circle(ctx, x, y, 1.5, '#78716c');
        else line(ctx, x, y, x + 8, y - 2, '#92400e', 1.2);
      }
      oval(ctx, 220, F + 18, 26, 4, alpha('#0c0a09', 0.6));
      oval(ctx, 226, F + 17, 10, 1.2, alpha('#a78bfa', 0.3));
      break;
    }
    case 'factory':
      hazard(ctx, 0, F, TILE, 5);
      for (let x = 0; x < TILE; x += 48) {
        rect(ctx, x, F + 5, 1, H, alpha('#000000', 0.4));
        rect(ctx, x + 1, F + 5, 1, H, hi);
        for (const [rx, ry] of [
          [5, 9],
          [43, 9],
          [5, 26],
          [43, 26],
        ])
          circle(ctx, x + rx, F + ry, 1, alpha('#ffffff', 0.25));
        for (let k = 0; k < 6; k++)
          line(ctx, x + 10 + k * 5, F + 12, x + 13 + k * 5, F + 22, alpha('#000000', 0.25), 1);
      }
      break;
    case 'obra': {
      speckle(ctx, 13, 260, F + 2, H - 2, ['#a8a29e', '#57534e', '#d6d3d1'], 1.6);
      for (let x = 0; x < TILE; x += 14) rect(ctx, x, F + 12, 8, 2, alpha('#000000', 0.2));
      for (let x = 7; x < TILE; x += 14) rect(ctx, x, F + 20, 8, 2, alpha('#000000', 0.2));
      rect(ctx, 120, F + 4, 60, 5, '#a16207');
      rect(ctx, 120, F + 4, 60, 1, '#d97706');
      oval(ctx, 340, F + 20, 22, 3.5, alpha('#1e1b4b', 0.45));
      oval(ctx, 344, F + 19.5, 8, 1, alpha(p.glow, 0.4));
      break;
    }
    case 'tower':
      for (let x = 0; x < TILE; x += 32) {
        rect(ctx, x, F + 2, 1, H, alpha('#000000', 0.4));
        rect(ctx, x + 1, F + 2, 1, H, hi);
      }
      rect(ctx, 0, F + 15, TILE, 1, alpha('#000000', 0.35));
      speckle(ctx, 14, 180, F + 2, H - 2, [shade, hi]);
      for (let x = 60; x < TILE; x += 160) {
        rect(ctx, x, F + 6, 18, 8, '#3f3f46');
        for (let k = 0; k < 4; k++) rect(ctx, x + 2, F + 7.5 + k * 1.8, 14, 0.8, '#18181b');
      }
      break;
  }
  rect(ctx, 0, F, TILE, 1.5, p.line);
}

export const BACKDROP_LAYERS = ['sky', 'far', 'mid', 'ground'] as const;
export type BackdropLayer = (typeof BACKDROP_LAYERS)[number];

/** Paints a procedural layer into a context already scaled to logical pixels (also used by the templates). */
export function paintProceduralLayer(ctx: Ctx2D, id: StageId, layer: BackdropLayer) {
  const p = PALETTES[id];
  if (layer === 'sky') paintSky(ctx, id, p);
  else if (layer === 'far') tiled(ctx, () => paintFar(ctx, id, p));
  else if (layer === 'mid') tiled(ctx, () => paintMid(ctx, id, p));
  else tiled(ctx, () => paintGround(ctx, id, p));
}
