import { describe, expect, it } from 'vitest';
import { creditedJosista, type JosistaStats, tallyCup, tallyEvent, tallyStart } from './stats';
import type { GameEvent, MatchResult } from './types';

const judged = (
  judgment: 'perfect' | 'good' | 'miss',
  action: 'pass' | 'feint_back' | 'thaw',
  emphasis = false,
) =>
  ({
    type: 'judged',
    eventId: 0,
    beat: 0,
    action,
    judgment,
    emphasis,
    points: judgment === 'miss' ? 0 : 100,
  }) as const;

const result = (over: Partial<MatchResult>): MatchResult => ({
  mode: 'league',
  stageId: 1,
  grade: 'ok',
  goldRibbon: false,
  cleared: false,
  accuracy: 0,
  perfects: 0,
  goods: 0,
  misses: 0,
  score: 0,
  bestStreak: 0,
  bestBpm: 0,
  cheated: false,
  targetColours: [],
  colours: [],
  forgiven: 0,
  ...over,
});

describe('tallyEvent', () => {
  it('maps judgments, move hits, colours, rolls and match ends to the Captain', () => {
    const run: JosistaStats = {};
    tallyStart(run, 'kavis');
    const events: GameEvent[] = [
      judged('perfect', 'pass'),
      judged('good', 'feint_back', true),
      judged('miss', 'thaw', true),
      {
        type: 'colour_collected',
        beat: 0,
        colour: 'red',
        collected: 1,
        complete: false,
        excusedEventId: null,
      },
      { type: 'colour_lost', beat: 0, colour: 'blue' },
      { type: 'collect_fumble', beat: 0, absorbed: false, remaining: 0 },
      { type: 'collect_fumble', beat: 0, absorbed: true, remaining: 0 },
      { type: 'd20', roll: 12, saved: true, hype: false },
      { type: 'fumble', beat: 0, recoverBeat: 1 },
      { type: 'match_end', result: result({ cleared: true, bestStreak: 9 }) },
      { type: 'match_end', result: result({ mode: 'endless', stageId: null, bestStreak: 14, bestBpm: 150 }) },
    ];
    for (const event of events) tallyEvent(run, 'kavis', event);
    tallyCup(run, 'kavis');
    expect(run).toEqual({
      kavis: {
        matches: 1,
        perfects: 1,
        goods: 1,
        misses: 1,
        points: 200,
        passHits: 1,
        feintHits: 1,
        emphasisHits: 1,
        coloursCollected: 1,
        coloursLost: 1,
        collectFumbles: 1,
        d20Rolls: 1,
        stagesCleared: 1,
        bestStreak: 14,
        endlessBestStreak: 14,
        endlessBestBpm: 150,
        cups: 1,
      },
    });
  });

  it('credits the Captain in the South seat, never the Rookie', () => {
    expect(creditedJosista(['maris', 'bia', 'rookie', 'rookie'])).toBe('maris');
    expect(creditedJosista(['rookie', 'rookie', 'rookie', 'rookie'])).toBeNull();
  });
});
