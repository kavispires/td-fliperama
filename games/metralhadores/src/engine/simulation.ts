/**
 * The Metralhadores simulation: a pure, seeded, fixed-step run-and-gun (spec §3). The UI feeds it one
 * `InputState` per tick and drains its typed events; nothing here touches React, the DOM or a canvas.
 */
import { startLeap, updateEnemy } from './ai';
import { updateBoss } from './bossAi';
import {
  damageEnemy,
  detonateBomb,
  hurtPlayer,
  killEnemy,
  updateBlasts,
  updateBullets,
  updateBurn,
  updatePickups,
  updateZones,
} from './combat';
import {
  BOSS_INTRO_MIN,
  BOSS_INTRO_TIME,
  CAGE_HEIGHT,
  CAGE_TOP,
  CAMERA_PUSH_X,
  CULL_BEHIND,
  DASH_IFRAMES,
  DASH_SPEED,
  DASH_TIME,
  DOWN_TIME,
  FINALE_TIME,
  FIXED_DT,
  FLOOR_Y,
  INTRO_TIME,
  MAX_HP,
  MUZZLE_HEIGHT,
  OVERCHARGE_RATE,
  PLAYER_SPEED,
  RESCUE_TIME,
  SLOW_MULT,
  START_BOMBS,
  TONIC_AT,
  TONIC_CHECKPOINTS,
  TONIC_HP,
  TONIC_MAX,
  VIEW_WIDTH,
} from './constants';
import { contactDamage, QUARTERS } from './damage';
import { ENEMIES, hasTrait, isAirborne } from './enemies';
import { HERO_FIRE_RATE, ONE_HIT_HP } from './hordeOptions';
import { pick, random, randomInt, randomRange } from './prng';
import { FINAL_STAGE, hordeStage, STAGES, stageDistance, swarmersOf, withTallPicks } from './stages';
import type {
  Enemy,
  EnemyKind,
  GameConfig,
  GameEvent,
  GameState,
  HudSnapshot,
  InputState,
  Player,
} from './types';
import { playerWeapon } from './weapons';
import {
  blankCage,
  centerY,
  dropPickup,
  emit,
  insideViewX,
  isTargetable,
  lockLeft,
  lockRight,
  makePools,
  spawnBoss,
  spawnBullet,
  spawnCrate,
  spawnEnemy,
  startCage,
  submerged,
  touchesPlayer,
} from './world';

export const NO_INPUT: InputState = { moveX: 0, dashPressed: false, bombPressed: false };

export const PLAYER_START_X = 70;

export function createPlayer(characterId: GameConfig['characterId'], tonic = 0): Player {
  const level = Math.max(0, Math.min(TONIC_MAX, Math.floor(tonic)));
  return {
    characterId,
    x: PLAYER_START_X,
    y: FLOOR_Y,
    vx: 0,
    facing: 1,
    aimDir: 1,
    aimAngle: 0,
    hp: MAX_HP + level * TONIC_HP,
    maxHp: MAX_HP + level * TONIC_HP,
    bombs: START_BOMBS,
    invuln: 0,
    dashTime: 0,
    dashIframes: 0,
    dashCooldown: 0,
    dashDir: 1,
    overcharge: 0,
    tonic: level,
    fireCooldown: 0,
    burstLeft: 0,
    burstTimer: 0,
    shotCount: 0,
    targetId: 0,
    push: 0,
    slow: 0,
    moving: false,
    animTime: 0,
  };
}

