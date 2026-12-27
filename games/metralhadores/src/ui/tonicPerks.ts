import type { TonicPerk } from '../engine/weapons';
import type { MetralhadoresText } from '../i18n/text';

type Labels = MetralhadoresText['perks'];

const PERCENT = [
  'damage',
  'fireRate',
  'moveSpeed',
  'dashCooldown',
  'projectileSpeed',
  'splash',
  'burn',
  'homing',
  'radius',
] as const;
const COUNT = ['range', 'pellets', 'pierce', 'ricochets', 'bounces', 'burnTime', 'critEveryN'] as const;
const ORDER: readonly (keyof TonicPerk)[] = [
  'pellets',
  'damage',
  'fireRate',
  'range',
  'pierce',
  'ricochets',
  'bounces',
  'splash',
  'burn',
  'burnTime',
  'critEveryN',
  'radius',
  'homing',
  'projectileSpeed',
  'moveSpeed',
  'dashCooldown',
];

/**
 * What Biotônico does for a friend, as short pieces: "+1 ♥", "+15% fire rate", "+1 pellet"… One bottle's perk
 * by default; pass a `tonicTotal` and the bottle count for the sum so far.
 */
export function perkParts(perk: TonicPerk, labels: Labels, bottles = 1): string[] {
  const parts = [labels.heart(bottles)];
  for (const key of ORDER) {
    const value = perk[key];
    if (!value) continue;
    if ((PERCENT as readonly string[]).includes(key))
      parts.push(labels[key as (typeof PERCENT)[number]](Math.round(value * 100)));
    else if ((COUNT as readonly string[]).includes(key))
      parts.push(labels[key as (typeof COUNT)[number]](value));
  }
  return parts;
}

export const perkText = (perk: TonicPerk, labels: Labels, bottles = 1) =>
  perkParts(perk, labels, bottles).join(' · ');
