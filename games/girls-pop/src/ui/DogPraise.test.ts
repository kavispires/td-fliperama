import { NOVA } from '@shared/dogs';
import { describe, expect, it } from 'vitest';
import { PRAISE_DOG, praiseDog } from './DogPraise';

describe('praiseDog', () => {
  it('is always Lola in the classic roster', () => {
    expect([0, 0.3, 0.99].map((roll) => praiseDog('classic', () => roll))).toEqual([
      PRAISE_DOG,
      PRAISE_DOG,
      PRAISE_DOG,
    ]);
  });

  it('picks Lola or Nova in the Extended Roster', () => {
    expect(praiseDog('extended', () => 0.1)).toBe(NOVA);
    expect(praiseDog('extended', () => 0.9)).toBe(PRAISE_DOG);
  });
});
