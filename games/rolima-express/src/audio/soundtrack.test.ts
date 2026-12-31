import { DRUM, LOOP_BEATS } from '@shared/music/score';
import { describe, expect, it } from 'vitest';
import { BEAT_SEC, BEATS_PER_BAR } from '../engine/constants';
import { createGame } from '../engine/simulation';
import { scoreFor, THEMES, trackFor } from './soundtrack';

describe('disco track', () => {
  it('plays at the beat-flip tempo, with a swap accent on every bar and a riser on every warning beat', () => {
    expect(60 / THEMES.disco.bpm).toBe(BEAT_SEC);
    const notes = scoreFor('disco');
    for (let bar = 0; bar < LOOP_BEATS / BEATS_PER_BAR; bar++) {
      const start = bar * BEATS_PER_BAR;
      expect(notes.some((n) => n.beat === start && n.voice === 'drums' && n.pitch === DRUM.crash)).toBe(true);
      expect(
        notes.filter((n) => n.voice === 'arp' && n.beat >= start + 3 && n.beat < start + 4),
      ).toHaveLength(4);
    }
  });

  it('is the song for Disco Flip only', () => {
    expect(trackFor(createGame({ mode: 'ride', levelId: 'disco_flip', pair: ['bia', 'kavis'] }))).toBe(
      'disco',
    );
    expect(trackFor(createGame({ mode: 'ride', levelId: 'boss_bombardment', pair: ['bia', 'kavis'] }))).toBe(
      'neon_park',
    );
  });
});
