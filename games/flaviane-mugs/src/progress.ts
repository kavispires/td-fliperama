import { arrayField, type CampaignProgress, isRecord, progressOf } from '@shared/progress';

const STOPS = 12;

/** The 12 campaign stops; complete once the last stop (Mars) has been cleared in any mode. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state)) return null;
  const cleared = new Set(
    arrayField(state.clearedCities).filter(
      (index): index is number =>
        Number.isInteger(index) && (index as number) >= 0 && (index as number) < STOPS,
    ),
  );
  return progressOf(cleared.size, STOPS, cleared.has(STOPS - 1));
}
