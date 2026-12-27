import { arrayField, type CampaignProgress, isRecord, progressOf } from '@shared/progress';
import { BOSS_STAGE, STAGE_COUNT } from './engine/stages';

/** The League's stages, ending with the Grand Final; the cups are side content. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.roster)) return null;
  const cleared = new Set(
    arrayField(state.roster.clearedStages).filter(
      (id): id is number => Number.isInteger(id) && (id as number) >= 1 && (id as number) <= STAGE_COUNT,
    ),
  );
  return progressOf(cleared.size, STAGE_COUNT, cleared.has(BOSS_STAGE));
}
