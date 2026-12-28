import { CHARACTER_IDS } from '../engine/characters';
import { STAGES } from '../engine/stages';
import type { CharacterId, StageId } from '../engine/types';
import type { MetralhadoresText } from '../i18n/text';
import type { CellArt } from './SheetCell';

export type StoryPortrait = { art: CellArt; caged?: boolean };

export type StorySlide = { title: string; text: string; portraits: StoryPortrait[] };

/**
 * Slides to play plus the `storySeen` keys to record once they're done (or skipped). `stage` ends on a
 * Go! / Back pair that starts the run; `continue` just closes.
 */
export type Story = { slides: StorySlide[]; keys: string[]; ending: 'stage' | 'continue' };

type StoryText = MetralhadoresText['story'];

type Friend = { id: CharacterId; name: string };

/** The boss stages before the tower, each with its own intro and freed lines. */
type BossStageId = Exclude<StageId, 'tower' | MegamixId>;
type MegamixId = keyof StoryText['megamix'];

const isMegamix = (id: StageId): id is MegamixId => id === 'feira' || id === 'metro' || id === 'obra';

/** Free friends show their portrait bust; a caged friend shows their own caged frame (the cage is in the art). */
const friend = (id: CharacterId, caged = false): StoryPortrait => ({
  art: { kind: 'friend', id, frame: caged ? 'caged1' : 'portrait' },
  ...(caged && { caged }),
});

/**
 * Before a stage launched from the stage select or the clear card (never a retry or the demo): the prologue
 * on the save's first run, then the stage's intro. Boss stages show their mini-boss and the friend in the
 * cage; a Megamix its act's mutants (and its cage on the Extended Roster); the tower gets a two-slide lead-up.
 */
export function storyBeforeStage(
  t: StoryText,
  seen: readonly string[],
  hero: { id: CharacterId; name: string },
  stageIndex: number,
  names: { stage: string; boss: string; caged: Friend | null; partner?: Friend | null },
  /** Every friend in play (the prologue's party and cages, the tower's lead-up). */
  roster: readonly CharacterId[] = CHARACTER_IDS,
): Story {
  const slides: StorySlide[] = [];
  const keys: string[] = [];
  const spec = STAGES[stageIndex];
  if (!seen.includes('prologue')) {
    keys.push('prologue');
    const [party, chaos, cages] = t.prologue;
    slides.push(
      { title: party.title, text: party.text(hero.name), portraits: roster.map((id) => friend(id)) },
      {
        title: chaos.title,
        text: chaos.text(hero.name),
        portraits: [
          { art: { kind: 'boss', id: 'yvolanda' } },
          { art: { kind: 'mutant', id: 'piacava' } },
          { art: { kind: 'mutant', id: 'tatubotijao' } },
        ],
      },
      {
        title: cages.title,
        text: cages.text(hero.name),
        portraits: [friend(hero.id), ...roster.filter((id) => id !== hero.id).map((id) => friend(id, true))],
      },
    );
  }
  if (isMegamix(spec.id)) {
    const caged = names.caged;
    slides.push({
      title: t.stageTitle(stageIndex + 1, names.stage),
      text: t.megamix[spec.id].before(caged?.name ?? null),
      portraits: [
        ...spec.tall.map((id) => ({ art: { kind: 'mutant' as const, id } })),
        ...spec.exclusives.slice(-2).map((id) => ({ art: { kind: 'mutant' as const, id } })),
        ...(caged ? [friend(caged.id, true)] : []),
      ],
    });
  } else if (spec.id === 'tower' || !spec.bossId || !names.caged) {
    const [rooftop, yvolanda] = t.towerBefore;
    slides.push(
      { title: rooftop.title, text: rooftop.text, portraits: roster.map((id) => friend(id)) },
      {
        title: yvolanda.title,
        text: yvolanda.text,
        portraits: [{ art: { kind: 'boss', id: 'yvolanda' } }],
      },
    );
  } else {
    const { partner } = names;
    const line = t.stage[spec.id as BossStageId](names.boss, names.caged.name);
    slides.push({
      title: t.stageTitle(stageIndex + 1, names.stage),
      text: partner ? `${line} ${t.alsoCaged(partner.name)}` : line,
      portraits: [
        { art: { kind: 'boss', id: spec.bossId } },
        friend(names.caged.id, true),
        ...(partner ? [friend(partner.id, true)] : []),
      ],
    });
  }
  return { slides, keys, ending: 'stage' };
}

/**
 * After a stage clear: the caged friend is freed (the full line the first time, a shorter one on replays), a
 * Classic Megamix's horde is broken, or the two ending slides after Yvolanda.
 */
export function storyAfterStage(
  t: StoryText,
  seen: readonly string[],
  stageIndex: number,
  names: { stage: string; boss: string; rescued: Friend | null; partner?: Friend | null },
  roster: readonly CharacterId[] = CHARACTER_IDS,
): Story {
  const spec = STAGES[stageIndex];
  if (isMegamix(spec.id) && !names.rescued) {
    const key = `after:${spec.id}`;
    return {
      slides: [
        {
          title: t.hordeBroken,
          text: t.megamix[spec.id].cleared,
          portraits: spec.tall.map((id) => ({ art: { kind: 'mutant', id } })),
        },
      ],
      keys: [key],
      ending: 'continue',
    };
  }
  if (!names.rescued) {
    const [fall, together] = t.ending;
    return {
      slides: [
        { ...fall, portraits: [{ art: { kind: 'boss', id: 'yvolanda', frame: 'burst' } }] },
        { ...together, portraits: roster.map((id) => friend(id)) },
      ],
      keys: ['ending'],
      ending: 'continue',
    };
  }
  const key = `after:${spec.id}`;
  const rescued = names.rescued.name;
  const { partner } = names;
  const line = seen.includes(key)
    ? t.freedAgain(rescued)
    : isMegamix(spec.id)
      ? `${t.megamix[spec.id].cleared} ${t.megamixFreed(rescued)}`
      : t.freed[spec.id as BossStageId](rescued, names.boss);
  return {
    slides: [
      {
        title: partner ? t.freedPairTitle(rescued, partner.name) : t.freedTitle(rescued),
        text: partner ? `${line} ${t.alsoFreed(partner.name)}` : line,
        portraits: [friend(names.rescued.id), ...(partner ? [friend(partner.id)] : [])],
      },
    ],
    keys: [key],
    ending: 'continue',
  };
}
