/** Damage, kills, explosions, bullets, hazards, bombs and pickups. */
import { BOSSES } from './bosses';
import {
  BOMB_BOSS_SHARE,
  BOMB_DAMAGE,
  BURN_DPS,
  CAGE_BOTTOM,
  CAGE_TOP,
  CAGE_WIDTH,
  CHAIN_DELAY,
  CHIMNEY_BLAST_RADIUS,
  CHIMNEY_BLOAT,
  CHOP_HIT,
  COMBO_WINDOW,
  ELITE_HEART_DROP,
  FLOOR_Y,
  FULL_HEAL_SCORE,
  HEADROOM,
  HEAL_AMOUNT,
  HURT_INVULN,
  MAX_BOMBS,
  MAX_HP,
  OVERCHARGE_TIME,
  PAINT_HEAL,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  QUEIJINHO_SHIELD,
  SLOW_TIME,
  STINK_GRACE,
  TATU_BLAST_DAMAGE,
  TATU_BLAST_RADIUS,
  TONIC_HP,
  TONIC_MAX,
  VIEW_WIDTH,
  WEAKSPOT_MULT,
} from './constants';
import { ENEMIES } from './enemies';
import { random } from './prng';
import type { BossId, Bullet, Enemy, EnemyKind, GameState, PickupKind } from './types';
import {
  addZone,
  centerY,
  dropPickup,
  emit,
  isTargetable,
  onScreen,
  playerCenterY,
  queueBlast,
  spawnBullet,
  spawnEnemy,
  startCage,
  zoneSpan,
} from './world';

export type DamageOptions = {
  fromX: number;
  armorPiercing?: boolean;
  splash?: boolean;
  knockback?: number;
  burn?: number;
  burnDps?: number;
  /** Killed by a Tatu-Botijão blast: a dying Tatu chains with a short stagger. */
  byTatu?: boolean;
  /** Where a direct shot struck (world y): a tall mutant's `weakspot` is its top third. */
  hitY?: number;
};

export type DamageResult = 'blocked' | 'hit' | 'killed';

/** Score multiplier from the live combo (up to 3×). */
export function comboMultiplier(combo: number): number {
  return 1 + Math.min(combo, 40) / 20;
}

/** Jabutifiltro's clay shell blocks direct shots from the side it faces (dash behind it!). */
function shieldBlocks(e: Enemy, opts: DamageOptions): boolean {
  if (e.kind !== 'jabutifiltro' || opts.armorPiercing || opts.splash) return false;
  return Math.sign(opts.fromX - e.x) === e.facing;
}

/** Geladeirim's shut door takes half damage from the front (it swings open while it spits). */
function fridgeDoorBlocks(e: Enemy, opts: DamageOptions): boolean {
  if (e.kind !== 'pinguimgeladeira' || e.state === 'attack' || opts.armorPiercing) return false;
  return Math.sign(opts.fromX - e.x) === e.facing;
}

/** A direct shot into the top third of a tall mutant with a weak spot (Macatorre's sparking insulators). */
export function inWeakspot(e: Enemy, hitY: number | undefined): boolean {
  if (e.boss || hitY === undefined) return false;
  const { traits } = ENEMIES[e.kind as EnemyKind];
  return traits.includes('tall') && traits.includes('weakspot') && hitY <= e.y - (e.h * 2) / 3;
}

export function damageEnemy(s: GameState, e: Enemy, amount: number, opts: DamageOptions): DamageResult {
  if (!e.active || e.hp <= 0 || e.invuln > 0) return 'blocked';
  if (shieldBlocks(e, opts)) {
    emit(s, { type: 'clink', x: e.x, y: centerY(e) });
    return 'blocked';
  }
  let dmg = amount;
  if ((e.armored && !opts.armorPiercing) || fridgeDoorBlocks(e, opts)) dmg *= 0.5;
  // Jacaré-Caixa's open mouth is its weak spot (spec §6B); a tall mutant's is the top third of its body.
  if (e.kind === 'jacarecaixa' && (e.state === 'telegraph' || e.state === 'attack')) dmg *= 2;
  else if (inWeakspot(e, opts.hitY)) dmg *= WEAKSPOT_MULT;
  const before = e.hp;
  e.hp -= dmg;
  e.hitFlash = 0.08;
  if (e.kind === 'lampiao_aranha' && e.hp > 0) lanternSparks(s, e, before);
  if (opts.burn) {
    e.burn = Math.max(e.burn, opts.burn);
    e.burnDps = Math.max(e.burnDps, opts.burnDps || BURN_DPS);
  }
  const knock = opts.knockback ?? 0;
  const spec = e.boss ? null : ENEMIES[e.kind as EnemyKind];
  const lunging = e.kind === 'motomelo' && e.state === 'attack';
  if (knock > 0 && spec && !spec.traits.includes('steady') && !lunging)
    e.x += Math.sign(e.x - opts.fromX || 1) * knock * 0.06;
  if (e.hp <= 0) {
    killEnemy(s, e, opts.byTatu ?? false);
    return 'killed';
  }
  emit(s, { type: 'enemy_hit', x: e.x, y: centerY(e), boss: e.boss });
  return 'hit';
}

