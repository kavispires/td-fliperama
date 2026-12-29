/** Mini-boss and Yvolanda move scripts (spec §7): pace, telegraph, attack, recover, repeat. */
import { lobAt } from './ai';
import { BOSSES, bossPhaseFor, YVOLANDA_PHASES } from './bosses';
import { FLOOR_Y, HEADROOM, LOCK_MARGIN, MICADEIRA_SHIELD, VIEW_WIDTH } from './constants';
import { randomInt } from './prng';
import type { BossId, BossMoveId, Enemy, GameState } from './types';
import { addZone, centerY, emit, lockLeft, lockRight, spawnBullet, spawnEnemy } from './world';

/** Telegraph (wind-up) and attack length of each move, in seconds at normal speed. */
const MOVE_TIMES: Record<BossMoveId, readonly [number, number]> = {
  stampede: [0.7, 3.2],
  charge: [0.7, 2.6],
  summon_micadeiras: [0.6, 0.5],
  pressure_cookers: [0.6, 0.9],
  hubcaps: [0.6, 1.0],
  stink_clouds: [0.6, 0.6],
  sludge: [0.6, 1.1],
  summon_piranhas: [0.6, 0.5],
  rocks: [0.6, 1.4],
  sawdust: [0.6, 1.4],
  saw: [0.6, 0.35],
  swoop: [0.7, 3.4],
  embers: [0.6, 0.8],
  suction: [0.6, 1.8],
  goo_burst: [0.6, 1.0],
  energy_wave: [0.6, 0.9],
  capsules: [0.6, 0.8],
  cross_dash: [0.75, 3.5],
  pillars: [0.5, 1.5],
  grates: [0.6, 0.5],
};

/** How high the Barata-Bueiro rises off its manhole to spit sludge. */
const SLUDGE_HOVER = 40;
/** The Urubu-Churrasqueira drops a fire ring every this many px of a swoop. */
const SWOOP_RING_GAP = 64;

function baseY(id: BossId): number {
  const spec = BOSSES[id];
  return spec.hover ? FLOOR_Y - spec.hover + spec.height / 2 : FLOOR_Y;
}

function tempo(e: Enemy): number {
  if (e.kind === 'yvolanda') return [1, 1.15, 1.4][e.phase - 1] ?? 1.4;
  return e.phase >= 2 ? 1.25 : 1;
}

function edges(s: GameState, e: Enemy): [number, number] {
  return [lockLeft(s) + e.w / 2, lockRight(s) - e.w / 2];
}

function atEdge(s: GameState, e: Enemy): boolean {
  const [left, right] = edges(s, e);
  return (e.vx < 0 && e.x <= left) || (e.vx > 0 && e.x >= right);
}

function face(s: GameState, e: Enemy): void {
  e.facing = s.player.x >= e.x ? 1 : -1;
}

function wave(s: GameState, e: Enemy, shot: 'sawdust' | 'energy_wave', x: number, dir: number) {
  const tall = shot === 'energy_wave' ? 14 : 10;
  spawnBullet(s, 'enemy', {
    shot,
    x,
    y: FLOOR_Y - tall,
    vx: dir * (shot === 'energy_wave' ? 230 : 165) * tempo(e),
    radius: 12,
    halfH: tall,
    pierce: true,
    life: 4,
  });
}

