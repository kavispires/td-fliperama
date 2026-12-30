/** Pool slots, spawners and shared geometry for the Metralhadores simulation. */
import { BOSSES } from './bosses';
import {
  CAGE_HP,
  CRATE_HP,
  FLOOR_Y,
  HANGER_Y,
  JET_GROW,
  LEAP_SETTLE,
  LOCK_MARGIN,
  MAX_BLASTS,
  MAX_BULLETS,
  MAX_CRATES,
  MAX_ENEMIES,
  MAX_PICKUPS,
  MAX_ZONES,
  PICKUP_LIFE,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  VIEW_WIDTH,
} from './constants';
import { SHOT_DAMAGE, ZONE_DAMAGE } from './damage';
import { ENEMIES } from './enemies';
import { claim, makePool } from './pools';
import { randomRange } from './prng';
import type {
  Blast,
  BossId,
  Bullet,
  BulletOwner,
  Cage,
  CrateState,
  Enemy,
  EnemyKind,
  EnemyShotKind,
  GameEvent,
  GameState,
  Pickup,
  PickupKind,
  ShotKind,
  Zone,
  ZoneKind,
} from './types';

export function emit(s: GameState, event: GameEvent): void {
  s.events.push(event);
}

export function blankEnemy(): Enemy {
  return {
    active: false,
    id: 0,
    born: 0,
    kind: 'piacava',
    boss: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    w: 0,
    h: 0,
    hp: 0,
    maxHp: 0,
    facing: -1,
    state: 'move',
    timer: 0,
    cooldown: 0,
    a: 0,
    b: 0,
    tx: 0,
    ty: 0,
    armored: false,
    entered: false,
    burn: 0,
    burnDps: 0,
    hitFlash: 0,
    invuln: 0,
    phase: 1,
    move: null,
    haste: 0,
  };
}

export function blankBullet(): Bullet {
  return {
    active: false,
    id: 0,
    born: 0,
    owner: 'player',
    shot: 'tracer',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gravity: 0,
    radius: 2,
    halfH: 0,
    damage: 0,
    life: 0,
    reach: 0,
    pierce: false,
    pierceLeft: 0,
    armorPiercing: false,
    splash: 0,
    bounces: 0,
    ricochets: 0,
    burn: 0,
    burnDps: 0,
    crit: false,
    knockback: 0,
    push: 0,
    homing: 0,
    targetId: 0,
    hatch: null,
    hits: [],
  };
}

function blankZone(): Zone {
  return {
    active: false,
    id: 0,
    born: 0,
    kind: 'rock',
    x: 0,
    w: 0,
    y: 0,
    h: 0,
    warn: 0,
    ttl: 0,
    age: 0,
    spent: false,
    facing: 1,
    inside: 0,
    damage: 0,
  };
}

function blankBlast(): Blast {
  return {
    active: false,
    born: 0,
    x: 0,
    y: 0,
    radius: 0,
    damage: 0,
    delay: 0,
    tatu: false,
    owner: 'player',
    hurt: 0,
  };
}

export function makePools(): Pick<
  GameState,
  'enemies' | 'bullets' | 'zones' | 'blasts' | 'crates' | 'pickups'
> {
  return {
    enemies: makePool(MAX_ENEMIES, blankEnemy),
    bullets: makePool(MAX_BULLETS, blankBullet),
    zones: makePool(MAX_ZONES, blankZone),
    blasts: makePool(MAX_BLASTS, blankBlast),
    crates: makePool(
      MAX_CRATES,
      (): CrateState => ({ active: false, id: 0, x: 0, hp: 0, hitFlash: 0, rich: false }),
    ),
    pickups: makePool(
      MAX_PICKUPS,
      (): Pickup => ({ active: false, id: 0, kind: 'health', x: 0, y: 0, vy: 0, life: 0 }),
    ),
  };
}

export function blankCage(): Cage {
  return { active: false, x: 0, hp: 0, hitFlash: 0, characterId: 'maris' };
}

// --- Geometry ------------------------------------------------------------------------------------------

export function viewLeft(s: GameState): number {
  return s.cameraX;
}

export function viewRight(s: GameState): number {
  return s.cameraX + VIEW_WIDTH;
}

/** The lock bounds every fighter stays inside during ambushes and boss fights. */
export function lockLeft(s: GameState): number {
  return s.cameraX + LOCK_MARGIN;
}

