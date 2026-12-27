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

/** What one Biotônico bottle does for a friend, as short pieces: "+1 ♥", "+15% fire rate", "+1 pellet"… */
export function perkParts(perk: TonicPerk, labels: Labels): string[] {
  const parts = [labels.heart];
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

export const perkText = (perk: TonicPerk, labels: Labels) => perkParts(perk, labels).join(' · ');
