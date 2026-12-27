import { type CampaignProgress, isRecord, progressOf } from '@shared/progress';
import { STAGE_COUNT } from './engine/campaign';

/** The Campaign's stages, cleared in a row up to the boss. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.campaign)) return null;
  const cleared = typeof state.campaign.cleared === 'number' ? state.campaign.cleared : 0;
  return progressOf(cleared, STAGE_COUNT, cleared >= STAGE_COUNT);
}