export function lockRight(s: GameState): number {
  return s.cameraX + VIEW_WIDTH - LOCK_MARGIN;
}

export function centerY(e: Enemy): number {
  return e.y - e.h / 2;
}

export function playerCenterY(): number {
  return FLOOR_Y - PLAYER_HEIGHT / 2;
}

/** Whether an enemy's box overlaps the player's. */
export function touchesPlayer(s: GameState, e: Enemy, pad = 0): boolean {
  const p = s.player;
  if (Math.abs(e.x - p.x) > e.w / 2 + PLAYER_WIDTH / 2 + pad) return false;
  return e.y - e.h < FLOOR_Y + pad && e.y > FLOOR_Y - PLAYER_HEIGHT - pad;
}

/** Whether a box (x centre, top y, size) overlaps the player. */
export function boxTouchesPlayer(s: GameState, x: number, w: number, top: number, h: number): boolean {
  const p = s.player;
  return Math.abs(x - p.x) < w / 2 + PLAYER_WIDTH / 2 && top < FLOOR_Y && top + h > FLOOR_Y - PLAYER_HEIGHT;
}

/** A random x inside the view, for mutants that pop in (perches and puddles during a lock). */
export function insideViewX(s: GameState, margin = 60): number {
  return randomRange(s, s.cameraX + margin, s.cameraX + VIEW_WIDTH - margin);
}

export function onScreen(s: GameState, x: number, margin = 0): boolean {
  return x >= s.cameraX - margin && x <= s.cameraX + VIEW_WIDTH + margin;
}

/** Hidden mutants (a submerged Desentupiranha) can't be shot or touched. */
/** Underground: a burrower lurking, or a stealth mutant's spark telegraph before it surfaces. */
export function submerged(e: Enemy): boolean {
  if (e.state === 'hidden') return true;
  return !e.boss && e.state === 'telegraph' && ENEMIES[e.kind as EnemyKind].traits.includes('stealth');
}

/** A tall mutant mid leap-in (before it settles): no touching, no aiming at it, no hurting it. */
export function airborneLeap(e: Enemy): boolean {
  return e.state === 'leap_in' && e.timer > LEAP_SETTLE;
}

export function isTargetable(e: Enemy): boolean {
  return e.active && e.hp > 0 && e.invuln <= 0 && !submerged(e) && !airborneLeap(e);
}

// --- Spawners -----------------------------------------------------------------------------------------

/** Cruising heights (feet y) of the flying and perched mutants. */
function spawnY(s: GameState, kind: EnemyKind): number {
  switch (kind) {
    case 'chineloquero':
      return randomRange(s, 82, 118);
    case 'tucachuveiro':
      return 160;
    case 'cervejego':
      return randomRange(s, 58, 74);
    case 'antenagaviao':
      return randomRange(s, 76, 98);
    case 'samambacuri':
    case 'ouricoametista':
      return HANGER_Y;
    case 'pomborelhao':
      return FLOOR_Y - 55;
    case 'raquetilongo':
      return randomRange(s, 172, 186);
    case 'ararapipa':
      return randomRange(s, 64, 80);
    case 'corujatv':
      return randomRange(s, 96, 112);
    case 'beijapeteca':
      return randomRange(s, 100, 124);
    default:
      return FLOOR_Y;
  }
}

export function spawnEnemy(s: GameState, kind: EnemyKind, x: number, facing?: 1 | -1): Enemy {
  const spec = ENEMIES[kind];
  const e = claim(s.enemies, s.tick, (item) => item.boss);
  Object.assign(e, blankEnemy(), {
    active: true,
    id: s.nextId++,
    born: s.tick,
    kind,
    x,
    y: spawnY(s, kind),
    w: spec.width,
    h: spec.height,
    hp: spec.hp,
    maxHp: spec.hp,
    facing: facing ?? (s.player.x >= x ? 1 : -1),
    state: spec.movement === 'burrower' ? 'hidden' : 'move',
    cooldown: randomRange(s, 0.4, 1.4),
    armored: spec.behavior === 'hanger',
  });
  // Hover height for fliers; Jabutifiltro uses it as its turn timer instead.
  e.a = spec.behavior === 'shield_turret' ? 0 : e.y;
  return e;
}

