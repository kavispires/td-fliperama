import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { getLanguage, useTranslation } from '@shared/i18n';
import { getRosterMode, useRosterMode } from '@shared/rosterMode';
import { GameEnding } from '@shared/ui/Ending';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import { musicRate, stageTrack } from './audio/soundtrack';
import { GAME_SPEED_SCALE } from './engine/constants';
import { activeLook, type GirlId } from './engine/girls';
import {
  localIndex,
  nextTour,
  panicThemesFor,
  STAGES_PER_TOUR,
  TOUR_IDS,
  TOURS,
  tourOf,
} from './engine/stages';
import { type GirlStats, tallyEvents, tallyRunEnd } from './engine/stats';
import type { GameEvent, GameMode, HudSnapshot, TourId } from './engine/types';
import { biaPopText } from './i18n/text';
import { isTourUnlocked, useSaveStore } from './state/useSaveStore';
import { DogPraise, PRAISE_DOG, type Praise, praiseDog } from './ui/DogPraise';
import { GameCanvas } from './ui/GameCanvas';
import { GameHud } from './ui/GameHud';
import { GameController, type SessionOptions } from './ui/gameController';
import { HowToPlay, PhaseOverlay, SpeedSettings, TitleScreen } from './ui/Menus';
import { type Callout, calloutFor, PickupCallout } from './ui/PickupCallout';
import { StatsScreen } from './ui/Stats';
import { TouchControls } from './ui/TouchControls';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    list.addEventListener('change', update);
    update();
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

type Session = SessionOptions & { id: number };

/** One session's stats: credited to the girl who started it, added to the save once (never for the Demo). */
type RunTally = { girl: GirlId; demo: boolean; book: GirlStats; committed: boolean };

