/**
 * The seven parks' parallax backdrops. Each theme paints a fixed sky plus far (×0.08), mid (×0.25) and near
 * (×0.55) layers once into offscreen canvases; per frame only the cached tiles are blitted, plus a few live
 * touches (the turning Ferris wheel, drifting snow, neon searchlights, blinking bulbs, jungle sunbeams and
 * pollen, canyon dust, foundry smoke and embers).
 */
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { THEMES, type ThemeSpec } from '../engine/themes';
import type { ThemeId } from '../engine/types';
import {
  alpha,
  type Ctx2D,
  circle,
  dark,
  glow,
  light,
  line,
  mix,
  offscreen,
  oval,
  poly,
  rect,
  rng,
  roundRect,
  sag,
  TAU,
  text,
  vgrad,
} from './draw';

/** Logical width each scrolling layer repeats every. */
export const TILE = 960;
/** Extra rows above and below the 360 px view so vertical camera drift never shows an edge. */
const PAD = 40;
const LAYER_H = VIEW_HEIGHT + PAD * 2;
const RES = 2;

const LAYERS = ['far', 'mid', 'near'] as const;
type Layer = (typeof LAYERS)[number];
const PARALLAX: Record<Layer, number> = { far: 0.08, mid: 0.25, near: 0.55 };
/** How much of the camera's vertical drift each layer follows. */
const PARALLAX_Y: Record<Layer, number> = { far: 0.1, mid: 0.25, near: 0.5 };

type Backdrop = { sky: HTMLCanvasElement | null; layers: Record<Layer, HTMLCanvasElement | null> };

const cache = new Map<string, Backdrop>();

/** Paints `fn` at x and x ± TILE so shapes crossing the tile edge wrap seamlessly. */
function tiled(ctx: Ctx2D, fn: () => void) {
  for (const dx of [-TILE, 0, TILE]) {
    ctx.save();
    ctx.translate(dx, 0);
    fn();
    ctx.restore();
  }
}

/** Periodic ridge height: sines whose periods divide the tile plus seeded jaggies. */
function ridgeY(x: number, base: number, height: number, seed: number, jag: number): number {
  const u = (x / TILE) * TAU;
  const r = rng(Math.round(((x % TILE) + TILE) % TILE) + seed * 1000)();
  return (
    base -
    height -
    height * 0.35 * Math.sin(u * 3 + seed) -
    height * 0.2 * Math.sin(u * 7 + seed * 2) -
    r * jag
  );
}

/** A 0–1 hash for a column, for grass and fern heights. */
function hashY(x: number): number {
  return rng(Math.round(x) + 5)();
}

function ridge(ctx: Ctx2D, base: number, height: number, seed: number, jag: number, fill: string, step = 8) {
  const pts: number[] = [];
  for (let x = 0; x <= TILE; x += step) pts.push(x, ridgeY(x, base, height, seed, jag));
  pts.push(TILE, VIEW_HEIGHT + PAD, 0, VIEW_HEIGHT + PAD);
  poly(ctx, pts, fill);
}

function stars(ctx: Ctx2D, seed: number, count: number, maxY: number, a: number) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * VIEW_WIDTH;
    const y = r() * maxY;
    const s = r();
    const fade = 1 - (y / maxY) * 0.8;
    const big = s > 0.9;
    rect(ctx, x, y, big ? 1.6 : 1, big ? 1.6 : 1, alpha('#ffffff', a * fade * (0.35 + s * 0.65)));
    if (s > 0.975) {
      glow(ctx, x + 0.8, y + 0.8, 5, '#ffffff', 0.35 * fade);
      line(ctx, x - 3, y + 0.8, x + 4.6, y + 0.8, alpha('#ffffff', 0.4 * fade), 0.5);
      line(ctx, x + 0.8, y - 3, x + 0.8, y + 4.6, alpha('#ffffff', 0.4 * fade), 0.5);
    }
  }
}

function puffyCloud(ctx: Ctx2D, x: number, y: number, s: number, seed: number, shade = '#bae6fd') {
  const r = rng(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const px = (r() - 0.5) * 70 * s;
    puffs.push([px, -r() * 10 * s - (1 - Math.abs(px) / (35 * s)) * 10 * s, (9 + r() * 10) * s]);
  }
  for (const [px, py, pr] of puffs) circle(ctx, x + px, y + py + 3, pr, shade);
  for (const [px, py, pr] of puffs) circle(ctx, x + px, y + py, pr, '#ffffff');
  for (const [px, py, pr] of puffs) circle(ctx, x + px - pr * 0.25, y + py - pr * 0.3, pr * 0.5, '#ffffffaa');
}

function pine(ctx: Ctx2D, x: number, base: number, h: number, w: number, color: string, snow?: string) {
  for (let i = 0; i < 3; i++) {
    const top = base - h + (i * h) / 3.4;
    const bw = (w * (i + 1.4)) / 3.4;
    poly(ctx, [x, top, x + bw, top + h / 2.4, x - bw, top + h / 2.4], color);
    if (snow) poly(ctx, [x, top, x + bw * 0.45, top + h / 6, x - bw * 0.45, top + h / 6], snow);
  }
  rect(ctx, x - w * 0.08, base - h * 0.08, w * 0.16, h * 0.1, dark(color, 0.4));
}

/** A string of round bulbs hanging between two posts. */
function bulbString(
  ctx: Ctx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  drop: number,
  colors: readonly string[],
) {
  sag(ctx, x1, y1, x2, y2, drop, '#00000088', 0.8);
  const n = Math.max(3, Math.round((x2 - x1) / 9));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + drop) + t * t * y2;
    const c = colors[i % colors.length];
    glow(ctx, x, y + 1.5, 4, c, 0.5);
    circle(ctx, x, y + 1.5, 1.3, c);
  }
}

/** Pennant flags along a sagging cord. */
function pennants(
  ctx: Ctx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  drop: number,
  colors: readonly string[],
) {
  sag(ctx, x1, y1, x2, y2, drop, '#334155', 0.7);
  const n = Math.max(3, Math.round((x2 - x1) / 8));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x1 + (x2 - x1) * t;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + drop) + t * t * y2;
    poly(ctx, [x - 3, y, x + 3, y, x, y + 6], colors[i % colors.length]);
  }
}

/** A striped circus tent: drum, conical roof, flag. */
function tent(ctx: Ctx2D, x: number, base: number, w: number, h: number, a: string, b: string) {
  const roofH = h * 0.55;
  const wall = base - (h - roofH);
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const x0 = x - w / 2 + (i * w) / stripes;
    rect(ctx, x0, wall, w / stripes + 0.5, h - roofH, i % 2 ? a : b);
    poly(
      ctx,
      [x, base - h, x - w / 2 + (i * w) / stripes, wall, x - w / 2 + ((i + 1) * w) / stripes, wall],
      i % 2 ? b : a,
    );
  }
  for (let i = 0; i < 8; i++) circle(ctx, x - w / 2 + ((i + 0.5) * w) / 8, wall, w / 16, i % 2 ? a : b);
  poly(
    ctx,
    [x - w * 0.12, base, x + w * 0.12, base, x + w * 0.08, wall + 6, x - w * 0.08, wall + 6],
    '#1c1917',
  );
  line(ctx, x, base - h, x, base - h - 10, '#57534e', 1);
  poly(ctx, [x, base - h - 10, x + 8, base - h - 8, x, base - h - 6], a);
}

