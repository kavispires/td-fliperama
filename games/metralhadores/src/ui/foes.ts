import { BOSS_NAMES } from '../engine/bosses';
import { ENEMY_NAMES } from '../engine/enemies';
import type { Foe } from '../engine/progress';
import type { BossId, EnemyKind } from '../engine/types';
import type { CellArt } from './SheetCell';

const isBoss = (foe: Foe): foe is BossId => foe in BOSS_NAMES;

/** A mutant's or boss's trophy portrait. */
export const foeArt = (foe: Foe): CellArt =>
  isBoss(foe) ? { kind: 'boss', id: foe } : { kind: 'mutant', id: foe as EnemyKind };

export const foeName = (foe: Foe): string => (isBoss(foe) ? BOSS_NAMES[foe] : ENEMY_NAMES[foe]);