function startMove(s: GameState, e: Enemy, move: BossMoveId): void {
  const p = s.player;
  const speed = tempo(e);
  e.b = 0;
  switch (move) {
    case 'stampede':
      face(s, e);
      e.vx = e.facing * 300 * speed;
      e.b = 1;
      break;
    case 'charge':
      face(s, e);
      e.vx = e.facing * 260 * speed;
      break;
    case 'summon_micadeiras':
      for (const off of [30, 64]) {
        const chair = spawnEnemy(s, 'micadeira', e.x - e.facing * off);
        chair.entered = true;
        chair.cooldown = 0.8;
        chair.invuln = MICADEIRA_SHIELD;
      }
      break;
    case 'pressure_cookers':
      for (const off of [-48, 0, 48]) lobAt(s, 'pressure_cooker', e.x, centerY(e) - 10, p.x + off, 1.0);
      break;
    case 'stink_clouds':
      // The opossum's exhaust: three clouds puff up around you and linger.
      for (const off of [-64, 0, 64]) {
        const x = Math.max(lockLeft(s) + 4, Math.min(lockRight(s) - 48, p.x + off - 22));
        addZone(s, 'stink', x, 44, FLOOR_Y - 40, 40, 0.55, 1.6);
      }
      break;
    case 'embers':
      for (const off of [-56, 0, 56]) lobAt(s, 'ember', e.x, centerY(e), p.x + off, 0.9);
      break;
    case 'summon_piranhas':
      for (const off of [-70, 70]) {
        const x = Math.max(lockLeft(s) + 20, Math.min(lockRight(s) - 20, p.x + off));
        const piranha = spawnEnemy(s, 'desentupiranha', x);
        piranha.entered = true;
        piranha.cooldown = 0.6;
      }
      break;
    case 'rocks':
      emit(s, { type: 'explosion', x: e.x, y: FLOOR_Y - 4, radius: 30, chain: false });
      for (const k of [-1, 0, 1, 2]) addZone(s, 'rock', p.x + k * 54 - 40, 26, FLOOR_Y - 44, 44, 0.9, 0.25);
      break;
    case 'sawdust':
      face(s, e);
      wave(s, e, 'sawdust', e.x + e.facing * (e.w / 2), e.facing);
      break;
    case 'saw':
      face(s, e);
      addZone(s, 'saw', e.x - 104, 208, FLOOR_Y - 18, 14, 0, 0.3);
      break;
    case 'energy_wave':
      face(s, e);
      wave(s, e, 'energy_wave', e.x + e.facing * (e.w / 2), e.facing);
      break;
    case 'swoop':
    case 'cross_dash':
      face(s, e);
      e.vy = 320;
      break;
    case 'goo_burst':
      gooBurst(s, e);
      break;
    case 'capsules':
      for (const off of [-44, 44])
        spawnBullet(s, 'enemy', {
          shot: 'capsule',
          x: e.x,
          y: centerY(e),
          vx: (p.x + off - e.x) / 1.0,
          vy: (FLOOR_Y - 6 - centerY(e) - 0.5 * 380 * 1) / 1.0,
          gravity: 380,
          radius: 6,
          life: 3,
          hatch: 'piacava',
        });
      break;

    case 'pillars': {
      const left = s.cameraX + LOCK_MARGIN;
      const width = (VIEW_WIDTH - LOCK_MARGIN * 2) / 6;
      const gap = randomInt(s, 6);
      for (let i = 0; i < 6; i++) {
        if (i === gap) continue;
        addZone(s, 'pillar', left + i * width + 6, width - 12, -HEADROOM, FLOOR_Y + HEADROOM, 0.9, 0.45);
      }
      break;
    }
    case 'grates':
      for (const [x, dir] of [
        [lockLeft(s) + 14, 1],
        [lockRight(s) - 14, -1],
      ] as const) {
        const tatu = spawnEnemy(s, 'tatubotijao', x, dir);
        tatu.entered = true;
        tatu.armored = true;
        tatu.state = 'telegraph';
        tatu.timer = 0.4;
        tatu.cooldown = 0;
      }
      break;
    case 'hubcaps':
    case 'suction':
      break;
  }
}

function gooBurst(s: GameState, e: Enemy): void {
  for (let i = 0; i <= 6; i++) {
    const angle = -Math.PI + (i * Math.PI) / 6;
    spawnBullet(s, 'enemy', {
      shot: 'goo',
      x: e.x,
      y: centerY(e) - 10,
      vx: Math.cos(angle) * 165,
      vy: Math.sin(angle) * 165,
      gravity: 170,
      radius: 5,
      life: 3,
    });
  }
}

