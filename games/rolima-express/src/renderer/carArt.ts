/**
 * The procedural 2-seat coaster car, split into the layers a drop-in sheet replaces: seat backs (behind the
 * riders), the body (tub, lap bar, decals, chassis; in front of them) and one wheel (drawn at each hub and
 * spun). Kept free of asset globs so the template script can draw it under Node.
 */
import { type Ctx2D, circle, dark, light, line, rect, roundRect, star, TAU } from './draw';

/** Body colour of the player's car. */
export const PLAYER_CAR = '#e11d48';
/** Body colours of the 5 rival carts. */
export const RIVAL_COLORS = ['#ef4444', '#22c55e', '#a855f7', '#3b82f6', '#f59e0b'] as const;

/**
 * Logical size of one sheet cell, and where the car's centre sits inside it. The game draws the back and body
 * cells with that point on the car's centre, and the wheel cell centred on each hub.
 */
export const CAR_CELL = { width: 48, height: 32, originX: 24, originY: 18 } as const;
/** Wheel hubs and seat hip points, relative to the car's centre. */
export const CAR_HUBS = [
  { x: -12, y: 9.5 },
  { x: 12, y: 9.5 },
] as const;
export const WHEEL_RADIUS = 3.2;
export const CAR_SEATS = { back: { x: -9, y: -2 }, front: { x: 5, y: -2 } } as const;

export type CarPaint = { body: string; golden: boolean };

export function drawCarBackArt(ctx: Ctx2D, { body }: CarPaint) {
  roundRect(ctx, -17, -13, 6, 12, 2, dark(body, 0.5));
  roundRect(ctx, -3, -13, 6, 12, 2, dark(body, 0.5));
}

export function drawCarBodyArt(ctx: Ctx2D, { body, golden }: CarPaint) {
  line(ctx, -6, -4, 13, -4, '#cbd5e1', 1.2);
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(13, -5);
  ctx.quadraticCurveTo(21, -5, 21, 2);
  ctx.lineTo(19, 8);
  ctx.lineTo(-19, 8);
  ctx.quadraticCurveTo(-21, 8, -21, 5);
  ctx.closePath();
  if (golden) {
    const g = ctx.createLinearGradient(0, -5, 0, 8);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.5, '#facc15');
    g.addColorStop(1, '#ca8a04');
    ctx.fillStyle = g;
  } else ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = golden ? '#a16207' : dark(body, 0.45);
  ctx.lineWidth = 1;
  ctx.stroke();
  rect(ctx, -20, -5, 33, 1.6, light(body, 0.35));
  rect(ctx, -19, 2, 38, 2, golden ? '#fef9c3' : '#f8fafc');
  star(ctx, -12, -0.5, 2.6, golden ? '#fff7ed' : '#fde047');
  circle(ctx, 19.5, 0, 1.8, '#fef9c3');
  rect(ctx, -17, 8, 34, 2, '#1f2937');
}

/** One rolimã wheel centred on (0, 0), turned by `spin`. */
export function drawWheelArt(ctx: Ctx2D, spin: number) {
  circle(ctx, 0, 0, WHEEL_RADIUS, '#374151', '#111827');
  circle(ctx, 0, 0, 1.6, '#cbd5e1');
  for (let i = 0; i < 3; i++) {
    const ang = spin + (i * TAU) / 3;
    circle(ctx, Math.cos(ang) * 2.2, Math.sin(ang) * 2.2, 0.55, '#e5e7eb');
  }
}