/** Every 150 HP the Lampião-Aranha loses, its cracked lantern bursts a fan of sparks. */
const SPARK_EVERY = 150;

function lanternSparks(s: GameState, e: Enemy, before: number): void {
  if (Math.floor(before / SPARK_EVERY) === Math.floor(e.hp / SPARK_EVERY)) return;
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI * (0.15 + i * 0.175);
    spawnBullet(s, 'enemy', {
      shot: 'spark',
      x: e.x,
      y: centerY(e) - 8,
      vx: Math.cos(angle) * 150,
      vy: Math.sin(angle) * 150,
      gravity: 240,
      radius: 4,
      life: 2.5,
    });
  }
}

function multiKills(s: GameState): number {
  s.recentKills.push(s.tick);
  while (s.recentKills.length && s.tick - s.recentKills[0] > 30) s.recentKills.shift();
  return s.recentKills.length;
}

export function killEnemy(s: GameState, e: Enemy, byTatu = false, silent = false): void {
  e.active = false;
  e.hp = 0;
  if (silent) return;
  const spec = e.boss ? BOSSES[e.kind as BossId] : ENEMIES[e.kind as EnemyKind];
  s.kills += 1;
  s.combo += 1;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.comboTimer = COMBO_WINDOW;
  const score = Math.round(spec.score * comboMultiplier(s.combo));
  s.score += score;
  emit(s, {
    type: 'kill',
    x: e.x,
    y: centerY(e),
    bottom: e.y,
    facing: e.facing,
    kind: e.kind,
    goo: spec.gooColor,
    gibs: spec.gibKinds,
    elite: e.boss || ENEMIES[e.kind as EnemyKind].tier === 'elite',
    boss: e.boss,
    size: Math.max(e.w, e.h),
    multi: multiKills(s),
    score,
  });
  if (e.kind === 'tatubotijao') {
    queueBlast(
      s,
      e.x,
      centerY(e),
      TATU_BLAST_RADIUS,
      TATU_BLAST_DAMAGE,
      byTatu ? CHAIN_DELAY : 0,
      true,
      'enemy',
      ENEMIES.tatubotijao.attack,
    );
  } else if (e.kind === 'ouricoametista') {
    // Bursts four slow crystal quills outward.
    for (const angle of [-0.3, -1.0, -Math.PI + 1.0, -Math.PI + 0.3]) {
      spawnBullet(s, 'enemy', {
        shot: 'quill',
        x: e.x,
        y: centerY(e),
        vx: Math.cos(angle) * 110,
        vy: Math.sin(angle) * 110,
        gravity: 160,
        radius: 3,
        life: 3,
      });
    }
  } else if (e.kind === 'marimbondochamine') {
    // The hive bloats for a beat, then the chimney bursts in a soot-and-ember blast at its base.
    queueBlast(
      s,
      e.x,
      FLOOR_Y - 12,
      CHIMNEY_BLAST_RADIUS,
      0,
      CHIMNEY_BLOAT,
      false,
      'enemy',
      ENEMIES.marimbondochamine.attack,
    );
  } else if (e.kind === 'capiqueijo') {
    for (const dir of [-1, 1] as const) {
      const puff = spawnEnemy(s, 'queijinho', e.x + dir * 8, dir);
      puff.vx = dir * 70;
      puff.vy = -170;
      puff.y = FLOOR_Y - 2;
      puff.entered = e.entered;
      puff.invuln = QUEIJINHO_SHIELD;
    }
  }
  if (e.boss) bossDefeated(s, e);
  else if (ENEMIES[e.kind as EnemyKind].tier === 'elite' && random(s) < ELITE_HEART_DROP)
    dropPickup(s, 'health', e.x, centerY(e));
}

