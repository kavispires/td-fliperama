import { arrayField, type CampaignProgress, isRecord, progressOf } from '@shared/progress';
import { FINAL_STAGE, STAGE_COUNT } from './engine/stages';

/** The twelve stages, ending with Yvolanda. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.save)) return null;
  const cleared = new Set(
    arrayField(state.save.clearedStages).filter(
      (id): id is number => Number.isInteger(id) && (id as number) >= 0 && (id as number) <= FINAL_STAGE,
    ),
  );
  return progressOf(cleared.size, STAGE_COUNT, cleared.has(FINAL_STAGE));
}
