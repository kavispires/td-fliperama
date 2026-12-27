/** The 16 mutant behaviours (spec §6). Every lunge, roll and sweeping shot telegraphs for 0.5 s first. */
import { FLOOR_Y, JABUTI_TURN_DELAY, LOCK_MARGIN, TELEGRAPH, VIEW_WIDTH } from './constants';
import { ENEMIES } from './enemies';
import { random, randomRange } from './prng';
import type { Behavior, Enemy, EnemyKind, GameState } from './types';
import { addZone, centerY, emit, playerCenterY, spawnBullet } from './world';

const GROUND_GRAVITY = 620;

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
  shot: 'arc_spark' | 'pressure_cooker' | 'ember' | 'sludge' | 'capsule' | 'bottlecap',
  fromX: number,
  fromY: number,
  x: number,
  time: number,
  gravity = 380,
): void {
  const vx = (x - fromX) / time;
  const vy = (FLOOR_Y - 6 - fromY - 0.5 * gravity * time * time) / time;
  spawnBullet(s, 'enemy', { shot, x: fromX, y: fromY, vx, vy, gravity, radius: 5, life: time + 1.5 });
}

export function updateEnemy(s: GameState, e: Enemy, dt: number): void {
  const spec = ENEMIES[e.kind as EnemyKind];
  const p = s.player;
  const dx = p.x - e.x;
  const adx = Math.abs(dx);
  e.timer -= dt;
  e.cooldown -= dt;
  // No attacking from off-screen: a mutant has to come into view first.
  if (!e.entered) e.cooldown = Math.max(e.cooldown, OFFSCREEN_HOLD);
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
        const x0 = e.facing === 1 ? e.x + e.w / 2 : e.x - e.w / 2 - 110;
        addZone(s, 'jet', x0, 110, FLOOR_Y - 20, 14, 0, 0.6);
        e.state = 'attack';
        e.timer = 0.6;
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

    case 'flood':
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
  e.x += e.vx * dt;
}

/** Breather after a mutant walks into view before its first attack. */
const OFFSCREEN_HOLD = 0.25;

/** Perches, puddles and a Samambacuri still in its pot wait for the player instead of walking in. */
function walksIn(behavior: Behavior, e: Enemy): boolean {
  if (behavior === 'perch' || behavior === 'puddle' || behavior === 'dripper') return false;
  return !(behavior === 'hanger' && e.b === 0);
}
