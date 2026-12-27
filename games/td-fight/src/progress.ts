import { arrayField, type CampaignProgress, isRecord, progressOf } from '@shared/progress';
import { savedRosterMode } from '@shared/rosterMode';
import { rosterFighterIds } from './engine/fighters';

/** The arcade ladder: every friend recruited (8, or 11 in the Extended Roster), then the boss. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state)) return null;
  const others = rosterFighterIds(savedRosterMode(state.rosterMode)).filter((id) => id !== state.playerId);
  const unlocked = arrayField(state.unlockedIds);
  const recruited = others.filter((id) => unlocked.includes(id)).length;
  const bossDefeated = state.bossDefeated === true;
  return progressOf(recruited + (bossDefeated ? 1 : 0), others.length + 1, bossDefeated);
}
