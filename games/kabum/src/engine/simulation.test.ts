import { describe, expect, it } from 'vitest';
import { canSee, computeDanger, cpuInput } from './ai';
import {
  ARENA_IDS,
  buildArena,
  CATAPULT_PADS,
  FOUR_ROOMS_DOORWAYS,
  FOUR_ROOMS_PILLARS,
  isSafeZone,
  spiralOrder,
} from './arenas';
import { CHARACTER_IDS, CHARACTERS } from './characters';
import {
  CHAIN_DELAY,
  FIXED_DT,
  FLAME_SEC,
  MUD_SPEED_MULT,
  SHORT_FUSE,
  SPEED_STEP,
  STUN_SEC,
  VEST_SEC,
} from './constants';
import { catapultDir, catapultLanding, idx, idxX, idxY } from './grid';
import { applyCurse, POWERUP_TYPES } from './powerups';
import { createMatch, placeBomb, specOf, stepSimulation, ventTiming } from './simulation';
import { bomber, burn, eventsOf, place, playingMatch, run, setTile, testConfig } from './testkit';
import type { CharacterId, CurseType, PowerUpType } from './types';

describe('movement', () => {
  it('corner assist nudges a slightly misaligned bomber into the open lane', () => {
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    p1.y = 1.85;
    run(state, 20, { right: true });
    expect(p1.y).toBeCloseTo(1.5);
    expect(p1.x).toBeGreaterThan(2);
  });

  it('a turn pressed just past a gap slides back into it', () => {
    // Walking right along row 1, the bomber overshoots column 3's gap; column 4 has a pillar below.
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    p1.x = 4.05;
    run(state, 30, { down: true });
    expect(p1.x).toBeCloseTo(3.5);
    expect(p1.y).toBeGreaterThan(2);
  });

  it('a gap out of reach, or behind a wall, does not pull the bomber', () => {
    const far = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(far, 'p1');
    p1.x = 4.2;
    run(far, 30, { down: true });
    expect([p1.x, p1.y]).toEqual([4.2, 1.5]);

    const walled = playingMatch({}, { p1: [1, 1] });
    const p2 = bomber(walled, 'p1');
    p2.x = 4.05;
    setTile(walled, 3, 1, 'soft');
    run(walled, 30, { down: true });
    expect([p2.x, p2.y]).toEqual([4.05, 1.5]);
  });

  it('holding two directions in open space walks a diagonal staircase instead of jittering', () => {
    // Boxes Only has no pillars, so once cleared both directions stay open everywhere.
    const state = playingMatch({ layout: 'boxes' }, { p1: [3, 3] });
    const p1 = bomber(state, 'p1');
    run(state, 90, { right: true, down: true });
    expect(p1.x).toBeGreaterThan(5);
    expect(p1.y).toBeGreaterThan(5);
  });

  it('holding a diagonal along a pillar row turns into the next gap', () => {
    // Column 2 has a pillar below row 1; column 3 is the next opening.
    const state = playingMatch({}, { p1: [2, 1] });
    const p1 = bomber(state, 'p1');
    run(state, 40, { right: true, down: true });
    expect(p1.x).toBeCloseTo(3.5);
    expect(p1.y).toBeGreaterThan(2.5);
  });

  it('a bomber can walk off its fresh bomb but not back onto it', () => {
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    run(state, 1, { bombPressed: true });
    expect(state.bombs).toHaveLength(1);
    run(state, 30, { right: true });
    expect(p1.x).toBeGreaterThan(2.5);
    expect(state.bombs[0].passingIds).toEqual([]);
    run(state, 40, { left: true });
    expect(p1.x).toBeCloseTo(2.5);
  });
});

describe('bombs and chains', () => {
  it('chains with a 60 ms delay and credits the first bomb owner', () => {
    const state = playingMatch({}, { p1: [1, 5], cpu2: [9, 1] });
    const a = placeBomb(state, bomber(state, 'p1'), 5, 1);
    const b = placeBomb(state, bomber(state, 'cpu1'), 7, 1);
    if (!a || !b) throw new Error('bombs not placed');
    a.fuse = 0.001;
    b.fuse = 10;
    const explodedAt: Record<number, number> = {};
    for (let i = 0; i < 20; i++) {
      stepSimulation(state);
      for (const e of eventsOf(state, 'bomb_exploded')) explodedAt[e.bombId] ??= state.tick;
    }
    const delay = (explodedAt[b.id] - explodedAt[a.id]) * FIXED_DT;
    expect(delay).toBeGreaterThanOrEqual(CHAIN_DELAY);
    expect(delay).toBeLessThan(CHAIN_DELAY + FIXED_DT + 1e-9);
    const chained = eventsOf(state, 'bomb_exploded').find((e) => e.bombId === b.id);
    expect(chained).toMatchObject({ chained: true, creditId: 'p1', ownerId: 'cpu1' });
    expect(eventsOf(state, 'bomber_ko')).toEqual([expect.objectContaining({ bomberId: 'cpu2', byId: 'p1' })]);
    expect(bomber(state, 'p1').kills).toBe(1);
  });

  it('flames stop at soft blocks unless the bomb pierces', () => {
    for (const pierce of [false, true]) {
      const state = playingMatch({}, { p1: [1, 9] });
      const p1 = bomber(state, 'p1');
      if (pierce) {
        p1.collected.push('pierce_bomb');
        p1.bombKind = 'pierce';
        p1.powers.pierce_bomb = true;
      }
      setTile(state, 6, 1, 'soft');
      setTile(state, 7, 1, 'soft');
      const bomb = placeBomb(state, p1, 5, 1);
      if (!bomb) throw new Error('bomb not placed');
      bomb.fuse = 0.001;
      run(state, 1);
      expect(eventsOf(state, 'block_destroyed')).toHaveLength(pierce ? 2 : 1);
      expect(eventsOf(state, 'block_destroyed').every((e) => e.byId === 'p1')).toBe(true);
    }
  });
});

