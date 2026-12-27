import { type CampaignProgress, isRecord, progressOf } from '@shared/progress';
import { campaignSteps, sanitizeSave } from './engine/overworld';

/** The overworld: eight friend fights (a branch pair counts once), then the Chaos Castle. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.save)) return null;
  const save = sanitizeSave(state.save);
  const { done, total } = campaignSteps(save);
  return progressOf(done, total, save.bossDefeated);
}
