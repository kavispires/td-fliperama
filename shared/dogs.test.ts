import { describe, expect, it } from 'vitest';
import { DOGS, NOVA, rosterDogs } from './dogs';

describe('rosterDogs', () => {
  it('keeps the classic four and adds Nova last in the Extended Roster', () => {
    expect(rosterDogs('classic')).toEqual(DOGS);
    expect(rosterDogs('extended')).toEqual([...DOGS, NOVA]);
  });
});
