import { DOGS, type DogDef, DogPicture, NOVA } from '@shared/dogs';
import { useTranslation } from '@shared/i18n';
import type { RosterMode } from '@shared/rosterMode';
import { biaPopText } from '../i18n/text';

/** Lola (dog-3) is the girls' cheerleader. */
export const PRAISE_DOG = DOGS[2];

/** Lola cheers every clear; in the Extended Roster, Nova takes some of them at random. */
export function praiseDog(mode: RosterMode, random: () => number = Math.random): DogDef {
  return mode === 'extended' && random() < 0.5 ? NOVA : PRAISE_DOG;
}

export interface Praise {
  key: number;
  dog: DogDef;
  /** Index into the praise lines, so the line survives a language switch. */
  line: number;
}

/** The praise dog pops up from the arena's bottom-right corner after a stage clear and cheers the player on. */
export function DogPraise({
  praise,
  name,
  paused,
  onDone,
}: {
  praise: Praise;
  /** Who is playing (Bia, Alessia or Liana). */
  name: string;
  paused: boolean;
  onDone: () => void;
}) {
  const t = useTranslation(biaPopText).dog;
  const lines = t.praise(name);
  const line = lines[praise.line % lines.length];
  return (
    <div
      role="img"
      aria-label={`${t.label(praise.dog.name, name)}: ${line}`}
      data-paused={paused}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
      className="dog-praise pointer-events-none absolute right-2 bottom-0 z-20 aspect-square w-[36%]"
    >
      <DogPicture dog={praise.dog} flip />
      <span className="dog-praise-bubble font-display absolute right-[78%] top-[4%] w-max max-w-[min(16rem,60vw)] origin-bottom-right rounded-xl border-2 border-ink bg-white px-2.5 py-1 text-[clamp(0.75rem,2.2vw,1.35rem)] leading-tight font-black text-ink italic shadow-lg">
        {line}
      </span>
    </div>
  );
}
