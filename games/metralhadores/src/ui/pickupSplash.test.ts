import { describe, expect, it } from 'vitest';
import { makeGame } from '../engine/testHelpers';
import { metralhadoresText } from '../i18n/text';
import { splashFor } from './pickupSplash';

const text = metralhadoresText.en.pickups;
const perks = metralhadoresText.en.perks;

describe('pickup splash', () => {
  it('names the last item grabbed and what it did, away from the friend', () => {
    const s = makeGame();
    s.cameraX = 100;
    s.player.x = 150;
    expect(
      splashFor(
        [
          { type: 'pickup', kind: 'health', full: false },
          { type: 'pickup', kind: 'overcharge', full: false },
        ],
        s,
        text,
        perks,
      ),
    ).toEqual({
      kind: 'overcharge',
      text: 'Brigadeiro · Rampage! Invincible, double shots for 5 s',
      side: 'right',
    });
    s.player.x = 500;
    expect(splashFor([{ type: 'pickup', kind: 'bomb', full: true }], s, text, perks)).toEqual({
      kind: 'bomb',
      text: 'Bomb · +500 points',
      side: 'left',
    });
    s.player.characterId = 'didigo';
    s.player.tonic = 1;
    expect(splashFor([{ type: 'pickup', kind: 'tonic', full: false }], s, text, perks)?.text).toBe(
      'Biotônico · +1 ♥ · +1 pellet · +25 range · clear the stage to keep it',
    );
    expect(splashFor([{ type: 'stage_clear' } as never], s, text, perks)).toBeNull();
  });
});
