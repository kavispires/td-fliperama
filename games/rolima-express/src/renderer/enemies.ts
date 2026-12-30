/**
 * Enemy carts and critters. Each kind has a placeholder design drawn procedurally (round-topped and stompable,
 * except the clearly spiked `spiky`) unless a drop-in sprite `assets/enemies/<kind>.png` exists (see that
 * folder's README). Defeated enemies tumble off upside down, spinning.
 */
import { loadedImage } from '@shared/preload';
import { ENEMY_HALF_H } from '../engine/constants';
import type { Enemy, EnemyKind } from '../engine/types';
import { alpha, type Ctx2D, glow, oval, text } from './draw';
import { drawEnemyArt } from './enemyArt';

export { ENEMY_COLORS } from './enemyArt';

/** Logical size a sprite is drawn at; its bottom-centre sits on the enemy's wheels. */
export const ENEMY_SPRITE = { width: 32, height: 32 } as const;

const SPRITES = import.meta.glob('../../assets/enemies/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Drop-in enemy sprites, preloaded behind the loading screen. */
export const ENEMY_SPRITE_URLS: readonly string[] = Object.values(SPRITES);

function spriteFor(kind: EnemyKind): HTMLImageElement | undefined {
  const url = SPRITES[`../../assets/enemies/${kind}.png`];
  return url ? loadedImage(url) : undefined;
}

/** Draws one enemy (alive, parked asleep, or tumbling off after a stomp). */
export function drawEnemy(ctx: Ctx2D, e: Enemy, clock: number) {
  if (e.defeated && !e.tumble) return;
  const mood = e.defeated ? 'out' : e.activated ? 'awake' : 'asleep';
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.tumble) {
    ctx.rotate(e.tumble.spin);
    ctx.scale(1, -1);
    ctx.globalAlpha = Math.max(0.2, 1 - e.tumble.age * 0.6);
  } else ctx.rotate(e.angle);
  const sprite = spriteFor(e.kind);
  if (sprite) {
    const { width, height } = ENEMY_SPRITE;
    ctx.drawImage(sprite, -width / 2, ENEMY_HALF_H + 2 - height, width, height);
  } else drawEnemyArt(ctx, e.kind, clock, mood, e.x / 4, e.id);
  ctx.restore();
  if (!e.defeated && !e.activated) {
    const t = (clock * 0.8 + e.id * 0.37) % 1;
    text(ctx, 'z', e.x + 10 + t * 6, e.y - 16 - t * 10, alpha('#ffffff', 1 - t), 7 + t * 3, 'center', '900');
  }
  if (!e.defeated && e.kind === 'spiky') glow(ctx, e.x, e.y - ENEMY_HALF_H - 4, 16, '#ef4444', 0.25);
  if (!e.defeated && e.kind === 'drifter') oval(ctx, e.x, e.y + 34, 9, 2, alpha('#000000', 0.15));
}
