/**
 * Writes Rolimã Express' labeled #FF00FF sprite templates, each over a faint copy of the procedural art:
 * one 3-cell car sheet per car (`assets/cars/_template/<id>.png`), one 3-frame rider sheet per friend and chase
 * villain (`assets/riders/_template/<id>.png`), one enemy sprite per kind (`assets/enemies/_template/<kind>.png`)
 * and the objects and effects sheets (`assets/objects/_template/objects.png`, `assets/effects/_template/effects.png`).
 * Run with `yarn templates:rolima-express`, paint over a copy, clear the magenta and the guides, then save it
 * one folder up under the same name.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import { ALL_FRIEND_IDS, VILLAIN_NAMES } from '../src/engine/characters';
import { ENEMY_HALF_H, ENEMY_HALF_W } from '../src/engine/constants';
import type { EnemyKind, FriendId, VillainId } from '../src/engine/types';
import {
  CAR_CELL,
  CAR_HUBS,
  CAR_SEATS,
  type CarPaint,
  drawCarBackArt,
  drawCarBodyArt,
  drawWheelArt,
  PLAYER_CAR,
  RIVAL_COLORS,
  WHEEL_RADIUS,
} from '../src/renderer/carArt';
import type { CarSheetId } from '../src/renderer/cars';
import type { Ctx2D } from '../src/renderer/draw';
import {
  drawEffectCellArt,
  EFFECT_CELLS,
  EFFECT_GRID,
  EFFECT_SPAN,
  UNTINTED_EFFECTS,
} from '../src/renderer/effectArt';
import { drawEnemyArt, ENEMY_COLORS } from '../src/renderer/enemyArt';
import { RIDER_LOOKS } from '../src/renderer/looks';
import { drawObjectArt, OBJECT_CELLS, OBJECT_GRID } from '../src/renderer/objectArt';
import { drawRiderArt, RIDER_CELL, RIDER_FRAME, type RiderFrame } from '../src/renderer/riderArt';

const here = dirname(fileURLToPath(import.meta.url));
/** Template pixels per logical game pixel (96×128 rider frames, 128×128 enemies). */
const SCALE = 4;
const GHOST_ALPHA = 0.3;

const MAGENTA = '#FF00FF';
const CELL_BORDER = '#a000a0';
const RAIL = '#ff2020';
const GUIDE = '#00e5ff';

function write(path: string, data: Buffer) {
  const out = resolve(here, '../assets', path);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, data);
  console.log(`Wrote ${out}`);
}

function label(ctx: SKRSContext2D, value: string, x: number, y: number, size = 11) {
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(value, x, y);
}

const FRAME_NAMES: Record<RiderFrame, string> = {
  [RIDER_FRAME.riding]: '1. riding',
  [RIDER_FRAME.handsUp]: '2. hands up',
  [RIDER_FRAME.scared]: '3. scared',
};

function riderTemplate(id: FriendId | VillainId): Buffer {
  const cw = RIDER_CELL.width * SCALE;
  const ch = RIDER_CELL.height * SCALE;
  const hipX = RIDER_CELL.hipX * SCALE;
  const hipY = RIDER_CELL.hipY * SCALE;
  const canvas = createCanvas(cw * 3, ch);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(0, 0, cw * 3, ch);
  for (const frame of [RIDER_FRAME.riding, RIDER_FRAME.handsUp, RIDER_FRAME.scared] as const) {
    const x0 = frame * cw;
    ctx.save();
    ctx.globalAlpha = GHOST_ALPHA;
    ctx.translate(x0 + hipX, hipY);
    ctx.scale(SCALE, SCALE);
    drawRiderArt(ctx as unknown as Ctx2D, RIDER_LOOKS[id], frame);
    ctx.restore();
    // Below the hip the car's tub covers the rider.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(x0, hipY, cw, ch - hipY);
    ctx.strokeStyle = RAIL;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, hipY + 0.5);
    ctx.lineTo(x0 + cw, hipY + 0.5);
    ctx.stroke();
    ctx.strokeStyle = GUIDE;
    ctx.beginPath();
    ctx.moveTo(x0 + hipX - 6, hipY + 0.5);
    ctx.lineTo(x0 + hipX + 6, hipY + 0.5);
    ctx.moveTo(x0 + hipX + 0.5, hipY - 6);
    ctx.lineTo(x0 + hipX + 0.5, hipY + 6);
    ctx.stroke();
    ctx.strokeStyle = CELL_BORDER;
    ctx.strokeRect(x0 + 0.5, 0.5, cw - 1, ch - 1);
    label(ctx, FRAME_NAMES[frame], x0 + 4, 13);
    label(ctx, 'hip ▸ seat', x0 + 4, ch - 4, 9);
  }
  return canvas.toBuffer('image/png');
}

