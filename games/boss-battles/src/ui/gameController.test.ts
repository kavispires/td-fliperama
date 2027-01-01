import { describe, expect, it } from 'vitest';
import type { BattleConfig } from '../engine/types';
import { GameController } from './gameController';

const config: BattleConfig = { heroId: 'kavis', bossId: 'didigo', slot: 1, seed: 8 };

function play(controller: GameController, seconds: number): void {
  for (let t = 0; t < seconds && !controller.over; t += 0.05) {
    controller.advance(0.05);
    controller.drainEvents();
  }
}

describe('fight stats', () => {
  it('credits the player hero once per take', () => {
    const controller = new GameController(config);
    play(controller, 5);
    controller.cheatWin();
    play(controller, 30);
    expect(controller.over).toBe(true);
    const run = controller.takeStats();
    expect(run?.kavis).toMatchObject({ battles: 1, bossDefeats: 1 });
    expect(run?.didigo).toBeUndefined();
    expect(controller.takeStats()).toEqual({});
  });

  it('the Demo counts nothing', () => {
    const controller = new GameController(config, { demo: true });
    play(controller, 60);
    expect(controller.state.phase).toBe('won');
    expect(controller.takeStats()).toBeNull();
  });
});
