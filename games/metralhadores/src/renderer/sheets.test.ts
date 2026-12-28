import { describe, expect, it } from 'vitest';
import { CELL, cellOrigin, enemyCell, monsterFrame, sheetSize } from './sheets';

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

describe('tall sheets', () => {
  it('keep the 4×2 grid with 2- or 3-square cells', () => {
    expect(sheetSize('enemy')).toEqual({ width: 512, height: 256 });
    expect(sheetSize('enemy', 2)).toEqual({ width: 512, height: 512 });
    expect(sheetSize('enemy', 3)).toEqual({ width: 512, height: 768 });
    expect(cellOrigin('enemy', 5, 2)).toEqual({ x: CELL, y: 2 * CELL });
    expect(cellOrigin('enemy', 6, 3)).toEqual({ x: 2 * CELL, y: 3 * CELL });
  });

  it('size a tall cell by its width, not its height', () => {
    expect(enemyCell(20, 60, false, 3)).toBe(enemyCell(20, 20, false));
  });
});