function crosshair(ctx: SKRSContext2D, x: number, y: number, r = 6) {
  ctx.beginPath();
  ctx.moveTo(x - r, y + 0.5);
  ctx.lineTo(x + r, y + 0.5);
  ctx.moveTo(x + 0.5, y - r);
  ctx.lineTo(x + 0.5, y + r);
  ctx.stroke();
}

const CAR_PAINT: Record<CarSheetId, CarPaint> = {
  player: { body: PLAYER_CAR, golden: false },
  golden: { body: '#facc15', golden: true },
  rival_1: { body: RIVAL_COLORS[0], golden: false },
  rival_2: { body: RIVAL_COLORS[1], golden: false },
  rival_3: { body: RIVAL_COLORS[2], golden: false },
  rival_4: { body: RIVAL_COLORS[3], golden: false },
  rival_5: { body: RIVAL_COLORS[4], golden: false },
};

const CAR_CELLS = ['1. seat backs (behind riders)', '2. body (over riders)', '3. wheel (spins)'] as const;

function carTemplate(id: CarSheetId): Buffer {
  const cw = CAR_CELL.width * SCALE;
  const ch = CAR_CELL.height * SCALE;
  const ox = CAR_CELL.originX * SCALE;
  const oy = CAR_CELL.originY * SCALE;
  const paint = CAR_PAINT[id];
  const canvas = createCanvas(cw * 3, ch);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(0, 0, cw * 3, ch);
  CAR_CELLS.forEach((name, i) => {
    const x0 = i * cw;
    const art = ctx as unknown as Ctx2D;
    ctx.save();
    ctx.globalAlpha = GHOST_ALPHA;
    if (i === 2) {
      ctx.translate(x0 + cw / 2, ch / 2);
      ctx.scale(SCALE, SCALE);
      drawWheelArt(art, 0.4);
    } else {
      ctx.translate(x0 + ox, oy);
      ctx.scale(SCALE, SCALE);
      if (i === 0) drawCarBackArt(art, paint);
      else {
        drawCarBodyArt(art, paint);
        for (const hub of CAR_HUBS) {
          ctx.save();
          ctx.translate(hub.x, hub.y);
          drawWheelArt(art, 0.4 + hub.x);
          ctx.restore();
        }
      }
    }
    ctx.restore();
    ctx.lineWidth = 1;
    ctx.strokeStyle = GUIDE;
    if (i === 2) {
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x0 + cw / 2, ch / 2, WHEEL_RADIUS * SCALE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      crosshair(ctx, x0 + cw / 2, ch / 2, 4);
      label(ctx, 'hub = cell centre', x0 + 4, ch - 4, 9);
    } else {
      const wheelBottom = oy + (CAR_HUBS[0].y + WHEEL_RADIUS) * SCALE;
      ctx.strokeStyle = RAIL;
      ctx.beginPath();
      ctx.moveTo(x0, wheelBottom + 0.5);
      ctx.lineTo(x0 + cw, wheelBottom + 0.5);
      ctx.stroke();
      ctx.strokeStyle = GUIDE;
      for (const seat of [CAR_SEATS.back, CAR_SEATS.front])
        crosshair(ctx, x0 + ox + seat.x * SCALE, oy + seat.y * SCALE);
      if (i === 1) {
        ctx.setLineDash([3, 3]);
        for (const hub of CAR_HUBS) {
          ctx.beginPath();
          ctx.arc(x0 + ox + hub.x * SCALE, oy + hub.y * SCALE, WHEEL_RADIUS * SCALE, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        label(ctx, 'leave the hubs empty', x0 + 4, ch - 4, 9);
      } else label(ctx, '+ = rider hips', x0 + 4, ch - 4, 9);
    }
    ctx.strokeStyle = CELL_BORDER;
    ctx.strokeRect(x0 + 0.5, 0.5, cw - 1, ch - 1);
    label(ctx, name, x0 + 4, 13);
  });
  label(ctx, id, 4, 26, 9);
  return canvas.toBuffer('image/png');
}

const ENEMY_HINTS: Record<EnemyKind, string> = {
  cruiser: 'stomp the dome',
  spring_cruiser: 'springboard roof',
  drifter: 'floats, stompable',
  tosser: 'holds a barrel',
  spiky: 'SPIKES: jump over',
};

function enemyTemplate(kind: EnemyKind): Buffer {
  const size = 32 * SCALE;
  // The game draws the 32×32 sprite with its centre-x and bottom edge 2 px below the wheel line.
  const originX = size / 2;
  const originY = size - (ENEMY_HALF_H + 2) * SCALE;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.globalAlpha = GHOST_ALPHA;
  ctx.translate(originX, originY);
  ctx.scale(SCALE, SCALE);
  drawEnemyArt(ctx as unknown as Ctx2D, kind, 0, 'awake');
  ctx.restore();
  ctx.strokeStyle = RAIL;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, size - 0.5);
  ctx.lineTo(size, size - 0.5);
  ctx.stroke();
  ctx.strokeStyle = kind === 'spiky' ? RAIL : GUIDE;
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(
    originX - ENEMY_HALF_W * SCALE,
    originY - ENEMY_HALF_H * SCALE,
    ENEMY_HALF_W * 2 * SCALE,
    ENEMY_HALF_H * 2 * SCALE,
  );
  ctx.setLineDash([]);
  ctx.strokeStyle = CELL_BORDER;
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  label(ctx, kind, 4, 13);
  label(ctx, ENEMY_HINTS[kind], 4, 25, 9);
  return canvas.toBuffer('image/png');
}

for (const id of Object.keys(CAR_PAINT) as CarSheetId[]) write(`cars/_template/${id}.png`, carTemplate(id));
for (const id of [...ALL_FRIEND_IDS, ...(Object.keys(VILLAIN_NAMES) as VillainId[])])
  write(`riders/_template/${id}.png`, riderTemplate(id));
for (const kind of Object.keys(ENEMY_COLORS) as EnemyKind[])
  write(`enemies/_template/${kind}.png`, enemyTemplate(kind));

/** A grid sheet template: each cell numbered and named, its centre marked, the ghost art drawn at `SCALE`. */
function gridTemplate(
  cells: readonly string[],
  grid: { columns: number; rows: number; cell: number },
  ghost: (ctx: Ctx2D, id: string) => void,
  note: (id: string) => string,
  span?: number,
): Buffer {
  const size = grid.cell * SCALE;
  const canvas = createCanvas(size * grid.columns, size * grid.rows);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = MAGENTA;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  cells.forEach((id, i) => {
    const x0 = (i % grid.columns) * size;
    const y0 = Math.floor(i / grid.columns) * size;
    ctx.save();
    ctx.globalAlpha = GHOST_ALPHA;
    ctx.translate(x0 + size / 2, y0 + size / 2);
    ctx.scale(SCALE, SCALE);
    ghost(ctx as unknown as Ctx2D, id);
    ctx.restore();
    ctx.lineWidth = 1;
    ctx.strokeStyle = GUIDE;
    crosshair(ctx, x0 + size / 2, y0 + size / 2, 4);
    if (span) {
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(
        x0 + (size - span * SCALE) / 2,
        y0 + (size - span * SCALE) / 2,
        span * SCALE,
        span * SCALE,
      );
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = CELL_BORDER;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, size - 1, size - 1);
    label(ctx, `${i + 1}. ${id}`, x0 + 4, y0 + 13);
    label(ctx, note(id), x0 + 4, y0 + size - 4, 9);
  });
  for (let i = cells.length; i < grid.columns * grid.rows; i++) {
    const x0 = (i % grid.columns) * size;
    const y0 = Math.floor(i / grid.columns) * size;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x0, y0, size, size);
    label(ctx, '(unused)', x0 + 4, y0 + 13);
  }
  return canvas.toBuffer('image/png');
}

write(
  'objects/_template/objects.png',
  gridTemplate(
    OBJECT_CELLS,
    OBJECT_GRID,
    (ctx, id) => drawObjectArt(ctx, id as (typeof OBJECT_CELLS)[number]),
    (id) =>
      id === 'coin' ? 'face-on (game spins it)' : id === 'barrel' ? 'rolls (game spins it)' : '+ = centre',
  ),
);
write(
  'effects/_template/effects.png',
  gridTemplate(
    EFFECT_CELLS,
    EFFECT_GRID,
    (ctx, id) => drawEffectCellArt(ctx, id as (typeof EFFECT_CELLS)[number]),
    (id) =>
      UNTINTED_EFFECTS.has(id as (typeof EFFECT_CELLS)[number]) ? 'own colours' : 'paint WHITE (tinted)',
    EFFECT_SPAN,
  ),
);