export function createGame(config: GameConfig): GameState {
  const spec = STAGES[Math.max(0, Math.min(FINAL_STAGE, config.stageIndex))];
  const stage =
    config.horde?.length || config.hordeBosses?.length
      ? hordeStage(
          config.stageIndex,
          config.horde ?? [],
          config.hordeBosses ?? [],
          config.hordeOptions?.density,
        )
      : withTallPicks(
          config.rescues === undefined || (spec.rescues === null && spec.finale === 'boss')
            ? spec
            : { ...spec, rescues: config.rescues },
          config.seed,
        );
  const s: GameState = {
    config,
    stage,
    rngState: config.seed | 0,
    tick: 0,
    time: 0,
    phase: 'intro',
    phaseTimer: 0,
    paused: false,
    cameraX: 0,
    locked: false,
    segIndex: -1,
    segEndX: 0,
    segTimer: 0,
    spawnTimer: 0,
    waveIndex: 0,
    waveTimer: 0,
    spawnQueue: [],
    crateSpawned: false,
    tonicAllowed: !!config.tonicBottle && !config.horde,
    tonicDropped: false,
    tonicDue: Math.max(0, Math.floor(config.tonicDue ?? 0)),
    goArrow: 0,
    player: createPlayer(
      config.characterId,
      (config.tonicLevel ?? 0) + (config.checkpoint !== undefined && config.tonicDrunk ? 1 : 0),
    ),
    ...makePools(),
    cage: blankCage(),
    bossSlot: -1,
    bossId: null,
    bossMaxHp: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    kills: 0,
    recentKills: [],
    hitsTaken: 0,
    damageTaken: 0,
    nextId: 1,
    events: [],
  };
  if (config.hordeOptions?.hearts === 'one_hit') s.player.hp = s.player.maxHp = ONE_HIT_HP;
  if (config.checkpoint !== undefined && !stage.horde) resumeAfterLock(s, config.checkpoint);
  nextSegment(s);
  emit(s, { type: 'stage_start', stageIndex: stage.index });
  return s;
}

/**
 * Puts the friend where the won lock `lockIndex` ended, so `nextSegment` opens whatever follows it (the next
 * push, or the boss), one heart short of full.
 */
function resumeAfterLock(s: GameState, lockIndex: number): void {
  const { segments } = s.stage;
  if (segments[lockIndex]?.kind !== 'lock') return;
  let walked = 0;
  for (const seg of segments.slice(0, lockIndex)) if (seg.kind === 'push') walked += seg.length;
  s.player.x = PLAYER_START_X + walked;
  s.cameraX = Math.max(0, s.player.x - CAMERA_PUSH_X);
  s.segIndex = lockIndex;
  s.player.hp = Math.max(1, s.player.maxHp - QUARTERS);
}

/** The last lock (NO ESCAPE!) won before the run ended, where a campaign retry resumes; null before the first. */
export function lastWonLock(s: GameState): number | null {
  if (s.stage.horde) return null;
  const { segments } = s.stage;
  for (let i = Math.min(s.segIndex - 1, segments.length - 1); i >= 0; i--)
    if (segments[i].kind === 'lock') return i;
  return null;
}

export function drainEvents(s: GameState): GameEvent[] {
  const out = s.events;
  s.events = [];
  return out;
}

// --- Timeline -----------------------------------------------------------------------------------------

function aliveMutants(s: GameState): number {
  let n = 0;
  for (const e of s.enemies) if (e.active && !e.boss) n++;
  return n;
}

function nextSegment(s: GameState): void {
  s.segIndex += 1;
  const seg = s.stage.segments[s.segIndex];
  s.segTimer = 0;
  s.crateSpawned = false;
  if (!seg) {
    // A Trophy Room horde has no cage: clearing its last lock or boss wins it. A Megamix's final horde
    // ends on the stage's cage (Extended Roster), or the win.
    if (s.stage.horde) win(s);
    else if (s.stage.finale === 'horde') {
      if (s.stage.rescues) startCage(s, s.player.x + 120);
      else win(s);
    }
    return;
  }
  if (seg.kind === 'push') {
    s.locked = false;
    s.segEndX = s.player.x + seg.length;
    s.spawnTimer = 0.8;
  } else if (seg.kind === 'lock') {
    s.locked = true;
    s.waveIndex = 0;
    s.waveTimer = 0.6;
    emit(s, { type: 'lock', tag: seg.tag });
    if (seg.crate) spawnCrate(s, s.cameraX + VIEW_WIDTH / 2 + randomRange(s, -60, 60));
  } else {
    s.locked = true;
    for (const b of s.bullets) if (b.owner === 'enemy') b.active = false;
    spawnBoss(s, seg.bossId, s.cameraX + VIEW_WIDTH + 50);
    s.phase = 'boss_intro';
    s.phaseTimer = 0;
    emit(s, { type: 'boss_intro', bossId: seg.bossId });
  }
}

