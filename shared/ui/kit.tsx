/**
 * The house-style menu kit every game shares. Colours come from the game's `--color-accent*` theme
 * tokens (see theme.css), so each game keeps its own primary colour.
 */
import clsx from 'clsx';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FastForward,
  HelpCircle,
  Home,
  LogOut,
  Map as MapIcon,
  MonitorPlay,
  Play,
  RotateCcw,
  ScanEye,
  Settings,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEMO_TEXT } from '../demo';
import { useTranslation } from '../i18n';
import { LanguagePicker } from '../LanguagePicker';
import { kitText } from './text';

/**
 * One icon per action, so the same action looks the same on every button in every game. Pick by meaning, not
 * by label: "Retry", "Rematch" and "Play again" are all `retry`; "Menu" and "Title" are `home`.
 */
export const ACTION_ICONS = {
  /** Back to the previous screen. */
  back: ArrowLeft,
  /** Next, Continue. */
  next: ArrowRight,
  /** Start, Go, Resume. */
  play: Play,
  /** Retry, Restart, Rematch, Play again. */
  retry: RotateCcw,
  /** A campaign map, or back to it. */
  map: MapIcon,
  /** The game's title screen (Menu, Title). */
  home: Home,
  /** Leave a run or match (Quit). */
  quit: LogOut,
  /** Into a fight. */
  fight: Swords,
  /** Change hero or squad. */
  swap: Users,
  trophies: Trophy,
  skip: FastForward,
  /** Done, Got it: dismiss after reading or setting. */
  done: Check,
  /** Close a panel without a decision. */
  close: X,
  settings: Settings,
  howTo: HelpCircle,
  demo: MonitorPlay,
  sprites: ScanEye,
} as const;
export type ActionIcon = keyof typeof ACTION_ICONS;

export function MenuButton({
  children,
  onClick,
  primary,
  className,
  autoFocus,
  back,
  disabled,
  describedBy,
  icon,
}: {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  className?: string;
  autoFocus?: boolean;
  back?: boolean;
  disabled?: boolean;
  describedBy?: string;
  /** The action's standard icon, shown before the label. */
  icon?: ActionIcon;
}) {
  const Icon = icon ? ACTION_ICONS[icon] : undefined;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-describedby={describedBy}
      // biome-ignore lint/a11y/noAutofocus: keyboard players start on the main action
      autoFocus={autoFocus}
      data-pad-default={primary ? '' : undefined}
      data-pad-back={back ? '' : undefined}
      className={clsx(
        'font-display rounded-xl border px-5 py-2.5 text-lg font-black tracking-wide uppercase transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50',
        primary
          ? 'border-accent-edge bg-accent text-ink shadow-[0_4px_0_var(--color-accent-deep)] hover:bg-accent-bright active:translate-y-0.5 active:shadow-[0_2px_0_var(--color-accent-deep)]'
          : 'border-white/20 bg-white/10 text-white enabled:hover:bg-white/20',
        className,
      )}
    >
      {Icon ? (
        <span className="inline-flex items-center gap-1.5">
          <Icon className="size-4 shrink-0" aria-hidden="true" /> {children}
        </span>
      ) : (
        children
      )}
    </button>
  );
}

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={clsx(
        'mx-auto flex min-h-dvh max-w-5xl flex-col items-center gap-5 px-4 py-8 pb-20',
        className,
      )}
    >
      {children}
    </main>
  );
}

export function Logo({ children, small }: { children: ReactNode; small?: boolean }) {
  return (
    <h1
      className={clsx(
        'arcade-title font-display text-center leading-none font-black text-accent-bright italic',
        small ? 'text-4xl' : 'text-6xl sm:text-8xl',
      )}
    >
      {children}
    </h1>
  );
}

/** A modal card over the play area; `wide` covers the whole screen so it fits on phones too. */
/**
 * A modal card over the playfield. `inputDelay` (ms) ignores every click, key and pad press for that long
 * after it appears (it is `inert`), so buttons still being mashed when a fight ends never pick an action;
 * then the default button takes focus.
 */
