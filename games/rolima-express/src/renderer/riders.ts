/**
 * Seated riders. Each friend has 3 frames (riding, hands up, scared), drawn procedurally from `RIDER_LOOKS`
 * unless a drop-in sheet `assets/riders/<id>.png` exists (see that folder's README): 3 equal cells side by
 * side, 3:4 each, the hip point at 50 % across and 87.5 % down.
 */
import { loadedImage } from '@shared/preload';
import type { FriendId, VillainId } from '../engine/types';
import { alpha, type Ctx2D, circle, dark, line, oval, poly, rect } from './draw';
import { RIDER_LOOKS, type RiderLook } from './looks';

export type RiderFrame = 0 | 1 | 2;
export const RIDER_FRAME = { riding: 0, handsUp: 1, scared: 2 } as const;

/** Logical size a sprite cell is drawn at, and where its hip point sits inside the cell. */
export const RIDER_CELL = { width: 24, height: 32, hipX: 12, hipY: 28 } as const;

const SHEETS = import.meta.glob('../../assets/riders/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Drop-in rider sheets, preloaded behind the loading screen. */
export const RIDER_SPRITE_URLS: readonly string[] = Object.values(SHEETS);

function sheetFor(id: string): HTMLImageElement | undefined {
  const url = SHEETS[`../../assets/riders/${id}.png`];
  return url ? loadedImage(url) : undefined;
}

function drawHair(ctx: Ctx2D, look: RiderLook, hx: number, hy: number, r: number, wind: number) {
  const h = look.hair;
  const back = -wind * 2;
  switch (look.hairStyle) {
    case 'afro':
      circle(ctx, hx - 1 + back * 0.3, hy - 2, r * 1.45, h);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i * Math.PI) / 6;
        circle(ctx, hx - 1 + Math.cos(a) * r * 1.3, hy - 2 + Math.sin(a) * r * 1.2, r * 0.45, h);
      }
      break;
    case 'big_wild':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.8 + (i * Math.PI * 1.4) / 8;
        circle(ctx, hx - 1 + Math.cos(a) * r * 1.35 + back, hy - 1 + Math.sin(a) * r * 1.3, r * 0.65, h);
      }
      break;
    case 'long_straight':
      poly(
        ctx,
        [
          hx - r * 0.9,
          hy - r * 0.6,
          hx + r * 0.4,
          hy - r,
          hx - r * 0.4 + back,
          hy + r * 2.2,
          hx - r * 1.5 + back * 1.4,
          hy + r * 2,
        ],
        h,
      );
      break;
    case 'side_swept':
      poly(
        ctx,
        [
          hx - r,
          hy - r * 0.3,
          hx + r * 0.2,
          hy - r,
          hx - r * 0.5 + back,
          hy + r * 1.6,
          hx - r * 1.4 + back * 1.4,
          hy + r * 1.4,
        ],
        h,
      );
      break;
    case 'shoulder':
    case 'bob':
      poly(
        ctx,
        [
          hx - r * 1.05,
          hy - r * 0.4,
          hx + r * 0.3,
          hy - r,
          hx - r * 0.2 + back,
          hy + r * (look.hairStyle === 'bob' ? 0.9 : 1.4),
          hx - r * 1.2 + back * 1.3,
          hy + r * (look.hairStyle === 'bob' ? 0.9 : 1.4),
        ],
        h,
      );
      break;
    case 'ponytail':
      circle(ctx, hx - r * 0.2, hy - r * 1.1, r * 0.55, h);
      poly(
        ctx,
        [
          hx - r * 0.5,
          hy - r * 1.3,
          hx - r * 0.1,
          hy - r * 1.2,
          hx - r * 1.6 + back * 1.6,
          hy + r * 0.4,
          hx - r * 1.9 + back * 1.6,
          hy - r * 0.1,
        ],
        h,
      );
      for (let i = 0; i < 3; i++)
        circle(ctx, hx - r * 1.5 + back * 1.6 - i, hy - r * 0.2 + i * 1.6, r * 0.4, h);
      break;
    case 'strands':
      poly(
        ctx,
        [
          hx - r,
          hy - r * 0.3,
          hx + r * 0.3,
          hy - r,
          hx - r * 0.3 + back,
          hy + r * 1.8,
          hx - r * 1.3 + back * 1.4,
          hy + r * 1.7,
        ],
        h,
      );
      if (look.hairAccent)
        line(ctx, hx - r * 0.6, hy - r * 0.6, hx - r * 0.9 + back * 1.2, hy + r * 1.6, look.hairAccent, 1.2);
      break;
    case 'tight_curly':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.75 + (i * Math.PI * 1.2) / 8;
        circle(ctx, hx + Math.cos(a) * r * 1.05, hy + Math.sin(a) * r * 1.05, r * 0.38, h);
      }
      for (let i = 0; i < 3; i++) circle(ctx, hx - r * 1.1, hy + i * 1.5, r * 0.35, h);
      break;
    case 'med_curly':
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * 0.85 + (i * Math.PI * 1.1) / 6;
        circle(ctx, hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.95, r * 0.45, h);
      }
      break;
    default:
      break;
  }
}