/** Runs one step of the active move; returns true when it is finished early. */
function tickMove(s: GameState, e: Enemy, move: BossMoveId, t: number, dt: number): boolean {
  const speed = tempo(e);
  switch (move) {
    case 'stampede':
      if (atEdge(s, e)) {
        if (e.b > 0) {
          e.b -= 1;
          e.vx = -e.vx;
          e.facing = e.vx > 0 ? 1 : -1;
        } else return true;
      }
      return false;
    case 'charge':
      return atEdge(s, e);
    case 'sludge': {
      // Rises off the manhole, spits three sludge arcs at the top, then settles back down.
      const rise = Math.min(1, t / 0.3, Math.max(0, (MOVE_TIMES.sludge[1] - t) / 0.35));
      e.y = FLOOR_Y - SLUDGE_HOVER * rise;
      if (t >= 0.3 && e.b === 0) {
        e.b = 1;
        for (const off of [-52, 0, 52]) lobAt(s, 'sludge', e.x, centerY(e) - 8, s.player.x + off, 1.0);
      }
      return false;
    }
    case 'hubcaps':
      if (t >= e.b * 0.3 && e.b < 3) {
        face(s, e);
        spawnBullet(s, 'enemy', {
          shot: 'hubcap',
          x: e.x + e.facing * (e.w / 2),
          y: FLOOR_Y - 16,
          vx: e.facing * 165 * speed,
          vy: -210,
          gravity: 620,
          radius: 7,
          bounces: 3,
          life: 3.5,
        });
        e.b += 1;
      }
      return false;
    case 'sawdust':
      if (t >= 0.6 && e.b === 0) {
        e.b = 1;
        const fromRight = e.facing === -1;
        wave(s, e, 'sawdust', fromRight ? lockLeft(s) + 4 : lockRight(s) - 4, fromRight ? 1 : -1);
      }
      return false;
    case 'energy_wave':
      if (e.phase >= 3 && t >= 0.45 && e.b === 0) {
        e.b = 1;
        wave(s, e, 'energy_wave', e.x + e.facing * (e.w / 2), e.facing);
      }
      return false;
    case 'goo_burst':
      if (t >= 0.5 && e.b === 0) {
        e.b = 1;
        gooBurst(s, e);
      }
      return false;
    case 'suction':
      s.player.push = Math.sign(e.x - s.player.x) * 85;
      return false;
    case 'swoop':
    case 'cross_dash': {
      if (e.b === 0) {
        e.y = Math.min(FLOOR_Y, e.y + e.vy * dt);
        if (e.y >= FLOOR_Y) {
          e.b = 1;
          e.vy = 0;
          e.vx = e.facing * 380 * speed;
        }
      } else if (e.b === 1) {
        // The Urubu-Churrasqueira leaves a trail of burning coals along its swoop.
        const next = e.x + e.vx * dt;
        if (move === 'swoop' && Math.floor(next / SWOOP_RING_GAP) !== Math.floor(e.x / SWOOP_RING_GAP))
          addZone(s, 'fire_ring', next - 20, 40, FLOOR_Y - 10, 10, 0, 1.3);
        if (atEdge(s, e)) {
          e.b = 2;
          e.vx = 0;
        }
      } else {
        e.y = Math.max(baseY(e.kind as BossId), e.y - 220 * dt);
        if (e.y <= baseY(e.kind as BossId)) return true;
      }
      return false;
    }
    default:
      return false;
  }
}

export function updateBoss(s: GameState, e: Enemy, dt: number): void {
  const id = e.kind as BossId;
  const spec = BOSSES[id];
  const phase = bossPhaseFor(id, e.hp / e.maxHp);
  if (phase !== e.phase) {
    e.phase = phase;
    if (id === 'yvolanda') e.a = 0;
    emit(s, { type: 'boss_phase', phase });
  }
  const speed = tempo(e);
  e.timer -= dt;
  const home = s.cameraX + VIEW_WIDTH * 0.74;
  switch (e.state) {
    case 'move': {
      face(s, e);
      const gap = home - e.x;
      e.vx = Math.abs(gap) > 12 && e.entered ? Math.sign(gap) * spec.speed : e.entered ? 0 : -spec.speed;
      if (spec.hover) e.y = baseY(id) + Math.sin(s.time * 2.2) * 6;
      if (e.timer <= 0 && e.entered) {
        const list = id === 'yvolanda' ? YVOLANDA_PHASES[e.phase - 1] : spec.moves;
        e.move = list[e.a % list.length];
        e.a += 1;
        e.state = 'telegraph';
        e.timer = MOVE_TIMES[e.move][0] / speed;
        e.vx = 0;
        emit(s, { type: 'telegraph', x: e.x, y: centerY(e) });
      }
      break;
    }
    case 'telegraph':
      if (e.timer <= 0 && e.move) {
        e.state = 'attack';
        e.timer = MOVE_TIMES[e.move][1];
        startMove(s, e, e.move);
      }
      break;
    case 'attack':
      if (e.move) {
        const elapsed = MOVE_TIMES[e.move][1] - e.timer;
        if (tickMove(s, e, e.move, elapsed, dt) || e.timer <= 0) {
          e.state = 'recover';
          e.timer = 0.6 / speed;
          e.vx = 0;
          if (!spec.hover) {
            e.y = FLOOR_Y;
            e.vy = 0;
          }
        }
      }
      break;
    case 'recover':
      e.vx = 0;
      if (spec.hover) e.y = Math.max(baseY(id), e.y - 200 * dt);
      if (e.timer <= 0) {
        e.state = 'move';
        e.move = null;
        e.timer = (id === 'yvolanda' ? 1.1 : 1.3) / speed;
      }
      break;
    default:
      break;
  }
  e.x += e.vx * dt;
}
