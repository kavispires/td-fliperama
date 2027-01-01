import { useTranslation } from '@shared/i18n';
import { useRosterMode } from '@shared/rosterMode';
import { rosterOrder } from '@shared/rosterOrder';
import { TitleBackdrop } from '@shared/ui/kit';
import { StatsScreen as SharedStatsScreen, type StatColumn, type StatGroup } from '@shared/ui/Stats';
import { activeLook, availableGirls } from '../engine/girls';
import { STAT_BESTS, STAT_GROUPS, type StatGroupId, type StatKey } from '../engine/stats';
import { biaPopText } from '../i18n/text';
import type { SaveData } from '../state/useSaveStore';
import { LookPortrait, POSTER_URL } from './Menus';

/**
 * Lifetime numbers per girl on the shared Stats screen: one row per girl open in this roster mode (Alessia and
 * Liana with the Extended Roster; their numbers are kept either way) and a Totals row.
 */
export function StatsScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const text = useTranslation(biaPopText);
  const t = text.stats;
  const mode = useRosterMode();
  const groups: StatGroup<StatKey>[] = (Object.keys(STAT_GROUPS) as StatGroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: STAT_GROUPS[id].map(
      (key): StatColumn<StatKey> => ({ key, label: t.labels[key], best: STAT_BESTS[key] }),
    ),
  }));
  const rows = rosterOrder(availableGirls(mode), (girl) => text.title.girls[girl]).map((girl) => ({
    id: girl,
    name: text.title.girls[girl],
    portrait: <LookPortrait look={activeLook({ ...save, girl }, 'extended')} />,
    values: save.stats[girl] ?? {},
  }));
  // `isolate` keeps the fixed poster backdrop above the page background and below the table.
  return (
    <div className="isolate">
      <SharedStatsScreen
        groups={groups}
        rows={rows}
        intro={t.intro}
        empty={t.empty}
        nameHeading={t.player}
        backdrop={<TitleBackdrop src={POSTER_URL} />}
        onBack={onBack}
      />
    </div>
  );
}
