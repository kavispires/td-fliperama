import { describe, expect, it } from 'vitest';
import { countsForStats, type RunStats, tallyArcadeClear, tallyEvent } from './stats';
import type { GameEvent } from './types';

const at = { x: 0, y: 0 };
const hit = (attacker: 0 | 1 | 'boss', damage: number): GameEvent => ({
  type: 'hit',
  ...at,
  weight: 'light',
  kind: 'punch',
  damage,
  attacker,
  color: '#fff',
});

describe('tallyEvent', () => {
  it("credits only player 1's events to the fighter they play", () => {
    const run: RunStats = {};
    const events: GameEvent[] = [
      hit(0, 6),
      hit(0, 9),
      hit(1, 30),
      hit('boss', 12),
      { type: 'special', slot: 0, moveId: 'kavis_sound_wave' },
      { type: 'special', slot: 0, moveId: 'kavis_sound_wave', style: 'note' },
      { type: 'special', slot: 1, moveId: 'mariana_spin' },
      { type: 'combo', slot: 0, hits: 2 },
      { type: 'combo', slot: 0, hits: 4 },
      { type: 'combo', slot: 0, hits: 3 },
      { type: 'combo', slot: 1, hits: 9 },
      { type: 'combo_finish', slot: 0, name: 'Signature', damage: 24 },
      { type: 'throw', ...at, slot: 0 },
      { type: 'throw', ...at, slot: 1 },
      { type: 'block', ...at, slot: 0 },
      { type: 'block', ...at, slot: 1 },
      { type: 'parry', ...at, slot: 0 },
      { type: 'ko', ...at, loser: 0 },
      { type: 'ko', ...at, loser: 1 },
      { type: 'round_end', winner: 0, reason: 'ko', perfect: true },
      { type: 'round_end', winner: 0, reason: 'time', perfect: false },
      { type: 'round_end', winner: 1, reason: 'ko', perfect: true },
      { type: 'jump', slot: 0 },
      { type: 'jump', slot: 1 },
      { type: 'reflect', ...at, slot: 0 },
      { type: 'armor', ...at, slot: 0 },
      { type: 'heal', ...at, amount: 8, slot: 0 },
      { type: 'heal', ...at, amount: 0, slot: 0 },
      { type: 'heal', ...at, amount: 8, slot: 1 },
      { type: 'projectile_clash', ...at, slots: [0, 1] },
      { type: 'knockdown', x: 0, attacker: 0 },
      { type: 'match_end', winner: 0 },
    ];
    for (const event of events) tallyEvent(run, 'kavis', event);
    expect(run).toEqual({
      kavis: {
        hits: 2,
        damageDealt: 15,
        specials: 1,
        bestCombo: 4,
        signatureFinishes: 1,
        throws: 1,
        blocks: 1,
        parries: 1,
        kosSuffered: 1,
        roundsWon: 2,
        perfectRounds: 1,
        jumps: 1,
        reflects: 1,
        armorHits: 1,
        heals: 1,
        matches: 1,
        wins: 1,
      },
    });
  });

  it('counts a lost match without a win, and arcade clears as a run-end extra', () => {
    const run: RunStats = {};
    tallyEvent(run, 'mariana', { type: 'match_end', winner: 'boss' });
    tallyArcadeClear(run, 'mariana');
    expect(run).toEqual({ mariana: { matches: 1, arcadeClears: 1 } });
  });
});

describe('countsForStats', () => {
  it('counts Arcade and Quick Match, never Practice, the Demo or a CPU player 1', () => {
    expect(countsForStats({ mode: 'arcade' })).toBe(true);
    expect(countsForStats({ mode: 'versus_ai' })).toBe(true);
    expect(countsForStats({ mode: 'practice' })).toBe(false);
    expect(countsForStats({ mode: 'versus_ai', p1Cpu: true, demo: true })).toBe(false);
    expect(countsForStats({ mode: 'versus_ai', p1Cpu: true })).toBe(false);
  });
});
