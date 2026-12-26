import { LOOP_BEATS } from '@shared/music/score';
import { describe, expect, it } from 'vitest';
import { metalScore } from './metal';

describe('metalScore', () => {
  const notes = metalScore();

  it('stays inside one seamless loop', () => {
    for (const n of notes) expect(n.beat + n.duration).toBeLessThanOrEqual(LOOP_BEATS);
  });

  it('keeps the rhythm guitar and drums going every bar', () => {
    for (let bar = 0; bar < LOOP_BEATS / 4; bar++) {
      const inBar = notes.filter((n) => Math.floor(n.beat / 4) === bar);
      expect(inBar.some((n) => n.voice === 'harmony')).toBe(true);
      expect(inBar.some((n) => n.voice === 'drums')).toBe(true);
    }
  });
});
