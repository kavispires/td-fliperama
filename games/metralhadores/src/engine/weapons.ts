import { BURN_DPS, TONIC_MAX } from './constants';
import type { CharacterId, Player, WeaponSpec } from './types';

/**
 * The twelve signature guns (spec §5, plus the Extended Roster). DPS is kept within ~10% of Flaviane's 65 so every friend can clear
 * every stage; the quirks (splash, pierce, burn, crits) decide where each one shines.
 */
export const WEAPONS: Record<CharacterId, WeaponSpec> = {
  flaviane: {
    id: 'flaviane',
    shot: 'tracer',
    damage: 10,
    fireRate: 6.5,
    range: 340,
    projectileSpeed: 520,
    pellets: 1,
    spreadDeg: 0,
    knockback: 40,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  maris: {
    id: 'maris',
    shot: 'smg',
    damage: 6.6,
    fireRate: 12,
    range: 270,
    projectileSpeed: 480,
    pellets: 1,
    spreadDeg: 5,
    knockback: 14,
    moveSpeedMult: 1.2,
    dashCooldown: 0.6,
  },
  didigo: {
    id: 'didigo',
    shot: 'pellet',
    damage: 16.5,
    fireRate: 2.8,
    range: 240,
    projectileSpeed: 470,
    pellets: 3,
    spreadDeg: 16,
    knockback: 70,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  // Circus burst for swarms: five confetti stars that pop in small bursts.
  bia: {
    id: 'bia',
    shot: 'confetti',
    damage: 15,
    fireRate: 1.45,
    range: 240,
    projectileSpeed: 420,
    pellets: 5,
    spreadDeg: 20,
    splashRadius: 24,
    knockback: 45,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  mariana: {
    id: 'mariana',
    shot: 'harpoon',
    damage: 58,
    fireRate: 1.5,
    range: 480,
    projectileSpeed: 680,
    pellets: 1,
    spreadDeg: 0,
    armorPiercing: true,
    pierce: 1,
    knockback: 140,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  marcelo: {
    id: 'marcelo',
    shot: 'd20',
    damage: 68,
    fireRate: 1.3,
    range: 420,
    projectileSpeed: 340,
    pellets: 1,
    spreadDeg: 0,
    splashRadius: 76,
    critEveryN: 6,
    knockback: 0,
    moveSpeedMult: 0.92,
    dashCooldown: 0.85,
  },
  drica: {
    id: 'drica',
    shot: 'flame',
    damage: 5,
    fireRate: 14,
    range: 200,
    projectileSpeed: 260,
    pellets: 1,
    spreadDeg: 8,
    piercing: true,
    burnTime: 2,
    burnDps: 14,
    knockback: 0,
    moveSpeedMult: 1.05,
    dashCooldown: 0.85,
  },
  astephanie: {
    id: 'astephanie',
    shot: 'card',
    damage: 8,
    fireRate: 2.8,
    range: 360,
    projectileSpeed: 620,
    pellets: 1,
    spreadDeg: 0,
    burstCount: 3,
    burstGap: 0.06,
    homing: 7,
    knockback: 25,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  kavis: {
    id: 'kavis',
    shot: 'sonic',
    damage: 18,
    fireRate: 3.2,
    range: 480,
    projectileSpeed: 900,
    pellets: 1,
    spreadDeg: 0,
    piercing: true,
    knockback: 20,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  // Extended Roster. Alessia inherited Bia's old bouncing soccer grenade launcher.
  alessia: {
    id: 'alessia',
    shot: 'soccer',
    damage: 40,
    fireRate: 1.75,
    range: 270,
    projectileSpeed: 300,
    pellets: 1,
    spreadDeg: 0,
    splashRadius: 52,
    bounces: 1,
    knockback: 0,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  // Gumball Pop-Blaster: quick gumballs that ricochet on to two more mutants.
  liana: {
    id: 'liana',
    shot: 'gumball',
    damage: 12,
    fireRate: 5.5,
    range: 290,
    projectileSpeed: 460,
    pellets: 1,
    spreadDeg: 10,
    ricochets: 2,
    knockback: 18,
    moveSpeedMult: 1.15,
    dashCooldown: 0.7,
  },
  // Heavy Minigun: a slow, unstoppable bullet hose.
  mateus: {
    id: 'mateus',
    shot: 'minigun',
    damage: 5.2,
    fireRate: 13,
    range: 330,
    projectileSpeed: 560,
    pellets: 1,
    spreadDeg: 9,
    knockback: 45,
    moveSpeedMult: 0.85,
    dashCooldown: 1.0,
  },
};

/** Rough damage per second (pellets, bursts and crit share included), for the select screen's bars. */
export function weaponDps(w: WeaponSpec): number {
  const crit = w.critEveryN ? 1 + 1 / w.critEveryN : 1;
  return w.damage * w.pellets * (w.burstCount ?? 1) * w.fireRate * crit;
}

/**
 * One Biotônico bottle's upgrade for a friend (on top of the +1 ♥ every bottle gives). Fractions are a
 * percentage of the base gun (0.15 = +15%; `dashCooldown` 0.15 = 15% shorter); `range` is px; the rest add.
 * Bottles stack: a friend with 2 has tiers 1 and 2.
 */
export type TonicPerk = {
  damage?: number;
  fireRate?: number;
  range?: number;
  moveSpeed?: number;
  dashCooldown?: number;
  projectileSpeed?: number;
  pellets?: number;
  pierce?: number;
  ricochets?: number;
  bounces?: number;
  splash?: number;
  burn?: number;
  burnTime?: number;
  homing?: number;
  radius?: number;
  /** Crits on every Nth shot instead. */
  critEveryN?: number;
};

/**
 * Each friend's three Biotônico upgrades (docs/balance_plan.md). Sharp shooters grow in mobility and
 * utility; the weaker guns get the bigger jumps, so all twelve end up near the same strength at three bottles.
 */
export const TONIC_UPGRADES: Record<CharacterId, readonly [TonicPerk, TonicPerk, TonicPerk]> = {
  kavis: [{ moveSpeed: 0.05, dashCooldown: 0.15 }, { damage: 0.08 }, { radius: 0.4, moveSpeed: 0.05 }],
  liana: [{ moveSpeed: 0.05, dashCooldown: 0.15 }, { damage: 0.08 }, { ricochets: 1, projectileSpeed: 0.1 }],
  astephanie: [{ damage: 0.08 }, { dashCooldown: 0.15, projectileSpeed: 0.1 }, { damage: 0.15, homing: 0.5 }],
  mateus: [{ moveSpeed: 0.1, damage: 0.1 }, { fireRate: 0.15 }, { damage: 0.2, fireRate: 0.1 }],
  flaviane: [{ fireRate: 0.15 }, { damage: 0.15 }, { range: 34, pierce: 1 }],
  maris: [{ fireRate: 0.15, range: 25 }, { damage: 0.15, dashCooldown: 0.15 }, { ricochets: 1 }],
  alessia: [{ fireRate: 0.15, bounces: 1 }, { splash: 0.2 }, { damage: 0.25, projectileSpeed: 0.15 }],
  marcelo: [{ fireRate: 0.2, projectileSpeed: 0.2 }, { splash: 0.25 }, { critEveryN: 4, damage: 0.15 }],
  drica: [
    { range: 35, damage: 0.15 },
    { fireRate: 0.2, burn: 0.3 },
    { burn: 0.4, burnTime: 1, range: 15 },
  ],
  didigo: [
    { pellets: 1, range: 25 },
    { fireRate: 0.2, moveSpeed: 0.1 },
    { pellets: 1, damage: 0.1 },
  ],
  mariana: [{ fireRate: 0.2 }, { pierce: 1 }, { damage: 0.3, pierce: 1 }],
  bia: [
    { fireRate: 0.2, range: 25 },
    { pellets: 1, splash: 0.3 },
    { damage: 0.15, splash: 0.2 },
  ],
};

/** The perks of a friend's first `level` bottles, added up. */
export function tonicTotal(characterId: CharacterId, level: number): TonicPerk {
  const total: Record<string, number> = {};
  for (const perk of TONIC_UPGRADES[characterId].slice(0, Math.max(0, Math.min(TONIC_MAX, level)))) {
    for (const [key, value] of Object.entries(perk)) {
      if (key === 'critEveryN') total[key] = value;
      else total[key] = (total[key] ?? 0) + value;
    }
  }
  return total as TonicPerk;
}

/** A friend's gun with their first `level` Biotônico upgrades applied. */
export function effectiveWeapon(characterId: CharacterId, level: number): WeaponSpec {
  const base = WEAPONS[characterId];
  const t = tonicTotal(characterId, level);
  const more = (value: number, frac = 0) => value * (1 + frac);
  return {
    ...base,
    damage: more(base.damage, t.damage),
    fireRate: more(base.fireRate, t.fireRate),
    range: Math.min(MAX_RANGE, base.range + (t.range ?? 0)),
    moveSpeedMult: more(base.moveSpeedMult, t.moveSpeed),
    dashCooldown: base.dashCooldown * (1 - (t.dashCooldown ?? 0)),
    projectileSpeed: more(base.projectileSpeed, t.projectileSpeed),
    pellets: base.pellets + (t.pellets ?? 0),
    pierce: base.piercing ? base.pierce : (base.pierce ?? 0) + (t.pierce ?? 0) || undefined,
    ricochets: (base.ricochets ?? 0) + (t.ricochets ?? 0) || undefined,
    bounces: base.bounces === undefined ? undefined : base.bounces + (t.bounces ?? 0),
    splashRadius: base.splashRadius && more(base.splashRadius, t.splash),
    burnDps: base.burnTime ? more(base.burnDps ?? BURN_DPS, t.burn) : base.burnDps,
    burnTime: base.burnTime && base.burnTime + (t.burnTime ?? 0),
    homing: base.homing && more(base.homing, t.homing),
    radiusMult: more(base.radiusMult ?? 1, t.radius),
    critEveryN: t.critEveryN ?? base.critEveryN,
  };
}

/** Guns reach at most the width of the view. */
const MAX_RANGE = 480;

const boosted = new Map<string, WeaponSpec>();

/** The player's gun with their Biotônico upgrades. */
export function playerWeapon(p: Pick<Player, 'characterId' | 'tonic'>): WeaponSpec {
  const level = Math.max(0, Math.min(TONIC_MAX, p.tonic));
  if (level === 0) return WEAPONS[p.characterId];
  const key = `${p.characterId}:${level}`;
  let w = boosted.get(key);
  if (!w) {
    w = effectiveWeapon(p.characterId, level);
    boosted.set(key, w);
  }
  return w;
}