describe('power-ups', () => {
  const collect = (type: PowerUpType, character: CharacterId = 'kavis') => {
    const state = playingMatch({ characters: [character, 'kavis'] }, { p1: [3, 1] });
    state.pickups.push({ id: 999, type, x: 3, y: 1, age: 0 });
    const before = { ...bomber(state, 'p1'), powers: { ...bomber(state, 'p1').powers } };
    run(state, 1);
    expect(eventsOf(state, 'powerup_collected')).toHaveLength(1);
    return { state, before, p1: bomber(state, 'p1') };
  };

  it('every power-up has its effect', () => {
    const abilities: PowerUpType[] = [
      'bomb_kick',
      'power_glove',
      'boxing_glove',
      'line_bomb',
      'bomb_pass',
      'wall_pass',
      'heart_armor',
    ];
    for (const type of POWERUP_TYPES) {
      const { state, before, p1 } = collect(type);
      switch (type) {
        case 'bomb_up':
          expect(p1.maxBombs).toBe(before.maxBombs + 1);
          break;
        case 'fire_up':
          expect(p1.range).toBe(before.range + 1);
          break;
        case 'full_fire':
          expect(p1.range).toBe(p1.capRange);
          break;
        case 'speed_up':
          expect(p1.speed).toBeCloseTo(before.speed + SPEED_STEP);
          break;
        case 'slow_down':
          expect(p1.speed).toBeCloseTo(before.speed - SPEED_STEP);
          break;
        case 'remote_control':
          expect(p1.bombKind).toBe('remote');
          break;
        case 'pierce_bomb':
          expect(p1.bombKind).toBe('pierce');
          break;
        case 'invincible_vest':
          expect(p1.vestTimer).toBeCloseTo(VEST_SEC);
          break;
        case 'skull_curse':
          expect(eventsOf(state, 'curse_applied')).toHaveLength(1);
          break;
        default:
          expect(abilities).toContain(type);
          expect(before.powers[type]).toBe(false);
          expect(p1.powers[type]).toBe(true);
      }
    }
  });

  it('Heart Armor absorbs one hit and grants brief invulnerability', () => {
    const { state, p1 } = collect('heart_armor');
    burn(state, 3, 1);
    run(state, 1);
    expect(eventsOf(state, 'heart_lost')).toHaveLength(1);
    expect(p1.alive).toBe(true);
    expect(p1.powers.heart_armor).toBe(false);
    run(state, 10);
    expect(p1.alive).toBe(true);
  });

  it('the Invincible Vest blocks flames and curses until it runs out', () => {
    const { state, p1 } = collect('invincible_vest');
    burn(state, 3, 1);
    state.pickups.push({ id: 998, type: 'skull_curse', x: 3, y: 1, age: 0 });
    run(state, 1);
    expect(p1.alive).toBe(true);
    expect(p1.curse).toBeNull();
    run(state, Math.ceil(VEST_SEC / FIXED_DT));
    expect(p1.vestTimer).toBe(0);
    expect(p1.powers.invincible_vest).toBe(false);
  });

  it('Remote Control and Pierce Bomb replace each other', () => {
    const { state, p1 } = collect('remote_control');
    state.pickups.push({ id: 997, type: 'pierce_bomb', x: 3, y: 1, age: 0 });
    run(state, 1);
    expect(p1.powers).toMatchObject({ pierce_bomb: true, remote_control: false });
    expect(p1.bombKind).toBe('pierce');
    state.pickups.push({ id: 996, type: 'remote_control', x: 3, y: 1, age: 0 });
    run(state, 1);
    expect(p1.powers).toMatchObject({ pierce_bomb: false, remote_control: true });
    expect(p1.bombKind).toBe('remote');
  });

  it('remote bombs wait for the detonator, oldest first', () => {
    const { state, p1 } = collect('remote_control');
    p1.maxBombs = 2;
    const first = placeBomb(state, p1, 7, 1);
    const second = placeBomb(state, p1, 7, 5);
    run(state, 300);
    expect(state.bombs).toHaveLength(2);
    run(state, 1, { detonatePressed: true });
    expect(eventsOf(state, 'remote_detonate')).toEqual([expect.objectContaining({ bombId: first?.id })]);
    expect(state.bombs.map((b) => b.id)).toEqual([second?.id]);
    run(state, 1, { specialPressed: true });
    expect(state.bombs).toHaveLength(0);
  });

  it('Line Bomb lays the remaining bombs ahead and wins Special over Remote', () => {
    const state = playingMatch({}, { p1: [1, 1] });
    const p1 = bomber(state, 'p1');
    p1.maxBombs = 4;
    p1.powers.line_bomb = true;
    p1.powers.remote_control = true;
    p1.bombKind = 'remote';
    run(state, 1, { bombPressed: true });
    p1.facing = 'right';
    run(state, 1, { specialPressed: true });
    expect(eventsOf(state, 'line_bomb')).toEqual([expect.objectContaining({ count: 3 })]);
    expect(state.bombs.map((b) => [b.tx, b.ty])).toEqual([
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
    ]);
  });

  it('Skulls bounce away from blasts; other pickups burn', () => {
    const state = playingMatch({}, { p1: [1, 9] });
    state.pickups.push({ id: 900, type: 'skull_curse', x: 7, y: 1, age: 0 });
    state.pickups.push({ id: 901, type: 'bomb_up', x: 5, y: 3, age: 0 });
    const bomb = placeBomb(state, bomber(state, 'p1'), 5, 1);
    if (!bomb) throw new Error('bomb not placed');
    bomb.fuse = 0.001;
    run(state, 1);
    expect(eventsOf(state, 'skull_bounced')).toHaveLength(1);
    expect(eventsOf(state, 'powerup_destroyed')).toEqual([expect.objectContaining({ powerUp: 'bomb_up' })]);
    const skull = state.pickups.find((p) => p.id === 900);
    expect(skull).toBeDefined();
    expect(state.flames.some((f) => f.x === skull?.x && f.y === skull?.y)).toBe(false);
  });

  it('a curse jumps to whoever the carrier bumps, curing the carrier', () => {
    const state = playingMatch({}, { p1: [5, 1], cpu1: [5, 1] });
    bomber(state, 'cpu1').x = 6;
    const p1 = bomber(state, 'p1');
    p1.curse = { type: 'snail', timer: 8, lockTimer: 0 };
    run(state, 1);
    expect(p1.curse).toBeNull();
    expect(bomber(state, 'cpu1').curse?.type).toBe('snail');
    expect(eventsOf(state, 'curse_transferred')).toEqual([
      expect.objectContaining({ fromId: 'p1', toId: 'cpu1', curse: 'snail' }),
    ]);
    // The fresh carrier can't pass it straight back.
    run(state, 1);
    expect(p1.curse).toBeNull();
  });

  describe('curses', () => {
    const cursed = (type: CurseType, characters: CharacterId[] = ['kavis', 'kavis', 'kavis', 'kavis']) => {
      const state = playingMatch({ characters }, { p1: [5, 1] });
      const p1 = bomber(state, 'p1');
      applyCurse(state, p1, type, specOf(state, p1));
      return { state, p1 };
    };

    it('No Bomb', () => {
      const { state } = cursed('no_bomb');
      run(state, 1, { bombPressed: true });
      expect(state.bombs).toHaveLength(0);
    });

    it('Auto Bomb drops bombs while walking', () => {
      const { state } = cursed('auto_bomb');
      run(state, 5, { right: true });
      expect(state.bombs.length).toBeGreaterThan(0);
    });

    it('Hyper Speed and Snail', () => {
      for (const [type, speed] of [
        ['hyper_speed', 6],
        ['snail', 1.8],
      ] as const) {
        const { state, p1 } = cursed(type);
        run(state, 10, { down: true });
        expect(p1.y - 1.5).toBeCloseTo(speed * 10 * FIXED_DT);
      }
    });

    it('Mini Blast', () => {
      const { state } = cursed('mini_blast');
      run(state, 1, { bombPressed: true });
      expect(state.bombs[0].range).toBe(1);
    });

    it('Reverse swaps the controls', () => {
      const { state, p1 } = cursed('reverse');
      run(state, 10, { right: true });
      expect(p1.x).toBeLessThan(5.5);
    });

    it('Short Fuse (remote bombs become standard)', () => {
      const { state, p1 } = cursed('short_fuse');
      p1.bombKind = 'remote';
      const bomb = placeBomb(state, p1, 5, 1);
      expect(bomb?.kind).toBe('standard');
      expect(bomb?.fuse).toBe(SHORT_FUSE);
    });

    it('Swap trades places instantly', () => {
      const state = playingMatch({ characters: ['kavis', 'kavis'] }, { p1: [5, 1] });
      const p1 = bomber(state, 'p1');
      applyCurse(state, p1, 'swap', specOf(state, p1));
      expect(p1.x).toBe(13.5);
      expect(p1.y).toBe(11.5);
      expect(bomber(state, 'cpu1').x).toBe(5.5);
      expect(p1.curse).toBeNull();
    });

    it('curses wear off, faster for Maris', () => {
      const { state, p1 } = cursed('snail', ['maris', 'kavis']);
      state.config.equalStats = false;
      applyCurse(state, p1, 'snail', specOf(state, p1));
      run(state, Math.ceil((8 * 0.65) / FIXED_DT) + 1);
      expect(p1.curse).toBeNull();
      expect(eventsOf(state, 'curse_ended')).toHaveLength(1);
    });
  });

  it('a KO scatters up to 3 of the victim’s pickups (Battle)', () => {
    const state = playingMatch({}, { p1: [5, 5] });
    const p1 = bomber(state, 'p1');
    p1.collected = ['bomb_up', 'fire_up', 'speed_up', 'bomb_kick', 'power_glove'];
    burn(state, 5, 5);
    run(state, 1);
    expect(p1.alive).toBe(false);
    const spawned = eventsOf(state, 'powerup_spawned');
    expect(spawned).toHaveLength(3);
    for (const e of spawned) expect(p1.collected).toContain(e.powerUp);
  });
});

