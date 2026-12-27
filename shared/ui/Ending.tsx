import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { useDemoExit } from '../demo';
import { ALL_DOGS } from '../dogs';
import { type Localized, useTranslation } from '../i18n';
import { MenuButton, Overlay } from './kit';

const en = {
  congratulations: 'Congratulations!',
  rollCredits: 'Credits',
  directedBy: 'Directed by',
  cast: 'Cast',
  kids: 'Kids',
  dogs: 'Dogs',
  planning: 'Planning',
  programming: 'Programming',
  artists: 'Artists',
  artDirection: 'Art Direction',
  music: 'Music',
  playtester: 'Playtester',
  skip: 'Press any button to skip',
  thanks: 'Thanks for playing!',
  continue: 'Press any button to continue',
};

export const endingText: Localized<typeof en> = {
  en,
  pt: {
    congratulations: 'Parabéns!',
    rollCredits: 'Créditos',
    directedBy: 'Dirigido por',
    cast: 'Elenco',
    kids: 'Crianças',
    dogs: 'Cachorros',
    planning: 'Planejamento',
    programming: 'Programação',
    artists: 'Artistas',
    artDirection: 'Direção de arte',
    music: 'Música',
    playtester: 'Playtester',
    skip: 'Aperte qualquer botão para pular',
    thanks: 'Obrigado por jogar!',
    continue: 'Aperte qualquer botão para continuar',
  },
};

/** Character → the friend who plays them. */
export const CAST: readonly (readonly [string, string])[] = [
  ['AStephanie', 'Stephanie'],
  ['Didigo', 'Rodrigo'],
  ['Drica', 'Adriana'],
  ['Flaviane', 'Flávia'],
  ['Kavis', 'Fabiano'],
  ['Marcelo', 'Marcelo'],
  ['Mariana', 'Mariana'],
  ['Maris', 'Maricélia'],
  ['Mateus', 'Mateus'],
  ['Yvolanda', 'Yves'],
];

export const KIDS: readonly (readonly [string, string])[] = [
  ['Alessia', 'Alessia'],
  ['Bia', 'Beatriz'],
  ['Liana', 'Liana'],
];

/** Every dog, Nova included, in alphabetical order. */
export const DOG_NAMES: readonly string[] = ALL_DOGS.map((dog) => dog.name).sort((a, b) =>
  a.localeCompare(b),
);

type CrewRole = 'planning' | 'programming' | 'artists' | 'artDirection' | 'music' | 'playtester';
export const CREW: readonly (readonly [CrewRole, string])[] = [
  ['planning', 'Gemini'],
  ['programming', 'Copilot'],
  ['artists', 'Gemini'],
  ['artDirection', 'Kavis Pires'],
  ['music', 'Copilot'],
  ['playtester', 'Eric'],
];

/** Scroll speed in root ems per second, so it reads the same at every UI scale. */
const ROLL_SPEED_EM = 3.2;

function Credit({ role, name, highlight }: { role: string; name: string; highlight?: boolean }) {
  return (
    <div className="contents">
      <dt className={highlight ? 'text-right text-accent-bright' : 'text-right text-white/60'}>{role}</dt>
      <dd className="text-left text-white">{name}</dd>
    </div>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-3">
      {title && (
        <h3 className="font-display text-2xl font-black tracking-widest text-accent-bright uppercase">
          {title}
        </h3>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-lg">{children}</dl>
    </section>
  );
}

/**
 * The movie-style credits shared by every game: the list scrolls up from below the screen, then "Thanks for
 * playing!" holds until a press. Any key, tap or pad button skips the roll (after a short grace, so the
 * press that opened it doesn't), and the next one calls `onDone`.
 */
export function CreditsRoll({ onDone }: { onDone: () => void }) {
  const t = useTranslation(endingText);
  const [rolling, setRolling] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const em = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    setSeconds((list.offsetHeight + window.innerHeight) / (ROLL_SPEED_EM * em));
  }, []);

  useDemoExit(rolling, () => setRolling(false));
  useDemoExit(!rolling, onDone);

  return (
    <div
      data-pad-modal
      data-testid="credits-roll"
      className="fixed inset-0 z-50 overflow-hidden bg-black text-center select-none"
    >
      {rolling ? (
        <>
          <div
            ref={listRef}
            className="credits-roll absolute inset-x-0 top-full flex flex-col items-center gap-14 px-4 py-8"
            style={seconds ? { animationDuration: `${seconds}s` } : { animationPlayState: 'paused' }}
            onAnimationEnd={() => setRolling(false)}
          >
            <Section title={t.cast}>
              {CAST.map(([role, name]) => (
                <Credit key={role} role={role} name={name} highlight />
              ))}
            </Section>
            <Section title={t.kids}>
              {KIDS.map(([role, name]) => (
                <Credit key={role} role={role} name={name} highlight />
              ))}
            </Section>
            <section className="flex flex-col items-center gap-3">
              <h3 className="font-display text-2xl font-black tracking-widest text-accent-bright uppercase">
                {t.dogs}
              </h3>
              <ul className="flex flex-col gap-1.5 text-lg text-white">
                {DOG_NAMES.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </section>
            <Section>
              {CREW.map(([role, name]) => (
                <Credit key={role} role={t[role]} name={name} />
              ))}
            </Section>
            <section className="flex flex-col items-center gap-1">
              <p className="text-sm tracking-[0.3em] text-white/60 uppercase">{t.directedBy}</p>
              <p className="font-display text-4xl font-black text-white">Kavis Pires</p>
            </section>
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-linear-to-b from-black to-transparent" />
          <p className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black from-60% to-transparent pt-8 pb-3 text-xs text-white/40">
            {t.skip}
          </p>
        </>
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
          <p className="arcade-title font-display text-5xl font-black text-accent-bright italic">
            {t.thanks}
          </p>
          <p className="text-sm text-white/60">{t.continue}</p>
        </div>
      )}
    </div>
  );
}

/**
 * The end of a game's main mode, for games without their own victory card: a "Congratulations!" card (with
 * the game's own line as `children`), then the credits, then `onDone`.
 */
export function GameEnding({ children, onDone }: { children?: ReactNode; onDone: () => void }) {
  const t = useTranslation(endingText);
  const [credits, setCredits] = useState(false);
  if (credits) return <CreditsRoll onDone={onDone} />;
  return (
    <Overlay wide inputDelay={700}>
      <h2 className="arcade-title font-display text-4xl font-black text-accent-bright italic sm:text-5xl">
        {t.congratulations}
      </h2>
      {children}
      <MenuButton primary autoFocus icon="next" onClick={() => setCredits(true)}>
        {t.rollCredits}
      </MenuButton>
    </Overlay>
  );
}

/** TEMPORARY: `?credits` on a game's address opens this instead of the game, to review the ending without playing. */
export const CREDITS_PREVIEW =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('credits');

/** TEMPORARY: the congratulations card and credits on a loop, in the game's own colours. */
export function CreditsPreview() {
  const [run, setRun] = useState(0);
  return (
    <div className="relative h-dvh w-full overflow-hidden">
      <GameEnding key={run} onDone={() => setRun((n) => n + 1)}>
        <p className="max-w-md text-white/85">Credits preview</p>
      </GameEnding>
    </div>
  );
}
