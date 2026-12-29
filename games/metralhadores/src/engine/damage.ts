import { ENEMIES } from './enemies';
import type { BossMoveId, Enemy, EnemyKind, EnemyShotKind, ZoneKind } from './types';

/**
 * Damage to the player, in quarter hearts. A friend has 3 hearts (12 quarters, +4 per Biotônico). Mutants deal
 * ¼–¾ (`EnemySpec.attack`), only bosses reach a full heart, and each boss attack has its own value.
 */
export const QUARTERS = 4;

/** What each boss move deals; `null` moves hurt nobody themselves (a pull, or minions that use their own). */
export const BOSS_MOVE_DAMAGE: Record<BossMoveId, number | null> = {
  stink_clouds: 1,
  hubcaps: 2,
  sludge: 2,
  sawdust: 2,
  embers: 2,
  goo_burst: 2,
  capsules: 2,
  charge: 3,
  pressure_cookers: 3,
  rocks: 3,
  swoop: 3,
  energy_wave: 3,
  stampede: 4,
  saw: 4,
  cross_dash: 4,
  pillars: 4,
  suction: null,
  summon_micadeiras: null,
  summon_piranhas: null,
  grates: null,
};

/** Bumping into a boss between its body attacks. */
export const BOSS_CONTACT_DAMAGE = 2;

/** Body attacks: the boss itself is the hitbox while the move plays. */
const BODY_MOVES: readonly BossMoveId[] = ['stampede', 'charge', 'swoop', 'cross_dash'];

const moveDamage = (move: BossMoveId): number => BOSS_MOVE_DAMAGE[move] ?? 0;
const attackOf = (kind: EnemyKind): number => ENEMIES[kind].attack;

/** An enemy shot's damage, from whoever fires it. */
export const SHOT_DAMAGE: Record<EnemyShotKind, number> = {
  dust: attackOf('piacava'),
  spark: attackOf('benjasapo'),
  arc_spark: attackOf('tucachuveiro'),
  water: attackOf('jabutifiltro'),
  gust: 0,
  beer: attackOf('cervejego'),
  // Tankgator's flood wave hits twice as hard as its bite.
  flood: attackOf('jacarecaixa') * 2,
  bottlecap: attackOf('micadeira'),
  pressure_cooker: moveDamage('pressure_cookers'),
  hubcap: moveDamage('hubcaps'),
  sludge: moveDamage('sludge'),
  sawdust: moveDamage('sawdust'),
  ember: moveDamage('embers'),
  goo: moveDamage('goo_burst'),
  energy_wave: moveDamage('energy_wave'),
  capsule: moveDamage('capsules'),
  token: attackOf('pomborelhao'),
  zap: attackOf('raquetilongo'),
  snap_trap: 0,
  quill: attackOf('ouricoametista'),
  spool: attackOf('ararapipa'),
  stinger: attackOf('escorpiaoalicate'),
  paint: 0,
  static: attackOf('corujatv'),
  foam: attackOf('tuiuiucano'),
  nut: 1,
  splinter: attackOf('pregafanhoto'),
  ice: attackOf('pinguimgeladeira'),
  frost: 0,
  wasp: attackOf('marimbondochamine'),
};

/** A hazard's default damage, from whoever leaves it (spawners may override, e.g. a boss's sludge puddle). */
export const ZONE_DAMAGE: Record<ZoneKind, number> = {
  swipe: attackOf('piacava'),
  jet: attackOf('jabutifiltro'),
  bite: attackOf('desentupiranha'),
  beer: attackOf('cervejego'),
  whip: attackOf('samambacuri'),
  fire_ring: attackOf('fogaoonca'),
  stink: moveDamage('stink_clouds'),
  rock: moveDamage('rocks'),
  saw: moveDamage('saw'),
  pillar: moveDamage('pillars'),
  snap_trap: attackOf('ratoeirao'),
  soap: 0,
  paint: 0,
  shock_ring: attackOf('emasemaforo'),
  lightning: attackOf('torremacaco'),
  chop: attackOf('louvaescada'),
};

/** Touching an enemy: a mutant's attack, or a boss's body attack while it plays (else a light bump). */
export function contactDamage(e: Enemy): number {
  if (!e.boss) return attackOf(e.kind as EnemyKind);
  const move = e.move;
  if (e.state === 'attack' && move && BODY_MOVES.includes(move)) return moveDamage(move);
  return BOSS_CONTACT_DAMAGE;
}

/** "2¾", "½", "3" — a quarter count written as hearts. */
export function formatHearts(quarters: number): string {
  const whole = Math.floor(quarters / QUARTERS);
  const part = ['', '¼', '½', '¾'][quarters % QUARTERS];
  if (!whole) return part || '0';
  return `${whole}${part}`;
}