describe('characters', () => {
  const start = (id: CharacterId, equalStats = false) =>
    bomber(createMatch(testConfig({ characters: [id, 'kavis'], equalStats })), 'p1');

  it('signature perks', () => {
    expect(start('marcelo').powers.bomb_kick).toBe(true);
    expect(start('astephanie').powers.bomb_pass).toBe(true);
    expect(start('didigo').maxBombs).toBe(2);
    expect(start('mariana').range).toBe(3);
    expect(start('flaviane').speed).toBe(4.2);
    expect(start('kavis').fuseSec).toBe(1.75);
  });

  it('caps differ per character', () => {
    const fill = (id: CharacterId, type: PowerUpType) => {
      const state = createMatch(testConfig({ characters: [id, 'kavis'], equalStats: false }));
      const p1 = bomber(state, 'p1');
      for (let i = 0; i < 12; i++) {
        state.pickups.push({ id: 500 + i, type, x: 1, y: 1, age: 0 });
        state.phase = 'playing';
        run(state, 1);
      }
      return p1;
    };
    expect(fill('flaviane', 'speed_up').speed).toBe(5.8);
    expect(fill('kavis', 'speed_up').speed).toBe(5.4);
    expect(fill('maris', 'bomb_up').maxBombs).toBe(6);
    expect(fill('astephanie', 'fire_up').range).toBe(6);
    expect(fill('bia', 'speed_up').speed).toBe(6);
    expect(fill('bia', 'bomb_up').maxBombs).toBe(5);
  });

  it('Bia is the fastest bomber, at the start and at the cap', () => {
    const others = CHARACTER_IDS.filter((id) => id !== 'bia');
    for (const id of others) {
      expect(start('bia').speed).toBeGreaterThan(start(id).speed);
      expect(CHARACTERS.bia.maxSpeed).toBeGreaterThan(CHARACTERS[id].maxSpeed);
    }
  });

  it("Maris's flames clear faster", () => {
    const state = playingMatch({ characters: ['maris', 'kavis'], equalStats: false }, { p1: [1, 9] });
    const bomb = placeBomb(state, bomber(state, 'p1'), 5, 1);
    if (!bomb) throw new Error('bomb not placed');
    bomb.fuse = 0.001;
    run(state, 1);
    expect(state.flames[0].duration).toBeCloseTo(FLAME_SEC * 0.7);
  });

  it("Drica's coin magnet pulls coins from a tile away", () => {
    for (const [id, expected] of [
      ['drica', 5],
      ['kavis', 0],
    ] as const) {
      const state = playingMatch(
        { mode: 'coin_rush', characters: [id, 'kavis'], equalStats: false },
        { p1: [5, 1] },
      );
      state.coins.push({ id: 1, kind: 'silver', value: 5, tx: 6, ty: 1, x: 6.5, y: 1.5, grace: 0 });
      run(state, 1);
      expect(bomber(state, 'p1').coins).toBe(expected);
      if (expected) {
        // The event keeps where the coin was so the renderer can fly it to the collector.
        expect(eventsOf(state, 'coin_collected')).toEqual([
          expect.objectContaining({ fromX: 6.5, fromY: 1.5 }),
        ]);
      }
    }
  });

  it('Equal Stats gives everyone the classic baseline and no perks', () => {
    const marcelo = start('marcelo', true);
    const mariana = start('mariana', true);
    expect(marcelo.powers.bomb_kick).toBe(false);
    expect([marcelo.speed, marcelo.fuseSec, marcelo.range]).toEqual([3.6, 2, 2]);
    expect([mariana.speed, mariana.fuseSec, mariana.range]).toEqual([3.6, 2, 2]);
  });
});