/** The boss falls: every minion pops, the arena clears and the rescue (or Yvolanda's finale) begins. */
function bossDefeated(s: GameState, boss: Enemy): void {
  const id = boss.kind as BossId;
  s.bossSlot = -1;
  emit(s, { type: 'boss_defeated', bossId: id, x: boss.x, y: centerY(boss) });
  for (const e of s.enemies) if (e.active) killEnemy(s, e);
  for (const b of s.bullets) if (b.owner === 'enemy') b.active = false;
  for (const z of s.zones) z.active = false;
  // A horde's next mini-boss (or its win) comes from the timeline after a short beat.
  if (s.stage.horde) s.segTimer = 0;
  else if (s.stage.rescues) startCage(s, boss.x);
  else {
    s.phase = 'finale';
    s.phaseTimer = 0;
    emit(s, { type: 'finale', x: boss.x, y: centerY(boss) });
  }
}

/** Takes `quarters` (¼ heart each) off the player unless they're protected; true when it landed. */
export function hurtPlayer(s: GameState, quarters: number): boolean {
  const p = s.player;
  if (quarters <= 0) return false;
  if (s.phase !== 'playing' || p.invuln > 0 || p.dashIframes > 0 || p.overcharge > 0 || p.hp <= 0)
    return false;
  // A can't-die Trophy Room friend still flinches, but never drops below ¼ heart.
  const floor = s.config.hordeOptions?.hearts === 'cant_die' ? 1 : 0;
  const lost = Math.max(0, Math.min(quarters, p.hp - floor));
  p.hp -= lost;
  p.invuln = HURT_INVULN;
  s.hitsTaken += 1;
  s.damageTaken += lost;
  emit(s, { type: 'player_hurt', hp: p.hp, lost });
  if (p.hp <= 0) {
    s.phase = 'down';
    s.phaseTimer = 0;
    emit(s, { type: 'player_down' });
  }
  return true;
}

// --- Bullets --------------------------------------------------------------------------------------------

function explodeBullet(s: GameState, b: Bullet): void {
  b.active = false;
  if (b.splash > 0) queueBlast(s, b.x, Math.min(b.y, FLOOR_Y - 4), b.splash, b.damage, 0, false, b.owner);
}

/** Enemy shots that are only air: player shots pass straight through them. */
const UNSHOOTABLE: ReadonlySet<Bullet['shot']> = new Set<Bullet['shot']>(['gust', 'frost']);

/**
 * Pops the first enemy projectile `b` touches: every one but a gust can be shot down, and it is dismissed
 * without bursting or hatching. Both shots are spent unless `b` pierces.
 */
function shootDown(s: GameState, b: Bullet): boolean {
  for (const o of s.bullets) {
    if (!o.active || o.owner !== 'enemy' || UNSHOOTABLE.has(o.shot)) continue;
    if (Math.hypot(o.x - b.x, o.y - b.y) > o.radius + b.radius + 3) continue;
    o.active = false;
    emit(s, { type: 'shot_down', x: o.x, y: o.y });
    return !b.pierce && b.pierceLeft <= 0;
  }
  return false;
}

/** Player shot vs projectiles, mutants, crates and the cage; returns true when the shot is spent. */
/** Turns a bullet toward the nearest targetable mutant it hasn't hit yet (or sends it back the way it came). */
function ricochet(s: GameState, b: Bullet): void {
  const speed = Math.hypot(b.vx, b.vy);
  let best: { x: number; y: number } | null = null;
  let bestDist = 160;
  for (const e of s.enemies) {
    if (!isTargetable(e) || b.hits.includes(e.id)) continue;
    const d = Math.hypot(e.x - b.x, centerY(e) - b.y);
    if (d < bestDist) {
      bestDist = d;
      best = { x: e.x, y: centerY(e) };
    }
  }
  const angle = best ? Math.atan2(best.y - b.y, best.x - b.x) : Math.atan2(-b.vy * 0.5 - 40, -b.vx);
  b.vx = Math.cos(angle) * speed;
  b.vy = Math.sin(angle) * speed;
  b.reach = Math.max(b.reach, 140);
  b.life = Math.max(b.life, 140 / Math.max(1, speed) + 0.05);
}

