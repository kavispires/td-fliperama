import { ControlsPicker } from '@shared/ControlsPicker';
import { hardRefresh } from '@shared/hardRefresh';
import { type Language, useLanguage } from '@shared/i18n';
import { LanguagePicker } from '@shared/LanguagePicker';
import type { CampaignProgress } from '@shared/progress';
import { RosterToggle } from '@shared/RosterToggle';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import clsx from 'clsx';
import { ArrowRight, Check, Gamepad2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type GameEntry, games, gameTitle, gameUrl } from './games';
import { InstallButton } from './InstallButton';
import { hubText } from './i18n';
import { readProgress } from './progress';

/** The game's main-campaign progress, re-read when the player comes back from a game or another tab saves. */
function useCampaignProgress(id: string): CampaignProgress | null {
  const [progress, setProgress] = useState(() => readProgress(id));
  useEffect(() => {
    const refresh = () => setProgress(readProgress(id));
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [id]);
  return progress;
}

/** A slim accent bar with the percentage; full with a check once the campaign is beaten. */
function ProgressBar({ progress, language }: { progress: CampaignProgress; language: Language }) {
  const t = hubText[language];
  const percent = Math.round(progress.fraction * 100);
  return (
    <div className="-mt-2 flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={progress.complete ? t.progressDone : t.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"
      >
        <div className="h-full rounded-full bg-(--accent)" style={{ width: `${percent}%` }} />
      </div>
      <span
        aria-hidden="true"
        className="flex items-center gap-0.5 text-xs font-medium text-white/70 tabular-nums"
      >
        {progress.complete && <Check className="size-3.5 text-(--accent)" strokeWidth={3} />}
        {percent}%
      </span>
    </div>
  );
}

function GameCard({ game, language }: { game: GameEntry; language: Language }) {
  const t = hubText[language];
  const progress = useCampaignProgress(game.id);
  return (
    <a
      href={gameUrl(game.id)}
      className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg transition hover:-translate-y-1 hover:border-white/25 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      style={{ '--accent': game.accent } as React.CSSProperties}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-(--accent)" />
      {game.poster && (
        <img
          src={`${import.meta.env.BASE_URL}${game.poster}`}
          alt=""
          width={1024}
          height={1024}
          loading="lazy"
          className="-mx-6 -mt-6 aspect-square w-[calc(100%+3rem)] max-w-none object-cover"
        />
      )}
      {progress && <ProgressBar progress={progress} language={language} />}
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{gameTitle(game, language)}</h2>
        <p className="mt-1 text-xs tracking-widest text-white/50 uppercase">
          {t.inspiredBy(game.inspiredBy)}
        </p>
      </div>
      <p className="flex-1 text-white/80">{game.tagline[language]}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t.tags}>
        {game.tags[language].map((tag) => (
          <li key={tag} className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
            {tag}
          </li>
        ))}
      </ul>
      <span className="flex items-center gap-2 font-medium text-(--accent)">
        {t.play} <ArrowRight aria-hidden="true" className="size-4 transition group-hover:translate-x-1" />
      </span>
    </a>
  );
}

/** The build's version, and a hard refresh that drops the PWA cache to load the newest deploy. */
function VersionRow({ language }: { language: Language }) {
  const t = hubText[language];
  const [refreshing, setRefreshing] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-white/40">
      <span>{t.version(__APP_VERSION__)}</span>
      <button
        type="button"
        disabled={refreshing}
        onClick={() => {
          setRefreshing(true);
          void hardRefresh();
        }}
        className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60"
      >
        <RefreshCw aria-hidden="true" className={clsx('size-3.5', refreshing && 'animate-spin')} />
        {t.forceRefresh}
      </button>
    </div>
  );
}

export function Hub() {
  const language = useLanguage();
  const t = hubText[language];
  useGamepadMenu(true);
  // A fresh order on every visit (kept for the page's lifetime, not reshuffled on re-render).
  const [shuffled] = useState(() => shuffle(games.filter((game) => !game.hidden)));
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-10 px-6 py-12 font-sans">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Gamepad2 aria-hidden="true" className="size-10 text-cyan-300" />
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">TD Fliperama</h1>
            <VersionRow language={language} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <InstallButton />
            <RosterToggle />
            <span aria-hidden="true" className="h-6 w-px bg-white/20" />
            <ControlsPicker />
            <span aria-hidden="true" className="h-6 w-px bg-white/20" />
            <LanguagePicker />
          </div>
        </div>
        <p className="max-w-2xl text-lg text-white/70">{t.intro}</p>
      </header>
      <section aria-label={t.games} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shuffled.map((game) => (
          <GameCard key={game.id} game={game} language={language} />
        ))}
      </section>
      <footer className="mt-auto flex flex-col gap-2 text-sm text-white/40">
        <p>{t.disclaimer}</p>
      </footer>
    </main>
  );
}

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
