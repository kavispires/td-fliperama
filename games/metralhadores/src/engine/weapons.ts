import { TONIC_DAMAGE, TONIC_MAX, TONIC_SPEED } from './constants';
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
    damage: 5.5,
    fireRate: 11,
    range: 220,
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
    damage: 11,
    fireRate: 2,
    range: 185,
    projectileSpeed: 470,
    pellets: 3,
    spreadDeg: 14,
    knockback: 70,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  // Wide circus burst for swarms: four confetti stars that pop in small bursts.
  bia: {
    id: 'bia',
    shot: 'confetti',
    damage: 13,
    fireRate: 1.25,
    range: 240,
    projectileSpeed: 420,
    pellets: 4,
    spreadDeg: 26,
    splashRadius: 24,
    knockback: 45,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  mariana: {
    id: 'mariana',
    shot: 'harpoon',
    damage: 52,
    fireRate: 1.2,
    range: 480,
    projectileSpeed: 680,
    pellets: 1,
    spreadDeg: 0,
    armorPiercing: true,
    knockback: 140,
    moveSpeedMult: 1,
    dashCooldown: 0.85,
  },
  marcelo: {
    id: 'marcelo',
    shot: 'd20',
    damage: 62,
    fireRate: 0.9,
    range: 420,
    projectileSpeed: 290,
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
    damage: 4.6,
    fireRate: 14,
    range: 145,
    projectileSpeed: 260,
    pellets: 1,
    spreadDeg: 8,
    piercing: true,
    burnTime: 2,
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
    damage: 30,
    fireRate: 1.4,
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
    bounces: 2,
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

const boosted = new Map<string, WeaponSpec>();

/** The player's gun with their Biotônico boost (more damage, a quicker run). */
export function playerWeapon(p: Pick<Player, 'characterId' | 'tonic'>): WeaponSpec {
  const level = Math.max(0, Math.min(TONIC_MAX, p.tonic));
  const base = WEAPONS[p.characterId];
  if (level === 0) return base;
  const key = `${p.characterId}:${level}`;
  let w = boosted.get(key);
  if (!w) {
    w = {
      ...base,
      damage: base.damage * (1 + TONIC_DAMAGE * level),
      moveSpeedMult: base.moveSpeedMult * (1 + TONIC_SPEED * level),
    };
    boosted.set(key, w);
  }
  return w;
}