describe('throw, punch and kick', () => {
  const glove = () => {
    const state = playingMatch({}, { p1: [3, 1] });
    const p1 = bomber(state, 'p1');
    p1.powers.power_glove = true;
    p1.powers.boxing_glove = true;
    p1.powers.bomb_kick = true;
    return { state, p1 };
  };

  const throwFrom = (x: number) => {
    const { state, p1 } = glove();
    place(state, 'p1', x, 1);
    run(state, 1, { bombPressed: true });
    run(state, 1, { actionPressed: true });
    expect(eventsOf(state, 'bomb_lifted')).toHaveLength(1);
    const fuse = state.bombs[0].fuse;
    run(state, 30);
    expect(state.bombs[0].fuse).toBe(fuse);
    p1.facing = 'right';
    run(state, 1, { bombPressed: true });
    expect(eventsOf(state, 'bomb_thrown')).toHaveLength(1);
    return { state, p1 };
  };

  it('lifts (fuse paused) and throws 3 tiles', () => {
    const { state } = throwFrom(3);
    run(state, 30);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 6, y: 1 })]);
  });

  it('bounces off blocks and wraps around the edge', () => {
    const { state } = throwFrom(11);
    setTile(state, 1, 1, 'soft');
    run(state, 50);
    expect(eventsOf(state, 'bomb_bounced')).toEqual([expect.objectContaining({ x: 1, y: 1 })]);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 2, y: 1 })]);
  });

  it('stuns a bomber it lands on', () => {
    const { state } = throwFrom(3);
    place(state, 'cpu1', 6, 1);
    run(state, 40);
    expect(eventsOf(state, 'bomber_stunned')).toEqual([expect.objectContaining({ bomberId: 'cpu1' })]);
    expect(bomber(state, 'cpu1').stunTimer).toBeGreaterThan(STUN_SEC - 0.5);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 7, y: 1 })]);
  });

  it('punches the bomb ahead', () => {
    const { state, p1 } = glove();
    placeBomb(state, bomber(state, 'cpu1'), 4, 1);
    p1.facing = 'right';
    run(state, 1, { actionPressed: true });
    expect(eventsOf(state, 'bomb_punched')).toHaveLength(1);
    run(state, 30);
    expect(eventsOf(state, 'bomb_landed')).toEqual([expect.objectContaining({ x: 7, y: 1 })]);
  });

  it('kicks a bomb until something stops it, or until Action stops it', () => {
    const { state } = glove();
    place(state, 'p1', 1, 1);
    placeBomb(state, bomber(state, 'cpu1'), 3, 1);
    run(state, 20, { right: true });
    expect(eventsOf(state, 'bomb_kicked')).toHaveLength(1);
    run(state, 1, { actionPressed: true });
    const stopped = eventsOf(state, 'bomb_stopped');
    expect(stopped).toHaveLength(1);
    expect(stopped[0].x).toBeGreaterThan(3);
    expect(stopped[0].x).toBeLessThan(12);
    expect(state.bombs[0].motion).toBeNull();

    const again = glove().state;
    place(again, 'p1', 1, 1);
    placeBomb(again, bomber(again, 'cpu1'), 3, 1);
    run(again, 20, { right: true });
    run(again, 90);
    expect(again.bombs[0]).toMatchObject({ tx: 12, ty: 1, motion: null });
  });
});

