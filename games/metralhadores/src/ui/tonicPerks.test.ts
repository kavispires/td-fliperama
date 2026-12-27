import { describe, expect, it } from 'vitest';
import { tonicTotal } from '../engine/weapons';
import { metralhadoresText } from '../i18n/text';
import { perkText } from './tonicPerks';

describe('perkText', () => {
  it("sums a friend's collected Biotônico bottles into one line", () => {
    const perks = metralhadoresText.pt.perks;
    expect(perkText(tonicTotal('didigo', 1), perks, 1)).toBe('+1 ♥ · +1 bala · +25 alcance');
    expect(perkText(tonicTotal('didigo', 2), perks, 2)).toBe(
      '+2 ♥ · +1 bala · +20% velocidade · +25 alcance · +10% corrida',
    );
    expect(perkText(tonicTotal('didigo', 3), perks, 3)).toBe(
      '+3 ♥ · +2 balas · +10% dano · +20% velocidade · +25 alcance · +10% corrida',
    );
  });
});
