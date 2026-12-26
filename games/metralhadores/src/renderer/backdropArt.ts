/**
 * Procedural parallax art for the 9 biomes (spec §8): a sky gradient, far silhouettes, mid props and the floor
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

/** Draws `fn` at x and x ± TILE so shapes crossing the tile edge wrap seamlessly. */
function wrap(fn: (dx: number) => void) {
  for (const dx of [-TILE, 0, TILE]) fn(dx);
}

function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function windows(ctx: Ctx2D, x: number, y: number, w: number, h: number, seed: number, lit: string) {
  for (let wy = y + 8; wy < y + h - 10; wy += 14)
    for (let wx = x + 6; wx < x + w - 8; wx += 12)
      if (hash(seed + wx * 3 + wy * 7) > 0.45)
        rect(ctx, wx, wy, 6, 8, hash(seed + wx + wy) > 0.3 ? lit : '#0f172a');
}

// --- Far layers ---------------------------------------------------------------------------------------

function paintFar(ctx: Ctx2D, id: StageId, p: Palette) {
  const base = FLOOR_SCREEN - 20;
  if (id === 'store' || id === 'parking' || id === 'factory') {
    rect(ctx, 0, 0, TILE, 60, p.far);
    for (let x = 0; x < TILE; x += 60) rect(ctx, x + 20, 60, 20, 12, `${p.glow}55`);
  }
  if (id === 'cave' || id === 'sewer') {
    for (let i = 0; i < 12; i++) {
      const x = i * 40 + hash(i) * 20;
      const h = 30 + hash(i + 9) * 70;
      wrap((dx) => {
        ctx.beginPath();
        ctx.moveTo(x + dx - 16, 0);
        ctx.lineTo(x + dx, h);
        ctx.lineTo(x + dx + 16, 0);
        ctx.fillStyle = p.far;
        ctx.fill();
      });
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = i * 48 + hash(i + 3) * 10;
    const w = 36 + hash(i + 5) * 30;
    const h =
      id === 'wood'
        ? 120 + hash(i) * 80
        : id === 'junkyard'
          ? 40 + hash(i) * 50
          : id === 'tower'
            ? 90 + hash(i) * 160
            : 60 + hash(i) * 90;
    wrap((dx) => {
      if (id === 'wood') {
        ctx.beginPath();
        ctx.moveTo(x + dx, base - h);
        ctx.lineTo(x + dx - w / 2, base);
        ctx.lineTo(x + dx + w / 2, base);
        ctx.fillStyle = p.far;
        ctx.fill();
      } else if (id === 'junkyard') {
        ctx.beginPath();
        ctx.ellipse(x + dx, base, w, h, 0, Math.PI, Math.PI * 2);
        ctx.fillStyle = p.far;
        ctx.fill();
      } else if (id !== 'cave' && id !== 'sewer') {
        rect(ctx, x + dx, base - h, w, h, p.far);
        if (id === 'street' || id === 'tower') windows(ctx, x + dx, base - h, w, h, i * 31, `${p.glow}99`);
      }
    });
  }
}

// --- Mid layers ---------------------------------------------------------------------------------------

function paintMid(ctx: Ctx2D, id: StageId, p: Palette) {
  const floor = FLOOR_SCREEN;
  switch (id) {
    case 'street':
      for (let i = 0; i < 4; i++) {
        const x = i * 120 + 10;
        const h = 110 + hash(i + 40) * 60;
        rect(ctx, x, floor - h, 96, h, p.mid);
        windows(ctx, x, floor - h, 96, h - 30, i * 17, p.glow);
        rect(ctx, x + 10, floor - 30, 34, 30, '#0f172a');
        rect(ctx, x + 50, floor - 46, 40, 10, ['#dc2626', '#16a34a', '#2563eb', '#f59e0b'][i]);
      }
      for (let x = 60; x < TILE; x += 160) {
        rect(ctx, x, floor - 120, 4, 120, '#18181b');
        rect(ctx, x - 6, floor - 122, 16, 6, p.glow);
      }
      break;
    case 'store':
      for (let i = 0; i < 4; i++) {
        const x = i * 120 + 8;
        rect(ctx, x, floor - 140, 104, 140, '#64748b');
        for (let s = 0; s < 5; s++) {
          rect(ctx, x + 4, floor - 132 + s * 26, 96, 4, '#334155');
          for (let k = 0; k < 8; k++)
            rect(
              ctx,
              x + 6 + k * 12,
              floor - 150 + s * 26 + 6,
              9,
              14,
              ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#e879f9'][(k + s + i) % 5],
            );
        }
      }
      rect(ctx, 0, 76, TILE, 14, '#dc2626');
      break;
    case 'parking':
      for (let x = 30; x < TILE; x += 160) {
        rect(ctx, x, 70, 34, floor - 70, '#71717a');
        rect(ctx, x, floor - 70, 34, 16, p.line);
        ctx.fillStyle = '#18181b';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`P${Math.round(x / 160) + 1}`, x + 6, 110);
      }
      for (let x = 100; x < TILE; x += 160) {
        rect(ctx, x, floor - 34, 60, 22, ['#1d4ed8', '#be123c', '#15803d'][((x / 160) % 3) | 0]);
        rect(ctx, x + 10, floor - 46, 38, 14, '#0f172a');
      }
      break;
    case 'sewer':
      for (let x = 0; x < TILE; x += 160) {
        ctx.beginPath();
        ctx.arc(x + 80, floor - 30, 70, Math.PI, 0);
        ctx.lineWidth = 18;
        ctx.strokeStyle = p.mid;
        ctx.stroke();
        rect(ctx, x + 70, floor - 140, 20, 50, '#57534e');
      }
      for (let y = 30; y < floor - 20; y += 16)
        for (let x = (y / 16) % 2 ? 0 : 16; x < TILE; x += 32) rect(ctx, x, y, 30, 1.5, '#1c1917');
      rect(ctx, 0, floor - 14, TILE, 10, `${p.glow}88`);
      break;
    case 'cave':
      for (let i = 0; i < 8; i++) {
        const x = i * 60 + hash(i + 70) * 30;
        wrap((dx) => {
          ctx.beginPath();
          ctx.moveTo(x + dx - 10, floor);
          ctx.lineTo(x + dx, floor - 30 - hash(i) * 40);
          ctx.lineTo(x + dx + 10, floor);
          ctx.fillStyle = `${p.glow}99`;
          ctx.fill();
        });
      }
      break;
    case 'wood':
      for (let i = 0; i < 5; i++) {
        const x = i * 96 + hash(i + 11) * 30;
        rect(ctx, x, 40, 16, floor - 40, '#1c1917');
        ctx.beginPath();
        ctx.arc(x + 8, 60, 40, 0, Math.PI * 2);
        ctx.fillStyle = p.mid;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(0, 90);
      ctx.quadraticCurveTo(TILE / 2, 130, TILE, 90);
      ctx.strokeStyle = p.glow;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    case 'junkyard':
      for (let i = 0; i < 4; i++) {
        const x = i * 120 + 20;
        for (let k = 0; k < 3; k++)
          rect(
            ctx,
            x + k * 6,
            floor - 24 - k * 22,
            80 - k * 12,
            20,
            ['#b91c1c', '#1d4ed8', '#65a30d', '#a16207'][(i + k) % 4],
          );
      }
      rect(ctx, 0, floor - 70, TILE, 2, '#a8a29e');
      break;
    case 'factory':
      for (let i = 0; i < 3; i++) {
        const x = i * 160 + 30;
        rect(ctx, x, floor - 150, 70, 150, '#475569');
        rect(ctx, x + 8, floor - 110, 54, 60, `${p.glow}88`);
        rect(ctx, x - 10, floor - 160, 90, 10, '#64748b');
      }
      for (let x = 0; x < TILE; x += 24) rect(ctx, x, 100, 12, 8, x % 48 ? '#facc15' : '#111827');
      break;
    case 'tower':
      for (let x = 40; x < TILE; x += 200) {
        rect(ctx, x, floor - 90, 4, 90, '#a1a1aa');
        rect(ctx, x - 14, floor - 84, 32, 3, '#a1a1aa');
        rect(ctx, x, floor - 94, 4, 4, '#ef4444');
      }
      rect(ctx, 120, floor - 60, 80, 60, '#3f3f46');
      rect(ctx, 130, floor - 76, 60, 16, '#52525b');
      break;
  }
}

// --- Floor --------------------------------------------------------------------------------------------

function paintGround(ctx: Ctx2D, id: StageId, p: Palette) {
  const floor = FLOOR_SCREEN;
  rect(ctx, 0, floor, TILE, VIEW_HEIGHT - floor, p.ground);
  rect(ctx, 0, floor, TILE, 2, p.line);
  for (let x = 0; x < TILE; x += 40) {
    const kind =
      id === 'store' || id === 'factory' ? 'tile' : id === 'parking' || id === 'street' ? 'stripe' : 'dirt';
    if (kind === 'tile') rect(ctx, x, floor + 2, 1.5, VIEW_HEIGHT - floor, '#00000033');
    else if (kind === 'stripe' && (x / 40) % 2 === 0) rect(ctx, x, floor + 16, 22, 3, p.line);
    else rect(ctx, x + hash(x) * 30, floor + 6 + hash(x + 1) * 18, 4, 2, '#00000044');
  }
}

export const BACKDROP_LAYERS = ['sky', 'far', 'mid', 'ground'] as const;
export type BackdropLayer = (typeof BACKDROP_LAYERS)[number];

/** Paints a procedural layer into a context already scaled to logical pixels (also used by the templates). */
export function paintProceduralLayer(ctx: Ctx2D, id: StageId, layer: BackdropLayer) {
  const p = PALETTES[id];
  if (layer === 'sky') {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_SCREEN);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(1, p.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, TILE, VIEW_HEIGHT);
  } else if (layer === 'far') paintFar(ctx, id, p);
  else if (layer === 'mid') paintMid(ctx, id, p);
  else paintGround(ctx, id, p);
}