describe('arenas', () => {
  it('every corner keeps its safe L-shape clear and plain on every arena', () => {
    for (const arena of ['courtyard', 'factory', 'frost', 'temple'] as const) {
      for (let seed = 0; seed < 20; seed++) {
        const state = createMatch(testConfig({ arena, seed }));
        for (const [cx, cy, dx, dy] of [
          [1, 1, 1, 1],
          [13, 1, -1, 1],
          [13, 11, -1, -1],
          [1, 11, 1, -1],
        ]) {
          for (const [x, y] of [
            [cx, cy],
            [cx + dx, cy],
            [cx, cy + dy],
          ]) {
            expect(state.tiles[idx(x, y)]).toBe('floor');
            expect(state.floors[idx(x, y)]).toBe('plain');
          }
        }
        expect(state.tiles.filter((t) => t === 'soft').length).toBeGreaterThan(40);
      }
    }
  });

  it('conveyors carry bombers and bombs', () => {
    const state = playingMatch({ arena: 'factory' }, { p1: [5, 3] });
    const bomb = placeBomb(state, bomber(state, 'cpu1'), 5, 9);
    run(state, 30);
    expect(bomber(state, 'p1').x).toBeGreaterThan(6);
    expect(bomb?.tx).toBeLessThan(5);
  });

  it('ice keeps a bomber sliding after the stick is released', () => {
    const state = playingMatch({ arena: 'frost' }, { p1: [5, 5] });
    run(state, 8, { right: true });
    const released = bomber(state, 'p1').x;
    run(state, 8);
    expect(bomber(state, 'p1').x).toBeGreaterThan(released + 0.2);
  });

  it('warp pads teleport, then wait for the bomber to step off and the cooldown to pass', () => {
    const state = playingMatch({ arena: 'temple' }, { p1: [3, 5] });
    const p1 = bomber(state, 'p1');
    for (let i = 0; i < 60 && eventsOf(state, 'warp').length === 0; i++) run(state, 1, { down: true });
    expect(eventsOf(state, 'warp')).toHaveLength(1);
    expect([Math.floor(p1.x), Math.floor(p1.y)]).toEqual([11, 6]);
    p1.y = 6.5;
    run(state, 12, { up: true });
    run(state, 12, { down: true });
    run(state, 1);
    expect(eventsOf(state, 'warp')).toHaveLength(1);
    expect(p1.warpCooldown).toBeGreaterThan(0);
    run(state, 60);
    expect(eventsOf(state, 'warp')).toHaveLength(2);
    expect([Math.floor(p1.x), Math.floor(p1.y)]).toEqual([3, 6]);
  });

  it('kicked bombs warp too', () => {
    const state = playingMatch({ arena: 'temple' }, { p1: [3, 10] });
    bomber(state, 'p1').powers.bomb_kick = true;
    const bomb = placeBomb(state, bomber(state, 'cpu1'), 3, 8);
    run(state, 20, { up: true });
    run(state, 60);
    expect(eventsOf(state, 'warp')).toEqual([
      expect.objectContaining({ entity: 'bomb', id: bomb?.id, x: 11.5 }),
    ]);
    expect(bomb).toMatchObject({ tx: 11, ty: 1, motion: null });
  });
});

