/**
 * Demo-mode pilot: walks right, kites at a comfortable range, dashes through telegraphed attacks and
 * incoming shots, grabs pickups and bombs when cornered. It reads only what is on screen.
 */
import { FLOOR_Y, PLAYER_HEIGHT, VIEW_WIDTH } from './constants';
import { QUARTERS } from './damage';
import type { Enemy, GameState, InputState } from './types';
import { playerWeapon } from './weapons';
import { centerY, isTargetable, lockLeft, lockRight } from './world';

export type Autopilot = { next(s: GameState): InputState };

/** How far in front (or around, for bites) a winding-up melee reaches. */
const WINDUP_REACH: Partial<Record<string, number>> = {
  jabutifiltro: 135,
  desentupiranha: 40,
  samambacuri: 95,
  fogaoonca: 70,
  escorpiaoalicate: 120,
  emasemaforo: 62,
  quatirodo: 50,
};

const FAST_ATTACKS = new Set([
  'motomelo',
  'tatubotijao',
  'pneuanta',
  'chineloquero',
  'antenagaviao',
  'fogaoonca',
  'quatirodo',
  'beijapeteca',
]);

export function createAutopilot(): Autopilot {
  const input: InputState = { moveX: 0, dashPressed: false, bombPressed: false };
  let bombWait = 0;
  return {
    next(s) {
      const p = s.player;
      input.moveX = 0;
      input.dashPressed = false;
      input.bombPressed = false;
      bombWait -= 1;
      if (s.phase !== 'playing') return input;
      const w = playerWeapon(p);
      const keep = Math.max(70, Math.min(170, w.range * 0.55));
      const top = FLOOR_Y - PLAYER_HEIGHT;
      let threat = 0;

      // Incoming shots and ground waves about to land on the player.
      for (const b of s.bullets) {
        if (!b.active || b.owner !== 'enemy' || (b.push !== 0 && b.damage <= 0)) continue;
        const dx = b.x - p.x;
        const closing = Math.abs(b.vx) > 20 ? Math.sign(b.vx) === -Math.sign(dx) : true;
        if (!closing) continue;
        const t = Math.abs(b.vx) > 20 ? Math.abs(dx) / Math.abs(b.vx) : 0.1;
        if (t > 0.2 + (b.halfH ? 0.1 : 0)) continue;
        const y = b.y + b.vy * t + 0.5 * b.gravity * t * t;
        const half = b.halfH || b.radius;
        if (y + half < top - 4 || y - half > FLOOR_Y + 2) continue;
        threat = dx >= 0 ? 1 : -1;
      }
      // Lunges, rolls and dives on their way in.
      let visible = 0;
      let nearest = Infinity;
      let nearestX = 0;
      let shell: Enemy | null = null;
      /** Direction to leave a telegraphed melee in (0 = none). */
      let evade = 0;
      const bypass = w.armorPiercing || !!w.splashRadius;
      for (const e of s.enemies) {
        if (!e.active || e.hp <= 0) continue;
        const reach = WINDUP_REACH[e.kind];
        if (reach && e.state === 'telegraph' && Math.abs(e.x - p.x) < reach + e.w / 2) {
          const frontOnly = e.kind === 'jabutifiltro';
          if (!frontOnly || Math.sign(e.x - p.x) === e.facing)
            evade = frontOnly && Math.abs(e.x - p.x) < 60 ? -e.facing : e.x - p.x >= 0 ? 1 : -1;
        }
        if (!isTargetable(e)) continue;
        if (e.x < s.cameraX || e.x > s.cameraX + VIEW_WIDTH) continue;
        visible += 1;
        const dx = e.x - p.x;
        const dist = Math.hypot(dx, centerY(e) - (FLOOR_Y - 18));
        if (dist < nearest) {
          nearest = dist;
          nearestX = e.x;
        }
        if (!bypass && e.kind === 'jabutifiltro' && Math.sign(p.x - e.x) === e.facing) {
          if (!shell || Math.abs(dx) < Math.abs(shell.x - p.x)) shell = e;
        }
        const fast = e.state === 'attack' && (e.boss || FAST_ATTACKS.has(e.kind));
        if (fast && Math.abs(dx) < 80 + e.w / 2 && Math.sign(e.vx || dx * -1) === -Math.sign(dx))
          threat = dx >= 0 ? 1 : -1;
      }
      if (threat !== 0 && p.dashCooldown <= 0 && p.dashTime <= 0 && p.invuln <= 0) {
        input.dashPressed = true;
        input.moveX = threat;
        return input;
      }
      if (evade !== 0) {
        input.moveX = evade;
        input.dashPressed = p.dashCooldown <= 0 && p.dashTime <= 0;
        return input;
      }
      if (p.bombs > 0 && bombWait <= 0 && p.hp <= 2 * QUARTERS && (visible >= 5 || s.bossSlot >= 0)) {
        input.bombPressed = true;
        bombWait = 360;
      }

      // Step out of warned hazards (rocks, pillars, burning rings).
      for (const z of s.zones) {
        if (!z.active || p.x + 8 < z.x || p.x - 8 > z.x + z.w) continue;
        if (z.y > FLOOR_Y || z.y + z.h < top) continue;
        const roomLeft = z.x - lockLeft(s);
        const roomRight = lockRight(s) - (z.x + z.w);
        input.moveX = roomRight > roomLeft ? 1 : -1;
        return input;
      }

      const goal = (x: number) => {
        if (Math.abs(x - p.x) > 4) input.moveX = x > p.x ? 1 : -1;
      };
      // A shell facing us blocks every shot (spec §6B): bait the jet from just out of reach, then rush in
      // while it recovers and dash through to its back.
      if (shell && Math.abs(shell.x - nearestX) < 1) {
        const dir = shell.x > p.x ? 1 : -1;
        const gap = Math.abs(shell.x - p.x);
        const room = dir === 1 ? lockRight(s) - shell.x : shell.x - lockLeft(s);
        if (room > 40) {
          if (shell.state === 'attack' || shell.state === 'recover') {
            if (gap < 100 && p.dashCooldown <= 0 && p.dashTime <= 0) input.dashPressed = true;
            input.moveX = dir;
          } else if (gap < 165) input.moveX = -dir;
          else if (gap > 185) input.moveX = dir;
          return input;
        }
      }
      if (s.cage.active) {
        goal(s.cage.x);
        return input;
      }
      for (const item of s.pickups) {
        if (!item.active || item.x < s.cameraX || item.x > s.cameraX + VIEW_WIDTH) continue;
        const useful = item.kind !== 'health' || p.hp < p.maxHp;
        if (useful && Math.abs(item.x - p.x) < 220 && nearest > 50) {
          goal(item.x);
          return input;
        }
      }
      if (nearest < 26 && p.dashCooldown <= 0 && p.dashTime <= 0) {
        // Pinned against a body: dash through it rather than trading contact hits.
        input.dashPressed = true;
        input.moveX = nearestX >= p.x ? 1 : -1;
        return input;
      }
      if (nearest < keep) {
        const away = p.x >= nearestX ? 1 : -1;
        const wall = away === 1 ? lockRight(s) - p.x : p.x - lockLeft(s);
        if (wall > 30 && (s.locked || away === 1 || p.x > s.cameraX + 40)) input.moveX = away;
        return input;
      }
      if (s.locked) {
        if (nearest > w.range * 0.9 && nearest < Infinity) goal(nearestX);
        return input;
      }
      input.moveX = 1;
      return input;
    },
  };
}
