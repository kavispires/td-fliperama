/**
 * The mutant behaviours (spec §6, `expansion_spec.md` §3). Every lunge, roll and sweeping shot telegraphs
 * first (0.5 s unless the spec says otherwise).
 */
import {
  CHOP_STUCK,
  FLOOR_Y,
  HASTE_MULT,
  JABUTI_TURN_DELAY,
  LEAP_AIR,
  LEAP_MARGIN,
  LEAP_PEAK,
  LEAP_TIME,
  LEAP_WARN,
  LOCK_MARGIN,
  SHOCK_REACH,
  TANKGATOR_MIN_SCALE,
  TELEGRAPH,
  VIEW_WIDTH,
} from './constants';
import { ENEMIES } from './enemies';
import { random, randomRange } from './prng';
import type { Behavior, Bullet, Enemy, EnemyKind, GameState } from './types';
import { addZone, centerY, emit, playerCenterY, spawnBullet } from './world';

const GROUND_GRAVITY = 620;
/** The Jabutifiltro's nozzle, px ahead of its centre (where its sprite's spray leaves the head). */
const JET_NOZZLE = 8;
/** How long its jet sprays: it stretches out over `JET_GROW`, then holds. */
const JET_TIME = 0.9;

function face(s: GameState, e: Enemy): void {
  e.facing = s.player.x >= e.x ? 1 : -1;
}

function telegraph(s: GameState, e: Enemy, time = TELEGRAPH): void {
  e.state = 'telegraph';
  e.timer = time;
  e.vx = 0;
  emit(s, { type: 'telegraph', x: e.x, y: centerY(e) });
}

function recover(e: Enemy, time: number, cooldown: number): void {
  e.state = 'recover';
  e.timer = time;
  e.cooldown = cooldown;
}

/** Ground mutants fall back to the floor after hops and pounces. */
function fall(e: Enemy, dt: number): boolean {
  if (e.y >= FLOOR_Y && e.vy >= 0) {
    e.y = FLOOR_Y;
    e.vy = 0;
    return true;
  }
  e.vy += GROUND_GRAVITY * dt;
  e.y = Math.min(FLOOR_Y, e.y + e.vy * dt);
  return false;
}

/** Lobs an enemy shot so it lands at `x` after `time` seconds. */
export function lobAt(
  s: GameState,
  shot:
    | 'arc_spark'
    | 'pressure_cooker'
    | 'ember'
    | 'sludge'
    | 'capsule'
    | 'bottlecap'
    | 'snap_trap'
    | 'paint'
    | 'foam'
    | 'nut'
    | 'wasp',
  fromX: number,
  fromY: number,
  x: number,
  time: number,
  gravity = 380,
): Bullet {
  const vx = (x - fromX) / time;
  const vy = (FLOOR_Y - 6 - fromY - 0.5 * gravity * time * time) / time;
  return spawnBullet(s, 'enemy', { shot, x: fromX, y: fromY, vx, vy, gravity, radius: 5, life: time + 1.5 });
}

/** The view's left and right edges, inset by `margin`. */
function viewEdges(s: GameState, margin: number): [number, number] {
  return [s.cameraX + margin, s.cameraX + VIEW_WIDTH - margin];
}

function inView(s: GameState, e: Enemy, margin = 10): boolean {
  return e.x > s.cameraX + margin && e.x < s.cameraX + VIEW_WIDTH - margin;
}

/** Glides toward `x` no faster than `speed`. */
function steer(e: Enemy, x: number, speed: number, gain = 2): void {
  e.vx = Math.max(-speed, Math.min(speed, (x - e.x) * gain));
}

// --- Leap-in (`tall_enemies_spec.md` §4) ---------------------------------------------------------------

/**
 * Where a tall mutant lands: `landingOffset` px from the player toward the roomier side, at least
 * `LEAP_MARGIN` inside the view; the far edge when neither side has room for the minimum.
 */
export function leapTarget(s: GameState, kind: EnemyKind): number {
  const [min, max] = ENEMIES[kind].landingOffset ?? [140, 200];
  const lo = s.cameraX + LEAP_MARGIN;
  const hi = s.cameraX + VIEW_WIDTH - LEAP_MARGIN;
  const px = s.player.x;
  const roomier = hi - px >= px - lo ? 1 : -1;
  const want = randomRange(s, min, max);
  for (const side of [roomier, -roomier]) {
    const x = Math.max(lo, Math.min(hi, px + side * want));
    if (Math.abs(x - px) >= min) return x;
  }
  return roomier > 0 ? hi : lo;
}

/** Sends a fresh tall mutant on its leap-in: it waits just off the edge on its landing side, then jumps. */
export function startLeap(s: GameState, e: Enemy): void {
  const x = leapTarget(s, e.kind as EnemyKind);
  e.tx = x;
  e.ty = x >= s.player.x ? s.cameraX + VIEW_WIDTH + 40 : s.cameraX - 40;
  e.x = e.ty;
  e.y = FLOOR_Y;
  e.vx = 0;
  e.vy = 0;
  e.state = 'leap_in';
  e.timer = LEAP_TIME;
  face(s, e);
}

/** Leap-in: the warning beat off-screen, the parabola onto `tx` (a thud on touchdown), then the settle. */
function leap(s: GameState, e: Enemy, dt: number): void {
  face(s, e);
  const t = LEAP_TIME - e.timer;
  const k = Math.max(0, Math.min(1, (t - LEAP_WARN) / LEAP_AIR));
  e.x = e.ty + (e.tx - e.ty) * k;
  e.y = FLOOR_Y - LEAP_PEAK * 4 * k * (1 - k);
  if (t >= LEAP_WARN + LEAP_AIR && t - dt < LEAP_WARN + LEAP_AIR)
    emit(s, { type: 'tall_land', x: e.x, size: e.h });
  if (e.timer > 0) return;
  e.state = 'move';
  e.timer = 0;
  e.tx = 0;
  e.ty = 0;
  e.b = 0;
  e.entered = true;
  e.cooldown = Math.max(e.cooldown, 0.4);
}

