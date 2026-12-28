// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MAX_HP } from '../engine/constants';
import type { HudSnapshot } from '../engine/types';
import { BossIntroCard, HudOverlay } from './Hud';

afterEach(cleanup);

const hud = (hp: number, maxHp: number): HudSnapshot => ({
  phase: 'playing',
  hp,
  maxHp,
  bombs: 0,
  score: 0,
  combo: 0,
  stageIndex: 0,
  elapsedSec: 0,
  locked: false,
  showGoArrow: false,
  overchargeSec: 0,
  characterId: 'kavis',
  progress: 0,
  dashReadyRatio: 1,
  bossId: null,
  bossHpRatio: 0,
  bossPhase: 0,
  horde: null,
});

describe('HUD hearts', () => {
  it('fills each heart by quarters and reads the fraction aloud', () => {
    render(<HudOverlay hud={hud(6, MAX_HP)} />);
    const hearts = screen.getByRole('img', { name: 'Health: 1½ of 3 hearts' });
    const fills = [...hearts.querySelectorAll('[data-quarters]')].map((el) =>
      el.getAttribute('data-quarters'),
    );
    expect(fills).toEqual(['4', '2', '0']);
    // Half a heart: the bottom-left and top-left quadrants, as one wedge out of the centre.
    const half = hearts.querySelector<HTMLElement>('[data-quarters="2"] [style]');
    expect(half?.style.clipPath).toBe('polygon(50% 50%, 50% 100%, 0% 100%, 0% 50%, 0% 50%, 0% 0%, 50% 0%)');
  });
});

describe('boss introduction card', () => {
  it("shows the boss's name, what it is and how it fights only while the action holds", () => {
    const intro = { ...hud(12, 12), phase: 'boss_intro' as const, bossId: 'boi_boteco' as const };
    const { rerender } = render(<BossIntroCard hud={intro} />);
    expect(screen.getByRole('heading', { name: 'Pub-Bull' })).toBeTruthy();
    expect(screen.getByText('Bar counter + Nelore bull')).toBeTruthy();
    expect(screen.getByText(/Stampedes across the lane/)).toBeTruthy();
    rerender(<BossIntroCard hud={{ ...intro, phase: 'playing' }} />);
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
