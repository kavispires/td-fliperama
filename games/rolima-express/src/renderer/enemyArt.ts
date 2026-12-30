/**
 * The placeholder enemy designs (round-topped and stompable, except the clearly spiked `spiky`). Kept free of
 * asset globs so the template script can draw them under Node.
 */
import { ENEMY_HALF_H, ENEMY_HALF_W } from '../engine/constants';
import type { EnemyKind } from '../engine/types';
import { alpha, type Ctx2D, circle, dark, line, oval, poly, rect, roundRect } from './draw';

/** Body colour per kind (also used for smash debris). */
export const ENEMY_COLORS: Record<EnemyKind, string> = {
  cruiser: '#f97316',
  spring_cruiser: '#22c55e',
  drifter: '#a855f7',
  tosser: '#3b82f6',
  spiky: '#475569',
};

function eyes(ctx: Ctx2D, x: number, y: number, mode: 'awake' | 'asleep' | 'out' | 'angry') {
  for (const dx of [-3.5, 3.5]) {
    if (mode === 'asleep') {
      line(ctx, x + dx - 2, y, x + dx + 2, y, '#111827', 1.2);
      continue;
    }
    if (mode === 'out') {
      line(ctx, x + dx - 1.8, y - 1.8, x + dx + 1.8, y + 1.8, '#111827', 1.1);
      line(ctx, x + dx + 1.8, y - 1.8, x + dx - 1.8, y + 1.8, '#111827', 1.1);
      continue;
    }
    circle(ctx, x + dx, y, 2.6, '#ffffff', '#111827', 0.6);
    circle(ctx, x + dx + 0.9, y + 0.3, 1.2, '#111827');
  }
  if (mode === 'angry') {
    line(ctx, x - 6, y - 4.5, x - 1.5, y - 2.5, '#111827', 1.3);
    line(ctx, x + 6, y - 4.5, x + 1.5, y - 2.5, '#111827', 1.3);
  }
}

function wheels(ctx: Ctx2D, spin: number) {
  for (const wx of [-8, 8]) {
    circle(ctx, wx, ENEMY_HALF_H - 1, 3, '#374151', '#111827');
    const a = spin + wx;
    circle(ctx, wx + Math.cos(a) * 1.5, ENEMY_HALF_H - 1 + Math.sin(a) * 1.5, 0.6, '#e5e7eb');
  }
}

/** A round-topped cart body: flat bottom, dome roof. */
function domeCart(ctx: Ctx2D, body: string) {
  const w = ENEMY_HALF_W;
  ctx.beginPath();
  ctx.moveTo(-w, ENEMY_HALF_H - 3);
  ctx.lineTo(-w, 0);
  ctx.bezierCurveTo(-w, -ENEMY_HALF_H - 5, w, -ENEMY_HALF_H - 5, w, 0);
  ctx.lineTo(w, ENEMY_HALF_H - 3);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = dark(body, 0.5);
  ctx.lineWidth = 1;
  ctx.stroke();
  oval(ctx, -4, -ENEMY_HALF_H + 1, 5, 2.2, alpha('#ffffff', 0.45), -0.3);
  rect(ctx, -w, 3, w * 2, 2, dark(body, 0.3));
}

export type EnemyMood = 'awake' | 'asleep' | 'out';

/**
 * The placeholder enemy, centred on (0, 0) with its wheels on `ENEMY_HALF_H`, facing right. `spin` turns the
 * wheels and `seed` offsets the drifter's wobble.
 */
