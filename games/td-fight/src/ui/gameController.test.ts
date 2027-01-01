import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../engine/constants';
import { ALL_FIGHTER_IDS, FIGHTERS } from '../engine/fighters';
import { GameController } from './gameController';

const setup = {
  mode: 'versus_ai' as const,
  p1: 'marcelo' as const,
  p2: 'mariana' as const,
  stageId: 'backyard' as const,
  seed: 7,
};

function play(controller: GameController, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) controller.advance(FIXED_DT);
}

describe('CPU vs CPU demo', () => {
  it('lets the CPU fight as player 1 and ignores the keyboard', () => {
    const demo = new GameController({ setup, difficulty: 0.9, cpuP1: true });
    demo.keyDown('KeyA', false);
    play(demo, 20);
    expect(demo.history).toEqual([]);
    expect(demo.state.p2?.hp).toBeLessThan(demo.state.p2?.maxHp ?? 0);
  });

  it('keeps player 1 under keyboard control in a normal Quick Match', () => {
    const human = new GameController({ setup, difficulty: 0.9 });
    human.keyDown('KeyA', false);
    play(human, 1);
    expect(human.history.length).toBeGreaterThan(0);
  });
});

describe('Stats', () => {
  const human = { setup, difficulty: 0.9 };

  it("tallies a Quick Match for player 1's fighter as events drain", () => {
    const controller = new GameController(human);
    for (let i = 0; i < 60 * 600 && controller.state.phase !== 'match_end'; i++) {
      controller.advance(FIXED_DT);
      controller.drainEvents();
    }
    expect(controller.runStats).toMatchObject({ marcelo: { matches: 1 } });
    expect(Object.keys(controller.runStats ?? {})).toEqual(['marcelo']);
  });

  it('never counts the Demo, a CPU player 1 or Practice', () => {
    const demo = new GameController({ ...human, cpuP1: true, demo: true });
    const watch = new GameController({ ...human, cpuP1: true });
    const practice = new GameController({ ...human, setup: { ...setup, mode: 'practice' } });
    for (const controller of [demo, watch, practice]) {
      play(controller, 20);
      controller.drainEvents();
      expect(controller.runStats).toBeNull();
    }
  });
});

describe('Practice special buttons', () => {
  it.each(ALL_FIGHTER_IDS)("perform every one of %s's specials", (id) => {
    for (const { moveId, motion, button } of FIGHTERS[id].specials) {
      const controller = new GameController({
        setup: { ...setup, mode: 'practice', p1: id, p2: id === 'marcelo' ? 'mariana' : 'marcelo' },
        difficulty: 0.5,
        dummy: 'stand',
      });
      while (controller.state.phase !== 'fighting') controller.advance(FIXED_DT);
      controller.drainEvents();
      controller.performSpecial(moveId, motion, button);
      play(controller, 0.5);
      const specials = controller.drainEvents().filter((e) => e.type === 'special' && e.slot === 0);
      expect(specials.map((e) => e.type === 'special' && e.moveId)).toContain(moveId);
    }
  });
});