/** Where a newly spawned mutant appears: just off-screen (ahead mostly), or inside the view for perches & puddles. */
function spawnX(s: GameState, kind: EnemyKind, fromLeft: boolean, i: number): number {
  const { movement } = ENEMIES[kind];
  const stationary = movement === 'perched' || movement === 'burrower' || movement === 'hanger';
  if (s.locked && stationary) return insideViewX(s, 70);
  if (stationary) return s.cameraX + VIEW_WIDTH + 30 + i * 40;
  return fromLeft ? s.cameraX - 20 - i * 24 : s.cameraX + VIEW_WIDTH + 20 + i * 24;
}

function spawnOne(s: GameState, kind: EnemyKind, fromLeft: boolean, i: number): Enemy {
  const e = spawnEnemy(s, kind, spawnX(s, kind, fromLeft, i));
  e.facing = e.x < s.player.x ? 1 : -1;
  if (kind === 'cervejego') e.facing = fromLeft ? 1 : -1;
  if (hasTrait(kind, 'tall')) startLeap(s, e);
  return e;
}

/** Seconds between elite chargers of one ambush wave. */
const CHARGER_STAGGER = 0.8;

/**
 * At most one tall mutant and one support mutant alive at a time (spec §2), and one Jabutifiltro: its shell
 * shrugs off front shots, so a pair of them walls the street.
 */
export function capped(s: GameState, kind: EnemyKind): boolean {
  const tall = hasTrait(kind, 'tall');
  const support = ENEMIES[kind].role === 'support';
  const shell = kind === 'jabutifiltro';
  if (!tall && !support && !shell) return false;
  return s.enemies.some((e) => {
    if (!e.active || e.boss) return false;
    const other = e.kind as EnemyKind;
    return (
      (tall && hasTrait(other, 'tall')) ||
      (support && ENEMIES[other].role === 'support') ||
      (shell && other === 'jabutifiltro')
    );
  });
}

/** Lets waiting mutants in once their delay is up and nothing caps them. */
function releaseQueue(s: GameState, dt: number): void {
  for (let i = 0; i < s.spawnQueue.length; i++) {
    const q = s.spawnQueue[i];
    q.delay -= dt;
    if (q.delay > 0 || capped(s, q.kind)) continue;
    spawnOne(s, q.kind, q.fromLeft, 0);
    s.spawnQueue.splice(i--, 1);
  }
}