function playerBulletHits(s: GameState, b: Bullet): boolean {
  if (shootDown(s, b)) return true;
  for (const e of s.enemies) {
    if (!isTargetable(e)) continue;
    if (Math.abs(b.x - e.x) > e.w / 2 + b.radius) continue;
    if (Math.abs(b.y - centerY(e)) > e.h / 2 + b.radius) continue;
    if (b.hits.includes(e.id)) continue;
    if (b.splash > 0) {
      explodeBullet(s, b);
      return true;
    }
    const result = damageEnemy(s, e, b.damage, {
      fromX: b.x - b.vx * 0.02,
      armorPiercing: b.armorPiercing,
      knockback: b.knockback,
      burn: b.burn,
      burnDps: b.burnDps,
      hitY: b.y,
    });
    if (result === 'blocked') return true;
    if (b.ricochets > 0) {
      // Ricochet rounds (Liana's gumballs) hop on to the nearest other mutant.
      b.ricochets -= 1;
      b.hits.push(e.id);
      ricochet(s, b);
      return false;
    }
    if (!b.pierce) {
      if (b.pierceLeft <= 0) return true;
      b.pierceLeft -= 1;
    }
    b.hits.push(e.id);
  }
  for (const c of s.crates) {
    if (!c.active || Math.abs(b.x - c.x) > 10 + b.radius || b.y < FLOOR_Y - 22 - b.radius) continue;
    if (b.splash > 0) {
      explodeBullet(s, b);
      return true;
    }
    hitCrate(s, c, b.damage);
    return true;
  }
  const cage = s.cage;
  if (
    cage.active &&
    Math.abs(b.x - cage.x) < CAGE_WIDTH / 2 + b.radius &&
    b.y > CAGE_TOP - b.radius &&
    b.y < CAGE_BOTTOM + b.radius
  ) {
    hitCage(s, b.damage);
    return true;
  }
  return false;
}

function hitCrate(s: GameState, c: GameState['crates'][number], damage: number): void {
  c.hp -= damage;
  c.hitFlash = 0.08;
  if (c.hp > 0) return;
  c.active = false;
  emit(s, { type: 'crate_break', x: c.x, y: FLOOR_Y - 10 });
  if (c.rich) {
    dropPickup(s, 'health', c.x - 10, FLOOR_Y - 12);
    dropPickup(s, 'overcharge', c.x + 10, FLOOR_Y - 12);
    return;
  }
  const p = s.player;
  const roll = random(s);
  const kind: PickupKind =
    p.hp <= p.maxHp - HEAL_AMOUNT && roll < 0.6
      ? 'health'
      : p.bombs < MAX_BOMBS && roll < 0.45
        ? 'bomb'
        : roll < 0.75
          ? 'overcharge'
          : 'health';
  dropPickup(s, kind, c.x, FLOOR_Y - 12);
}

export function hitCage(s: GameState, damage: number): void {
  const c = s.cage;
  if (!c.active) return;
  c.hp -= damage;
  c.hitFlash = 0.08;
  if (c.hp > 0) return;
  c.active = false;
  emit(s, { type: 'cage_break', characterId: c.characterId, x: c.x });
  emit(s, { type: 'rescue', characterId: c.characterId });
  s.phase = 'rescue';
  s.phaseTimer = 0;
}

function enemyBulletHits(s: GameState, b: Bullet): boolean {
  const p = s.player;
  const top = FLOOR_Y - PLAYER_HEIGHT;
  if (Math.abs(b.x - p.x) > PLAYER_WIDTH / 2 + b.radius) return false;
  const half = b.halfH || b.radius;
  if (b.y + half < top || b.y - half > FLOOR_Y) return false;
  if (b.push !== 0) {
    // Ventilobo's gust shoves instead of hurting; Escorpicate's stinger hurts and yanks you in. A dash
    // cuts straight through both.
    if (p.dashIframes > 0) return false;
    p.push = b.push;
    if (b.damage <= 0) return false;
    hurtPlayer(s, b.damage);
    return true;
  }
  if (b.shot === 'frost') {
    // Geladeirim's frosty gust only chills you (a dash slips through).
    if (p.dashIframes > 0) return false;
    p.slow = Math.max(p.slow, SLOW_TIME);
    return true;
  }
  if (!hurtPlayer(s, b.damage)) return false;
  if (b.shot === 'static') p.slow = Math.max(p.slow, SLOW_TIME);
  return !b.pierce;
}