const ticks = (sec: number) => Math.round(sec / FIXED_DT);

describe('Four Rooms layout', () => {
  const doorway = (x: number, y: number) => FOUR_ROOMS_DOORWAYS.some((d) => d.x === x && d.y === y);

  it('walls the board into four rooms joined by boxed doorways, with two pillars per room', () => {
    for (const arena of ARENA_IDS) {
      const { tiles, floors } = buildArena(arena, { rngState: 5 }, { layout: 'four_rooms' });
      for (let y = 1; y <= 11; y++) expect(tiles[idx(7, y)]).toBe(doorway(7, y) ? 'soft' : 'hard');
      for (let x = 1; x <= 13; x++) expect(tiles[idx(x, 6)]).toBe(doorway(x, 6) ? 'soft' : 'hard');
      for (const p of FOUR_ROOMS_PILLARS) expect(tiles[idx(p.x, p.y)]).toBe('hard');
      expect(tiles.filter((t) => t === 'hard')).toHaveLength(19 + FOUR_ROOMS_PILLARS.length);
      tiles.forEach((t, i) => {
        if (t === 'hard') expect(floors[i]).toBe('plain');
        if (t !== 'border' && isSafeZone(idxX(i), idxY(i))) expect(t).toBe('floor');
      });
    }
  });

  it('the sudden-death spiral skips its walls but covers the doorways', () => {
    const { tiles } = buildArena('courtyard', { rngState: 1 }, { layout: 'four_rooms' });
    const order = spiralOrder(tiles);
    expect(order).toHaveLength(13 * 11 - 27);
    expect(order.every((i) => tiles[i] !== 'hard')).toBe(true);
    for (const d of FOUR_ROOMS_DOORWAYS) expect(order).toContain(idx(d.x, d.y));
    const match = createMatch(testConfig({ layout: 'four_rooms' }));
    expect(match.suddenDeath.order).toEqual(spiralOrder(match.tiles));
  });

  it('moves the temple warp pads into two diagonal rooms and drops the center vent', () => {
    const temple = buildArena('temple', { rngState: 2 }, { layout: 'four_rooms' });
    const pads = temple.floors.flatMap((f, i) =>
      f === 'warp_a' || f === 'warp_b' ? [[idxX(i), idxY(i), f]] : [],
    );
    expect(pads).toEqual([
      [4, 3, 'warp_a'],
      [10, 9, 'warp_b'],
    ]);
    for (const [x, y] of pads) expect(temple.tiles[idx(x as number, y as number)]).toBe('floor');
    expect(createMatch(testConfig({ arena: 'volcano', layout: 'four_rooms' })).vents).toHaveLength(4);
    expect(createMatch(testConfig({ arena: 'volcano' })).vents).toHaveLength(5);
  });

  it('never boxes in a catapult landing or a Four Rooms warp pad', () => {
    const open = (tiles: readonly string[], x: number, y: number) =>
      [idx(x, y), idx(x + 1, y), idx(x - 1, y), idx(x, y + 1), idx(x, y - 1)].every(
        (i) => tiles[i] !== 'soft',
      );
    for (let seed = 1; seed <= 20; seed++) {
      for (const layout of ['classic', 'four_rooms'] as const) {
        const { tiles } = buildArena('castle', { rngState: seed }, { layout });
        for (const [x, y] of [
          [8, 5],
          [6, 7],
          [3, 7],
          [11, 5],
        ])
          expect(open(tiles, x, y)).toBe(true);
      }
      const { tiles } = buildArena('temple', { rngState: seed }, { layout: 'four_rooms' });
      expect(open(tiles, 4, 3) && open(tiles, 10, 9)).toBe(true);
    }
  });

  it('drops mud that would sit under its walls', () => {
    const { tiles, floors } = buildArena('swamp', { rngState: 3 }, { layout: 'four_rooms' });
    expect(floors.some((f) => f === 'mud')).toBe(true);
    floors.forEach((f, i) => {
      if (f === 'mud') expect(tiles[i]).not.toBe('hard');
    });
  });
});