function updateTimeline(s: GameState, dt: number): void {
  const seg = s.stage.segments[s.segIndex];
  if (!seg) return;
  s.segTimer += dt;
  releaseQueue(s, dt);
  if (seg.kind === 'push') {
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0 && aliveMutants(s) < seg.cap) {
      const size = seg.groupSize[0] + randomInt(s, seg.groupSize[1] - seg.groupSize[0] + 1);
      let kind = pick(s, seg.pool);
      if (capped(s, kind)) {
        const open = seg.pool.filter((k) => !capped(s, k));
        kind = open.length ? pick(s, open) : kind;
      }
      if (!capped(s, kind)) {
        const { tier, movement } = ENEMIES[kind];
        const fromLeft = random(s) < 0.18 && !isAirborne(movement);
        const count = tier === 'elite' ? 1 : tier === 'swarmer' ? size : Math.min(2, size);
        for (let i = 0; i < count && !capped(s, kind); i++) spawnOne(s, kind, fromLeft, i);
        const lead = swarmersOf(s.stage.swarmers)[0];
        if (!s.stage.horde && kind !== lead && random(s) < 0.5) spawnOne(s, lead, fromLeft, count);
      }
      s.spawnTimer = seg.every * randomRange(s, 0.75, 1.25);
    }
    const start = s.segEndX - seg.length;
    if (seg.crateAt !== null && !s.crateSpawned && s.player.x >= start + seg.length * seg.crateAt) {
      s.crateSpawned = true;
      spawnCrate(s, s.cameraX + VIEW_WIDTH - 30);
    }
    if (tonicDropDue(s) && s.player.x >= start + seg.length * TONIC_AT) {
      s.tonicDropped = true;
      s.tonicDue = 0;
      dropPickup(s, 'tonic', s.cameraX + VIEW_WIDTH - 40, FLOOR_Y - 80, Number.POSITIVE_INFINITY);
      emit(s, { type: 'tonic_drop' });
    }
    if (s.player.x >= s.segEndX) nextSegment(s);
  } else if (seg.kind === 'lock') {
    s.waveTimer -= dt;
    const ready = s.stage.oneAtATime
      ? aliveMutants(s) === 0 && s.spawnQueue.length === 0
      : s.waveTimer <= 0 || aliveMutants(s) <= 2;
    if (s.waveIndex < seg.waves.length && ready) {
      let side = s.waveIndex % 2 === 0;
      let i = 0;
      let chargers = 0;
      for (const entry of seg.waves[s.waveIndex]) {
        const { tier, role } = ENEMIES[entry.kind];
        for (let n = 0; n < entry.count; n++) {
          // Elite chargers never burst in on the same tick; a second tall, support or shell mutant waits its turn.
          const stagger = tier === 'elite' && role === 'charger' ? chargers++ : 0;
          if (stagger > 0 || capped(s, entry.kind))
            s.spawnQueue.push({ kind: entry.kind, fromLeft: side, delay: stagger * CHARGER_STAGGER });
          else spawnOne(s, entry.kind, side, i++);
          side = !side;
        }
      }
      s.waveIndex += 1;
      s.waveTimer = 9;
      if (s.waveIndex === seg.crateAfter)
        spawnCrate(s, s.cameraX + VIEW_WIDTH / 2 + randomRange(s, -60, 60), true);
    }
    if (s.waveIndex >= seg.waves.length && aliveMutants(s) === 0 && s.spawnQueue.length === 0) {
      // No GO! into or out of a Megamix's final horde: the camera stays put.
      const next = s.stage.segments[s.segIndex + 1];
      if (seg.tag !== 3 && !(next?.kind === 'lock' && next.tag === 3)) {
        s.goArrow = 3;
        emit(s, { type: 'go' });
      }
      if (!s.stage.horde) {
        s.tonicDue = Math.min(TONIC_CHECKPOINTS, s.tonicDue + 1);
        emit(s, { type: 'checkpoint', due: s.tonicDue });
      }
      nextSegment(s);
    }
  } else if (s.stage.horde && s.bossSlot < 0 && s.segTimer > HORDE_BOSS_GAP) {
    // Horde boss rush: a beat after one mini-boss falls, the next one (or the win) comes.
    nextSegment(s);
  }
}

/**
 * A bottle drops in this walk when the friend has won enough ambushes since their last one, this stage may
 * offer one, and an ambush still lies ahead (never during or after the last one).
 */
function tonicDropDue(s: GameState): boolean {
  if (!s.tonicAllowed || s.tonicDropped || s.tonicDue < TONIC_CHECKPOINTS) return false;
  return s.stage.segments.some((seg, i) => i > s.segIndex && seg.kind === 'lock');
}

/** Seconds between one horde mini-boss falling and the next walking in. */
const HORDE_BOSS_GAP = 1.5;

// --- Player -------------------------------------------------------------------------------------------

type Target = { id: number; x: number; y: number };