/** Seconds a burrower lurks on screen before it surfaces anyway. */
const LURK_LIMIT = 2.5;

export function updateEnemy(s: GameState, e: Enemy, dt: number): void {
  const spec = ENEMIES[e.kind as EnemyKind];
  const p = s.player;
  const dx = p.x - e.x;
  const adx = Math.abs(dx);
  e.timer -= dt;
  e.cooldown -= dt;
  e.haste = Math.max(0, e.haste - dt);
  if (e.state === 'leap_in') {
    leap(s, e, dt);
    return;
  }
  // No attacking from off-screen: a mutant has to come into view first.
  if (!e.entered) e.cooldown = Math.max(e.cooldown, OFFSCREEN_HOLD);
  const expansion = EXPANSION_AI[spec.behavior];
  if (expansion) expansion(s, e, dt);
  else
    switch (spec.behavior) {
      case 'grunt':
        if (e.state === 'move') {
          face(s, e);
          e.vx = e.facing * spec.speed;
          if (adx < 26 && e.cooldown <= 0) telegraph(s, e, TELEGRAPH * 0.7);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          addZone(s, 'swipe', e.x + e.facing * 12 - 12, 24, FLOOR_Y - 22, 22, 0, 0.15);
          recover(e, 0.6, 1.2);
        } else if (e.state === 'recover') {
          e.vx = 0;
          if (e.timer <= 0) e.state = 'move';
        }
        break;

      case 'hopper': {
        const grounded = fall(e, dt);
        if (e.state === 'move') {
          if (grounded) {
            e.vx = 0;
            face(s, e);
            if (adx < 210 && e.cooldown <= 0) telegraph(s, e);
            else if (e.timer <= 0) {
              e.vy = -170;
              e.vx = e.facing * spec.speed;
              e.y -= 1;
              e.timer = 0.95;
            }
          }
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          // Plants its prongs and fires a slow 3-way spark.
          const base = Math.atan2(playerCenterY() - centerY(e), dx);
          for (const off of [-0.32, 0, 0.32]) {
            spawnBullet(s, 'enemy', {
              shot: 'spark',
              x: e.x + e.facing * 8,
              y: centerY(e),
              vx: Math.cos(base + off) * 115,
              vy: Math.sin(base + off) * 115,
              radius: 4,
              life: 3.2,
            });
          }
          recover(e, 0.7, 2.6);
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;
      }

      case 'diver':
        if (e.state === 'move') {
          face(s, e);
          e.vx = e.facing * spec.speed * 0.8;
          e.y += (e.a + Math.sin(s.time * 4 + e.id) * 6 - e.y) * Math.min(1, dt * 3);
          if (adx < 130 && e.cooldown <= 0) telegraph(s, e);
        } else if (e.state === 'telegraph') {
          if (e.timer <= 0) {
            e.state = 'attack';
            e.timer = 1.3;
            const ty = playerCenterY();
            const len = Math.hypot(dx, ty - centerY(e)) || 1;
            e.vx = (dx / len) * 260;
            e.vy = ((ty - centerY(e)) / len) * 260;
          }
        } else if (e.state === 'attack') {
          e.y += e.vy * dt;
          if (e.y >= FLOOR_Y - 4 || e.timer <= 0) {
            e.y = Math.min(e.y, FLOOR_Y - 4);
            e.vy = -150;
            recover(e, 1.0, 1.8);
          }
        } else if (e.state === 'recover') {
          e.y = Math.max(e.a, e.y + e.vy * dt);
          if (e.timer <= 0) e.state = 'move';
        }
        break;

      case 'perch':
        face(s, e);
        e.vx = 0;
        if (
          e.state === 'move' &&
          e.cooldown <= 0 &&
          adx < 420 &&
          e.x > s.cameraX &&
          e.x < s.cameraX + VIEW_WIDTH
        )
          telegraph(s, e);
        else if (e.state === 'telegraph' && e.timer <= 0) {
          lobAt(s, 'arc_spark', e.x, centerY(e), p.x, 1.05);
          recover(e, 0.3, 2.7);
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;

      case 'roller_bomb':
        if (e.state === 'move') {
          face(s, e);
          e.vx = e.facing * spec.speed;
          if ((e.hp < e.maxHp || adx < 150) && e.cooldown <= 0) {
            telegraph(s, e);
            e.armored = true;
          }
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          face(s, e);
          e.state = 'attack';
          e.timer = 2.4;
          e.b = s.locked ? 1 : 0;
          e.vx = e.facing * 235;
        } else if (e.state === 'attack') {
          const left = s.cameraX + e.w / 2 + 12;
          const right = s.cameraX + VIEW_WIDTH - e.w / 2 - 12;
          if (e.b > 0 && ((e.vx < 0 && e.x <= left) || (e.vx > 0 && e.x >= right))) {
            e.b -= 1;
            e.vx = -e.vx;
            e.facing = e.vx > 0 ? 1 : -1;
          }
          if (e.timer <= 0) {
            e.armored = false;
            recover(e, 0.6, 2.2);
            e.vx = 0;
          }
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;

      case 'shield_turret':
        // Turns slowly, so a dash behind the shell buys a few free shots.
        if (Math.sign(dx) !== e.facing && adx > 4) {
          e.a += dt;
          if (e.a > JABUTI_TURN_DELAY) {
            e.facing = e.facing === 1 ? -1 : 1;
            e.a = 0;
          }
        } else e.a = 0;
        if (e.state === 'move') {
          e.vx = adx > 150 && Math.sign(dx) === e.facing ? e.facing * spec.speed : 0;
          if (adx < 190 && Math.sign(dx) === e.facing && e.cooldown <= 0) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          // From the sprite's nozzle (just ahead of its centre, near the floor) to 110 px past its shell.
          const x0 = e.facing === 1 ? e.x + JET_NOZZLE : e.x - e.w / 2 - 110;
          const w = e.w / 2 + 110 - JET_NOZZLE;
          addZone(s, 'jet', x0, w, FLOOR_Y - 16, 16, 0, JET_TIME).facing = e.facing;
          e.state = 'attack';
          e.timer = JET_TIME;
        } else if (e.state === 'attack' && e.timer <= 0) recover(e, 0.8, 2.8);
        else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;

      case 'splitter':
        face(s, e);
        e.vx = e.facing * spec.speed;
        break;

      case 'puff':
        if (fall(e, dt)) {
          face(s, e);
          e.vy = -150;
          e.vx = e.facing * spec.speed;
          e.y -= 1;
        }
        break;

      case 'rusher':
        if (e.state === 'move') {
          face(s, e);
          e.vx = e.facing * spec.speed;
          if (adx < 170 && e.cooldown <= 0) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          face(s, e);
          e.state = 'attack';
          e.timer = 0.6;
          e.vx = e.facing * 330;
        } else if (e.state === 'attack' && e.timer <= 0) recover(e, 0.8, 1.8);
        else if (e.state === 'recover') {
          e.vx *= Math.max(0, 1 - dt * 6);
          if (e.timer <= 0) e.state = 'move';
        }
        break;

      case 'pusher':
        if (e.state === 'move') {
          face(s, e);
          e.vx = adx > 120 ? e.facing * spec.speed : 0;
          if (adx < 230 && e.cooldown <= 0) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          spawnBullet(s, 'enemy', {
            shot: 'gust',
            x: e.x + e.facing * 12,
            y: FLOOR_Y - 18,
            vx: e.facing * 150,
            radius: 10,
            halfH: 18,
            push: e.facing * 170,
            pierce: true,
            life: 1.7,
          });
          recover(e, 1.0, 3.2);
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;

      case 'rebound':
        if (e.state === 'move') {
          face(s, e);
          e.vx = e.facing * spec.speed * 0.5;
          if (e.cooldown <= 0 && e.x > s.cameraX + 10 && e.x < s.cameraX + VIEW_WIDTH - 10) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          face(s, e);
          e.state = 'attack';
          e.timer = 3.2;
          e.b = 1;
          e.vx = e.facing * 240;
        } else if (e.state === 'attack') {
          const left = s.cameraX + e.w / 2;
          const right = s.cameraX + VIEW_WIDTH - e.w / 2;
          const atEdge = (e.vx < 0 && e.x <= left) || (e.vx > 0 && e.x >= right);
          if (atEdge && e.b > 0) {
            e.b -= 1;
            e.vx = -e.vx;
            e.facing = e.vx > 0 ? 1 : -1;
            emit(s, { type: 'telegraph', x: e.x, y: centerY(e) });
          } else if (atEdge || e.timer <= 0) {
            e.vx = 0;
            recover(e, 1.0, 2.6);
          }
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;

      case 'puddle':
        e.vx = 0;
        if (e.state === 'hidden') {
          // Idle time in a lock (tx): a puddle never outwaits a player who keeps their distance.
          e.tx = s.locked ? e.tx + dt : 0;
          if ((adx < 80 || e.tx > 3) && e.cooldown <= 0) {
            if (adx >= 80) {
              // Slides its puddle underground to resurface beside the player.
              const side = random(s) < 0.5 ? -1 : 1;
              const lo = s.cameraX + LOCK_MARGIN + e.w;
              const hi = s.cameraX + VIEW_WIDTH - LOCK_MARGIN - e.w;
              const x = p.x + side * randomRange(s, 40, 70);
              e.x = Math.max(lo, Math.min(hi, x < lo || x > hi ? p.x - side * 55 : x));
            }
            e.tx = 0;
            e.state = 'telegraph';
            e.timer = TELEGRAPH;
            emit(s, { type: 'telegraph', x: e.x, y: FLOOR_Y - 4 });
          }
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          face(s, e);
          addZone(s, 'bite', e.x - 16, 32, FLOOR_Y - 24, 24, 0, 0.2);
          e.state = 'attack';
          e.timer = 1.7;
        } else if (e.state === 'attack' && e.timer <= 0) {
          e.state = 'hidden';
          e.cooldown = 1.3;
        }
        break;

      case 'dripper':
        e.vx = e.facing * spec.speed;
        if (
          (e.facing === 1 && e.x > s.cameraX + VIEW_WIDTH - 20) ||
          (e.facing === -1 && e.x < s.cameraX + 20)
        ) {
          e.facing = e.facing === 1 ? -1 : 1;
        }
        e.y = e.a + Math.sin(s.time * 3 + e.id) * 5;
        if (e.state === 'move' && adx < 70 && e.cooldown <= 0) {
          e.state = 'telegraph';
          e.timer = TELEGRAPH;
          emit(s, { type: 'telegraph', x: e.x, y: centerY(e) });
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          spawnBullet(s, 'enemy', { shot: 'beer', x: e.x, y: e.y, vy: 20, gravity: 420, radius: 4, life: 3 });
          e.state = 'move';
          e.cooldown = 1.9;
        }
        break;

      case 'hanger':
        if (e.b === 0) {
          // Rustling in its pot overhead until the player walks under.
          e.vx = 0;
          e.tx = s.locked ? e.tx + dt : 0;
          if (e.state === 'move' && (adx < 100 || e.tx > 3)) telegraph(s, e);
          else if (e.state === 'telegraph' && e.timer <= 0) {
            e.state = 'attack';
            e.b = 1;
            e.vy = 0;
          }
          break;
        }
        if (!fall(e, dt)) break;
        if (e.state === 'attack' || e.state === 'move') {
          face(s, e);
          e.vx = adx > 50 ? e.facing * spec.speed : 0;
          if (e.state === 'attack') {
            e.state = 'move';
            e.cooldown = 0.3;
          } else if (adx < 85 && e.cooldown <= 0) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          addZone(s, 'whip', e.x - 78, 156, FLOOR_Y - 18, 14, 0, 0.25);
          recover(e, 0.6, 1.6);
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;

      case 'burner': {
        const grounded = fall(e, dt);
        if (e.state === 'move') {
          face(s, e);
          e.vx = adx > 140 ? e.facing * spec.speed : 0;
          if (e.cooldown <= 0 && adx < 260) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          face(s, e);
          e.state = 'attack';
          e.vy = -270;
          e.vx = Math.max(-230, Math.min(230, dx / 0.9));
          e.y -= 1;
          e.timer = 2;
        } else if (e.state === 'attack' && grounded) {
          e.vx = 0;
          addZone(s, 'fire_ring', e.x - 30, 60, FLOOR_Y - 10, 10, 0, 2.5);
          emit(s, { type: 'explosion', x: e.x, y: FLOOR_Y - 4, radius: 20, chain: false });
          recover(e, 0.6, 1.9);
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;
      }

      case 'flood': {
        // The tank drains as it's shot: it shrinks (hitbox and sprite) toward TANKGATOR_MIN_SCALE.
        const fill = TANKGATOR_MIN_SCALE + (1 - TANKGATOR_MIN_SCALE) * Math.max(0, e.hp / e.maxHp);
        e.w = spec.width * fill;
        e.h = spec.height * fill;
        if (e.state === 'move') {
          face(s, e);
          e.vx = adx > 250 ? e.facing * spec.speed : 0;
          if (e.cooldown <= 0 && adx < 320) telegraph(s, e);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          spawnBullet(s, 'enemy', {
            shot: 'flood',
            x: e.x + e.facing * (e.w / 2),
            y: FLOOR_Y - 9,
            vx: e.facing * 170,
            radius: 14,
            halfH: 9,
            pierce: true,
            life: 3.4,
          });
          e.state = 'attack';
          e.timer = 0.6;
        } else if (e.state === 'attack' && e.timer <= 0) recover(e, 2.0, 3.2);
        else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;
      }

      case 'laser_diver':
        if (e.state === 'move') {
          face(s, e);
          const goal = p.x - e.facing * 110;
          e.vx = Math.max(-spec.speed, Math.min(spec.speed, (goal - e.x) * 2));
          e.y += (e.a - e.y) * Math.min(1, dt * 3);
          if (e.cooldown <= 0 && adx < 210) {
            telegraph(s, e, TELEGRAPH + 0.2);
            e.tx = p.x;
            e.ty = playerCenterY();
          }
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          const len = Math.hypot(e.tx - e.x, e.ty - centerY(e)) || 1;
          e.vx = ((e.tx - e.x) / len) * 340;
          e.vy = ((e.ty - centerY(e)) / len) * 340;
          e.state = 'attack';
          e.timer = 1.2;
        } else if (e.state === 'attack') {
          e.y += e.vy * dt;
          if (e.y >= FLOOR_Y - 2 || e.timer <= 0) {
            e.y = Math.min(e.y, FLOOR_Y - 2);
            e.vy = -130;
            recover(e, 1.1, randomRange(s, 1.8, 2.4));
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.max(0, 1 - dt * 2);
          e.y = Math.max(e.a, e.y + e.vy * dt);
          if (e.timer <= 0) e.state = 'move';
        }
        break;

      case 'tosser':
        // Scuttles in on the chair legs, then the mico flings a bottle cap that lands where you stood.
        if (e.state === 'move') {
          face(s, e);
          e.vx = adx > 140 ? e.facing * spec.speed : 0;
          if (adx < 220 && e.cooldown <= 0) telegraph(s, e, TELEGRAPH * 0.8);
        } else if (e.state === 'telegraph' && e.timer <= 0) {
          lobAt(s, 'bottlecap', e.x + e.facing * 6, centerY(e) - 8, p.x, 0.85);
          recover(e, 0.4, 2.4);
        } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
        break;
    }
  if (!e.entered && e.state === 'move' && walksIn(spec.behavior, e)) {
    // Keep coming until it's in view, even if it's already close enough to the player to stop.
    const toward = e.x < s.cameraX + VIEW_WIDTH / 2 ? 1 : -1;
    e.vx = toward * Math.max(spec.speed, Math.sign(e.vx) === toward ? Math.abs(e.vx) : 0);
  }
  e.x += e.vx * dt * (e.haste > 0 ? HASTE_MULT : 1);
}

/** Breather after a mutant walks into view before its first attack. */
const OFFSCREEN_HOLD = 0.25;

/** Perches, burrowers, a dripper and anything still hanging overhead wait for the player instead of walking in. */
function walksIn(behavior: Behavior, e: Enemy): boolean {
  const { movement } = ENEMIES[e.kind as EnemyKind];
  if (movement === 'perched' || movement === 'burrower' || behavior === 'dripper') return false;
  return !(movement === 'hanger' && e.b === 0);
}

// --- Expansion behaviours (`expansion_spec.md` §3) ------------------------------------------------------

type Ai = (s: GameState, e: Enemy, dt: number) => void;

/** Pomborelhão: rings on its sidewalk post, then spits a slow phone token that bounces along the floor. */
const tokenPerch: Ai = (s, e) => {
  face(s, e);
  e.vx = 0;
  if (e.state === 'move' && e.cooldown <= 0 && Math.abs(s.player.x - e.x) < 380 && inView(s, e))
    telegraph(s, e);
  else if (e.state === 'telegraph' && e.timer <= 0) {
    spawnBullet(s, 'enemy', {
      shot: 'token',
      x: e.x + e.facing * 8,
      y: centerY(e),
      vx: e.facing * 95,
      vy: -40,
      gravity: 260,
      radius: 4,
      bounces: 3,
      life: 5,
    });
    recover(e, 0.4, randomRange(s, 2.4, 3.2));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Raquetilongo: buzzes over the player's head, sparks, and snaps a short zap straight down. */
const zapper: Ai = (s, e, dt) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  e.y += (e.a + Math.sin(s.time * 6 + e.id) * 3 - e.y) * Math.min(1, dt * 4);
  if (e.state === 'move') {
    face(s, e);
    steer(e, s.player.x + ((e.id % 3) - 1) * 16, spec.speed);
    if (Math.abs(s.player.x - e.x) < 28 && e.cooldown <= 0) telegraph(s, e, 0.45);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    spawnBullet(s, 'enemy', { shot: 'zap', x: e.x, y: e.y + 2, vy: 280, radius: 4, halfH: 7, life: 0.32 });
    recover(e, 0.4, randomRange(s, 1.7, 2.5));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Conelango's hide under the cone, goo spit and dazed beat (seconds). */
const CONE_TUCK = 1.2;
const CONE_SPIT = 0.5;
const CONE_DAZE = 1.1;

/**
 * Conelango follows its art: it scurries in, slams its cone down and hides under it (attack1, half damage),
 * pops out spitting a short stream of hot orange goo (attack2), then sits dazed with its cone askew (attack3)
 * — the moment to punish it.
 */
const coneTuck: Ai = (s, e, dt) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  if (e.state === 'move') {
    face(s, e);
    e.vx = e.facing * spec.speed;
    if (e.cooldown <= 0 && (Math.abs(s.player.x - e.x) < 110 || e.hitFlash > 0)) {
      telegraph(s, e, CONE_TUCK);
      e.armored = true;
    }
  } else if (e.state === 'telegraph') {
    e.vx = 0;
    if (e.timer <= 0) {
      e.armored = false;
      face(s, e);
      e.state = 'attack';
      e.timer = CONE_SPIT;
      e.tx = 0;
    }
  } else if (e.state === 'attack') {
    e.vx = 0;
    e.tx -= dt;
    if (e.tx <= 0) {
      e.tx = CONE_SPIT / 4;
      spawnBullet(s, 'enemy', {
        shot: 'ember',
        x: e.x + e.facing * (e.w / 2),
        y: FLOOR_Y - 8,
        vx: e.facing * 230,
        vy: randomRange(s, -25, 10),
        radius: 4,
        life: 0.5,
        damage: spec.attack,
      });
    }
    if (e.timer <= 0) recover(e, CONE_DAZE, 1.4);
  } else if (e.state === 'recover') {
    e.vx = 0;
    if (e.timer <= 0) e.state = 'move';
  }
};

/**
 * The stealth burrowers' shared lurk: hidden until the player comes within `reach` (or it lurks too long), then
 * a spark telegraph underground. `relocate` slides the ambush in beside the player first.
 */
function lurk(s: GameState, e: Enemy, dt: number, reach: number, relocate: boolean): void {
  const adx = Math.abs(s.player.x - e.x);
  e.vx = 0;
  // On screen it never outwaits a player who keeps their distance.
  e.tx = inView(s, e) ? e.tx + dt : 0;
  if ((adx >= reach && e.tx <= LURK_LIMIT) || e.cooldown > 0) return;
  const [lo, hi] = viewEdges(s, LOCK_MARGIN + e.w);
  if (relocate && adx >= reach) {
    const side = random(s) < 0.5 ? -1 : 1;
    const x = s.player.x + side * randomRange(s, 60, 85);
    e.x = Math.max(lo, Math.min(hi, x < lo || x > hi ? s.player.x - side * 70 : x));
  } else e.x = Math.max(lo, Math.min(hi, e.x));
  e.tx = 0;
  e.state = 'telegraph';
  e.timer = TELEGRAPH;
  emit(s, { type: 'telegraph', x: e.x, y: FLOOR_Y - 4 });
}

/** Ratoeirão: pops out of its grate, lobs an armed snap-trap where you stand and ducks back under. */
const trapper: Ai = (s, e, dt) => {
  if (e.state === 'hidden') lurk(s, e, dt, 170, false);
  else if (e.state === 'telegraph' && e.timer <= 0) {
    face(s, e);
    e.state = 'attack';
    e.timer = 1.3;
    lobAt(s, 'snap_trap', e.x, centerY(e), s.player.x, 0.75);
  } else if (e.state === 'attack' && e.timer <= 0) {
    e.state = 'hidden';
    e.cooldown = 1.6;
  }
};

/** Amestiço: hangs as a crystal, drops curled (half damage) and rolls, then uncurls to bump. */
const crystalDrop: Ai = (s, e, dt) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  if (e.b === 0) {
    e.vx = 0;
    e.tx = s.locked ? e.tx + dt : 0;
    if (e.state === 'move' && (adx < 90 || e.tx > 3)) telegraph(s, e);
    else if (e.state === 'telegraph' && e.timer <= 0) {
      e.b = 1;
      e.vy = 0;
      e.armored = true;
      e.state = 'attack';
      e.timer = 99;
    }
    return;
  }
  const grounded = fall(e, dt);
  if (!grounded) return;
  if (e.state === 'attack') {
    // Curled up and rolling: lands from the drop (timer 99) or from a roll.
    if (e.timer > 50) {
      face(s, e);
      e.timer = 1.0;
    }
    e.vx = e.facing * 110;
    if (e.timer <= 0) {
      e.armored = false;
      recover(e, 0.4, 2.2);
    }
  } else if (e.state === 'move') {
    face(s, e);
    e.vx = e.facing * spec.speed;
    if (adx < 150 && e.cooldown <= 0) telegraph(s, e, 0.4);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    face(s, e);
    e.armored = true;
    e.state = 'attack';
    e.timer = 0.9;
  } else if (e.state === 'recover') {
    e.vx = 0;
    if (e.timer <= 0) e.state = 'move';
  }
};

/** Piparara: sways high in a sine wave and throws a kite spool that dips to you and whips back up. */
const kite: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const dx = s.player.x - e.x;
  e.y = e.a + Math.sin(s.time * 2.2 + e.id) * 14;
  if (e.state === 'move') {
    face(s, e);
    steer(e, s.player.x - e.facing * 100, spec.speed);
    if (e.cooldown <= 0 && Math.abs(dx) < 220 && inView(s, e)) telegraph(s, e, 0.4);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    // A negative gravity curve: the spool bottoms out at the player's chest after `dip` s, then climbs away.
    const dip = 0.7;
    const depth = Math.max(30, playerCenterY() - centerY(e));
    const lift = (2 * depth) / (dip * dip);
    spawnBullet(s, 'enemy', {
      shot: 'spool',
      x: e.x,
      y: centerY(e),
      vx: Math.max(-170, Math.min(170, dx / dip)),
      vy: lift * dip,
      gravity: -lift,
      radius: 5,
      life: dip * 2.2,
    });
    recover(e, 0.3, randomRange(s, 2.4, 3));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Escorpicate: bursts out of the scrap beside you and snaps a spring stinger that yanks you in. */
const stinger: Ai = (s, e, dt) => {
  if (e.state === 'hidden') lurk(s, e, dt, 140, true);
  else if (e.state === 'telegraph' && e.timer <= 0) {
    face(s, e);
    e.state = 'attack';
    e.timer = 1.3;
    spawnBullet(s, 'enemy', {
      shot: 'stinger',
      x: e.x + e.facing * 10,
      y: FLOOR_Y - 16,
      vx: e.facing * 280,
      radius: 5,
      life: 0.5,
      push: -e.facing * 230,
    });
  } else if (e.state === 'attack' && e.timer <= 0) {
    e.state = 'hidden';
    e.cooldown = 1.8;
  }
};

/** The most hurt mutant in view (else the nearest), for Tintajura's healing paint. */
function paintTarget(s: GameState, e: Enemy): number {
  let best: Enemy | null = null;
  let need = 0;
  for (const o of s.enemies) {
    if (!o.active || o.boss || o === e || o.state === 'hidden' || !inView(s, o, 0)) continue;
    const missing = o.maxHp - o.hp;
    if (!best || missing > need || (missing === need && Math.abs(o.x - e.x) < Math.abs(best.x - e.x))) {
      best = o;
      need = missing;
    }
  }
  return best ? best.x : e.x;
}

/** Tintajura: hangs back and splashes a pulsing paint puddle that heals the mutants standing in it. */
const painter: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  if (e.state === 'move') {
    face(s, e);
    e.vx = adx > 210 ? e.facing * spec.speed : adx < 140 ? -e.facing * spec.speed : 0;
    if (e.cooldown <= 0 && inView(s, e)) telegraph(s, e, 0.6);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    lobAt(s, 'paint', e.x, centerY(e) - 6, paintTarget(s, e), 0.8);
    recover(e, 0.4, randomRange(s, 3, 3.6));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Tevuja: flashes static, blinks to the high perch away from you, then fires a slow static wave. */
const staticOwl: Ai = (s, e) => {
  face(s, e);
  e.vx = 0;
  if (e.state === 'move' && e.cooldown <= 0 && inView(s, e)) telegraph(s, e, 0.7);
  else if (e.state === 'telegraph' && e.timer <= 0) {
    const [left, right] = viewEdges(s, 60);
    e.x = Math.abs(s.player.x - left) > Math.abs(s.player.x - right) ? left : right;
    face(s, e);
    emit(s, { type: 'telegraph', x: e.x, y: centerY(e) });
    e.state = 'attack';
    e.timer = 0.35;
  } else if (e.state === 'attack' && e.timer <= 0) {
    const dx = s.player.x - e.x;
    const dy = playerCenterY() - centerY(e);
    const len = Math.hypot(dx, dy) || 1;
    spawnBullet(s, 'enemy', {
      shot: 'static',
      x: e.x,
      y: centerY(e),
      vx: (dx / len) * 100,
      vy: (dy / len) * 100,
      radius: 7,
      life: 5,
    });
    recover(e, 0.3, randomRange(s, 2.4, 3));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Emáforo's light cycle (seconds): green hastes nearby mutants, yellow chimes, red shocks its feet. */
const GREEN_TIME = 2.6;
const YELLOW_TIME = 0.6;
const RED_TIME = 0.8;

const trafficLight: Ai = (s, e, dt) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  // Rooted: it turns to watch you through every light.
  face(s, e);
  if (e.state === 'move') {
    e.vx = adx > 80 ? e.facing * spec.speed : 0;
    if (e.cooldown <= 0) {
      // Green: every half second, a speed boost to the mutants around it.
      e.tx -= dt;
      if (e.tx <= 0) {
        e.tx = 0.5;
        for (const o of s.enemies)
          if (o.active && !o.boss && o !== e && Math.abs(o.x - e.x) < 140) o.haste = Math.max(o.haste, 0.6);
      }
      if (e.timer <= 0) telegraph(s, e, YELLOW_TIME);
    } else e.timer = GREEN_TIME;
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    addZone(s, 'shock_ring', e.x - SHOCK_REACH, SHOCK_REACH * 2, FLOOR_Y - 14, 14, 0, 0.35);
    e.state = 'attack';
    e.timer = RED_TIME;
  } else if (e.state === 'attack' && e.timer <= 0) {
    e.state = 'move';
    e.timer = GREEN_TIME;
  }
};

/** Canuiuiú: pumps its pipe neck and lobs 2–3 foam bombs that bounce once across the lane, then burst. */
const pipeMortar: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  if (e.state === 'move') {
    face(s, e);
    e.vx = adx > 260 ? e.facing * spec.speed : adx < 150 ? -e.facing * spec.speed : 0;
    if (e.cooldown <= 0 && adx < 360 && inView(s, e)) telegraph(s, e, 0.6);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    const offsets = random(s) < 0.5 ? [-24, 24] : [-36, 0, 36];
    offsets.forEach((off, i) => {
      const b = lobAt(s, 'foam', e.x + e.facing * 6, e.y - e.h + 6, s.player.x + off, 0.95 + i * 0.12);
      b.bounces = 1;
      b.radius = 6;
    });
    recover(e, 0.6, randomRange(s, 3.2, 3.8));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Macatorre: alternates lightning onto the floor (with safe gaps between bolts) and the troop's tossed nuts. */
const lightningTower: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  if (e.state === 'move') {
    face(s, e);
    e.vx = adx > 160 ? e.facing * spec.speed : 0;
    if (e.cooldown <= 0 && inView(s, e)) telegraph(s, e, e.b === 0 ? 0.3 : 0.4);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    if (e.b === 0) {
      const [lo, hi] = viewEdges(s, 20);
      for (const off of [-95, 0, 95]) {
        const x = Math.max(lo, Math.min(hi, s.player.x + off));
        addZone(s, 'lightning', x - 13, 26, -90, FLOOR_Y + 90, 0.9, 0.25);
      }
      recover(e, 1.2, randomRange(s, 2.6, 3.2));
    } else {
      [-25, 0, 25].forEach((off, i) => {
        lobAt(s, 'nut', e.x, e.y - e.h * 0.8, s.player.x + off, 0.8 + i * 0.15);
      });
      recover(e, 0.5, randomRange(s, 2, 2.6));
    }
    e.b = e.b === 0 ? 1 : 0;
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Quatodo: shuffles in, drops onto its squeegee and slides ~40 px, leaving a slippery soap streak. */
const squeegee: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  if (e.state === 'move') {
    face(s, e);
    e.vx = e.facing * spec.speed;
    if (Math.abs(s.player.x - e.x) < 70 && e.cooldown <= 0) telegraph(s, e, 0.35);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    face(s, e);
    e.state = 'attack';
    e.timer = 0.22;
    e.tx = e.x;
    e.vx = e.facing * 190;
  } else if (e.state === 'attack' && e.timer <= 0) {
    const x0 = Math.min(e.tx, e.x);
    addZone(s, 'soap', x0, Math.abs(e.x - e.tx) + 6, FLOOR_Y - 4, 4, 0, 1.5);
    e.vx = 0;
    recover(e, 0.4, 1.6);
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Beija-Peteca: hovers over you to lock on, spikes straight down, and bounces back up in a V if it misses. */
const shuttleDive: Ai = (s, e, dt) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  if (e.state === 'move') {
    face(s, e);
    steer(e, s.player.x + ((e.id % 3) - 1) * 14, spec.speed, 3);
    e.y += (e.a + Math.sin(s.time * 8 + e.id) * 3 - e.y) * Math.min(1, dt * 3);
    if (Math.abs(s.player.x - e.x) < 22 && e.cooldown <= 0) telegraph(s, e, 0.4);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    e.state = 'attack';
    e.timer = 1.2;
    e.vx = 0;
    e.vy = 330;
  } else if (e.state === 'attack') {
    e.y += e.vy * dt;
    if (e.y >= FLOOR_Y - 2 || e.timer <= 0) {
      e.y = Math.min(e.y, FLOOR_Y - 2);
      e.vy = -250;
      e.vx = e.facing * 110;
      recover(e, 1.0, randomRange(s, 1.4, 2));
    }
  } else if (e.state === 'recover') {
    e.vx *= Math.max(0, 1 - dt * 2);
    e.y = Math.max(e.a, e.y + e.vy * dt);
    if (e.timer <= 0) e.state = 'move';
  }
};

/** Pregafanhoto: small hops in, then one high hop that pinches two parallel splinters down at you from the peak. */
const pegHopper: Ai = (s, e, dt) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const grounded = fall(e, dt);
  const adx = Math.abs(s.player.x - e.x);
  if (e.state === 'move') {
    if (!grounded) return;
    e.vx = 0;
    face(s, e);
    if (adx < 240 && e.cooldown <= 0) telegraph(s, e, 0.35);
    else if (e.timer <= 0) {
      e.vy = -150;
      e.vx = e.facing * spec.speed;
      e.y -= 1;
      e.timer = 0.85;
    }
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    e.state = 'attack';
    e.b = 0;
    e.vy = -300;
    e.vx = e.facing * spec.speed * 0.5;
    e.y -= 1;
  } else if (e.state === 'attack') {
    if (e.b === 0 && e.vy >= 0) {
      e.b = 1;
      const angle = Math.atan2(playerCenterY() - centerY(e), s.player.x - e.x);
      const down = Math.max(0.35, Math.min(Math.PI - 0.35, angle));
      for (const side of [-1, 1]) {
        spawnBullet(s, 'enemy', {
          shot: 'splinter',
          x: e.x - Math.sin(down) * side * 4,
          y: centerY(e) + Math.cos(down) * side * 4,
          vx: Math.cos(down) * 170,
          vy: Math.sin(down) * 170,
          radius: 3,
          life: 2,
        });
      }
    }
    if (grounded && e.b === 1) {
      e.vx = 0;
      recover(e, 0.5, randomRange(s, 1.8, 2.4));
    }
  } else if (e.state === 'recover') {
    e.vx = 0;
    if (e.timer <= 0) e.state = 'move';
  }
};

// --- Tall update (`tall_enemies_spec.md` §2) ---------------------------------------------------------

/** Geladeirim's door-open window (s): its front armor is off while it spits. */
const FRIDGE_OPEN = 0.9;

/**
 * Geladeirim: creeps in with its door clamped shut (front armor), rattles, then flings the door open
 * to spit three bouncing ice cubes and a low frosty gust that slows you.
 */
const fridge: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  if (e.state === 'move') {
    face(s, e);
    e.vx = adx > 120 ? e.facing * spec.speed : 0;
    if (e.cooldown <= 0 && adx < 340 && inView(s, e)) telegraph(s, e, 0.6);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    e.state = 'attack';
    e.timer = FRIDGE_OPEN;
    for (const [vx, vy] of [
      [80, -210],
      [115, -160],
      [150, -110],
    ])
      spawnBullet(s, 'enemy', {
        shot: 'ice',
        x: e.x + e.facing * 10,
        y: e.y - e.h * 0.45,
        vx: e.facing * vx,
        vy,
        gravity: 420,
        radius: 4,
        bounces: 2,
        life: 4,
      });
    spawnBullet(s, 'enemy', {
      shot: 'frost',
      x: e.x + e.facing * 14,
      y: FLOOR_Y - 8,
      vx: e.facing * 120,
      radius: 6,
      halfH: 8,
      life: 2.2,
    });
  } else if (e.state === 'attack' && e.timer <= 0) recover(e, 0.5, randomRange(s, 2.6, 3.2));
  else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** How far Louvacada's telescoping ladder-claw chops in front of it (px). */
export const CHOP_REACH = 150;

/**
 * Louvacada: folds back rattling its rungs, then chops its ladder-claw down across `CHOP_REACH` px in
 * front of it; the claw sticks in the floor for a beat (dash through and punish it).
 */
const ladderChop: Ai = (s, e) => {
  const spec = ENEMIES[e.kind as EnemyKind];
  const adx = Math.abs(s.player.x - e.x);
  if (e.state === 'move') {
    face(s, e);
    e.vx = adx > CHOP_REACH - 30 ? e.facing * spec.speed : 0;
    if (e.cooldown <= 0 && adx < CHOP_REACH && inView(s, e)) telegraph(s, e, 0.7);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    const x0 = e.facing > 0 ? e.x : e.x - CHOP_REACH;
    addZone(s, 'chop', x0, CHOP_REACH, FLOOR_Y - 60, 60, 0, CHOP_STUCK).facing = e.facing;
    e.state = 'attack';
    e.timer = CHOP_STUCK;
  } else if (e.state === 'attack' && e.timer <= 0) recover(e, 0.3, randomRange(s, 1.6, 2.2));
  else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

/** Chamibondo: rooted, puffs its hive and lobs three slow wasp-embers that weave down onto you. */
const chimney: Ai = (s, e) => {
  e.vx = 0;
  face(s, e);
  if (e.state === 'move') {
    if (e.cooldown <= 0 && Math.abs(s.player.x - e.x) < 420 && inView(s, e)) telegraph(s, e, 0.6);
  } else if (e.state === 'telegraph' && e.timer <= 0) {
    [-30, 0, 30].forEach((off, i) => {
      const b = lobAt(s, 'wasp', e.x, e.y - e.h * 0.85, s.player.x + off, 1.6 + i * 0.2, 160);
      b.radius = 4;
    });
    recover(e, 0.6, randomRange(s, 3, 3.6));
  } else if (e.state === 'recover' && e.timer <= 0) e.state = 'move';
};

const EXPANSION_AI: Partial<Record<Behavior, Ai>> = {
  token_perch: tokenPerch,
  zapper,
  cone_tuck: coneTuck,
  trapper,
  crystal_drop: crystalDrop,
  kite,
  stinger,
  painter,
  static_owl: staticOwl,
  traffic_light: trafficLight,
  pipe_mortar: pipeMortar,
  lightning_tower: lightningTower,
  squeegee,
  shuttle_dive: shuttleDive,
  peg_hopper: pegHopper,
  fridge,
  ladder_chop: ladderChop,
  chimney,
};
