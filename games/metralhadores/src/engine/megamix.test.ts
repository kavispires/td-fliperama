import { describe, expect, it } from 'vitest';
import { killEnemy } from './combat';
import { ENEMIES } from './enemies';
import { cheatWin, drainEvents, hudSnapshot, stepGame } from './simulation';
import { FINAL_HORDE_CRATE, FINAL_HORDE_WAVES, STAGES, stageMarkers, stageRoster, tallBeats } from './stages';
import { input, makeGame, run } from './testHelpers';
import type { EnemyKind, GameEvent, GameState } from './types';

const MEGAMIX = [3, 7, 10];

/** Clears every lock but the final horde, then stands at its start. */
function reachFinalHorde(stageIndex: number, rescues?: 'maris'): { s: GameState; events: GameEvent[] } {
  const s = makeGame({ stageIndex, characterId: 'kavis', ...(rescues && { rescues }) });
  const events: GameEvent[] = [];
  const last = s.stage.segments.length - 1;
  for (let i = 0; i < 60 * 300 && s.segIndex < last; i++) {
    s.player.invuln = 1;
    for (const e of s.enemies) if (e.active && !e.boss) killEnemy(s, e, false, true);
    stepGame(s, input({ moveX: 1 }));
    events.push(...drainEvents(s));
  }
  return { s, events };
}

/** Beats the final horde wave by wave; the HUD readings along the way. */
function beatHorde(s: GameState, events: GameEvent[]) {
  const readings: NonNullable<ReturnType<typeof hudSnapshot>['horde']>[] = [];
  for (let i = 0; i < 60 * 120 && s.phase === 'playing' && !s.cage.active; i++) {
    s.player.invuln = 1;
    const reading = hudSnapshot(s).horde;
    if (reading) readings.push(reading);
    if (i % 30 === 0) for (const e of s.enemies) if (e.active && !e.boss) killEnemy(s, e, false, true);
    stepGame(s, input());
    events.push(...drainEvents(s));
  }
  return readings;
}