export function spawnBoss(s: GameState, id: BossId, x: number): Enemy {
  const spec = BOSSES[id];
  const e = claim(s.enemies, s.tick, () => false);
  Object.assign(e, blankEnemy(), {
    active: true,
    id: s.nextId++,
    born: s.tick,
    kind: id,
    boss: true,
    x,
    y: spec.hover ? FLOOR_Y - spec.hover + spec.height / 2 : FLOOR_Y,
    w: spec.width,
    h: spec.height,
    hp: spec.hp,
    maxHp: spec.hp,
    facing: -1,
    state: 'move',
    timer: 1.4,
    phase: 1,
  });
  s.bossSlot = s.enemies.indexOf(e);
  s.bossId = id;
  s.bossMaxHp = spec.hp;
  return e;
}

type ShotInit = Partial<Omit<Bullet, 'active' | 'id' | 'born' | 'owner' | 'hits'>> & {
  shot: ShotKind | EnemyShotKind;
  x: number;
  y: number;
};

export function spawnBullet(s: GameState, owner: BulletOwner, init: ShotInit): Bullet {
  const b = claim(s.bullets, s.tick);
  const hits = b.hits;
  hits.length = 0;
  // Enemy shots deal their attacker's damage (quarter hearts) unless the spawner says otherwise.
  const enemyDamage = owner === 'enemy' ? { damage: SHOT_DAMAGE[init.shot as EnemyShotKind] } : {};
  Object.assign(b, blankBullet(), { reach: 9999, life: 4 }, enemyDamage, init, {
    active: true,
    id: s.nextId++,
    born: s.tick,
    owner,
    hits,
  });
  return b;
}

export function addZone(
  s: GameState,
  kind: ZoneKind,
  x: number,
  w: number,
  y: number,
  h: number,
  warn: number,
  ttl: number,
  damage = ZONE_DAMAGE[kind],
): Zone {
  const z = claim(s.zones, s.tick);
  Object.assign(z, {
    active: true,
    id: s.nextId++,
    born: s.tick,
    kind,
    x,
    w,
    y,
    h,
    warn,
    ttl,
    age: 0,
    spent: false,
    facing: 1,
    inside: 0,
    damage,
  });
  return z;
}

/**
 * The part of a hazard that is live right now. A water jet stretches out of its nozzle (the end behind its
 * `facing`) over `JET_GROW`; everything else is its full box.
 */
export function zoneSpan(z: Pick<Zone, 'kind' | 'x' | 'w' | 'age' | 'warn' | 'facing'>): {
  x: number;
  w: number;
} {
  if (z.kind !== 'jet') return { x: z.x, w: z.w };
  const w = z.w * Math.min(1, Math.max(0, (z.age - z.warn) / JET_GROW));
  return { x: z.facing === 1 ? z.x : z.x + z.w - w, w };
}

export function queueBlast(
  s: GameState,
  x: number,
  y: number,
  radius: number,
  damage: number,
  delay: number,
  tatu: boolean,
  owner: BulletOwner,
  hurt = 0,
): void {
  const blast = claim(s.blasts, s.tick, () => false);
  Object.assign(blast, { active: true, x, y, radius, damage, delay, tatu, owner, hurt });
}

export function spawnCrate(s: GameState, x: number, rich = false): void {
  const c = s.crates.find((item) => !item.active);
  if (!c) return;
  Object.assign(c, { active: true, id: s.nextId++, x, hp: CRATE_HP, hitFlash: 0, rich });
}

export function dropPickup(s: GameState, kind: PickupKind, x: number, y: number, life = PICKUP_LIFE): void {
  // A full pool recycles anything but the stage's Biotônico.
  const slot =
    s.pickups.find((item) => !item.active) ?? s.pickups.find((item) => item.kind !== 'tonic') ?? s.pickups[0];
  Object.assign(slot, { active: true, id: s.nextId++, kind, x, y, vy: -150, life });
}

export function startCage(s: GameState, x: number): void {
  const rescued = s.stage.rescues;
  if (!rescued) return;
  Object.assign(s.cage, {
    active: true,
    x: Math.max(s.cameraX + 60, Math.min(s.cameraX + VIEW_WIDTH - 60, x)),
    hp: CAGE_HP,
    hitFlash: 0,
    characterId: rescued,
  });
}