export function Overlay({
  children,
  wide,
  inputDelay = 0,
}: {
  children: ReactNode;
  wide?: boolean;
  inputDelay?: number;
}) {
  const [ready, setReady] = useState(inputDelay <= 0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setReady(true), inputDelay);
    return () => clearTimeout(timer);
  }, [ready, inputDelay]);
  useEffect(() => {
    if (!ready || inputDelay <= 0) return;
    ref.current?.querySelector<HTMLElement>('[data-pad-default], button:enabled')?.focus();
  }, [ready, inputDelay]);
  return (
    <div
      ref={ref}
      data-pad-modal
      inert={!ready}
      className={clsx(
        'z-30 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px]',
        wide ? 'fixed inset-0' : 'absolute inset-0 rounded-lg',
      )}
    >
      <div
        className={clsx(
          'flex max-h-full flex-col items-center gap-3 overflow-auto rounded-2xl border border-white/10 bg-ink-soft/95 p-4 text-center shadow-2xl transition-opacity sm:p-5',
          wide ? 'w-full max-w-2xl' : 'max-w-md',
          !ready && '[&_button]:opacity-60',
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The key art fills the screen behind the title menu, cropped so its logo sits above the controls.
 * Portrait screens show the whole poster over a blurred copy instead of cropping the logo.
 */
export function TitleBackdrop({
  src,
  crop = 'object-[50%_45%] [@media(max-height:520px)]:object-[50%_30%]',
}: {
  src: string;
  /** Object-position classes for the landscape crop (where the poster's logo should land). */
  crop?: string;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <img
        src={src}
        alt=""
        className={clsx('size-full object-cover portrait:scale-110 portrait:blur-xl', crop)}
      />
      <img
        src={src}
        alt=""
        className="absolute inset-x-0 top-0 hidden w-full landscape:hidden portrait:block"
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(11_7_20/0)_0%,rgb(11_7_20/0.15)_34%,rgb(11_7_20/0.85)_58%,rgb(11_7_20)_100%)]" />
    </div>
  );
}

export type VolumeChannel = 'musicVolume' | 'effectsVolume';
export interface AudioPreferences {
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
}
type SetVolume = (channel: VolumeChannel, value: number) => void;

function VolumeControls({ levels, onVolume }: { levels: AudioPreferences; onVolume: SetVolume }) {
  const t = useTranslation(kitText).settings;
  const channels = [
    ['musicVolume', t.music],
    ['effectsVolume', t.effects],
  ] as const;
  return (
    <div className="grid w-full max-w-sm gap-2 text-sm text-white/80">
      {channels.map(([channel, label]) => (
        <label key={channel} className="flex items-center gap-2">
          <span className="w-14 text-left">{label}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={levels[channel]}
            aria-label={t.volume(label)}
            aria-valuetext={`${levels[channel]}%`}
            onChange={(event) => onVolume(channel, event.currentTarget.valueAsNumber)}
            className="min-w-0 flex-1 accent-accent"
          />
          <span className="w-10 text-right tabular-nums" aria-hidden="true">
            {levels[channel]}%
          </span>
        </label>
      ))}
    </div>
  );
}

/** Audio and language settings in a modal dialog; `children` adds the game's own sections below. */
export function SettingsModal({
  preferences,
  onToggleMute,
  onVolume,
  onClose,
  children,
}: {
  preferences: AudioPreferences;
  onToggleMute: () => void;
  onVolume: SetVolume;
  onClose: () => void;
  children?: ReactNode;
}) {
  const t = useTranslation(kitText).settings;
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      data-pad-modal
      aria-labelledby="settings-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-2xl border border-white/10 bg-ink-soft p-5 text-white shadow-2xl backdrop:bg-black/70"
    >
      <h2 id="settings-title" className="font-display text-3xl font-black text-accent-bright">
        {t.title}
      </h2>
      <section className="mt-4 grid gap-2" aria-labelledby="settings-audio">
        <h3 id="settings-audio" className="font-display text-lg font-bold">
          {t.audio}
        </h3>
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={preferences.muted}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-sm hover:bg-white/10 focus-visible:outline-accent-bright"
        >
          {preferences.muted ? (
            <VolumeX className="size-4" aria-hidden="true" />
          ) : (
            <Volume2 className="size-4" aria-hidden="true" />
          )}
          {t.mute}
        </button>
        <VolumeControls levels={preferences} onVolume={onVolume} />
      </section>
      <section className="mt-4 grid gap-2" aria-labelledby="settings-language">
        <h3 id="settings-language" className="font-display text-lg font-bold">
          {t.language}
        </h3>
        <LanguagePicker />
      </section>
      {children}
      <div className="mt-5 text-right">
        <MenuButton primary autoFocus back icon="done" onClick={onClose}>
          {t.done}
        </MenuButton>
      </div>
    </dialog>
  );
}