function drawHairCap(ctx: Ctx2D, look: RiderLook, hx: number, hy: number, r: number) {
  if (look.hairStyle === 'bald' || look.hairStyle === 'afro' || look.hairStyle === 'big_wild') {
    if (look.hairStyle === 'bald') {
      oval(ctx, hx - r * 0.2, hy - r * 0.55, r * 0.35, r * 0.18, alpha('#ffffff', 0.35));
    }
    if (look.hairAccent)
      line(ctx, hx - r * 0.4, hy - r * 1.6, hx + r * 0.3, hy - r * 0.9, look.hairAccent, 1.4);
    return;
  }
  ctx.beginPath();
  ctx.arc(hx, hy, r * 1.04, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineTo(hx + r * 0.9, hy - r * 0.2);
  ctx.quadraticCurveTo(hx + r * 0.2, hy - r * 0.55, hx - r * 0.4, hy - r * 0.2);
  ctx.closePath();
  ctx.fillStyle = look.hair;
  ctx.fill();
  if (look.hairStyle === 'short') rect(ctx, hx - r * 1.02, hy - r * 0.4, r * 0.5, r * 0.8, look.hair);
  if (look.hairStyle === 'side_swept')
    poly(
      ctx,
      [hx - r * 0.2, hy - r * 1.05, hx + r * 1.05, hy - r * 0.5, hx + r * 0.7, hy - r * 0.05],
      look.hair,
    );
  if (look.bow) {
    poly(ctx, [hx - r * 0.3, hy - r * 1.0, hx - r * 1.1, hy - r * 1.5, hx - r * 1.1, hy - r * 0.5], look.bow);
    poly(ctx, [hx - r * 0.3, hy - r * 1.0, hx + r * 0.5, hy - r * 1.5, hx + r * 0.5, hy - r * 0.5], look.bow);
    circle(ctx, hx - r * 0.3, hy - r, r * 0.25, dark(look.bow, 0.2));
  }
}

/** The procedural rider, hip point at (0, 0), facing right. */
function drawProcedural(ctx: Ctx2D, look: RiderLook, frame: RiderFrame) {
  const r = 5;
  const hx = 1;
  const hy = -15;
  const wind = frame === RIDER_FRAME.scared ? 1.5 : frame === RIDER_FRAME.handsUp ? 1 : 0.4;
  drawHair(ctx, look, hx, hy, r, wind);
  // Torso.
  poly(ctx, [-4.5, 0, 4.5, 0, 4, -10, -3.5, -10], look.outfit);
  rect(ctx, -4.5, -3, 9, 1.6, look.trim);
  poly(ctx, [-1.5, -10, 2.5, -10, 0.5, -7.5], look.trim);
  // Arms.
  const sx = 1;
  const sy = -8.5;
  const arm = (ex: number, ey: number) => {
    line(ctx, sx, sy, ex, ey, look.outfit, 2.6);
    circle(ctx, ex, ey, 1.5, look.skin);
  };
  if (frame === RIDER_FRAME.handsUp) {
    arm(-4, -23);
    arm(5, -24);
  } else if (frame === RIDER_FRAME.scared) {
    arm(4, -14);
    arm(7, -12.5);
  } else arm(8, -3);
  // Neck and head.
  rect(ctx, -0.5, -11.5, 3, 2.5, dark(look.skin, 0.1));
  circle(ctx, hx, hy, r, look.skin);
  if (look.beard)
    poly(
      ctx,
      [hx - 1, hy + 1, hx + r, hy + 0.5, hx + r * 0.8, hy + r * 0.9, hx + 1, hy + r + 0.6],
      look.hair,
    );
  drawHairCap(ctx, look, hx, hy, r);
  // Face (three-quarter view, looking ahead).
  const ex = hx + 2.6;
  const ey = hy - 0.5;
  if (frame === RIDER_FRAME.scared) {
    circle(ctx, ex - 0.4, ey, 1.4, '#ffffff');
    circle(ctx, ex + 2.2, ey, 1.2, '#ffffff');
    circle(ctx, ex - 0.1, ey, 0.6, '#111827');
    circle(ctx, ex + 2.4, ey, 0.55, '#111827');
    oval(ctx, ex + 1, hy + 3.2, 1.1, 1.5, '#7f1d1d');
  } else {
    circle(ctx, ex - 0.4, ey, 0.75, '#111827');
    circle(ctx, ex + 2.2, ey, 0.7, '#111827');
    ctx.beginPath();
    ctx.arc(ex + 1, hy + 2, frame === RIDER_FRAME.handsUp ? 1.9 : 1.4, 0.15 * Math.PI, 0.85 * Math.PI);
    if (frame === RIDER_FRAME.handsUp) {
      ctx.fillStyle = '#7f1d1d';
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  if (look.glasses) {
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(ex - 1.8, ey - 1.2, 2.6, 2.2);
    ctx.strokeRect(ex + 1.1, ey - 1.2, 2.4, 2.2);
  }
  circle(ctx, ex + 3.4, hy + 1.6, 0.9, alpha('#f87171', 0.45));
}

/**
 * Draws a seated rider with the hip point at (`x`, `y`) in the current transform. Uses the drop-in sheet when
 * one is loaded, otherwise the procedural look.
 */
export function drawRider(ctx: Ctx2D, id: FriendId | VillainId, frame: RiderFrame, x: number, y: number) {
  const sheet = sheetFor(id);
  if (sheet) {
    const cw = sheet.width / 3;
    ctx.drawImage(
      sheet,
      cw * frame,
      0,
      cw,
      sheet.height,
      x - RIDER_CELL.hipX,
      y - RIDER_CELL.hipY,
      RIDER_CELL.width,
      RIDER_CELL.height,
    );
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  drawProcedural(ctx, RIDER_LOOKS[id], frame);
  ctx.restore();
}