/** Smart auto-aim (spec §4): nearest visible target in range, ahead first, otherwise behind. */
export function findTarget(s: GameState): Target | null {
  const p = s.player;
  const range = playerWeapon(p).range;
  const mx = p.x;
  const my = FLOOR_Y - MUZZLE_HEIGHT;
  const left = s.cameraX;
  const right = s.cameraX + VIEW_WIDTH;
  let ahead: Target | null = null;
  let aheadDist = Infinity;
  let behind: Target | null = null;
  let behindDist = Infinity;
  const consider = (id: number, x: number, y: number) => {
    if (x < left || x > right) return;
    const dist = Math.hypot(x - mx, y - my);
    if (dist > range) return;
    if ((x - mx) * p.facing >= -4) {
      if (dist < aheadDist) {
        aheadDist = dist;
        ahead = { id, x, y };
      }
    } else if (dist < behindDist) {
      behindDist = dist;
      behind = { id, x, y };
    }
  };
  for (const e of s.enemies) if (isTargetable(e)) consider(e.id, e.x, centerY(e));
  for (const c of s.crates) if (c.active) consider(-c.id, c.x, FLOOR_Y - 10);
  if (s.cage.active) consider(-999_999, s.cage.x, CAGE_TOP + CAGE_HEIGHT / 2);
  return ahead ?? behind;
}

function snapAngle(degrees: number): 0 | 35 | 80 {
  return degrees < 17.5 ? 0 : degrees < 57.5 ? 35 : 80;
}

function fireAt(s: GameState, target: Target): void {
  const p = s.player;
  const w = playerWeapon(p);
  const mx = p.x + p.aimDir * 9;
  const my = FLOOR_Y - MUZZLE_HEIGHT;
  const angle = Math.atan2(target.y - my, target.x - mx);
  p.shotCount += 1;
  const crit = !!w.critEveryN && p.shotCount % w.critEveryN === 0;
  const over = p.overcharge > 0;
  const radiusBoost = over ? 1.5 : 1;
  if (crit) emit(s, { type: 'nat20', x: mx, y: my });
  if (w.shot === 'soccer') {
    const dist = Math.abs(target.x - mx);
    const time = Math.max(0.42, Math.min(0.85, dist / w.projectileSpeed));
    const g = 520;
    spawnBullet(s, 'player', {
      shot: 'soccer',
      x: mx,
      y: my,
      vx: (target.x - mx) / time,
      vy: (target.y - my - 0.5 * g * time * time) / time,
      gravity: g,
      radius: 5 * radiusBoost,
      damage: w.damage,
      splash: w.splashRadius ?? 0,
      bounces: w.bounces ?? 0,
      life: time * 2.6,
    });
  } else {
    for (let i = 0; i < w.pellets; i++) {
      // Pellets spread evenly across a cone `spreadDeg` wide; a single shot jitters within it.
      const fan = w.pellets > 1 ? (i / (w.pellets - 1) - 0.5) * w.spreadDeg : 0;
      const jitter = w.pellets === 1 && w.spreadDeg ? randomRange(s, -w.spreadDeg / 2, w.spreadDeg / 2) : 0;
      const a = angle + ((fan + jitter) * Math.PI) / 180;
      spawnBullet(s, 'player', {
        shot: w.shot,
        x: mx,
        y: my + (w.shot === 'smg' ? (p.shotCount % 2 ? -2 : 2) : 0),
        vx: Math.cos(a) * w.projectileSpeed,
        vy: Math.sin(a) * w.projectileSpeed,
        radius: (w.shot === 'flame' ? 6 : w.shot === 'd20' ? 5 : 3) * radiusBoost * (w.radiusMult ?? 1),
        damage: w.damage * (crit ? 2 : 1),
        reach: w.range + 24,
        life: (w.range + 24) / w.projectileSpeed + 0.05,
        pierce: !!w.piercing,
        pierceLeft: w.pierce ?? 0,
        armorPiercing: !!w.armorPiercing || crit,
        splash: (w.splashRadius ?? 0) * (crit ? 1.2 : 1),
        burn: w.burnTime ?? 0,
        burnDps: w.burnDps ?? 0,
        crit,
        knockback: w.knockback,
        homing: w.homing ?? 0,
        targetId: target.id,
        ricochets: w.ricochets ?? 0,
      });
    }
  }
  emit(s, { type: 'shot', shot: w.shot, x: mx, y: my, angle, crit });
}