describe('new arenas', () => {
  it('Muddy Swamp: mud slows bombers and stops kicked bombs on entry', () => {
    const dry = playingMatch({}, { p1: [5, 5] });
    const wet = playingMatch({ arena: 'swamp' }, { p1: [5, 5] });
    expect(wet.floors[idx(5, 5)]).toBe('mud');
    run(dry, 20, { right: true });
    run(wet, 20, { right: true });
    const ratio = (bomber(wet, 'p1').x - 5.5) / (bomber(dry, 'p1').x - 5.5);
    expect(ratio).toBeCloseTo(MUD_SPEED_MULT, 1);

    const state = playingMatch({ arena: 'swamp' }, { p1: [3, 5] });
    bomber(state, 'p1').powers.bomb_kick = true;
    const bomb = placeBomb(state, bomber(state, 'cpu1'), 4, 5);
    run(state, 20, { right: true });
    run(state, 30);
    expect(bomb).toMatchObject({ tx: 5, ty: 5, motion: null });
    expect(eventsOf(state, 'bomb_stopped')).toEqual([expect.objectContaining({ x: 5, y: 5 })]);
  });

  it('Castle Battlement: the pinwheel pads vault 3 tiles over the middle column and row', () => {
    const state = playingMatch({ arena: 'castle' });
    const landings = CATAPULT_PADS.map((pad) => {
      const dir = catapultDir(pad.kind);
      return dir && catapultLanding(state, pad.x, pad.y, dir);
    });
    expect(landings).toEqual([
      { x: 8, y: 5, distance: 3 },
      { x: 6, y: 7, distance: 3 },
      { x: 3, y: 7, distance: 3 },
      { x: 11, y: 5, distance: 3 },
    ]);
    const four = playingMatch({ arena: 'castle', layout: 'four_rooms' });
    for (const pad of CATAPULT_PADS) expect(four.floors[idx(pad.x, pad.y)]).toBe(pad.kind);
  });

  it('Castle Battlement: a bomber flies over flames, untouchable, and lands 3 tiles on', () => {
    const state = playingMatch({ arena: 'castle' }, { p1: [4, 5] });
    const p1 = bomber(state, 'p1');
    for (let i = 0; i < 60 && !p1.catapultFlight; i++) run(state, 1, { right: true });
    expect(p1.catapultFlight).toMatchObject({ dir: 'right', distance: 3 });
    burn(state, 6, 5);
    burn(state, 7, 5);
    run(state, ticks(0.5));
    expect(p1.alive).toBe(true);
    expect(p1.catapultFlight).toBeNull();
    expect([p1.x, p1.y]).toEqual([8.5, 5.5]);
    expect(eventsOf(state, 'catapult_landed')).toEqual([expect.objectContaining({ x: 8, y: 5 })]);
  });

  it('Castle Battlement: a blocked landing bounces one tile further', () => {
    const state = playingMatch({ arena: 'castle' }, { p1: [4, 5] });
    setTile(state, 8, 5, 'soft');
    const p1 = bomber(state, 'p1');
    for (let i = 0; i < 60 && !p1.catapultFlight; i++) run(state, 1, { right: true });
    expect(p1.catapultFlight).toMatchObject({ distance: 4 });
    // The landing tile fills up mid-flight: hop again on touchdown.
    setTile(state, 9, 5, 'soft');
    run(state, ticks(0.6));
    expect(p1.catapultFlight).toBeNull();
    expect([p1.x, p1.y]).toEqual([10.5, 5.5]);
  });

  it('Castle Battlement: kicked bombs ride the catapult too', () => {
    const state = playingMatch({ arena: 'castle' }, { p1: [3, 5] });
    bomber(state, 'p1').powers.bomb_kick = true;
    const bomb = placeBomb(state, bomber(state, 'cpu1'), 4, 5);
    run(state, 20, { right: true });
    run(state, 40);
    expect(eventsOf(state, 'catapult')).toEqual([expect.objectContaining({ entity: 'bomb', id: bomb?.id })]);
    expect(bomb?.tx).toBeGreaterThanOrEqual(8);
  });

  it('Magma Volcano: grates glow for 1.2 s, then burn a range-1 cross for 0.5 s on a staggered rhythm', () => {
    const state = playingMatch({ arena: 'volcano' }, { p1: [1, 1], cpu1: [13, 11] });
    const [a] = state.vents;
    expect(a).toEqual({ x: 3, y: 5, phaseOffset: 0 });
    expect(ventTiming(a, 4.9).phase).toBe('idle');
    expect(ventTiming(a, 5.1)).toMatchObject({ phase: 'telegraph' });
    expect(ventTiming(a, 5.1).eta).toBeCloseTo(1.1);
    expect(ventTiming(a, 6.3).phase).toBe('eruption');
    expect(ventTiming(a, 6.8).phase).toBe('idle');
    const center = state.vents.find((v) => v.x === 7 && v.y === 6);
    expect(center && ventTiming(center, 0)).toMatchObject({ phase: 'idle', eta: 7.875 });
    setTile(state, 3, 4, 'soft');

    run(state, ticks(6.1));
    expect(state.flames).toHaveLength(0);
    run(state, ticks(0.15));
    const burning = state.flames.map((f) => [f.x, f.y]).sort();
    expect(burning).toEqual(
      [
        [2, 5],
        [3, 5],
        [3, 6],
        [4, 5],
        [11, 6],
        [11, 7],
        [11, 8],
        [10, 7],
        [12, 7],
        [3, 4],
      ].sort(),
    );
    expect(state.flames.every((f) => f.creditId === null && f.characterId === null)).toBe(true);
    expect(state.crumbles).toEqual([expect.objectContaining({ x: 3, y: 4, creditId: null })]);
    run(state, ticks(0.5));
    expect(state.flames).toHaveLength(0);
    expect(eventsOf(state, 'vent_erupted')).toHaveLength(2);
  });

  it('Magma Volcano: an eruption KOs bombers without crediting anyone', () => {
    const state = playingMatch({ arena: 'volcano' }, { p1: [4, 5] });
    run(state, ticks(6.3));
    expect(bomber(state, 'p1').alive).toBe(false);
    expect(eventsOf(state, 'bomber_ko')).toEqual([expect.objectContaining({ bomberId: 'p1', byId: null })]);
  });

  it('Magma Volcano: CPUs see a glowing grate as danger, and the sealed boss arena has none', () => {
    const state = playingMatch({ arena: 'volcano' }, { cpu1: [4, 5] });
    const cpu1 = bomber(state, 'cpu1');
    state.roundElapsed = 3.9;
    expect(computeDanger(state, cpu1, 1, false).start[idx(4, 5)]).toBe(Number.POSITIVE_INFINITY);
    state.roundElapsed = 5.5;
    const d = computeDanger(state, cpu1, 1, false);
    expect(d.start[idx(4, 5)]).toBeCloseTo(0.7);
    expect(d.end[idx(4, 5)]).toBeCloseTo(1.2);
    for (let i = 0; i < ticks(1.5); i++) stepSimulation(state, { cpu1: cpuInput(state, 'cpu1') });
    expect(cpu1.alive).toBe(true);
    expect(buildArena('volcano', { rngState: 1 }, { sealed: true }).floors.includes('flame_vent')).toBe(
      false,
    );
  });

  it('Dark Cave: CPUs only see rivals nearby, in a light pool, or in an explosion flash', () => {
    const state = playingMatch({ arena: 'cave' }, { cpu1: [1, 1], p1: [13, 11] });
    const cpu1 = bomber(state, 'cpu1');
    const p1 = bomber(state, 'p1');
    expect(canSee(state, cpu1, p1)).toBe(false);
    place(state, 'p1', 4, 2);
    expect(canSee(state, cpu1, p1)).toBe(true);
    place(state, 'p1', 10, 4);
    expect(canSee(state, cpu1, p1)).toBe(true);
    place(state, 'p1', 13, 11);
    placeBomb(state, p1, 13, 11);
    expect(canSee(state, cpu1, p1)).toBe(true);
    state.bombs = [];
    state.flashTimer = 0.1;
    expect(canSee(state, cpu1, p1)).toBe(true);
    state.flashTimer = 0;
    expect(canSee(playingMatch({}, { cpu1: [1, 1], p1: [13, 11] }), cpu1, p1)).toBe(true);
  });

  it('Dark Cave: an explosion lights the cave for a moment', () => {
    const state = playingMatch({ arena: 'cave' }, { p1: [5, 5] });
    const bomb = placeBomb(state, bomber(state, 'p1'), 1, 1);
    if (bomb) bomb.fuse = 0.01;
    run(state, 2);
    expect(state.flashTimer).toBeGreaterThan(0.2);
    run(state, ticks(0.3));
    expect(state.flashTimer).toBe(0);
  });
});
