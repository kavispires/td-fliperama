import { describe, expect, it } from 'vitest';
import { monsterFrame } from './sheets';

describe('monsterFrame', () => {
  it('plays the attack as wind-up, strike and recovery', () => {
    expect(monsterFrame({ state: 'telegraph', id: 1 }, 0)).toBe('attack1');
    expect(monsterFrame({ state: 'attack', id: 1 }, 0)).toBe('attack2');
    expect(monsterFrame({ state: 'recover', id: 1 }, 0)).toBe('attack3');
  });

  it('alternates the two move frames otherwise', () => {
    const frames = [0, 1 / 6, 2 / 6].map((clock) => monsterFrame({ state: 'move', id: 0 }, clock));
    expect(frames).toEqual(['move1', 'move2', 'move1']);
  });
});
