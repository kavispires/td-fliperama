import { arrayField, type CampaignProgress, isRecord, progressOf } from '@shared/progress';
import { STAGES_PER_TOUR, TOUR_IDS } from './engine/stages';
import type { TourId } from './engine/types';

/** The three Tours of ten stages; a beaten Tour counts all ten. Older saves only kept the Classic Tour. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state)) return null;
  const completed = new Set(arrayField(state.completedTours));
  if (!('completedTours' in state) && typeof state.toursCompleted === 'number' && state.toursCompleted > 0)
    completed.add('classic');
  const furthest = isRecord(state.furthestStageByTour) ? state.furthestStageByTour : {};
  const reached = (tour: TourId): number => {
    const value =
      tour === 'classic' && !('furthestStageByTour' in state) ? state.furthestStage : furthest[tour];
    return typeof value === 'number' ? Math.min(Math.max(0, Math.floor(value)), STAGES_PER_TOUR - 1) : 0;
  };
  const done = TOUR_IDS.reduce(
    (sum, tour) => sum + (completed.has(tour) ? STAGES_PER_TOUR : reached(tour)),
    0,
  );
  const complete = TOUR_IDS.every((tour) => completed.has(tour));
  return progressOf(done, TOUR_IDS.length * STAGES_PER_TOUR, complete);
}
