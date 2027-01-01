import { useTranslation } from '@shared/i18n';
import { TitleBackdrop } from '@shared/ui/kit';
import { StatsScreen as SharedStatsScreen, type StatColumn, type StatGroup } from '@shared/ui/Stats';
import { isRacerUnlocked, type Progress } from '../engine/progression';
import { ALL_RACER_IDS, BOSS_ID, inRoster, RACERS } from '../engine/racers';
import { KART_STAT_BESTS, type KartStatBook, type KartStatKey } from '../engine/stats';
import type { RacerId } from '../engine/types';
import { tdKartText } from '../i18n/text';
import { POSTER_URL } from './Menus';
import { SheetCell } from './SheetCell';

type GroupId = 'racing' | 'driving' | 'items' | 'records';

const GROUPS: Record<GroupId, readonly KartStatKey[]> = {
  racing: ['races', 'wins', 'podiums', 'laps', 'bestLapMs', 'bestRank', 'wrongWays'],
  driving: ['hops', 'driftSparks', 'miniTurbos', 'jumps', 'rescues', 'wallHits'],
  items: ['itemBoxes', 'itemsUsed', 'hitsTaken', 'spins', 'coins', 'coinsLost'],
  records: ['rainbowWins'],
};

/**
 * The Stats screen's rows: every open racer of the active roster (the boss only once unlocked), plus how many
 * are still locked.
 */
export function statsRoster(progress: Progress): { racers: RacerId[]; locked: number } {
  const roster = ALL_RACER_IDS.filter(
    (id) => inRoster(id, progress.rosterMode) && (id !== BOSS_ID || isRacerUnlocked(progress, id)),
  );
  const racers = roster.filter((id) => isRacerUnlocked(progress, id));
  return { racers, locked: roster.length - racers.length };
}

/** Lifetime numbers per racer on the shared Stats screen (the human kart's races only, never the demo). */
export function StatsScreen({
  save,
  onBack,
}: {
  save: { progress: Progress; stats: KartStatBook };
  onBack: () => void;
}) {
  const t = useTranslation(tdKartText).stats;
  const { racers, locked } = statsRoster(save.progress);
  const groups: StatGroup<KartStatKey>[] = (Object.keys(GROUPS) as GroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: GROUPS[id].map(
      (key): StatColumn<KartStatKey> => ({
        key,
        label: t.labels[key],
        format: key === 'bestLapMs' ? 'ms' : 'count',
        best: KART_STAT_BESTS[key],
      }),
    ),
  }));
  const rows = racers.map((id) => ({
    id,
    name: RACERS[id].name,
    portrait: (
      <span className="block size-8 overflow-hidden rounded-md bg-black/30">
        <SheetCell sheet={{ kind: 'racer', id }} frame="portrait_happy" className="size-full" />
      </span>
    ),
    values: save.stats[id] ?? {},
  }));
  return (
    <SharedStatsScreen
      groups={groups}
      rows={rows}
      locked={locked}
      intro={t.intro}
      empty={t.empty}
      nameHeading={t.racer}
      stillToFind={t.stillToFind}
      backdrop={
        <>
          <TitleBackdrop src={POSTER_URL} />
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-ink/70" />
        </>
      }
      onBack={onBack}
    />
  );
}