function updateFire(s: GameState, input: InputState, dt: number): void {
  const p = s.player;
  const w = playerWeapon(p);
  const options = s.config.hordeOptions;
  const rate =
    w.fireRate * (p.overcharge > 0 ? OVERCHARGE_RATE : 1) * HERO_FIRE_RATE[options?.hero ?? 'regular'];
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  const target = findTarget(s);
  if (!target) {
    p.targetId = 0;
    p.aimAngle = 0;
    p.aimDir = p.facing;
    p.burstLeft = 0;
    return;
  }
  p.targetId = target.id;
  const dx = target.x - p.x;
  if (Math.abs(dx) > 2) p.aimDir = dx > 0 ? 1 : -1;
  p.aimAngle = snapAngle((Math.atan2(FLOOR_Y - MUZZLE_HEIGHT - target.y, Math.abs(dx)) * 180) / Math.PI);
  // Hold-to-fire: the friend keeps aiming, but only shoots (and only finishes a burst) while it's held.
  if (options?.firing === 'hold' && !input.fireHeld) {
    p.burstLeft = 0;
    return;
  }
  if (p.burstLeft > 0) {
    p.burstTimer -= dt;
    if (p.burstTimer <= 0) {
      fireAt(s, target);
      p.burstLeft -= 1;
      p.burstTimer = w.burstGap ?? 0.06;
    }
    return;
  }
  if (p.fireCooldown > 0) return;
  fireAt(s, target);
  p.fireCooldown = 1 / rate;
  if (w.burstCount && w.burstCount > 1) {
    p.burstLeft = w.burstCount - 1;
    p.burstTimer = w.burstGap ?? 0.06;
  }
}

