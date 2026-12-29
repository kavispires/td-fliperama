import { describe, expect, it } from 'vitest';
import { hurtPlayer } from './combat';
import { banksKills, DEFAULT_HORDE_OPTIONS, sanitizeHordeOptions } from './hordeOptions';
import { drainEvents, stepGame } from './simulation';
import { hordeStage } from './stages';
import { input, makeGame, playing } from './testHelpers';
import type { GameState, HordeOptions, InputState, Segment } from './types';

type LockSegment = Extract<Segment, { kind: 'lock' }>;

import { spawnEnemy } from './world';

const options = (patch: Partial<HordeOptions>): HordeOptions => ({ ...DEFAULT_HORDE_OPTIONS, ...patch });

/** Shots fired at a sturdy target in front of the friend over `seconds`. */
function shotsAt(s: GameState, seconds: number, patch: Partial<InputState> = {}): number {
  playing(s);
  const target = spawnEnemy(s, 'cervejego', s.player.x + 120);
  let shots = 0;
  for (let i = 0; i < seconds * 60; i++) {
    target.hp = target.maxHp;
    target.x = s.player.x + 120;
    s.player.hp = s.player.maxHp;
    stepGame(s, input(patch));
    shots += drainEvents(s).filter((e) => e.type === 'shot').length;
  }
  return shots;
}

describe('horde options', () => {
  it('scales the fire rate: Wimpy half, Mighty double', () => {
    const shots = (hero: HordeOptions['hero']) =>
      shotsAt(makeGame({ horde: ['cervejego'], hordeOptions: options({ hero }) }), 4);
    const regular = shots('regular');
    expect(shots('wimpy') / regular).toBeCloseTo(0.5, 1);
    expect(shots('mighty') / regular).toBeCloseTo(2, 1);
  });

  it('hold to fire: aims but only shoots while fire is held', () => {
    const hold = options({ firing: 'hold' });
    expect(shotsAt(makeGame({ horde: ['cervejego'], hordeOptions: hold }), 2)).toBe(0);
    expect(
      shotsAt(makeGame({ horde: ['cervejego'], hordeOptions: hold }), 2, { fireHeld: true }),
    ).toBeGreaterThan(0);
    const s = makeGame({ horde: ['cervejego'], hordeOptions: hold });
    shotsAt(s, 0.1);
    expect(s.player.targetId).not.toBe(0);
  });

  it("One hit downs the friend on the first hit; Can't die never drops below ¼ heart", () => {
    const oneHit = playing(makeGame({ horde: ['cervejego'], hordeOptions: options({ hearts: 'one_hit' }) }));
    expect(oneHit.player.maxHp).toBe(1);
    hurtPlayer(oneHit, 1);
    expect(oneHit.phase).toBe('down');

    const tough = playing(makeGame({ horde: ['cervejego'], hordeOptions: options({ hearts: 'cant_die' }) }));
    for (let i = 0; i < 20; i++) {
      tough.player.invuln = 0;
      expect(hurtPlayer(tough, 4)).toBe(true);
    }
    expect(tough.player.hp).toBe(1);
    expect(tough.phase).toBe('playing');
  });

  it('One at a time caps pushes at one and sends lock waves a single foe each; Swarm is denser', () => {
    const backdrop = 0;
    const kinds = ['cervejego', 'benjasapo'] as const;
    const segs = (density: HordeOptions['density']) => hordeStage(backdrop, [...kinds], [], density).segments;
    const one = hordeStage(backdrop, [...kinds], [], 'one');
    expect(one.oneAtATime).toBe(true);
    for (const seg of one.segments) {
      if (seg.kind === 'push') expect(seg.cap).toBe(1);
      if (seg.kind === 'lock') for (const wave of seg.waves) expect(wave).toHaveLength(1);
    }
    const size = (density: HordeOptions['density']) =>
      segs(density)
        .filter((seg): seg is LockSegment => seg.kind === 'lock')
        .reduce((n, seg) => n + seg.waves.flat().length, 0);
    const cap = (density: HordeOptions['density']) =>
      Math.max(...segs(density).map((seg) => (seg.kind === 'push' ? seg.cap : 0)));
    expect(size('swarm')).toBeGreaterThan(size('normal'));
    expect(cap('swarm')).toBeGreaterThan(cap('normal'));
    expect(hordeStage(backdrop, [...kinds], []).oneAtATime).toBeUndefined();
  });

  it('a one-at-a-time horde never has two mutants alive and still ends', () => {
    const s = makeGame({ horde: ['cervejego', 'benjasapo'], hordeOptions: options({ density: 'one' }) });
    let cleared = false;
    let most = 0;
    for (let frame = 0; frame < 60 * 400 && !cleared; frame++) {
      stepGame(s, input({ moveX: 1 }));
      s.player.hp = s.player.maxHp;
      const alive = s.enemies.filter((e) => e.active && !e.boss);
      most = Math.max(most, alive.length);
      // Each mutant lives a moment so the next one has a chance to (wrongly) join it.
      for (const e of alive) if (s.tick - e.born > 30) e.active = false;
      cleared = drainEvents(s).some((e) => e.type === 'stage_clear');
    }
    expect(cleared).toBe(true);
    expect(most).toBe(1);
  });

  it("sanitizes stored options and banks no kills for Mighty or Can't die", () => {
    expect(sanitizeHordeOptions(undefined)).toEqual(DEFAULT_HORDE_OPTIONS);
    expect(sanitizeHordeOptions({ hero: 'mighty', hearts: 'nope', density: 'swarm' })).toEqual(
      options({ hero: 'mighty', density: 'swarm' }),
    );
    expect(banksKills(undefined)).toBe(true);
    expect(banksKills(options({ hero: 'wimpy', hearts: 'one_hit', firing: 'hold', density: 'one' }))).toBe(
      true,
    );
    expect(banksKills(options({ hero: 'mighty' }))).toBe(false);
    expect(banksKills(options({ hearts: 'cant_die' }))).toBe(false);
  });
});
