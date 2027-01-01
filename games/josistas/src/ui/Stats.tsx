import { useTranslation } from '@shared/i18n';
import type { RosterMode } from '@shared/rosterMode';
import { StatsScreen as SharedStatsScreen, type StatColumn, type StatGroup } from '@shared/ui/Stats';
import { BOSS_ID, JOSISTAS, playableIds } from '../engine/josistas';
import type { Roster } from '../engine/roster';
import { STAT_BESTS, type StatKey } from '../engine/stats';
import type { JosistaId } from '../engine/types';
import { josistasText } from '../i18n/text';
import type { SaveData } from '../state/useSaveStore';
import { Portrait } from './Portrait';

type GroupId = 'rhythm' | 'moves' | 'colours' | 'progress';

const GROUPS: Record<GroupId, readonly StatKey[]> = {
  rhythm: ['perfects', 'goods', 'misses', 'bestStreak', 'points'],
  moves: [
    'passHits',
    'liftHits',
    'dropHits',
    'holdHits',
    'feintHits',
    'sipHits',
    'acrossHits',
    'freezeHits',
    'slamHits',
    'emphasisHits',
  ],
  colours: ['coloursCollected', 'coloursLost', 'collectFumbles'],
  progress: ['matches', 'stagesCleared', 'cups', 'endlessBestBpm', 'endlessBestStreak', 'd20Rolls'],
};

/**
 * The Stats screen's rows: every recruited Josista of the current roster in roster order, the boss only once
 * recruited (so his row never gives him away), and how many of the roster are still to recruit.
 */
export function statsRoster(roster: Roster, mode: RosterMode): { ids: JosistaId[]; locked: number } {
  const ids = playableIds(mode).filter((id) => roster.unlockedIds.includes(id));
  const locked = playableIds(mode).length - ids.length;
  if (roster.unlockedIds.includes(BOSS_ID)) ids.push(BOSS_ID);
  return { ids, locked };
}

/** Lifetime numbers per Josista on the shared Stats screen, credited to the Captain of each match. */
export function StatsScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const t = useTranslation(josistasText).stats;
  const { ids, locked } = statsRoster(save.roster, save.rosterMode);
  const groups: StatGroup<StatKey>[] = (Object.keys(GROUPS) as GroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: GROUPS[id].map(
      (key): StatColumn<StatKey> => ({ key, label: t.labels[key], best: STAT_BESTS[key] }),
    ),
  }));
  const rows = ids.map((id) => ({
    id,
    name: JOSISTAS[id].name,
    portrait: <Portrait id={id} size={32} />,
    values: save.stats[id] ?? {},
  }));
  return (
    <SharedStatsScreen
      groups={groups}
      rows={rows}
      locked={locked}
      intro={t.intro}
      empty={t.empty}
      nameHeading={t.nameHeading}
      stillToFind={t.stillToFind}
      onBack={onBack}
    />
  );
}
