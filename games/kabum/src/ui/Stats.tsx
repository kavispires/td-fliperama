import { useTranslation } from '@shared/i18n';
import type { RosterMode } from '@shared/rosterMode';
import { rosterOrder } from '@shared/rosterOrder';
import { StatsScreen as SharedStatsScreen, type StatGroup } from '@shared/ui/Stats';
import { CHARACTERS, rosterIds } from '../engine/characters';
import { type FriendStats, STAT_GROUPS, type StatGroupId, type StatKey } from '../engine/stats';
import type { FriendId } from '../engine/types';
import { kabumText } from '../i18n/text';
import { Portrait } from './SpriteFrame';

/** The Stats screen's rows: the roster's friends the player has recruited, plus how many are still to meet. */
export function statsRoster(rosterMode: RosterMode, unlocked: readonly FriendId[]) {
  const roster = rosterIds(rosterMode);
  const friends = roster.filter((id) => unlocked.includes(id));
  return { friends, locked: roster.length - friends.length };
}

/** Lifetime numbers per friend on the shared Stats screen (the boss is never played, so has no row). */
export function StatsScreen({
  rosterMode,
  unlocked,
  stats,
  onBack,
}: {
  rosterMode: RosterMode;
  unlocked: readonly FriendId[];
  stats: FriendStats;
  onBack: () => void;
}) {
  const t = useTranslation(kabumText).stats;
  const { friends, locked } = statsRoster(rosterMode, unlocked);
  const groups: StatGroup<StatKey>[] = (Object.keys(STAT_GROUPS) as StatGroupId[]).map((id) => ({
    id,
    label: t.groups[id],
    columns: STAT_GROUPS[id].map((key) => ({ key, label: t.labels[key] })),
  }));
  const rows = rosterOrder(friends, (id) => CHARACTERS[id].name).map((id) => ({
    id,
    name: CHARACTERS[id].name,
    portrait: <Portrait id={id} size={32} className="rounded-md bg-black/30" />,
    values: stats[id] ?? {},
  }));
  return (
    <SharedStatsScreen
      groups={groups}
      rows={rows}
      locked={locked}
      intro={t.intro}
      empty={t.empty}
      stillToFind={t.stillToFind}
      headingClassName="font-display text-3xl font-black text-accent-bright italic sm:text-4xl"
      onBack={onBack}
    />
  );
}