export function SettingsButton({ onClick, className }: { onClick: () => void; className?: string }) {
  const t = useTranslation(kitText).settings;
  return (
    <MenuButton icon="settings" onClick={onClick} className={className}>
      {t.title}
    </MenuButton>
  );
}

const TITLE_EXTRA = 'px-2! text-sm!';

/**
 * The title screen's last row, the same in every game: How to play · Demo · Settings, then the secret Sprites
 * inspector (debug builds only). The game's own modes go above it, one per line.
 */
export function TitleExtras({
  onHowTo,
  onDemo,
  onSettings,
  onSprites,
  className,
}: {
  onHowTo: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onSprites?: () => void;
  className?: string;
}) {
  const t = useTranslation(kitText).title;
  const demo = useTranslation(DEMO_TEXT);
  return (
    <div className={clsx('grid grid-cols-3 gap-2', onSprites && 'sm:grid-cols-4', className)}>
      <MenuButton icon="howTo" onClick={onHowTo} className={TITLE_EXTRA}>
        {t.howToPlay}
      </MenuButton>
      <MenuButton icon="demo" onClick={onDemo} className={TITLE_EXTRA}>
        {demo.button}
      </MenuButton>
      <SettingsButton onClick={onSettings} className={TITLE_EXTRA} />
      {onSprites && (
        <MenuButton
          icon="sprites"
          onClick={onSprites}
          className={clsx(TITLE_EXTRA, 'col-span-3 sm:col-span-1')}
        >
          {t.sprites}
        </MenuButton>
      )}
    </div>
  );
}

const PAUSE_BUTTON = 'px-4! py-1.5! text-base!';

export type PauseAction = { label: string; icon: ReactNode; onClick: () => void };

/**
 * The pause menu every game shares: just "Paused" on top, the game's own help (controls, moves…) in the
 * body, and the buttons in two footer rows: game extras · Settings on top, then Resume · Restart · Quit.
 * Labels are standard; each game only decides where Quit leads.
 */
export function PauseMenu({
  onResume,
  onRestart,
  onSettings,
  onQuit,
  actions = [],
  children,
}: {
  onResume: () => void;
  onRestart?: () => void;
  onSettings?: () => void;
  onQuit: () => void;
  /** Game-specific buttons, shown before Settings on the top row. */
  actions?: readonly PauseAction[];
  children?: ReactNode;
}) {
  const t = useTranslation(kitText).pause;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      {children}
      {(actions.length > 0 || onSettings) && (
        <div className="flex w-full flex-wrap justify-center gap-2 pt-1">
          {actions.map((action, index) => (
            // Keyed by slot: a toggle's label changes on click and must keep its focus.
            <MenuButton key={index} onClick={action.onClick} className={PAUSE_BUTTON}>
              <span className="inline-flex items-center gap-1.5">
                {action.icon} {action.label}
              </span>
            </MenuButton>
          ))}
          {onSettings && <SettingsButton onClick={onSettings} className={PAUSE_BUTTON} />}
        </div>
      )}
      <div className="flex w-full flex-wrap justify-center gap-2">
        <MenuButton primary autoFocus back icon="play" onClick={onResume} className={PAUSE_BUTTON}>
          {t.resume}
        </MenuButton>
        {onRestart && (
          <MenuButton icon="retry" onClick={onRestart} className={PAUSE_BUTTON}>
            {t.restart}
          </MenuButton>
        )}
        <MenuButton icon="quit" onClick={onQuit} className={PAUSE_BUTTON}>
          {t.quit}
        </MenuButton>
      </div>
    </Overlay>
  );
}
