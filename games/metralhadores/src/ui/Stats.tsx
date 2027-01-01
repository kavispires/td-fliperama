import { useTranslation } from '@shared/i18n';
import { StatsScreen as SharedStatsScreen, type StatGroup } from '@shared/ui/Stats';
import { CHARACTERS, charactersFor } from '../engine/characters';
import { playableCharacters, rosterOrder } from '../engine/progress';
import { STAT_BESTS, STAT_GROUPS, type StatGroupId, type StatKey } from '../engine/stats';
import type { SaveData } from '../engine/types';
import { metralhadoresText } from '../i18n/text';
import { FriendPortrait } from './Menus';

/** The friends with a row (open on this save, in picker order) and how many are still caged. */
export function statsRoster(save: SaveData) {
  const open = playableCharacters(save);
  const friends = rosterOrder(save).filter((id) => open.includes(id));
  return { friends, locked: charactersFor(save.rosterMode).length - friends.length };
}

/** Each open friend's lifetime numbers on the shared Stats screen. */
export function StatsScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const t = useTranslation(metralhadoresText).stats;
  const { friends, locked } = statsRoster(save);
  const groups: StatGroup<StatKey>[] = (Object.keys(STAT_GROUPS) as StatGroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: STAT_GROUPS[id].map((key) => ({ key, label: t.labels[key], best: STAT_BESTS[key] })),
  }));
  const rows = friends.map((id) => ({
    id,
    name: CHARACTERS[id].name,
    portrait: <FriendPortrait id={id} className="w-8" />,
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
      headingClassName="font-display text-3xl font-black text-accent-bright sm:text-4xl"
      onBack={onBack}
    />
  );
}