function landEnemyShot(s: GameState, b: Bullet): void {
  switch (b.shot) {
    case 'ember':
      b.active = false;
      addZone(s, 'fire_ring', b.x - 16, 32, FLOOR_Y - 8, 8, 0, 1.1, b.damage);
      return;
    case 'pressure_cooker':
      b.active = false;
      queueBlast(s, b.x, FLOOR_Y - 8, b.splash || 40, 0, 0, false, 'enemy', b.damage);
      return;
    case 'capsule': {
      b.active = false;
      emit(s, { type: 'explosion', x: b.x, y: FLOOR_Y - 6, radius: 18, chain: false });
      const grunt = spawnEnemy(s, b.hatch ?? 'piacava', b.x);
      grunt.hp = 1;
      grunt.maxHp = 1;
      grunt.entered = s.locked;
      return;
    }
    case 'beer':
      b.active = false;
      addZone(s, 'beer', b.x - 15, 30, FLOOR_Y - 4, 6, 0, 1.6);
      return;
    case 'sludge':
      b.active = false;
      addZone(s, 'beer', b.x - 13, 26, FLOOR_Y - 4, 6, 0, 1.2, b.damage);
      return;
    case 'hubcap':
    case 'token':
    case 'ice':
      if (b.bounces > 0) {
        b.bounces -= 1;
        b.y = FLOOR_Y - b.radius;
        b.vy = -Math.abs(b.vy) * (b.shot === 'hubcap' ? 0.72 : b.shot === 'ice' ? 0.6 : 0.78);
      } else b.active = false;
      return;
    case 'foam':
      if (b.bounces > 0) {
        b.bounces -= 1;
        b.y = FLOOR_Y - b.radius;
        b.vy = -Math.abs(b.vy) * 0.55;
        b.vx *= 0.9;
      } else {
        b.active = false;
        queueBlast(s, b.x, FLOOR_Y - 8, 22, 0, 0, false, 'enemy', b.damage);
      }
      return;
    case 'snap_trap':
      b.active = false;
      addZone(s, 'snap_trap', b.x - 10, 20, FLOOR_Y - 8, 8, 0.25, 3);
      return;
    case 'paint':
      b.active = false;
      addZone(s, 'paint', b.x - 24, 48, FLOOR_Y - 6, 6, 0, PAINT_TIME);
      return;
    default:
      b.active = false;
  }
}

function landPlayerShot(s: GameState, b: Bullet): void {
  if (b.shot === 'soccer' && b.bounces > 0) {
    b.bounces -= 1;
    b.y = FLOOR_Y - b.radius;
    b.vy = -Math.abs(b.vy) * 0.45;
    b.vx *= 0.8;
    return;
  }
  if (b.splash > 0) explodeBullet(s, b);
  else b.active = false;
}

function homingTarget(s: GameState, id: number): { x: number; y: number } | null {
  for (const e of s.enemies) if (e.active && e.id === id && isTargetable(e)) return { x: e.x, y: centerY(e) };
  return null;
}

export function updateBullets(s: GameState, dt: number): void {
  const left = s.cameraX - 60;
  const right = s.cameraX + VIEW_WIDTH + 60;
  for (const b of s.bullets) {
    if (!b.active) continue;
    b.life -= dt;
    if (b.homing > 0) {
      const t = homingTarget(s, b.targetId);
      if (t) {
        const speed = Math.hypot(b.vx, b.vy);
        const want = Math.atan2(t.y - b.y, t.x - b.x);
        const have = Math.atan2(b.vy, b.vx);
        let delta = want - have;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        const turn = Math.max(-b.homing * dt, Math.min(b.homing * dt, delta));
        b.vx = Math.cos(have + turn) * speed;
        b.vy = Math.sin(have + turn) * speed;
      }
    }
    b.vy += b.gravity * dt;
    // Chamibondo's wasp-embers weave as they drift down.
    if (b.shot === 'wasp') b.vx += Math.cos(b.life * 7 + b.id) * 70 * dt;
    const stepX = b.vx * dt;
    const stepY = b.vy * dt;
    b.x += stepX;
    b.y += stepY;
    b.reach -= Math.hypot(stepX, stepY);
    if (b.life <= 0 || b.reach <= 0) {
      if (b.owner === 'player' && b.splash > 0) explodeBullet(s, b);
      else b.active = false;
      continue;
    }
    if (b.x < left || b.x > right || b.y < -HEADROOM - 60) {
      b.active = false;
      continue;
    }
    if (b.gravity > 0 && b.y >= FLOOR_Y - b.radius) {
      if (b.owner === 'player') landPlayerShot(s, b);
      else landEnemyShot(s, b);
      if (!b.active) continue;
    } else if (b.y > FLOOR_Y + 20) {
      b.active = false;
      continue;
    }
    if (b.owner === 'player' ? playerBulletHits(s, b) : enemyBulletHits(s, b)) b.active = false;
  }
}