describe('Megamix stages', () => {
  it('are stages 4, 8 and 11: no boss, a final horde mixing the act and one of its tall mutants', () => {
    expect(STAGES.flatMap((stage) => (stage.finale === 'horde' ? [stage.index] : []))).toEqual(MEGAMIX);
    for (const index of MEGAMIX) {
      const stage = STAGES[index];
      expect(stage.bossId).toBeNull();
      expect(stage.exclusives).toHaveLength(6);
      const end = stage.segments.at(-1);
      expect(end?.kind === 'lock' && end.tag).toBe(3);
      if (end?.kind !== 'lock') continue;
      expect(end.waves).toHaveLength(FINAL_HORDE_WAVES);
      const kinds = new Set(end.waves.flat().map((entry) => entry.kind));
      for (const kind of stage.exclusives) expect(kinds).toContain(kind);
      expect(kinds).toContain(stage.tall[0]);
      expect(tallBeats(stage)[3]).toBe(stage.tall[0]);
      expect(kinds).toContain('piacava');
      expect(kinds).toContain('quatirodo');
      expect(stageMarkers(stage).at(-1)?.kind).toBe('horde');
    }
  });

  it('a Classic final horde: FINAL HORDE! banner, a supply crate mid-way, a HUD bar, then the win', () => {
    const { s, events } = reachFinalHorde(3);
    expect(events).toContainEqual({ type: 'lock', tag: 3 });
    const readings = beatHorde(s, events);
    expect(readings[0]).toEqual({ wave: 1, waves: FINAL_HORDE_WAVES, remaining: 1 });
    expect(readings.at(-1)?.wave).toBe(FINAL_HORDE_WAVES);
    expect(readings.at(-1)?.remaining).toBeLessThan(0.5);
    // GO! after the first two ambushes; the climax leads straight into the final horde.
    expect(events.filter((e) => e.type === 'go')).toHaveLength(2);
    // The crate broke and dropped both a heart and a brigadeiro.
    expect(s.crates.some((c) => c.rich)).toBe(true);
    expect(s.phase).toBe('won');
    expect(events.some((e) => e.type === 'stage_clear')).toBe(true);
  });

  it('the supply crate lands as wave 4 begins and drops a heart and a brigadeiro', () => {
    const { s } = reachFinalHorde(7);
    for (let i = 0; i < 60 * 60 && s.waveIndex < FINAL_HORDE_CRATE; i++) {
      s.player.invuln = 1;
      for (const e of s.enemies) if (e.active && !e.boss) killEnemy(s, e, false, true);
      stepGame(s, input());
    }
    const crate = s.crates.find((c) => c.active && c.rich);
    expect(crate).toBeDefined();
    if (!crate) return;
    crate.hp = 1;
    const kinds = () => s.pickups.filter((p) => p.active).map((p) => p.kind);
    expect(kinds()).not.toContain('overcharge');
    // The friend's auto-aim shoots it open (standing on it, they may grab both on the spot).
    const picked: string[] = [];
    for (let i = 0; i < 60 * 5 && crate.active; i++) {
      s.player.invuln = 1;
      stepGame(s, input());
      for (const e of drainEvents(s)) if (e.type === 'pickup') picked.push(e.kind);
    }
    expect(crate.active).toBe(false);
    expect([...kinds(), ...picked]).toContain('health');
    expect([...kinds(), ...picked]).toContain('overcharge');
  });

  it("an Extended final horde ends on the stage's cage", () => {
    const { s, events } = reachFinalHorde(10, 'maris');
    beatHorde(s, events);
    expect(s.cage.active).toBe(true);
    expect(s.phase).toBe('playing');
    expect(events.some((e) => e.type === 'stage_clear')).toBe(false);
    // The friend's auto-aim breaks the cage: the rescue, then the win.
    run(s, 12);
    const after = drainEvents(s);
    expect(after).toContainEqual(expect.objectContaining({ type: 'rescue', characterId: 'maris' }));
    expect(s.phase).toBe('won');
  });

  it('the debug skip wins a Classic Megamix outright', () => {
    const s = makeGame({ stageIndex: 3 });
    expect(cheatWin(s)).toBe(true);
    run(s, 1);
    expect(s.phase).toBe('won');
  });
});

describe('swarmer rotation', () => {
  const swarmers = (index: number) =>
    stageRoster(STAGES[index]).filter(
      (foe): foe is EnemyKind =>
        foe in ENEMIES &&
        ENEMIES[foe as EnemyKind].tier === 'swarmer' &&
        ENEMIES[foe as EnemyKind].pool !== 'exclusive',
    );

  it('odd stages use the odd trio, even stages the even trio, Megamix and the tower both', () => {
    for (const index of [0, 2, 5, 8])
      expect(swarmers(index).sort()).toEqual(['benjasapo', 'chineloquero', 'piacava']);
    for (const index of [1, 4, 6, 9])
      expect(swarmers(index).sort()).toEqual(['beijapeteca', 'pregafanhoto', 'quatirodo']);
    for (const index of [...MEGAMIX, 11]) expect(swarmers(index)).toHaveLength(6);
  });

  it('a boss stage keeps to 6–7 kinds and reveals its second exclusive in a later leg', () => {
    for (const stage of STAGES.filter((st) => st.finale === 'boss' && st.id !== 'tower')) {
      expect(stageRoster(stage).filter((foe) => foe !== stage.bossId).length).toBeGreaterThanOrEqual(6);
      expect(stageRoster(stage).filter((foe) => foe !== stage.bossId).length).toBeLessThanOrEqual(7);
      const pushes = stage.segments.flatMap((seg) => (seg.kind === 'push' ? [seg.pool] : []));
      expect(pushes[0]).not.toContain(stage.exclusives[1]);
      expect(pushes[1]).toContain(stage.exclusives[1]);
      for (const tall of stage.tall) for (const pool of pushes) expect(pool).not.toContain(tall);
    }
  });
});
