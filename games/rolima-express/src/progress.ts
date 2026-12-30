import { type CampaignProgress, isRecord, progressOf } from '@shared/progress';

/** The 21 ride ids (kept in step with `LEVEL_IDS` by a test, so the hub doesn't bundle the track builder). */
export const PROGRESS_RIDE_IDS = [
  'timber_drop',
  'twin_rails',
  'gate_crasher',
  'canopy_bounce',
  'blast_off_vines',
  'jungle_derby',
  'blackout_express',
  'clocktower_swing',
  'ghost_train',
  'crumble_bridge',
  'dynamite_run',
  'rush_hour',
  'glacier_glide',
  'avalanche_drop',
  'frostbite_derby',
  'sky_hangar',
  'eruption_line',
  'piston_works',
  'flaviane_express',
  'disco_flip',
  'boss_bombardment',
] as const;

/** Rides cleared (finish arch crossed; Top 3 in races) out of 21; complete once all are cleared. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.rides)) return null;
  const rides = state.rides;
  const cleared = PROGRESS_RIDE_IDS.filter((id) => {
    const record = rides[id];
    return isRecord(record) && record.cleared === true;
  }).length;
  return progressOf(cleared, PROGRESS_RIDE_IDS.length, cleared === PROGRESS_RIDE_IDS.length);
}