// --- Blasts, burn, zones ------------------------------------------------------------------------------

export function updateBlasts(s: GameState, dt: number): void {
  for (const blast of s.blasts) {
    if (!blast.active) continue;
    blast.delay -= dt;
    if (blast.delay > 0) continue;
    blast.active = false;
    emit(s, { type: 'explosion', x: blast.x, y: blast.y, radius: blast.radius, chain: blast.tatu });
    const enemyOwned = blast.owner === 'enemy';
    if (blast.tatu || blast.owner === 'player') {
      for (const e of s.enemies) {
        if (!isTargetable(e)) continue;
        const dx = Math.max(0, Math.abs(e.x - blast.x) - e.w / 2);
        const dy = Math.max(0, Math.abs(centerY(e) - blast.y) - e.h / 2);
        if (dx * dx + dy * dy > blast.radius * blast.radius) continue;
        // Yvolanda takes a big chunk from Tatu-Botijões rolled into her (spec §7 Phase 2).
        const damage = blast.tatu && e.kind === 'yvolanda' ? 150 : blast.damage;
        damageEnemy(s, e, damage, { fromX: blast.x, splash: true, byTatu: blast.tatu });
      }
    }
    if (blast.owner === 'player') {
      // Splash guns (soccer ball, mortar) must be able to open crates and the cage too.
      for (const c of s.crates)
        if (c.active && Math.abs(c.x - blast.x) < blast.radius + 10) hitCrate(s, c, blast.damage);
      if (s.cage.active && Math.abs(s.cage.x - blast.x) < blast.radius + CAGE_WIDTH / 2)
        hitCage(s, blast.damage);
    }
    if (enemyOwned) {
      const p = s.player;
      if (Math.hypot(p.x - blast.x, playerCenterY() - blast.y) < blast.radius + 8) hurtPlayer(s, blast.hurt);
    }
  }
}

export function updateBurn(s: GameState, dt: number): void {
  for (const e of s.enemies) {
    if (!e.active) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.invuln = Math.max(0, e.invuln - dt);
    if (e.burn <= 0 || e.invuln > 0) continue;
    e.burn -= dt;
    e.hp -= (e.burnDps || BURN_DPS) * dt;
    if (e.burn <= 0) e.burnDps = 0;
    if (e.hp <= 0) killEnemy(s, e);
  }
}

/** Seconds a Tintajura paint puddle lasts, and between its heals. */
const PAINT_TIME = 3.2;
const PAINT_PULSE = 1;

/** Each pulse of a paint puddle heals the (non-boss) mutants standing in it. */
function paintPulse(s: GameState, z: GameState['zones'][number], dt: number): void {
  if (z.age > dt && Math.floor((z.age - dt) / PAINT_PULSE) === Math.floor(z.age / PAINT_PULSE)) return;
  for (const e of s.enemies) {
    if (!e.active || e.boss || e.hp >= e.maxHp || e.y < FLOOR_Y - 30) continue;
    if (e.x + e.w / 2 < z.x || e.x - e.w / 2 > z.x + z.w) continue;
    e.hp = Math.min(e.maxHp, e.hp + PAINT_HEAL);
  }
}

/**
 * Fire rings and beer puddles burn on and off (stink clouds only after `STINK_GRACE` inside); one-shot
 * hitboxes (whips, rocks, pillars, snap-traps) hit once. Soap and snap-traps slow you; paint heals mutants.
 */