function updatePlayer(s: GameState, input: InputState, dt: number): void {
  const p = s.player;
  const w = playerWeapon(p);
  p.invuln = Math.max(0, p.invuln - dt);
  p.dashTime = Math.max(0, p.dashTime - dt);
  p.dashIframes = Math.max(0, p.dashIframes - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.overcharge = Math.max(0, p.overcharge - dt);
  p.slow = Math.max(0, p.slow - dt);
  const move = Math.sign(input.moveX);
  if (input.dashPressed && p.dashCooldown <= 0 && p.dashTime <= 0) {
    p.dashDir = move !== 0 ? (move as 1 | -1) : p.facing;
    p.facing = p.dashDir;
    p.dashTime = DASH_TIME;
    p.dashIframes = DASH_IFRAMES;
    p.dashCooldown = w.dashCooldown;
    emit(s, { type: 'dash' });
  }
  if (input.bombPressed) detonateBomb(s);
  if (move !== 0 && p.dashTime <= 0) p.facing = move as 1 | -1;
  const slowed = p.slow > 0 ? SLOW_MULT : 1;
  p.vx = p.dashTime > 0 ? p.dashDir * DASH_SPEED : move * PLAYER_SPEED * w.moveSpeedMult * slowed;
  p.moving = p.vx !== 0;
  p.x += (p.vx + p.push) * dt;
  p.push *= Math.exp(-7 * dt);
  if (Math.abs(p.push) < 2) p.push = 0;
  const left = lockLeft(s);
  const right = s.locked ? lockRight(s) : s.cameraX + VIEW_WIDTH - 12;
  p.x = Math.max(left, Math.min(right, p.x));
  p.animTime += dt * (p.moving ? 1 : 0.4);
  updateFire(s, input, dt);
}

// --- Enemies ------------------------------------------------------------------------------------------

function updateEnemies(s: GameState, dt: number): void {
  const left = lockLeft(s);
  const right = lockRight(s);
  for (const e of s.enemies) {
    if (!e.active) continue;
    if (e.boss) updateBoss(s, e, dt);
    else updateEnemy(s, e, dt);
    if (!e.active) continue;
    // A leaping tall mutant flies its own arc (no bounds, no culling) and touches no one until it settles.
    if (e.state === 'leap_in') continue;
    const half = e.w / 2;
    if (s.locked) {
      // Spec §11.3: stragglers walk in, then everyone stays inside the lock bounds.
      if (!e.entered) {
        if (e.x - half >= left && e.x + half <= right) e.entered = true;
        else e.x += (e.x < left + half ? 1 : -1) * Math.max(60, Math.abs(e.vx)) * dt;
      }
      if (e.entered) e.x = Math.max(left + half, Math.min(right - half, e.x));
    } else {
      if (e.x < s.cameraX - CULL_BEHIND || e.x > s.cameraX + VIEW_WIDTH + 400) {
        killEnemy(s, e, false, true);
        continue;
      }
      // In view: at least three quarters of the body on screen.
      e.entered = e.x - half / 2 >= s.cameraX && e.x + half / 2 <= s.cameraX + VIEW_WIDTH;
    }
    if (!e.boss || e.hp > 0) {
      if (!submerged(e) && touchesPlayer(s, e, -2)) hurtPlayer(s, contactDamage(e));
    }
  }
}

function updateCamera(s: GameState): void {
  if (s.locked) return;
  s.cameraX = Math.max(s.cameraX, s.player.x - CAMERA_PUSH_X);
}

// --- Step -----------------------------------------------------------------------------------------------

function win(s: GameState): void {
  s.phase = 'won';
  s.phaseTimer = 0;
  const timeBonus = Math.max(0, Math.round((150 - s.time) * 20));
  // 300 per heart left, counted in quarters.
  const hpBonus = s.player.hp * 75;
  const rescueBonus = s.stage.horde
    ? 3000
    : s.stage.rescues
      ? 1000
      : s.stage.finale === 'horde'
        ? 2000
        : 5000;
  s.score += timeBonus + hpBonus + rescueBonus;
  emit(s, {
    type: 'stage_clear',
    stageIndex: s.stage.index,
    score: s.score,
    time: s.time,
    rescued: s.stage.rescues,
  });
}

export function stepGame(s: GameState, input: InputState, dt = FIXED_DT): void {
  if (s.paused || s.phase === 'won' || s.phase === 'lost') return;
  s.tick += 1;
  s.phaseTimer += dt;
  switch (s.phase) {
    case 'intro':
      if (s.phaseTimer >= INTRO_TIME) {
        s.phase = 'playing';
        s.phaseTimer = 0;
      }
      return;
    case 'boss_intro':
      if (s.phaseTimer >= BOSS_INTRO_TIME || (input.dashPressed && s.phaseTimer >= BOSS_INTRO_MIN)) {
        s.phase = 'playing';
        s.phaseTimer = 0;
        if (s.bossId) emit(s, { type: 'boss_fight', bossId: s.bossId });
      }
      return;
    case 'rescue':
      if (s.phaseTimer >= RESCUE_TIME) win(s);
      updatePickups(s, dt);
      return;
    case 'finale':
      if (s.phaseTimer >= FINALE_TIME) win(s);
      return;
    case 'down':
      if (s.phaseTimer >= DOWN_TIME) {
        s.phase = 'lost';
        emit(s, { type: 'game_over' });
      }
      return;
    default:
      break;
  }
  s.time += dt;
  s.goArrow = Math.max(0, s.goArrow - dt);
  s.comboTimer -= dt;
  if (s.comboTimer <= 0) s.combo = 0;
  updatePlayer(s, input, dt);
  updateTimeline(s, dt);
  updateEnemies(s, dt);
  updateBurn(s, dt);
  updateBullets(s, dt);
  updateBlasts(s, dt);
  updateZones(s, dt);
  updatePickups(s, dt);
  updateCamera(s);
}

/** How far through the stage the player is (0..1): distance walked through the push segments so far. */
export function stageProgress(s: GameState): number {
  const { segments } = s.stage;
  if (s.segIndex >= segments.length) return 1;
  const total = stageDistance(s.stage);
  if (total <= 0) return 0;
  let walked = 0;
  for (let i = 0; i < s.segIndex; i++) {
    const seg = segments[i];
    if (seg.kind === 'push') walked += seg.length;
  }
  const current = segments[s.segIndex];
  if (current?.kind === 'push')
    walked += Math.max(0, Math.min(current.length, current.length - (s.segEndX - s.player.x)));
  return Math.min(1, walked / total);
}

export function hudSnapshot(s: GameState): HudSnapshot {
  const p = s.player;
  const boss = s.bossSlot >= 0 ? s.enemies[s.bossSlot] : null;
  const w = playerWeapon(p);
  return {
    phase: s.phase,
    hp: p.hp,
    maxHp: p.maxHp,
    bombs: p.bombs,
    score: s.score,
    combo: s.combo,
    stageIndex: s.stage.index,
    elapsedSec: Math.floor(s.time),
    locked: s.locked,
    showGoArrow: s.goArrow > 0,
    overchargeSec: Math.ceil(p.overcharge),
    characterId: p.characterId,
    progress: Math.round(stageProgress(s) * 200) / 200,
    dashReadyRatio: Math.round((1 - p.dashCooldown / w.dashCooldown) * 10) / 10,
    bossId: boss?.active ? s.bossId : null,
    bossHpRatio: boss?.active ? Math.max(0, Math.round((boss.hp / boss.maxHp) * 100) / 100) : 0,
    bossPhase: boss?.active ? boss.phase : 0,
    horde: finalHordeStatus(s),
  };
}

/** The final horde's wave and the share of its mutants still to beat (spawned or not), while it runs. */
function finalHordeStatus(s: GameState): HudSnapshot['horde'] {
  const seg = s.stage.segments[s.segIndex];
  if (seg?.kind !== 'lock' || seg.tag !== 3 || s.phase !== 'playing') return null;
  let total = 0;
  let spawned = 0;
  seg.waves.forEach((wave, i) => {
    for (const entry of wave) {
      total += entry.count;
      if (i < s.waveIndex) spawned += entry.count;
    }
  });
  const left = total - spawned + Math.min(spawned, aliveMutants(s) + s.spawnQueue.length);
  return {
    wave: Math.max(1, s.waveIndex),
    waves: seg.waves.length,
    remaining: Math.round(Math.min(1, left / Math.max(1, total)) * 100) / 100,
  };
}

/**
 * Debug SKIP / L R L R: clears the stage through the normal end flow (rescue celebration, or Yvolanda's
 * finale on the last stage). Returns false when there is nothing to win.
 */
export function cheatWin(s: GameState): boolean {
  if (s.phase !== 'playing' && s.phase !== 'intro' && s.phase !== 'boss_intro') return false;
  for (const e of s.enemies) if (e.active) killEnemy(s, e, false, true);
  for (const b of s.bullets) b.active = false;
  for (const z of s.zones) z.active = false;
  s.bossSlot = -1;
  s.locked = true;
  s.segIndex = s.stage.segments.length;
  if (s.stage.horde) win(s);
  else if (s.stage.finale === 'horde' && !s.stage.rescues) win(s);
  else if (s.stage.rescues) {
    s.phase = 'rescue';
    s.phaseTimer = 0;
    emit(s, { type: 'cage_break', characterId: s.stage.rescues, x: s.player.x + 60 });
    emit(s, { type: 'rescue', characterId: s.stage.rescues });
  } else {
    s.phase = 'finale';
    s.phaseTimer = 0;
    emit(s, { type: 'finale', x: s.cameraX + VIEW_WIDTH * 0.7, y: FLOOR_Y - 60 });
  }
  return true;
}

/** Debug helper: damage the boss directly (tests and the browser console). */
export function damageBoss(s: GameState, amount: number): void {
  const boss = s.bossSlot >= 0 ? s.enemies[s.bossSlot] : null;
  if (boss?.active) damageEnemy(s, boss, amount, { fromX: s.player.x, armorPiercing: true });
}