function building(
  ctx: Ctx2D,
  x: number,
  base: number,
  w: number,
  h: number,
  body: string,
  windows: readonly string[],
  seed: number,
  lit = 0.55,
) {
  rect(ctx, x, base - h, w, h, body);
  rect(ctx, x + w - 3, base - h, 3, h, dark(body, 0.3));
  const r = rng(seed);
  for (let wy = base - h + 6; wy < base - 6; wy += 7)
    for (let wx = x + 3; wx < x + w - 5; wx += 6)
      if (r() < lit) {
        const c = windows[Math.floor(r() * windows.length)];
        rect(ctx, wx, wy, 3, 3.5, alpha(c, 0.55 + r() * 0.45));
      }
}

/** A broad rainforest tree: a dark trunk under clustered canopy puffs. */
function jungleTree(ctx: Ctx2D, x: number, base: number, h: number, leaf: string, seed: number) {
  const r = rng(seed);
  poly(ctx, [x - 4, base, x - 2, base - h * 0.7, x + 2, base - h * 0.7, x + 4, base], dark(leaf, 0.55));
  const top = base - h;
  for (let i = 0; i < 7; i++) {
    const px = x + (r() - 0.5) * h * 0.7;
    const py = top + r() * h * 0.28;
    const pr = h * (0.13 + r() * 0.1);
    circle(ctx, px, py + 2, pr, dark(leaf, 0.25));
    circle(ctx, px, py, pr, leaf);
    circle(ctx, px - pr * 0.3, py - pr * 0.35, pr * 0.45, light(leaf, 0.12));
  }
}

/** A drooping vine hanging from `y` with little leaves. */
function vine(ctx: Ctx2D, x: number, y: number, len: number, color: string, seed: number) {
  const r = rng(seed);
  const sway = (r() - 0.5) * 18;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway, y + len * 0.6, x + sway * 0.4, y + len);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let t = 0.15; t < 1; t += 0.12) {
    const vx = x + sway * 2 * t * (1 - t) + sway * 0.4 * t * t;
    const vy = y + len * t;
    oval(ctx, vx + (t * 10 > 5 ? 2.5 : -2.5), vy, 3, 1.5, light(color, 0.1), t * 10 > 5 ? 0.5 : -0.5);
  }
}

/** A stepped temple ruin with a dark doorway; `cracked` knocks a chunk off the top. */
function temple(ctx: Ctx2D, x: number, base: number, w: number, h: number, stone: string, cracked: boolean) {
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const sw = w * (1 - i * 0.16);
    const sy = base - ((i + 1) * h) / steps;
    rect(ctx, x - sw / 2, sy, sw, h / steps + 0.5, i % 2 ? stone : dark(stone, 0.08));
    rect(ctx, x - sw / 2, sy, sw, 1.2, light(stone, 0.18));
    rect(ctx, x + sw / 2 - 3, sy, 3, h / steps, dark(stone, 0.25));
  }
  const top = base - h;
  rect(ctx, x - w * 0.12, top - h * 0.18, w * 0.24, h * 0.18, stone);
  roundRect(ctx, x - w * 0.05, top - h * 0.14, w * 0.1, h * 0.14, 2, dark(stone, 0.6));
  if (cracked)
    poly(
      ctx,
      [x + w * 0.06, top - h * 0.18, x + w * 0.13, top - h * 0.18, x + w * 0.13, top - h * 0.05],
      dark(stone, 0.7),
    );
  roundRect(ctx, x - w * 0.07, base - h * 0.28, w * 0.14, h * 0.28, 3, dark(stone, 0.6));
}

/** A flat-topped mesa with banded strata. */
function mesa(ctx: Ctx2D, x: number, base: number, w: number, h: number, rock: string, seed: number) {
  const r = rng(seed);
  const top = base - h;
  const cap = w * (0.55 + r() * 0.2);
  const pts = [
    x - w / 2,
    base,
    x - cap / 2 - 4,
    top + 6,
    x - cap / 2,
    top,
    x + cap / 2,
    top,
    x + cap / 2 + 6,
    top + 10,
    x + w / 2,
    base,
  ];
  poly(ctx, pts, rock);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.clip();
  for (let k = 0; k < 5; k++) {
    const by = top + 8 + k * (h / 5) + r() * 4;
    rect(ctx, x - w / 2, by, w, 2 + r() * 3, alpha(k % 2 ? light(rock, 0.18) : dark(rock, 0.18), 0.8));
  }
  poly(
    ctx,
    [x + cap * 0.1, top, x + cap / 2, top, x + cap / 2 + 6, top + 10, x + w / 2, base, x + w * 0.15, base],
    alpha(dark(rock, 0.3), 0.6),
  );
  ctx.restore();
}

/** A saguaro cactus with two arms. */
function saguaro(ctx: Ctx2D, x: number, base: number, h: number, color: string) {
  const w = h * 0.14;
  roundRect(ctx, x - w / 2, base - h, w, h, w / 2, color);
  roundRect(ctx, x - w * 1.9, base - h * 0.62, w * 0.8, h * 0.3, w * 0.4, color);
  rect(ctx, x - w * 1.9, base - h * 0.38, w * 1.6, w * 0.7, color);
  roundRect(ctx, x + w * 1.1, base - h * 0.78, w * 0.8, h * 0.34, w * 0.4, color);
  rect(ctx, x + w * 0.3, base - h * 0.5, w * 1.6, w * 0.7, color);
  rect(ctx, x - w * 0.15, base - h + 2, w * 0.25, h - 4, alpha(light(color, 0.3), 0.6));
}

/** A rusted iron trestle bridge silhouette (X-braced spans). */
function ironBridge(ctx: Ctx2D, x0: number, x1: number, deck: number, base: number, color: string) {
  rect(ctx, x0, deck - 3, x1 - x0, 4, color);
  for (let x = x0; x < x1; x += 24) {
    rect(ctx, x, deck, 2.5, base - deck, color);
    line(ctx, x, deck, x + 24, base, alpha(color, 0.85), 1.2);
    line(ctx, x + 24, deck, x, base, alpha(color, 0.85), 1.2);
  }
}

/** A foundry smokestack with a glowing band near the top. */
function smokestack(ctx: Ctx2D, x: number, base: number, w: number, h: number, body: string, glowC: string) {
  poly(ctx, [x - w / 2, base, x - w * 0.38, base - h, x + w * 0.38, base - h, x + w / 2, base], body);
  rect(ctx, x - w * 0.45, base - h - 3, w * 0.9, 4, dark(body, 0.3));
  for (let k = 1; k < 4; k++)
    rect(ctx, x - w * 0.44, base - h + k * (h / 4), w * 0.88, 1.2, dark(body, 0.35));
  glow(ctx, x, base - h - 2, w * 1.2, glowC, 0.35);
}

/** A glowing lava fall pouring from a ledge at (`x`, `top`) into a pool at `bottom`. */
function lavaFall(ctx: Ctx2D, x: number, top: number, bottom: number, w: number) {
  glow(ctx, x, (top + bottom) / 2, w * 3, '#f97316', 0.35);
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#fde047');
  g.addColorStop(0.4, '#f97316');
  g.addColorStop(1, '#dc2626');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.4, top);
  ctx.quadraticCurveTo(x - w * 0.55, (top + bottom) / 2, x - w * 0.5, bottom);
  ctx.lineTo(x + w * 0.5, bottom);
  ctx.quadraticCurveTo(x + w * 0.55, (top + bottom) / 2, x + w * 0.4, top);
  ctx.closePath();
  ctx.fill();
  for (let k = 0; k < 3; k++)
    line(
      ctx,
      x - w * 0.25 + k * w * 0.25,
      top + 4,
      x - w * 0.3 + k * w * 0.3,
      bottom - 4,
      alpha('#fef08a', 0.55),
      0.8,
    );
  oval(ctx, x, bottom, w * 1.6, 4, '#f97316');
  glow(ctx, x, bottom, w * 2.4, '#fde047', 0.5);
}