export function updateZones(s: GameState, dt: number): void {
  const p = s.player;
  for (const z of s.zones) {
    if (!z.active) continue;
    z.age += dt;
    if (z.age >= z.warn + z.ttl) {
      z.active = false;
      continue;
    }
    if (z.kind === 'paint') {
      paintPulse(s, z, dt);
      continue;
    }
    if (z.age < z.warn || z.spent) continue;
    const span = zoneSpan(z);
    const inside = p.x + 6 > span.x && p.x - 6 < span.x + span.w && z.y < FLOOR_Y && z.y + z.h > FLOOR_Y - 34;
    if (!inside) {
      z.inside = 0;
      continue;
    }
    z.inside += dt;
    if (z.kind === 'stink' && z.inside <= STINK_GRACE) continue;
    if (z.kind === 'soap') {
      if (p.dashIframes <= 0) p.slow = Math.max(p.slow, 0.3);
      continue;
    }
    if (z.kind === 'snap_trap') {
      // It snaps shut on whoever steps in (a dash hops over it), then lingers a beat, sprung.
      if (p.dashIframes > 0) continue;
      p.slow = Math.max(p.slow, SLOW_TIME);
      hurtPlayer(s, z.damage);
      z.spent = true;
      z.ttl = Math.min(z.ttl, z.age - z.warn + 0.4);
      continue;
    }
    if (z.kind === 'chop' && z.age - z.warn > CHOP_HIT) continue;
    const lingering = z.kind === 'fire_ring' || z.kind === 'beer' || z.kind === 'stink';
    if (hurtPlayer(s, z.damage) && !lingering) z.spent = true;
  }
}

// --- Bomb & pickups -----------------------------------------------------------------------------------

/** Emergency Bomb: clears enemy fire and slams everything on screen (spec §4). */
export function detonateBomb(s: GameState): void {
  const p = s.player;
  if (p.bombs <= 0) return;
  p.bombs -= 1;
  p.invuln = Math.max(p.invuln, 0.5);
  emit(s, { type: 'bomb', x: p.x });
  for (const b of s.bullets) if (b.active && b.owner === 'enemy') b.active = false;
  for (const e of s.enemies) {
    if (!isTargetable(e) || !onScreen(s, e.x, 10)) continue;
    const dmg = e.boss ? e.maxHp * BOMB_BOSS_SHARE : BOMB_DAMAGE;
    damageEnemy(s, e, dmg, { fromX: p.x, splash: true, armorPiercing: true });
  }
  for (const c of s.crates) if (c.active && onScreen(s, c.x)) hitCrate(s, c, 999);
}

export function updatePickups(s: GameState, dt: number): void {
  const p = s.player;
  for (const item of s.pickups) {
    if (!item.active) continue;
    item.life -= dt;
    if (item.life <= 0) {
      item.active = false;
      continue;
    }
    if (item.y < FLOOR_Y - 6 || item.vy < 0) {
      item.vy += 600 * dt;
      item.y = Math.min(FLOOR_Y - 6, item.y + item.vy * dt);
      if (item.y >= FLOOR_Y - 6) item.vy = 0;
    }
    if (Math.abs(item.x - p.x) > 14 || s.phase !== 'playing') continue;
    item.active = false;
    let full = false;
    if (item.kind === 'health') {
      if (p.hp >= p.maxHp) {
        full = true;
        s.score += FULL_HEAL_SCORE;
      } else p.hp = Math.min(p.maxHp, p.hp + HEAL_AMOUNT);
    } else if (item.kind === 'overcharge') p.overcharge = OVERCHARGE_TIME;
    else if (item.kind === 'tonic') {
      // A permanent boost (saved by the app): one more heart, filled up, and a stronger, quicker friend.
      p.tonic = Math.min(TONIC_MAX, p.tonic + 1);
      p.maxHp = MAX_HP + p.tonic * TONIC_HP;
      p.hp = p.maxHp;
    } else if (p.bombs >= MAX_BOMBS) {
      full = true;
      s.score += FULL_HEAL_SCORE;
    } else p.bombs += 1;
    emit(s, { type: 'pickup', kind: item.kind, full });
  }
  for (const c of s.crates) if (c.active) c.hitFlash = Math.max(0, c.hitFlash - dt);
  if (s.cage.active) s.cage.hitFlash = Math.max(0, s.cage.hitFlash - dt);
}
