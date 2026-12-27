import { type CampaignProgress, isRecord, progressOf } from '@shared/progress';

/** `CUP_IDS` from `engine/tracks.ts`, repeated so the hub doesn't load every course (a test keeps them equal). */
export const PROGRESS_CUP_IDS = ['cup_1', 'cup_2', 'cup_3', 'cup_4', 'rainbow'] as const;

/** The four friend cups and the Rainbow Cup: a cup counts once it has a trophy in any class. */
export function campaignProgress(state: unknown): CampaignProgress | null {
  if (!isRecord(state) || !isRecord(state.progress)) return null;
  const trophies = isRecord(state.progress.cupTrophies) ? Object.keys(state.progress.cupTrophies) : [];
  const cups = PROGRESS_CUP_IDS.filter((cup) => trophies.some((key) => key.startsWith(`${cup}_`))).length;
  return progressOf(cups, PROGRESS_CUP_IDS.length, state.progress.bossDefeated === true);
}