export function App() {
  const save = useSaveStore();
  const rosterMode = useRosterMode();
  const look = activeLook(save, rosterMode);
  const [session, setSession] = useState<Session | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [praise, setPraise] = useState<Praise | null>(null);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [stageBonus, setStageBonus] = useState(0);
  const [newRecord, setNewRecord] = useState(false);
  /** Finishing the Superstar Tour: congratulations and the credits before the score card. */
  const [ending, setEnding] = useState(false);
  /** The Tour this win unlocked for the first time, for the "Next Tour Unlocked!" banner. */
  const [freshTour, setFreshTour] = useState<TourId | null>(null);
  const text = useTranslation(biaPopText);
  const sessionCount = useRef(0);
  const run = useRef<RunTally | null>(null);
  /** Adds the current run's stats to the save: once per session (game over, win, quit or restart). */
  const commitStats = useCallback(() => {
    const tally = run.current;
    if (!tally || tally.demo || tally.committed) return;
    tally.committed = true;
    useSaveStore.getState().recordStats(tally.book);
  }, []);

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  const debug = useMemo(() => isDebugMode(), []);
  const controller = useMemo(
    () => (session ? new GameController({ ...session, cheats: debug }) : null),
    [session, debug],
  );

  useEffect(() => {
    if (controller) controller.speed = GAME_SPEED_SCALE[save.speed];
  }, [controller, save.speed]);

  const phase = hud?.phase;
  useGamepadMenu(
    !session || showSettings || phase === 'paused' || phase === 'game_over' || phase === 'victory',
  );
  const track = !session
    ? 'menu'
    : session.mode === 'panic'
      ? 'panic'
      : stageTrack(hud?.stageIndex ?? session.stageIndex);
  useEffect(() => {
    sound.muted = save.muted;
    sound.setEffectsVolume(save.muted ? 0 : save.effectsVolume / 100);
    const update = () => {
      const level = !session
        ? 0.48
        : phase === 'paused' || phase === 'game_over' || phase === 'victory'
          ? 0.24
          : 0.72;
      sound.setMusic(track, save.muted || document.hidden ? 0 : level * (save.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, save.muted, save.effectsVolume, save.musicVolume, track, session, phase]);

  const rate = session ? musicRate(hud) : 1;
  useEffect(() => {
    sound.setMusicRate(rate);
  }, [sound, rate]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (event.code === 'KeyM' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        sound.unlock();
        useSaveStore.getState().toggleMute();
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('keydown', onKey);
    };
  }, [sound]);

  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const shortLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');

  const start = useCallback(
    (mode: GameMode, stageIndex: number, demo = false) => {
      sound.unlock();
      commitStats();
      sessionCount.current += 1;
      setHud(null);
      setNewRecord(false);
      setEnding(false);
      setFreshTour(null);
      setPraise(null);
      setCallout(null);
      const save = useSaveStore.getState();
      run.current = { girl: activeLook(save, getRosterMode()).girl, demo, book: {}, committed: false };
      setSession({
        mode,
        stageIndex,
        panicThemes: panicThemesFor(TOUR_IDS.filter((id) => isTourUnlocked(save, id))),
        seed: `${Date.now()}-${sessionCount.current}`,
        id: sessionCount.current,
        demo,
      });
    },
    [sound, commitStats],
  );

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);
  /** A random stage already reached in an unlocked Tour, or Panic. */
  const startDemo = () => {
    const reached = TOUR_IDS.filter((id) => isTourUnlocked(save, id)).flatMap((id) =>
      Array.from({ length: save.furthestStageByTour[id] + 1 }, (_, local) => TOURS[id].start + local),
    );
    const panic = Math.random() < 0.25;
    start(panic ? 'panic' : 'tour', panic ? 0 : reached[Math.floor(Math.random() * reached.length)], true);
  };

  const onEvents = useCallback(
    (events: GameEvent[]) => {
      if (!controller) return;
      const { state } = controller;
      const store = useSaveStore.getState();
      const got = calloutFor(events, state.player.x, getLanguage());
      if (got) setCallout((last) => ({ ...got, key: (last?.key ?? 0) + 1 }));
      const tally = run.current;
      if (tally) tallyEvents(tally.book, tally.girl, events, tally.demo);
      for (const event of events) {
        if (session?.demo) {
          if (event.type === 'stage_clear') sound.bark(PRAISE_DOG.barkPitch, 0.35);
          if (event.type === 'game_over' || event.type === 'victory')
            demoEnd.current = window.setTimeout(leaveDemo, 3000);
          continue;
        }
        if (event.type === 'stage_clear') {
          setStageBonus(event.bonus);
          const dog = praiseDog(getRosterMode());
          setPraise((last) => ({
            key: (last?.key ?? 0) + 1,
            dog,
            line: Math.floor(Math.random() * biaPopText.en.dog.praise('').length),
          }));
          sound.bark(dog.barkPitch, 0.35);
          store.reachStage(
            tourOf(state.stageIndex),
            Math.min(STAGES_PER_TOUR - 1, localIndex(state.stageIndex) + 1),
          );
        } else if (event.type === 'game_over' || event.type === 'victory') {
          const tour = tourOf(state.stageIndex);
          if (tally) tallyRunEnd(tally.book, tally.girl, state.mode, state.panic.level);
          commitStats();
          if (event.type === 'victory') {
            const next = nextTour(tour);
            setFreshTour(next && !store.completedTours.includes(tour) ? next : null);
            store.completeTour(tour);
            if (!next) setEnding(true);
          }
          setNewRecord(
            store.recordRun(
              state.mode,
              state.score,
              state.panic.level,
              state.mode === 'tour' ? tour : undefined,
            ),
          );
        }
      }
    },
    [controller, sound, session, leaveDemo, commitStats],
  );

  const settings = showSettings && (
    <SettingsModal
      preferences={save}
      onToggleMute={() => {
        sound.unlock();
        save.toggleMute();
      }}
      onVolume={save.setVolume}
      onClose={() => setShowSettings(false)}
    >
      <SpeedSettings speed={save.speed} onSpeed={save.setSpeed} />
    </SettingsModal>
  );

  if ((!session || !controller) && showStats)
    return (
      <>
        <StatsScreen save={save} onBack={() => setShowStats(false)} />
        <HubLink />
      </>
    );

  if (!session || !controller) {
    return (
      <>
        <TitleScreen
          save={save}
          onStart={start}
          onHowTo={() => setShowHowTo(true)}
          onDemo={startDemo}
          onStats={() => setShowStats(true)}
          onSettings={() => setShowSettings(true)}
          onReset={save.resetSave}
          onGirl={save.setGirl}
          onOutfit={save.setOutfit}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  /** A Tour game over continues from that stage with a fresh score; a win replays that Tour from its start. */
  const tour = tourOf(controller.state.stageIndex);
  const following = session.mode === 'tour' ? nextTour(tour) : null;
  const retry = () => {
    if (session.mode === 'panic') start('panic', 0);
    else if (hud?.phase === 'victory') start('tour', TOURS[tour].start);
    else if (hud?.phase === 'game_over') start('tour', controller.state.stageIndex);
    else start('tour', session.stageIndex);
  };

  return (
    <main
      className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4 ${
        coarsePointer && shortLandscape ? 'pr-32! pl-52!' : ''
      }`}
      onPointerDown={() => sound.unlock()}
    >
      <GameCanvas
        key={session.id}
        controller={controller}
        sound={sound}
        look={look}
        onHud={setHud}
        onEvents={onEvents}
        header={
          hud && (
            <GameHud
              hud={hud}
              muted={save.muted}
              onToggleMute={save.toggleMute}
              onPause={() => controller.pause()}
            />
          )
        }
      >
        {ending && (
          <GameEnding onDone={() => setEnding(false)}>
            <p className="max-w-md text-white/85">{text.ending}</p>
          </GameEnding>
        )}
        {hud && !ending && !(session.demo && (hud.phase === 'game_over' || hud.phase === 'victory')) && (
          <PhaseOverlay
            hud={hud}
            stageBonus={stageBonus}
            newRecord={newRecord}
            nextTour={following}
            justUnlocked={freshTour !== null}
            onNextTour={following ? () => start('tour', TOURS[following].start) : undefined}
            onResume={() => controller.resume()}
            onRetry={retry}
            onSettings={() => setShowSettings(true)}
            onMenu={() => {
              commitStats();
              setSession(null);
            }}
          />
        )}
        {callout && (
          <PickupCallout
            key={callout.key}
            callout={callout}
            paused={hud?.phase === 'paused'}
            onDone={() => setCallout(null)}
          />
        )}
        {praise && (
          <DogPraise
            key={praise.key}
            praise={praise}
            name={biaPopText.en.title.girls[look.girl]}
            paused={hud?.phase === 'paused'}
            onDone={() => setPraise(null)}
          />
        )}
      </GameCanvas>
      {coarsePointer && !session.demo && (
        <TouchControls controller={controller} onPress={() => sound.unlock()} overlay={shortLandscape} />
      )}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
