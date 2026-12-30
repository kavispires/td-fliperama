import { type CampaignProgress, isRecord, progressOf } from '@shared/progress';

/** The 12 ride ids (kept in step with `LEVEL_IDS` by a test, so the hub doesn't bundle the track builder). */
export const PROGRESS_RIDE_IDS = [
  'timber_drop',
  'gate_crasher',
  'trestle_derby',
  'sky_hangar',
  'ghost_train',
  'neon_tunnel',
  'alpine_rush',
  'canyon_split',
  'volcano_plunge',
  'flaviane_express',
  'phantom_grand_prix',
  'starlight_colossus',
] as const;

/** Rides cleared (finish arch crossed; Top 3 in races) out of 12; complete once all are cleared. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.rides)) return null;
  const rides = state.rides;
  const cleared = PROGRESS_RIDE_IDS.filter((id) => {
    const record = rides[id];
    return isRecord(record) && record.cleared === true;
  }).length;
  return progressOf(cleared, PROGRESS_RIDE_IDS.length, cleared === PROGRESS_RIDE_IDS.length);
}