// --- Sky ---------------------------------------------------------------------------------------------------

function paintSky(ctx: Ctx2D, theme: ThemeSpec) {
  const [top, mid, bottom] = theme.sky;
  vgrad(ctx, 0, -PAD, VIEW_WIDTH, LAYER_H, [top, mid, bottom]);
  if (theme.stars) stars(ctx, theme.id.length * 31, theme.id === 'midway' ? 120 : 170, 200, 0.9);
  switch (theme.id) {
    case 'boardwalk': {
      glow(ctx, 390, 70, 120, '#fef9c3', 0.45);
      glow(ctx, 390, 70, 46, '#fde68a', 0.7);
      circle(ctx, 390, 70, 22, '#fef3c7');
      circle(ctx, 387, 67, 18, '#fffbeb');
      puffyCloud(ctx, 90, 60, 0.9, 3);
      puffyCloud(ctx, 250, 40, 0.6, 7);
      puffyCloud(ctx, 440, 130, 0.5, 11);
      for (let i = 0; i < 4; i++) {
        const bx = 150 + i * 9;
        const by = 100 + (i % 2) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - 3, by - 1.5);
        ctx.quadraticCurveTo(bx - 1, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 1, by - 3, bx + 3, by - 1.5);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      break;
    }
    case 'midway': {
      glow(ctx, 110, 70, 90, '#fde68a', 0.25);
      circle(ctx, 110, 70, 20, '#fef3c7');
      circle(ctx, 118, 64, 18, theme.sky[0]);
      // Bats against the dusk.
      const r = rng(5);
      for (let i = 0; i < 6; i++) {
        const bx = 200 + r() * 220;
        const by = 40 + r() * 80;
        poly(
          ctx,
          [bx, by, bx - 6, by - 3, bx - 3, by + 1, bx, by + 2, bx + 3, by + 1, bx + 6, by - 3],
          '#0f0a1e',
        );
      }
      vgrad(ctx, 0, 220, VIEW_WIDTH, 160, [alpha('#fb923c', 0), alpha('#fdba74', 0.4)]);
      break;
    }
    case 'alpine': {
      // Aurora ribbons.
      for (const [y, c, a] of [
        [70, '#22d3ee', 0.22],
        [95, '#a78bfa', 0.16],
        [55, '#4ade80', 0.14],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= VIEW_WIDTH; x += 20) ctx.lineTo(x, y + Math.sin(x / 60 + y) * 12);
        for (let x = VIEW_WIDTH; x >= 0; x -= 20) ctx.lineTo(x, y + 28 + Math.sin(x / 50 + y) * 10);
        ctx.closePath();
        ctx.fillStyle = alpha(c, a);
        ctx.fill();
      }
      circle(ctx, 380, 52, 13, '#f1f5f9');
      circle(ctx, 384, 50, 11, '#e2e8f0');
      glow(ctx, 380, 52, 60, '#e0f2fe', 0.25);
      break;
    }
    case 'neon_park': {
      glow(ctx, 240, 330, 280, '#f0abfc', 0.25);
      for (let i = 0; i < 6; i++)
        line(ctx, 0, 160 + i * 18, VIEW_WIDTH, 160 + i * 18, alpha('#f0abfc', 0.05 + i * 0.02), 1);
      circle(ctx, 80, 64, 16, '#fdf4ff');
      glow(ctx, 80, 64, 50, '#f0abfc', 0.35);
      break;
    }
    case 'jungle': {
      // A hazy sun through the canopy with god-ray shafts.
      glow(ctx, 360, 40, 170, '#fef9c3', 0.5);
      circle(ctx, 360, 40, 20, '#fefce8');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [dx, w] of [
        [-150, 26],
        [-80, 16],
        [-20, 34],
        [60, 18],
        [130, 28],
      ] as const) {
        const g = ctx.createLinearGradient(360, 40, 360 + dx * 1.8, 360);
        g.addColorStop(0, alpha('#fef9c3', 0.24));
        g.addColorStop(1, alpha('#fef9c3', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(360, 40);
        ctx.lineTo(360 + dx * 1.8 - w, 380);
        ctx.lineTo(360 + dx * 1.8 + w, 380);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Parrots crossing the haze.
      for (const [bx, by, c] of [
        [90, 80, '#ef4444'],
        [116, 92, '#2563eb'],
        [210, 60, '#facc15'],
      ] as const) {
        poly(ctx, [bx - 5, by, bx, by - 4, bx + 6, by - 1, bx, by + 2], c);
        poly(ctx, [bx - 1, by - 1, bx - 6, by - 7, bx + 2, by - 2], dark(c, 0.25));
      }
      break;
    }
    case 'canyon': {
      // A huge low sun in the dust, thin streaky clouds and circling vultures.
      glow(ctx, 300, 230, 220, '#fde68a', 0.45);
      glow(ctx, 300, 230, 70, '#fef3c7', 0.75);
      circle(ctx, 300, 230, 34, '#fff7ed');
      for (const [x, y, w] of [
        [60, 70, 140],
        [240, 110, 180],
        [380, 50, 110],
        [120, 150, 90],
      ] as const) {
        oval(ctx, x + w / 2, y, w / 2, 3.5, alpha('#fdba74', 0.55));
        oval(ctx, x + w / 2 + 10, y + 3, w / 2.6, 2, alpha('#7c2d12', 0.25));
      }
      for (const [bx, by] of [
        [150, 60],
        [176, 74],
        [420, 96],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(bx - 7, by - 1);
        ctx.quadraticCurveTo(bx - 3, by - 5, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 5, bx + 7, by - 1);
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      vgrad(ctx, 0, 200, VIEW_WIDTH, 180, [alpha('#fbbf24', 0), alpha('#fed7aa', 0.45)]);
      break;
    }
    case 'volcano': {
      // Charcoal smoke banks lit red from below.
      const r = rng(66);
      for (let i = 0; i < 14; i++) {
        const x = r() * VIEW_WIDTH;
        const y = 20 + r() * 150;
        const s = 24 + r() * 40;
        oval(ctx, x, y + 6, s * 1.4, s * 0.45, alpha('#7f1d1d', 0.3));
        oval(ctx, x, y, s * 1.3, s * 0.4, alpha('#1c1917', 0.55));
      }
      glow(ctx, 240, 380, 320, '#ef4444', 0.45);
      glow(ctx, 120, 360, 160, '#f97316', 0.3);
      break;
    }
  }
}

// --- Far layers --------------------------------------------------------------------------------------------

function paintFar(ctx: Ctx2D, theme: ThemeSpec) {
  switch (theme.id) {
    case 'boardwalk':
      tiled(ctx, () => {
        // Sea horizon and distant headlands.
        ridge(ctx, 250, 40, 1, 6, mix(theme.farLayer, theme.sky[2], 0.3), 10);
        rect(ctx, 0, 240, TILE, 200, '#38bdf8');
        for (let y = 244; y < 300; y += 6) line(ctx, 0, y, TILE, y, alpha('#e0f2fe', 0.25), 0.6);
        // A lighthouse on the far point.
        rect(ctx, 700, 190, 10, 52, '#f8fafc');
        rect(ctx, 700, 205, 10, 8, '#ef4444');
        rect(ctx, 700, 225, 10, 8, '#ef4444');
        poly(ctx, [698, 190, 712, 190, 705, 180], '#ef4444');
        glow(ctx, 705, 186, 14, '#fef08a', 0.6);
        // Sailboats.
        for (const sx of [180, 520]) {
          poly(ctx, [sx, 246, sx + 18, 246, sx + 14, 251, sx + 4, 251], '#f8fafc');
          poly(ctx, [sx + 9, 228, sx + 9, 245, sx + 18, 245], '#ffffff');
        }
      });
      break;
    case 'midway':
      tiled(ctx, () => {
        ridge(ctx, 250, 46, 2, 10, mix(theme.farLayer, theme.sky[1], 0.3), 8);
        // Haunted castle: witch-hat spires on a crag.
        const c = theme.farLayer;
        poly(ctx, [520, 260, 560, 170, 700, 170, 740, 260], c);
        for (const [x, w, h] of [
          [560, 22, 110],
          [600, 18, 140],
          [640, 26, 120],
          [680, 16, 96],
          [710, 14, 80],
        ] as const) {
          rect(ctx, x, 260 - h, w, h, c);
          poly(ctx, [x - 4, 260 - h, x + w + 4, 260 - h, x + w / 2, 260 - h - w * 1.9], c);
          rect(ctx, x + w / 2 - 2, 260 - h + 14, 4, 6, alpha('#fb923c', 0.85));
          glow(ctx, x + w / 2, 260 - h + 17, 7, '#fb923c', 0.4);
        }
        poly(ctx, [100, 260, 140, 200, 180, 230, 220, 190, 280, 260], dark(c, 0.15));
        rect(ctx, 0, 250, TILE, 200, dark(c, 0.25));
      });
      break;
    case 'alpine':
      tiled(ctx, () => {
        // Snow peaks: shaded flanks and white caps.
        const peaks = [
          [80, 120, 160],
          [260, 90, 140],
          [430, 140, 190],
          [620, 80, 150],
          [800, 110, 170],
        ] as const;
        for (const [x, top, half] of peaks) {
          poly(ctx, [x - half, 280, x, top, x + half, 280], mix(theme.farLayer, '#1e3a8a', 0.45));
          poly(ctx, [x, top, x + half, 280, x + half * 0.2, 280], mix(theme.farLayer, '#0c1445', 0.55));
          const cap = 0.32;
          poly(
            ctx,
            [
              x - half * cap,
              top + (280 - top) * cap,
              x,
              top,
              x + half * cap,
              top + (280 - top) * cap,
              x + half * 0.12,
              top + (280 - top) * 0.26,
              x - half * 0.08,
              top + (280 - top) * 0.34,
            ],
            '#f8fafc',
          );
        }
        rect(ctx, 0, 270, TILE, 200, mix(theme.farLayer, '#1e3a8a', 0.55));
      });
      break;
    case 'neon_park':
      tiled(ctx, () => {
        const r = rng(9);
        for (let x = 0; x < TILE; ) {
          const w = 24 + r() * 34;
          const h = 70 + r() * 120;
          building(
            ctx,
            x,
            290,
            w,
            h,
            mix(theme.farLayer, '#020617', 0.2),
            ['#f0abfc', '#22d3ee', '#fde047'],
            x,
            0.35,
          );
          if (r() < 0.3) {
            line(ctx, x + w / 2, 290 - h, x + w / 2, 290 - h - 18, '#475569', 1);
            circle(ctx, x + w / 2, 290 - h - 18, 1.8, '#ef4444');
          }
          x += w + 2;
        }
        rect(ctx, 0, 288, TILE, 200, '#0b1028');
      });
      break;
    case 'jungle':
      tiled(ctx, () => {
        // Rolling canopy domes and a stepped temple poking out of the mist.
        const back = mix(theme.farLayer, theme.sky[1], 0.45);
        const r = rng(31);
        for (let x = -20; x < TILE + 20; x += 26 + r() * 16)
          circle(ctx, x, 236 + r() * 14, 22 + r() * 16, back);
        temple(ctx, 640, 238, 120, 92, mix('#57534e', theme.sky[1], 0.45), true);
        temple(ctx, 210, 242, 70, 52, mix('#57534e', theme.sky[1], 0.55), false);
        rect(ctx, 0, 240, TILE, 200, back);
        const front = mix(theme.farLayer, theme.sky[1], 0.2);
        for (let x = -10; x < TILE + 10; x += 22 + r() * 12)
          circle(ctx, x, 262 + r() * 10, 18 + r() * 12, front);
        rect(ctx, 0, 264, TILE, 200, front);
        vgrad(ctx, 0, 222, TILE, 50, [alpha('#ecfccb', 0), alpha('#ecfccb', 0.3), alpha('#ecfccb', 0)]);
      });
      break;
    case 'canyon':
      tiled(ctx, () => {
        // Distant mesas in the dust haze.
        const haze = mix(theme.farLayer, theme.sky[2], 0.45);
        for (const [x, w, h, seed] of [
          [80, 180, 90, 1],
          [330, 120, 60, 2],
          [560, 220, 110, 3],
          [820, 150, 75, 4],
        ] as const)
          mesa(ctx, x, 272, w, h, haze, seed);
        rect(ctx, 0, 270, TILE, 200, mix(theme.farLayer, theme.sky[2], 0.35));
        vgrad(ctx, 0, 230, TILE, 50, [alpha('#fde68a', 0), alpha('#fde68a', 0.25)]);
      });
      break;
    case 'volcano':
      tiled(ctx, () => {
        // The volcano: a dark cone with a glowing crater and lava rivers.
        const c = theme.farLayer;
        const cx = 480;
        poly(ctx, [cx - 300, 290, cx - 46, 120, cx + 46, 120, cx + 300, 290], c);
        poly(ctx, [cx, 120, cx + 46, 120, cx + 300, 290, cx + 60, 290], dark(c, 0.3));
        glow(ctx, cx, 116, 90, '#f97316', 0.6);
        oval(ctx, cx, 121, 44, 5, '#fb923c');
        for (const [dx, ex] of [
          [-20, -120],
          [14, 70],
          [30, 190],
        ] as const) {
          ctx.beginPath();
          ctx.moveTo(cx + dx, 123);
          ctx.quadraticCurveTo(cx + (dx + ex) / 2 + 20, 200, cx + ex, 290);
          ctx.strokeStyle = alpha('#f97316', 0.85);
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.strokeStyle = alpha('#fde047', 0.6);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
        // Far foundry stacks on the flats.
        for (const [x, h] of [
          [60, 90],
          [100, 120],
          [820, 100],
          [870, 70],
        ] as const)
          smokestack(ctx, x, 290, 16, h, mix(c, '#000000', 0.2), '#ef4444');
        rect(ctx, 0, 286, TILE, 200, dark(c, 0.35));
      });
      break;
  }
}

// --- Mid layers --------------------------------------------------------------------------------------------

/** Where each theme's live Ferris wheel / searchlights sit in the mid tile. */
const FERRIS = { x: 300, y: 150, r: 92 };

function paintMid(ctx: Ctx2D, theme: ThemeSpec) {
  switch (theme.id) {
    case 'boardwalk':
      tiled(ctx, () => {
        // Ferris wheel's A-frame (the wheel itself turns live).
        const { x, y } = FERRIS;
        poly(ctx, [x - 46, 300, x - 4, y, x + 4, y, x - 38, 300], '#64748b');
        poly(ctx, [x + 46, 300, x + 4, y, x - 4, y, x + 38, 300], '#475569');
        // Helter-skelter tower.
        const hx = 700;
        poly(ctx, [hx - 16, 300, hx - 10, 150, hx + 10, 150, hx + 16, 300], '#fef3c7');
        poly(ctx, [hx - 14, 150, hx + 14, 150, hx, 118], '#ef4444');
        for (let i = 0; i < 6; i++) {
          const yy = 165 + i * 22;
          poly(
            ctx,
            [hx - 22, yy, hx + 22, yy + 12, hx + 22, yy + 18, hx - 22, yy + 6],
            i % 2 ? '#ef4444' : '#facc15',
          );
        }
        poly(ctx, [hx, 118, hx + 10, 112, hx, 108], '#2563eb');
        // Pennants between the wheel and the tower.
        pennants(ctx, x + 40, 240, hx - 16, 180, 24, ['#ef4444', '#facc15', '#2563eb', '#22c55e']);
        pennants(ctx, hx + 16, 190, TILE + x - 40, 240, 26, ['#f97316', '#ffffff', '#ef4444']);
        // Back row of tents.
        tent(ctx, 120, 300, 90, 90, '#ef4444', '#fef2f2');
        tent(ctx, 500, 300, 70, 74, '#2563eb', '#eff6ff');
        tent(ctx, 860, 300, 80, 84, '#16a34a', '#f0fdf4');
        rect(ctx, 0, 298, TILE, 200, '#fde68a');
        for (let i = 0; i < TILE; i += 14) rect(ctx, i, 298, 1, 200, alpha('#b45309', 0.35));
      });
      break;
    case 'midway':
      tiled(ctx, () => {
        // Dead trees and a carousel roof against the dusk.
        for (const [x, s] of [
          [60, 1],
          [420, 0.8],
          [780, 1.2],
        ] as const) {
          const c = '#1e1033';
          poly(ctx, [x - 4 * s, 300, x - 2 * s, 200, x + 2 * s, 200, x + 4 * s, 300], c);
          for (const [dx, dy, ex, ey] of [
            [0, 220, -28, 190],
            [0, 210, 24, 176],
            [-14, 200, -24, 178],
            [12, 190, 30, 168],
            [0, 205, 4, 160],
          ])
            line(ctx, x + dx * s, 300 - (300 - dy) * s, x + ex * s, 300 - (300 - ey) * s, c, 2.2 * s);
        }
        const cx = 250;
        rect(ctx, cx - 50, 230, 100, 70, '#2e1065');
        for (let i = 0; i < 6; i++) rect(ctx, cx - 48 + i * 18, 236, 3, 64, '#facc15');
        poly(ctx, [cx - 62, 232, cx + 62, 232, cx, 178], '#7c2d12');
        for (let i = 0; i < 10; i++)
          poly(
            ctx,
            [cx - 62 + i * 12.4, 232, cx - 62 + (i + 1) * 12.4, 232, cx, 178],
            i % 2 ? '#ea580c' : '#4c1d95',
          );
        bulbString(ctx, cx - 62, 232, cx + 62, 232, 4, ['#fb923c', '#facc15']);
        // Tents with orange string lights.
        tent(ctx, 600, 300, 100, 96, '#4c1d95', '#ea580c');
        tent(ctx, 880, 300, 70, 76, '#7f1d1d', '#1c1917');
        bulbString(ctx, cx + 62, 232, 600 - 50, 250, 18, theme.lights);
        bulbString(ctx, 650, 252, 845, 262, 16, theme.lights);
        rect(ctx, 0, 298, TILE, 200, '#120a1c');
      });
      break;
    case 'alpine':
      tiled(ctx, () => {
        ridge(ctx, 300, 60, 4, 14, '#334e8a', 6);
        ridge(ctx, 300, 34, 6, 8, '#e2e8f0', 6);
        const r = rng(14);
        for (let i = 0; i < 26; i++) {
          const x = r() * TILE;
          const h = 26 + r() * 30;
          pine(ctx, x, ridgeY(x, 300, 34, 6, 8) + 12, h, h * 0.42, '#1e3a5f', '#f8fafc');
        }
        // A chalet with warm windows.
        const hx = 640;
        const base = ridgeY(hx, 300, 34, 6, 8) + 10;
        rect(ctx, hx - 24, base - 28, 48, 28, '#7c2d12');
        poly(ctx, [hx - 32, base - 26, hx + 32, base - 26, hx, base - 50], '#f8fafc');
        rect(ctx, hx - 16, base - 20, 8, 8, '#fde68a');
        rect(ctx, hx + 8, base - 20, 8, 8, '#fde68a');
        glow(ctx, hx, base - 16, 24, '#fde68a', 0.3);
      });
      break;
    case 'neon_park':
      tiled(ctx, () => {
        // A looping coaster silhouette with neon trim.
        const lx = 250;
        ctx.beginPath();
        ctx.arc(lx, 170, 60, 0, TAU);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.strokeStyle = alpha('#f0abfc', 0.85);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        for (let i = 0; i < 5; i++) rect(ctx, lx - 50 + i * 25, 210, 4, 90, '#0f172a');
        // Neon towers with signs.
        for (const [x, w, h, c] of [
          [520, 46, 150, '#22d3ee'],
          [600, 34, 110, '#facc15'],
          [760, 50, 170, '#f0abfc'],
          [60, 40, 130, '#facc15'],
        ] as const) {
          building(ctx, x, 300, w, h, '#111827', ['#e879f9', '#22d3ee', '#fde047', '#f8fafc'], x * 3, 0.5);
          ctx.strokeStyle = c;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(x + 0.5, 300 - h + 0.5, w - 1, h);
          glow(ctx, x + w / 2, 300 - h, 30, c, 0.25);
        }
        roundRect(ctx, 528, 176, 30, 14, 3, '#0f172a', '#22d3ee');
        text(ctx, '★', 543, 183, '#22d3ee', 9);
        rect(ctx, 0, 298, TILE, 200, '#0b1028');
      });
      break;
    case 'jungle':
      tiled(ctx, () => {
        // Broken colonnade and an archway swallowed by trees.
        const stone = '#78716c';
        for (const [x, h] of [
          [120, 70],
          [150, 52],
          [180, 64],
          [210, 30],
        ] as const) {
          rect(ctx, x - 7, 300 - h, 14, h, stone);
          rect(ctx, x - 9, 300 - h - 4, 18, 5, light(stone, 0.1));
          rect(ctx, x + 3, 300 - h, 4, h, dark(stone, 0.25));
          for (let y = 300 - h + 8; y < 300; y += 12) rect(ctx, x - 7, y, 14, 1, dark(stone, 0.3));
        }
        rect(ctx, 113, 226, 82, 8, stone);
        // Arch.
        const ax = 520;
        rect(ctx, ax - 40, 210, 16, 90, stone);
        rect(ctx, ax + 24, 210, 16, 90, stone);
        ctx.beginPath();
        ctx.arc(ax, 214, 40, Math.PI, 0);
        ctx.arc(ax, 214, 24, 0, Math.PI, true);
        ctx.closePath();
        ctx.fillStyle = stone;
        ctx.fill();
        circle(ctx, ax, 186, 6, '#facc15');
        circle(ctx, ax, 186, 3, '#065f46');
        const r = rng(41);
        for (const x of [40, 300, 400, 660, 760, 900]) jungleTree(ctx, x, 300, 110 + r() * 50, '#15803d', x);
        for (let i = 0; i < 10; i++) vine(ctx, r() * TILE, 140 + r() * 40, 60 + r() * 50, '#166534', i + 3);
        rect(ctx, 0, 296, TILE, 200, '#14532d');
        for (let x = 0; x < TILE; x += 9)
          poly(ctx, [x, 298, x + 4, 288 - hashY(x) * 8, x + 8, 298], '#166534');
      });
      break;
    case 'canyon':
      tiled(ctx, () => {
        // Hoodoos, a rusted mining trestle, a water tower and a windmill.
        const rock = '#9a3412';
        mesa(ctx, 160, 300, 200, 120, rock, 11);
        mesa(ctx, 760, 300, 160, 90, dark(rock, 0.08), 12);
        for (const [x, h] of [
          [330, 80],
          [352, 54],
          [620, 66],
        ] as const) {
          poly(ctx, [x - 8, 300, x - 5, 300 - h, x + 5, 300 - h, x + 8, 300], dark(rock, 0.12));
          oval(ctx, x, 300 - h, 9, 5, light(rock, 0.08));
        }
        ironBridge(ctx, 380, 600, 220, 300, '#57534e');
        // Water tower.
        const wx = 900;
        for (const dx of [-14, 14]) line(ctx, wx + dx, 300, wx + dx * 0.6, 200, '#44403c', 2);
        line(ctx, wx - 14, 260, wx + 14, 230, '#44403c', 1);
        line(ctx, wx + 14, 260, wx - 14, 230, '#44403c', 1);
        roundRect(ctx, wx - 18, 172, 36, 30, 3, '#78350f');
        poly(ctx, [wx - 20, 172, wx + 20, 172, wx, 158], '#57534e');
        for (let k = 0; k < 4; k++) rect(ctx, wx - 18, 178 + k * 7, 36, 1, '#451a03');
        // Windmill.
        const mx = 50;
        line(ctx, mx - 8, 300, mx, 200, '#44403c', 1.6);
        line(ctx, mx + 8, 300, mx, 200, '#44403c', 1.6);
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          line(ctx, mx, 200, mx + Math.cos(a) * 18, 200 + Math.sin(a) * 18, '#57534e', 2.2);
        }
        circle(ctx, mx, 200, 3, '#292524');
        rect(ctx, 0, 298, TILE, 200, '#c2410c');
        for (let x = 0; x < TILE; x += 30) oval(ctx, x + 15, 300, 12, 2, alpha('#7c2d12', 0.35));
      });
      break;
    case 'volcano':
      tiled(ctx, () => {
        // The foundry: sheds with glowing windows, a pouring crucible and lava falls off a basalt ledge.
        const steel = '#1c1917';
        const ledge = '#292524';
        poly(ctx, [580, 300, 600, 170, 760, 160, 800, 300], ledge);
        poly(ctx, [700, 163, 760, 160, 800, 300, 720, 300], dark(ledge, 0.3));
        lavaFall(ctx, 640, 172, 300, 16);
        lavaFall(ctx, 724, 166, 300, 11);
        for (const [x, w, h] of [
          [80, 120, 80],
          [300, 150, 100],
          [860, 90, 70],
        ] as const) {
          rect(ctx, x, 300 - h, w, h, steel);
          poly(ctx, [x - 4, 300 - h, x + w + 4, 300 - h, x + w / 2, 300 - h - 22], dark(steel, 0.2));
          for (let wx = x + 8; wx < x + w - 10; wx += 16) {
            rect(ctx, wx, 300 - h + 16, 8, 12, '#f97316');
            glow(ctx, wx + 4, 300 - h + 22, 12, '#f97316', 0.35);
          }
          rect(ctx, x + w - 4, 300 - h, 4, h, '#0c0a09');
        }
        smokestack(ctx, 140, 220, 18, 70, '#292524', '#f97316');
        smokestack(ctx, 400, 200, 22, 80, '#292524', '#ef4444');
        // Gantry crane and a tilted crucible pouring a molten ribbon.
        rect(ctx, 470, 130, 110, 6, '#44403c');
        rect(ctx, 474, 136, 5, 164, '#44403c');
        line(ctx, 540, 136, 540, 170, '#57534e', 1);
        ctx.save();
        ctx.translate(540, 182);
        ctx.rotate(0.5);
        roundRect(ctx, -14, -12, 28, 24, 4, '#44403c');
        oval(ctx, 0, -12, 14, 3, '#fde047');
        ctx.restore();
        ctx.beginPath();
        ctx.moveTo(548, 170);
        ctx.quadraticCurveTo(560, 210, 556, 300);
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3;
        ctx.stroke();
        glow(ctx, 556, 240, 30, '#f97316', 0.35);
        rect(ctx, 0, 298, TILE, 200, '#0c0a09');
        for (let x = 0; x < TILE; x += 40) rect(ctx, x, 298, 30, 1.5, alpha('#f97316', 0.4));
      });
      break;
  }
}

// --- Near layers -------------------------------------------------------------------------------------------

function flavianeBillboard(ctx: Ctx2D, x: number, y: number) {
  // Flaviane Mugs: a giant golden mug with Flaviane's smiling face on a magenta board.
  rect(ctx, x + 10, y + 44, 4, 60, '#1f2937');
  rect(ctx, x + 66, y + 44, 4, 60, '#1f2937');
  roundRect(ctx, x, y, 80, 46, 4, '#831843', '#facc15');
  glow(ctx, x + 40, y + 23, 46, '#f0abfc', 0.25);
  // Mug.
  roundRect(ctx, x + 8, y + 10, 22, 26, 3, '#facc15');
  ctx.beginPath();
  ctx.arc(x + 31, y + 22, 6, -Math.PI / 2, Math.PI / 2);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();
  rect(ctx, x + 10, y + 12, 3, 20, '#fef08a');
  for (let i = 0; i < 3; i++)
    sag(ctx, x + 13 + i * 6, y + 8, x + 15 + i * 6, y + 2, -3, alpha('#ffffff', 0.7), 1);
  // Flaviane's face.
  circle(ctx, x + 56, y + 20, 10, '#c08a62');
  ctx.beginPath();
  ctx.arc(x + 56, y + 17, 11, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fillStyle = '#2a1a12';
  ctx.fill();
  poly(ctx, [x + 46, y + 14, x + 50, y + 30, x + 45, y + 32], '#2a1a12');
  circle(ctx, x + 52, y + 20, 1.2, '#1c1917');
  circle(ctx, x + 60, y + 20, 1.2, '#1c1917');
  ctx.beginPath();
  ctx.arc(x + 56, y + 23, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, 'FLAVIANE', x + 40, y + 38, '#fde047', 7, 'center', '900');
  text(ctx, 'MUGS', x + 56, y + 6, '#f0abfc', 5, 'center', '900');
}

function paintNear(ctx: Ctx2D, theme: ThemeSpec, billboards: boolean) {
  switch (theme.id) {
    case 'boardwalk':
      tiled(ctx, () => {
        // Front tents, lamp posts and the boardwalk.
        tent(ctx, 200, 330, 70, 70, '#f97316', '#fff7ed');
        tent(ctx, 640, 334, 90, 84, '#db2777', '#fdf2f8');
        for (const x of [60, 380, 520, 820]) {
          rect(ctx, x - 1.5, 270, 3, 70, '#1e293b');
          circle(ctx, x, 268, 5, '#fef9c3');
          glow(ctx, x, 268, 14, '#fde68a', 0.5);
        }
        bulbString(ctx, 60, 272, 380, 272, 26, theme.lights);
        bulbString(ctx, 520, 272, 820, 272, 22, theme.lights);
        rect(ctx, 0, 330, TILE, 120, '#d6a35c');
        for (let x = 0; x < TILE; x += 16) rect(ctx, x, 330, 1.2, 120, '#a16207');
        rect(ctx, 0, 330, TILE, 3, '#92400e');
      });
      break;
    case 'midway':
      tiled(ctx, () => {
        // Wrought-iron fence with jack-o'-lantern lamps.
        for (let x = 0; x < TILE; x += 10) {
          rect(ctx, x, 290, 1.6, 50, '#0c0a14');
          poly(ctx, [x - 1.5, 290, x + 3, 290, x + 0.8, 284], '#0c0a14');
        }
        rect(ctx, 0, 300, TILE, 2, '#0c0a14');
        rect(ctx, 0, 326, TILE, 2, '#0c0a14');
        for (const x of [120, 470, 760]) {
          rect(ctx, x - 2, 240, 4, 100, '#0c0a14');
          glow(ctx, x, 238, 22, '#fb923c', 0.55);
          oval(ctx, x, 238, 8, 6.5, '#f97316');
          poly(ctx, [x - 4, 236, x - 1.5, 236, x - 2.8, 233], '#7c2d12');
          poly(ctx, [x + 1.5, 236, x + 4, 236, x + 2.8, 233], '#7c2d12');
          poly(ctx, [x - 4, 240, x + 4, 240, x, 242.5], '#7c2d12');
          rect(ctx, x - 1, 230, 2, 3, '#14532d');
        }
        rect(ctx, 0, 338, TILE, 120, '#0a0612');
        // Low graveyard mist.
        for (let x = 0; x < TILE; x += 60) oval(ctx, x + 30, 336, 50, 6, alpha('#a78bfa', 0.12));
      });
      break;
    case 'alpine':
      tiled(ctx, () => {
        const r = rng(21);
        for (let i = 0; i < 18; i++) {
          const x = r() * TILE;
          const h = 50 + r() * 40;
          pine(ctx, x, 345, h, h * 0.4, '#0f2a44', '#ffffff');
        }
        ctx.beginPath();
        ctx.moveTo(0, 450);
        for (let x = 0; x <= TILE; x += 12) ctx.lineTo(x, 338 + Math.sin((x / TILE) * TAU * 4) * 5);
        ctx.lineTo(TILE, 450);
        ctx.closePath();
        ctx.fillStyle = '#f1f5f9';
        ctx.fill();
      });
      break;
    case 'neon_park':
      tiled(ctx, () => {
        for (const [x, c] of [
          [90, '#22d3ee'],
          [400, '#f0abfc'],
          [700, '#facc15'],
        ] as const) {
          rect(ctx, x - 2, 230, 4, 120, '#0f172a');
          ctx.beginPath();
          ctx.arc(x, 230, 9, 0, TAU);
          ctx.strokeStyle = c;
          ctx.lineWidth = 2;
          ctx.stroke();
          glow(ctx, x, 230, 22, c, 0.45);
        }
        bulbString(ctx, 90, 238, 400, 238, 20, ['#f0abfc', '#facc15']);
        bulbString(ctx, 400, 238, 700, 238, 24, ['#22d3ee', '#facc15']);
        if (billboards) {
          flavianeBillboard(ctx, 200, 210);
          flavianeBillboard(ctx, 520, 196);
          flavianeBillboard(ctx, 820, 214);
        }
        rect(ctx, 0, 336, TILE, 120, '#0a0f24');
        for (let x = 0; x < TILE; x += 24) rect(ctx, x, 336, 12, 2, alpha('#e879f9', 0.6));
      });
      break;
    case 'jungle':
      tiled(ctx, () => {
        // Giant trunks with hanging vines, ferns and broad leaves along the floor.
        const r = rng(52);
        for (const x of [70, 430, 810]) {
          rect(ctx, x - 9, -PAD, 18, 400, '#3f2a14');
          rect(ctx, x + 3, -PAD, 5, 400, '#2b1d0e');
          for (let k = 0; k < 3; k++) vine(ctx, x + (k - 1) * 20, -PAD, 120 + r() * 120, '#15803d', x + k);
        }
        for (let i = 0; i < 8; i++) vine(ctx, r() * TILE, -PAD, 70 + r() * 80, '#166534', 90 + i);
        for (let x = 0; x < TILE; x += 34) {
          const h = 22 + r() * 22;
          for (const a of [-1.1, -0.6, -0.2, 0.2, 0.6, 1.1])
            oval(ctx, x + Math.sin(a) * h * 0.6, 336 - Math.cos(a) * h * 0.55, h * 0.5, 4, '#166534', a);
        }
        rect(ctx, 0, 334, TILE, 120, '#052e16');
        for (let x = 10; x < TILE; x += 90) {
          oval(ctx, x, 330, 16, 6, '#15803d', -0.3);
          line(ctx, x - 14, 334, x + 14, 326, '#4ade80', 0.6);
        }
      });
      break;
    case 'canyon':
      tiled(ctx, () => {
        // Saguaros, boulders and a split-rail fence on the sand.
        for (const [x, h] of [
          [90, 64],
          [360, 46],
          [600, 72],
          [880, 52],
        ] as const)
          saguaro(ctx, x, 338, h, '#3f6212');
        for (const [x, s] of [
          [220, 14],
          [470, 10],
          [740, 18],
        ] as const) {
          oval(ctx, x, 336, s * 1.3, s * 0.8, '#7c2d12');
          oval(ctx, x - s * 0.3, 333 - s * 0.2, s * 0.6, s * 0.3, alpha('#fdba74', 0.4));
        }
        for (let x = 0; x < TILE; x += 48) rect(ctx, x, 312, 3, 26, '#78350f');
        rect(ctx, 0, 318, TILE, 2, '#78350f');
        rect(ctx, 0, 328, TILE, 2, '#78350f');
        rect(ctx, 0, 336, TILE, 120, '#b45309');
        for (let x = 0; x < TILE; x += 18) rect(ctx, x, 340 + (x % 5), 6, 1, alpha('#7c2d12', 0.5));
      });
      break;
    case 'volcano':
      tiled(ctx, () => {
        // Heavy pipework, hanging chains and a molten pool.
        for (const [y, c] of [
          [262, '#44403c'],
          [284, '#292524'],
        ] as const) {
          rect(ctx, 0, y, TILE, 9, c);
          rect(ctx, 0, y, TILE, 2, light(c, 0.15));
          for (let x = 30; x < TILE; x += 120) {
            rect(ctx, x - 3, y - 2, 6, 13, dark(c, 0.4));
            for (let k = 0; k < 4; k++)
              circle(ctx, x - 1.5 + (k % 2) * 3, y + 1 + (k > 1 ? 7 : 0), 0.7, '#78716c');
          }
        }
        for (const x of [160, 520, 860]) {
          rect(ctx, x - 5, 200, 10, 140, '#1c1917');
          for (let y = -PAD; y < 200; y += 6) oval(ctx, x + 20, y, 2, 3, '#57534e');
          roundRect(ctx, x + 14, 200, 12, 10, 2, '#44403c');
        }
        const g = ctx.createLinearGradient(0, 330, 0, 400);
        g.addColorStop(0, '#f97316');
        g.addColorStop(0.3, '#dc2626');
        g.addColorStop(1, '#450a0a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 330, TILE, 120);
        for (let x = 0; x < TILE; x += 26) oval(ctx, x + 13, 332, 10, 2, alpha('#fde047', 0.55));
      });
      break;
  }
}

function backdropFor(theme: ThemeId, billboards: boolean): Backdrop {
  const key = `${theme}:${billboards}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spec = THEMES[theme];
  const sky = offscreen(VIEW_WIDTH, LAYER_H, RES);
  if (sky) {
    sky[1].translate(0, PAD);
    paintSky(sky[1], spec);
  }
  const layers = {} as Record<Layer, HTMLCanvasElement | null>;
  for (const layer of LAYERS) {
    const made = offscreen(TILE, LAYER_H, RES);
    if (made) {
      made[1].translate(0, PAD);
      if (layer === 'far') paintFar(made[1], spec);
      else if (layer === 'mid') paintMid(made[1], spec);
      else paintNear(made[1], spec, billboards);
    }
    layers[layer] = made?.[0] ?? null;
  }
  const made: Backdrop = { sky: sky?.[0] ?? null, layers };
  cache.set(key, made);
  return made;
}

function blit(ctx: Ctx2D, canvas: HTMLCanvasElement | null, scroll: number, y: number) {
  if (!canvas) return;
  for (let x = -(((scroll % TILE) + TILE) % TILE); x < VIEW_WIDTH; x += TILE)
    ctx.drawImage(canvas, x, y, TILE, LAYER_H);
}

// --- Live touches ------------------------------------------------------------------------------------------

function ferrisWheel(ctx: Ctx2D, ox: number, oy: number, time: number, lights: readonly string[]) {
  const { x, y, r } = FERRIS;
  const cx = ox + x;
  const cy = oy + y;
  const spin = time * 0.18;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, TAU);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = spin + (i * TAU) / n;
    line(ctx, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, '#cbd5e1', 1);
  }
  for (let i = 0; i < n * 2; i++) {
    const a = spin + (i * TAU) / (n * 2);
    const c = lights[i % lights.length];
    const on = Math.floor(time * 3 + i) % 3 !== 0;
    circle(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, on ? 1.8 : 1.2, on ? c : dark(c, 0.4));
  }
  const cabins = ['#ef4444', '#2563eb', '#facc15', '#16a34a', '#a855f7', '#f97316'];
  for (let i = 0; i < n; i++) {
    const a = spin + (i * TAU) / n;
    const gx = cx + Math.cos(a) * r;
    const gy = cy + Math.sin(a) * r;
    line(ctx, gx, gy, gx, gy + 6, '#94a3b8', 1);
    roundRect(ctx, gx - 6, gy + 5, 12, 9, 3, cabins[i % cabins.length]);
    rect(ctx, gx - 4, gy + 7, 8, 3, light(cabins[i % cabins.length], 0.5));
  }
  circle(ctx, cx, cy, 6, '#94a3b8');
  circle(ctx, cx, cy, 3, '#facc15');
}

/** Snow, drifting at three depths. */
function snowfall(ctx: Ctx2D, cameraX: number, time: number) {
  for (let layer = 0; layer < 3; layer++) {
    const r = rng(40 + layer);
    const speed = 14 + layer * 12;
    const size = 0.8 + layer * 0.6;
    const par = 0.3 + layer * 0.3;
    for (let i = 0; i < 40; i++) {
      const bx = r() * 520;
      const by = r() * 380;
      const x = ((((bx - cameraX * par + Math.sin(time * 0.8 + i) * 8) % 520) + 520) % 520) - 20;
      const y = ((by + time * speed) % 380) - 10;
      circle(ctx, x, y, size, alpha('#ffffff', 0.5 + layer * 0.2));
    }
  }
}

function searchlights(ctx: Ctx2D, time: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, c, phase] of [
    [90, '#f0abfc', 0],
    [300, '#22d3ee', 1.7],
    [420, '#facc15', 3.1],
  ] as const) {
    const a = -Math.PI / 2 + Math.sin(time * 0.5 + phase) * 0.45;
    const len = 380;
    const spread = 0.06;
    const g = ctx.createLinearGradient(x, 300, x + Math.cos(a) * len, 300 + Math.sin(a) * len);
    g.addColorStop(0, alpha(c, 0.22));
    g.addColorStop(1, alpha(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 300);
    ctx.lineTo(x + Math.cos(a - spread) * len, 300 + Math.sin(a - spread) * len);
    ctx.lineTo(x + Math.cos(a + spread) * len, 300 + Math.sin(a + spread) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Floating motes: jungle pollen, canyon dust or foundry embers. */
function motes(
  ctx: Ctx2D,
  cameraX: number,
  time: number,
  seed: number,
  count: number,
  color: string,
  rise: number,
  drift: number,
) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const bx = r() * 520;
    const by = r() * 400;
    const par = 0.3 + r() * 0.5;
    const x = ((((bx - cameraX * par + time * drift + Math.sin(time + i) * 6) % 520) + 520) % 520) - 20;
    const y = ((((by - time * rise * (0.6 + r() * 0.8)) % 400) + 400) % 400) - 20;
    const tw = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.7);
    circle(ctx, x, y, 0.7 + r() * 0.9, alpha(color, 0.35 + tw * 0.5));
  }
}

/** Slow-breathing god rays over the jungle canopy. */
function sunbeams(ctx: Ctx2D, time: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const a = 0.06 + 0.05 * Math.sin(time * 0.6 + i * 1.9);
    const x = 70 + i * 110;
    const g = ctx.createLinearGradient(x, 0, x - 60, 360);
    g.addColorStop(0, alpha('#fef9c3', a));
    g.addColorStop(1, alpha('#fef9c3', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 12, 0);
    ctx.lineTo(x + 12, 0);
    ctx.lineTo(x - 30, 360);
    ctx.lineTo(x - 90, 360);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Smoke wisps drifting over the foundry and a pulsing lava glow along the bottom. */
function foundryAir(ctx: Ctx2D, cameraX: number, time: number) {
  const pulse = 0.28 + 0.08 * Math.sin(time * 1.6);
  vgrad(ctx, 0, 250, VIEW_WIDTH, 110, [alpha('#ef4444', 0), alpha('#f97316', pulse)]);
  const r = rng(88);
  for (let i = 0; i < 7; i++) {
    const bx = r() * 600;
    const y = 30 + r() * 120;
    const x = ((((bx - cameraX * 0.15 - time * (8 + r() * 10)) % 600) + 600) % 600) - 60;
    oval(ctx, x, y, 50 + r() * 40, 10 + r() * 8, alpha('#0c0a09', 0.35));
  }
}

function twinkle(ctx: Ctx2D, time: number) {
  const r = rng(77);
  for (let i = 0; i < 14; i++) {
    const x = r() * VIEW_WIDTH;
    const y = r() * 150;
    const a = 0.5 + 0.5 * Math.sin(time * (1.5 + r() * 2) + i);
    if (a > 0.6) circle(ctx, x, y, 0.9 + a * 0.6, alpha('#ffffff', a));
  }
}

/**
 * Paints the full backdrop for the camera (`cameraX` world x at the screen's left edge, `cameraY` the vertical
 * drift). `time` drives the live touches; pass a frozen time while paused.
 */
export function drawBackdrop(
  ctx: Ctx2D,
  theme: ThemeId,
  billboards: boolean,
  cameraX: number,
  cameraY: number,
  time: number,
) {
  const b = backdropFor(theme, billboards);
  const spec = THEMES[theme];
  if (b.sky) ctx.drawImage(b.sky, 0, -PAD, VIEW_WIDTH, LAYER_H);
  else vgrad(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, spec.sky);
  if (spec.stars) twinkle(ctx, time);
  if (theme === 'neon_park') searchlights(ctx, time);
  for (const layer of LAYERS) {
    const scroll = cameraX * PARALLAX[layer];
    const y = -PAD - cameraY * PARALLAX_Y[layer];
    blit(ctx, b.layers[layer], scroll, y);
    if (layer === 'mid' && theme === 'boardwalk') {
      const ox = -(((scroll % TILE) + TILE) % TILE);
      for (let x = ox - TILE; x < VIEW_WIDTH + TILE; x += TILE)
        if (x + FERRIS.x + FERRIS.r + 10 > 0 && x + FERRIS.x - FERRIS.r - 10 < VIEW_WIDTH)
          ferrisWheel(ctx, x, y + PAD, time, spec.lights);
    }
  }
  if (spec.snow) snowfall(ctx, cameraX, time);
  if (theme === 'jungle') {
    sunbeams(ctx, time);
    motes(ctx, cameraX, time, 61, 26, '#fef08a', 6, -4);
  } else if (theme === 'canyon') motes(ctx, cameraX, time, 62, 34, '#fed7aa', -3, -22);
  else if (theme === 'volcano') {
    foundryAir(ctx, cameraX, time);
    motes(ctx, cameraX, time, 63, 30, '#fb923c', 26, -6);
  }
}

/** Forget the cached tiles (e.g. after a resize or in tests). */
export function clearBackdropCache() {
  cache.clear();
}
