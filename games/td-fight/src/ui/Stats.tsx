import { useTranslation } from '@shared/i18n';
import { TitleBackdrop } from '@shared/ui/kit';
import { StatsScreen as SharedStatsScreen, type StatGroup } from '@shared/ui/Stats';
import { FIGHTERS } from '../engine/fighters';
import type { RunStats } from '../engine/stats';
import { STAT_BESTS, STAT_GROUPS, type StatGroupId, type StatKey } from '../engine/stats';
import type { FighterId } from '../engine/types';
import { tdFightText } from '../i18n/text';
import { Portrait } from './Portrait';

/**
 * Lifetime numbers per fighter on the shared Stats screen: one row per fighter you can play (in roster order),
 * a Totals row and how many are still to recruit.
 */
export function StatsScreen({
  stats,
  fighters,
  locked,
  onBack,
}: {
  stats: RunStats;
  fighters: readonly FighterId[];
  locked: number;
  onBack: () => void;
}) {
  const t = useTranslation(tdFightText).stats;
  const groups: StatGroup<StatKey>[] = (Object.keys(STAT_GROUPS) as StatGroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: STAT_GROUPS[id].map((key) => ({ key, label: t.labels[key], best: STAT_BESTS[key] })),
  }));
  const rows = fighters.map((id) => ({
    id,
    name: FIGHTERS[id].name,
    portrait: <Portrait id={id} size={32} />,
    values: stats[id] ?? {},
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
      backdrop={<TitleBackdrop src={`${import.meta.env.BASE_URL}td-fight/poster.jpg`} />}
      onBack={onBack}
    />
  );
}
