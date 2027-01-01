import { useTranslation } from '@shared/i18n';
import { StatsScreen as SharedStatsScreen, type StatColumn, type StatGroup } from '@shared/ui/Stats';
import { CHARACTERS, characterIds } from '../engine/characters';
import { playableIds } from '../engine/overworld';
import { STAT_BESTS, STAT_GROUPS, type StatGroupId, type StatKey } from '../engine/stats';
import type { CharacterId, SaveData } from '../engine/types';
import { bossBattlesText } from '../i18n/text';
import { heroOrder } from './ChooseHero';
import { SheetCell } from './SheetCell';

/** The heroes with a Stats row (the ones the player can pick; Kafladidristemarmaris only once beaten) and the rest. */
export function statsRoster(save: SaveData): { heroes: CharacterId[]; locked: number } {
  const heroes = heroOrder(playableIds(save));
  return { heroes, locked: Math.max(0, characterIds(save.rosterMode).length - heroes.length) };
}

/** Lifetime numbers per hero on the shared Stats screen. */
export function StatsScreen({
  save,
  stats,
  onBack,
}: {
  save: SaveData;
  stats: Partial<Record<CharacterId, Partial<Record<StatKey, number>>>>;
  onBack: () => void;
}) {
  const t = useTranslation(bossBattlesText).stats;
  const { heroes, locked } = statsRoster(save);
  const groups: StatGroup<StatKey>[] = (Object.keys(STAT_GROUPS) as StatGroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: STAT_GROUPS[id].map(
      (key): StatColumn<StatKey> => ({
        key,
        label: t.labels[key],
        format: key === 'fastestWinMs' ? 'ms' : 'count',
        best: STAT_BESTS[key],
      }),
    ),
  }));
  const rows = heroes.map((id) => ({
    id,
    name: CHARACTERS[id].name,
    portrait: (
      <span
        className="block size-8 shrink-0 overflow-hidden rounded-md"
        style={{
          background: `linear-gradient(160deg, ${CHARACTERS[id].color}33, ${CHARACTERS[id].color}88)`,
        }}
      >
        <SheetCell sheet={{ kind: 'hero', id }} frame="idle_1" className="size-full" />
      </span>
    ),
    values: stats[id] ?? {},
  }));
  return (
    <SharedStatsScreen
      groups={groups}
      rows={rows}
      locked={locked}
      intro={t.intro}
      empty={t.empty}
      nameHeading={t.hero}
      stillToFind={t.stillToFind}
      headingClassName="font-display text-3xl font-black text-accent-bright sm:text-4xl"
      onBack={onBack}
    />
  );
}
