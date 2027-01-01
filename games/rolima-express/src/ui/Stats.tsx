import { useTranslation } from '@shared/i18n';
import { StatsScreen as SharedStatsScreen, type StatColumn, type StatGroup } from '@shared/ui/Stats';
import { friendIds, RIDERS } from '../engine/characters';
import { MAX_STATS, type StatKey } from '../engine/stats';
import { TEXT } from '../i18n/text';
import type { SaveData } from '../state/useSaveStore';
import { HEADING, SceneBackdrop } from './Menus';
import { statsRoster } from './pairRoster';
import { RiderPortrait } from './RiderPortrait';

type GroupId = 'collecting' | 'action' | 'mishaps' | 'progress' | 'seat';

const GROUPS: Record<GroupId, readonly StatKey[]> = {
  collecting: ['coins', 'letters', 'goldenMugs', 'powerBarrels', 'boxes'],
  action: ['jumps', 'enemyStomps', 'crateStomps', 'rivalStomps', 'bestChain', 'barrelsSmashed'],
  mishaps: ['pitFalls', 'crashes', 'caught', 'hits', 'bailOuts'],
  progress: ['played', 'cleared', 'derbyWins', 'endlessBestM'],
  seat: ['driverM', 'copilotM'],
};
const DISTANCES: ReadonlySet<StatKey> = new Set(['endlessBestM', 'driverM', 'copilotM']);

/**
 * Lifetime numbers per friend on the shared Stats screen: one row per open friend (the secret rider only once
 * unlocked), a Totals row (bests show the best of the crew) and the friends still to find.
 */
export function StatsScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const t = useTranslation(TEXT).stats;
  const { riders, locked } = statsRoster(save, friendIds(save.rosterMode));
  const groups: StatGroup<StatKey>[] = (Object.keys(GROUPS) as GroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: GROUPS[id].map(
      (key): StatColumn<StatKey> => ({
        key,
        label: t.labels[key],
        format: DISTANCES.has(key) ? 'distance' : 'count',
        best: MAX_STATS.has(key) ? 'max' : undefined,
      }),
    ),
  }));
  const rows = riders.map((id) => ({
    id,
    name: RIDERS[id].name,
    portrait: <RiderPortrait id={id} size={32} />,
    values: save.stats[id] ?? {},
  }));
  return (
    <SharedStatsScreen
      groups={groups}
      rows={rows}
      locked={locked}
      intro={t.intro}
      empty={t.empty}
      stillToFind={t.stillToFind}
      backdrop={<SceneBackdrop theme="midway" />}
      headingClassName={HEADING}
      onBack={onBack}
    />
  );
}