export function drawEnemyArt(
  ctx: Ctx2D,
  kind: EnemyKind,
  clock: number,
  mood: EnemyMood,
  spin = 0,
  seed = 0,
) {
  const body = ENEMY_COLORS[kind];
  switch (kind) {
    case 'cruiser':
      domeCart(ctx, body);
      eyes(ctx, 3, -2, mood);
      wheels(ctx, spin);
      break;
    case 'spring_cruiser': {
      domeCart(ctx, body);
      // A springboard on the roof: stomping it bounces the car extra high.
      const squash = mood === 'out' ? 0 : Math.abs(Math.sin(clock * 6)) * 1.5;
      for (let k = 0; k < 3; k++)
        oval(ctx, 0, -ENEMY_HALF_H - 2 - k * 2.4 + squash * (k / 3), 5, 1.4, k % 2 ? '#e5e7eb' : '#94a3b8');
      roundRect(ctx, -7, -ENEMY_HALF_H - 10 + squash, 14, 3, 1.5, '#facc15', '#a16207');
      eyes(ctx, 3, -1, mood);
      wheels(ctx, spin);
      break;
    }
    case 'drifter': {
      // A floating jelly-blob with a little propeller and dangling tendrils.
      const wobble = Math.sin(clock * 5 + seed) * 1.2;
      for (let k = -2; k <= 2; k++)
        line(ctx, k * 4, 4, k * 4 + Math.sin(clock * 6 + k) * 2, 11 + Math.abs(k), dark(body, 0.2), 1.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, ENEMY_HALF_W + wobble * 0.5, ENEMY_HALF_H - wobble * 0.3, 0, Math.PI, 0);
      ctx.lineTo(ENEMY_HALF_W, 5);
      ctx.lineTo(-ENEMY_HALF_W, 5);
      ctx.closePath();
      ctx.fillStyle = body;
      ctx.fill();
      ctx.strokeStyle = dark(body, 0.5);
      ctx.lineWidth = 1;
      ctx.stroke();
      oval(ctx, -4, -5, 4, 2, alpha('#ffffff', 0.45), -0.3);
      line(ctx, 0, -ENEMY_HALF_H, 0, -ENEMY_HALF_H - 4, '#334155', 1.2);
      const blade = Math.cos(clock * 30) * 7;
      oval(ctx, 0, -ENEMY_HALF_H - 4, Math.abs(blade) + 0.5, 1.2, '#e2e8f0');
      eyes(ctx, 2, -1, mood);
      break;
    }
    case 'tosser': {
      domeCart(ctx, body);
      // A barrel held overhead on a stubby arm.
      const lift = Math.sin(clock * 4) * 1.5;
      line(ctx, -2, -6, -6, -ENEMY_HALF_H - 4 + lift, dark(body, 0.4), 2);
      circle(ctx, -6, -ENEMY_HALF_H - 8 + lift, 4.5, '#92400e', '#451a03');
      line(ctx, -10.5, -ENEMY_HALF_H - 8 + lift, -1.5, -ENEMY_HALF_H - 8 + lift, '#451a03', 0.8);
      eyes(ctx, 4, -2, mood);
      wheels(ctx, spin);
      break;
    }
    case 'spiky': {
      // Clearly not stompable: a steel cart crowned with bright spikes and a hazard band.
      const n = 6;
      for (let i = 0; i < n; i++) {
        const sx = -ENEMY_HALF_W + 2 + (i * (ENEMY_HALF_W * 2 - 4)) / (n - 1);
        const tip = -ENEMY_HALF_H - 8 - (i % 2) * 2;
        poly(ctx, [sx - 3, -ENEMY_HALF_H + 2, sx, tip, sx + 3, -ENEMY_HALF_H + 2], '#e2e8f0', '#475569', 0.6);
        line(ctx, sx, tip, sx, tip + 2, '#ef4444', 1);
      }
      roundRect(ctx, -ENEMY_HALF_W, -ENEMY_HALF_H + 1, ENEMY_HALF_W * 2, ENEMY_HALF_H * 2 - 4, 3, body);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.rect(-ENEMY_HALF_W, 3, ENEMY_HALF_W * 2, 3);
      ctx.clip();
      rect(ctx, -ENEMY_HALF_W, 3, ENEMY_HALF_W * 2, 3, '#facc15');
      for (let sx = -ENEMY_HALF_W - 3; sx < ENEMY_HALF_W; sx += 5)
        poly(ctx, [sx, 6, sx + 3, 3, sx + 5, 3, sx + 2, 6], '#111827');
      ctx.restore();
      eyes(ctx, 3, -3, mood === 'awake' ? 'angry' : mood);
      wheels(ctx, spin);
      break;
    }
  }
}
