import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { useTranslation } from '@shared/i18n';
import { RosterGuard } from '@shared/RosterGuard';
import { PauseMenu, SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import { type TrackId, trackFor } from './audio/soundtrack';
import { friendIds, RIDERS, SECRET_RIDER } from './engine/characters';
import { LEVEL_IDS } from './engine/levels';
import type { FriendId, GameConfig, GameEvent, GameResult, LevelId, RiderId } from './engine/types';
import { boxConfig, kaflaUnlocked, playablePair } from './engine/unlocks';
import { TEXT } from './i18n/text';
import { goldenCarUnlocked, isRideUnlocked, useSaveStore } from './state/useSaveStore';
import { ControlsCard } from './ui/controls';
import { GameCanvas } from './ui/GameCanvas';
import { GameController } from './ui/gameController';
import {
  type Callout,
  CalloutBanner,
  type Countdown,
  CountdownBanner,
  Hud,
  type TutorialPrompt,
  TutorialPromptBanner,
} from './ui/Hud';
import { type HudSnapshot, type Outcome, recordResult } from './ui/hudState';
import {
  DisplaySettings,
  DownMenu,
  EndlessResults,
  HowToPlay,
  NameSelect,
  PairSelect,
  ParkMap,
  PauseWhere,
  RideResults,
  TitleScreen,
} from './ui/Menus';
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

type MenuScreen = 'title' | 'pair' | 'map' | 'stats';

/** One ride (or Endless run, or Demo) in progress. */
type Session = { id: number; config: GameConfig; demo: boolean; golden: boolean };

/** Rolimã Express behind the hub's roster check: a profile or pair that left the roster is swapped out. */
export function App() {
  const rosterMode = useSaveStore((state) => state.rosterMode);
  const resetForRoster = useSaveStore((state) => state.resetForRoster);
  return (
    <RosterGuard savedMode={rosterMode} hasProgress={false} onReset={resetForRoster}>
      <Rolima />
    </RosterGuard>
  );
}

function Rolima() {
  const save = useSaveStore();
  const text = useTranslation(TEXT);
  const debug = useMemo(() => isDebugMode(), []);
  const [screen, setScreen] = useState<MenuScreen>('title');
  const [pairMode, setPairMode] = useState<'ride' | 'endless'>('ride');
  /** The ride Pair Select starts (Rides go Park Map → Pair Select → ride), and who just joined the crew. */
  const [pairRide, setPairRide] = useState<LevelId>(LEVEL_IDS[0]);
  const [newcomers, setNewcomers] = useState<RiderId[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [finished, setFinished] = useState<{ result: GameResult; outcome: Outcome | null } | null>(null);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [countdown, setCountdown] = useState<Countdown | null>(null);
  const [prompt, setPrompt] = useState<TutorialPrompt | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const sessionCount = useRef(0);
  const calloutCount = useRef(0);
  /** The last session whose run stats went into the save (each session commits once). */
  const statsCommitted = useRef(0);
  const unlockAll = debug && save.unlockAll;

  const sound = useMemo(() => new SoundEngine(), []);
  const controller = useMemo(
    () => (session ? new GameController(session.config, { cheats: debug, demo: session.demo }) : null),
    [session, debug],
  );

  /** Adds the current run's per-friend stats to the save: once per session (finish, quit or restart). */
  const commitStats = useCallback(() => {
    if (!session || !controller || session.demo || statsCommitted.current === session.id) return;
    statsCommitted.current = session.id;
    const run = controller.state.runStats;
    if (run) useSaveStore.getState().recordStats(run);
  }, [session, controller]);
  useEffect(() => {
    if (!controller) return;
    controller.onMute = () => {
      sound.unlock();
      useSaveStore.getState().toggleMute();
    };
  }, [controller, sound]);

  const paused = hud?.paused === true;
  const down = hud?.phase === 'down' && finished === null;
  useGamepadMenu(!session || showSettings || paused || down || finished !== null);

  const track: TrackId = controller ? trackFor(controller.state) : 'title';
  const quiet = paused || down || finished !== null;
  const rideOver = finished?.result.kind === 'ride';
  useEffect(() => {
    sound.muted = save.muted;
    sound.setEffectsVolume(save.muted ? 0 : save.effectsVolume / 100);
    const update = () => {
      // A finished ride keeps the music off for the victory jingle and the results card.
      const level = !session ? 0.45 : rideOver ? 0 : quiet ? 0.22 : 0.6;
      sound.setMusic(track, save.muted || document.hidden ? 0 : level * (save.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, save.muted, save.effectsVolume, save.musicVolume, track, session, quiet, rideOver]);

  // M mutes on menus; during a ride the controller handles M (and the pad's View button).
  useEffect(() => {
    const unlock = () => sound.unlock();
    const onKey = (event: KeyboardEvent) => {
      if (session || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (event.code === 'KeyM') {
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
  }, [sound, session]);

  const coarsePointer = useMediaQuery('(pointer: coarse)');

  const launch = useCallback(
    (config: GameConfig, demo = false) => {
      sound.unlock();
      sessionCount.current += 1;
      const store = useSaveStore.getState();
      setHud(null);
      setFinished(null);
      setCallout(null);
      setCountdown(null);
      setPrompt(null);
      setSession({
        id: sessionCount.current,
        config: {
          ...config,
          seed: `${Date.now()}-${sessionCount.current}`,
          trackStats: !demo,
          askOnDeath: !demo,
        },
        demo,
        golden: !demo && goldenCarUnlocked(store.rides) && store.goldenCar,
      });
    },
    [sound],
  );

  /** The save as the unlock rules see it (Unlock All only counts in debug builds). */
  const unlockView = () => {
    const store = useSaveStore.getState();
    return { save: { ...store, unlockAll: debug && store.unlockAll }, roster: friendIds(store.rosterMode) };
  };

  const playRide = (levelId: LevelId) => {
    const store = useSaveStore.getState();
    const { save: view, roster } = unlockView();
    const tutorial = levelId === 'tutorial';
    launch({
      mode: 'ride',
      levelId,
      pair:
        tutorial && store.playerId ? [store.playerId, null] : playablePair(view, roster, store.selectedPair),
      equalStats: store.equalStats,
      rosterMode: store.rosterMode,
      ...(tutorial ? {} : boxConfig(view, roster, levelId)),
    });
  };

  const playEndless = () => {
    const store = useSaveStore.getState();
    const { save: view, roster } = unlockView();
    launch({
      mode: 'endless',
      pair: playablePair(view, roster, store.selectedPair),
      equalStats: store.equalStats,
      rosterMode: store.rosterMode,
    });
  };

  /** An autopiloted run of an open ride with a random pair; never saves anything. */
  const startDemo = () => {
    const open = LEVEL_IDS.filter((id) =>
      isRideUnlocked({ rides: save.rides, unlockAll, tutorialDone: true }, id),
    );
    const pool = [...friendIds(save.rosterMode)];
    const take = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    launch(
      {
        mode: 'ride',
        levelId: open[Math.floor(Math.random() * open.length)] ?? LEVEL_IDS[0],
        pair: [take(), take()],
        rosterMode: save.rosterMode,
      },
      true,
    );
  };

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setScreen('title');
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);
  useEffect(() => () => window.clearTimeout(demoEnd.current), []);

  /** Starts a ride again (or the next one), keeping what the run so far counted. */
  const relaunch = (start: () => void) => {
    commitStats();
    start();
  };

  /** Rides pick the ride first, then the pair (the solo Tutorial skips the pair). */
  const pickRide = (levelId: LevelId, joined: RiderId[] = []) => {
    if (levelId === 'tutorial') return playRide(levelId);
    setPairMode('ride');
    setPairRide(levelId);
    setNewcomers(joined);
    setScreen('pair');
  };

  const quit = (to: MenuScreen) => {
    commitStats();
    setSession(null);
    setFinished(null);
    setShowSettings(false);
    setScreen(to);
  };

  const onEvents = useCallback(
    (events: GameEvent[]) => {
      if (!controller) return;
      const c = text.callouts;
      let next: Omit<Callout, 'id'> | null = null;
      for (const event of events) {
        if (event.type === 'checkpoint') next = { text: c.checkpoint, tone: 'info' };
        else if (event.type === 'letter' && controller.state.letters.length === 5)
          next = { text: c.tarde, tone: 'good' };
        else if (event.type === 'golden') next = { text: c.golden, tone: 'good' };
        else if (event.type === 'buddyBack')
          next = { text: c.buddyBack(RIDERS[event.riderId].name), tone: 'good' };
        else if (event.type === 'buddyLost')
          next = { text: c.buddyLost(RIDERS[event.riderId].name), tone: 'bad' };
        else if (event.type === 'coinBonus')
          next = { text: event.reward === 'shield' ? c.shield : c.hundred, tone: 'good' };
        else if (event.type === 'fail') next = { text: c[event.cause], tone: 'bad' };
        else if (event.type === 'boxBreak')
          next = { text: c.found(RIDERS[event.friendId].name), tone: 'good' };
        else if (event.type === 'countdown') {
          calloutCount.current += 1;
          setCountdown({ id: calloutCount.current, value: event.value });
        } else if (event.type === 'callout') {
          calloutCount.current += 1;
          setPrompt({ id: calloutCount.current, callout: event.id });
        } else if (event.type === 'finish' && session?.demo)
          demoEnd.current = window.setTimeout(leaveDemo, 3000);
      }
      if (next) {
        calloutCount.current += 1;
        setCallout({ ...next, id: calloutCount.current });
      }
    },
    [controller, text, session, leaveDemo],
  );

  const onResult = useCallback(
    (result: GameResult) => {
      if (!session || session.demo) return;
      commitStats();
      const store = useSaveStore.getState();
      const outcome = recordResult(result, session.demo, {
        recordRide: store.recordRide,
        recordEndless: store.recordEndless,
        goldenUnlocked: () => goldenCarUnlocked(useSaveStore.getState().rides),
        secretUnlocked: () => kaflaUnlocked(useSaveStore.getState().rides),
        bestDistanceM: () => useSaveStore.getState().endless.bestDistanceM,
      });
      setFinished({ result, outcome });
    },
    [session, commitStats],
  );

  const toggleMute = () => {
    sound.unlock();
    save.toggleMute();
  };

  const settings = showSettings && (
    <SettingsModal
      preferences={save}
      onToggleMute={toggleMute}
      onVolume={save.setVolume}
      onClose={() => setShowSettings(false)}
    >
      <DisplaySettings showMeters={save.showMeters} onShowMeters={save.setShowMeters} />
    </SettingsModal>
  );

  if (!session || !controller) {
    const player = save.playerId;
    if (!player) {
      return (
        <>
          <NameSelect
            roster={save.rosterMode}
            onPick={(id: FriendId) => {
              sound.unlock();
              save.setPlayer(id);
              setScreen('title');
            }}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'pair') {
      return (
        <PairSelect
          mode={pairMode}
          roster={save.rosterMode}
          save={{ ...save, unlockAll }}
          onPair={save.setSelectedPair}
          onEqualStats={save.setEqualStats}
          onGoldenCar={save.setGoldenCar}
          levelId={pairMode === 'ride' ? pairRide : undefined}
          newcomers={pairMode === 'ride' ? newcomers : []}
          onConfirm={() => (pairMode === 'endless' ? playEndless() : playRide(pairRide))}
          onBack={() => setScreen(pairMode === 'endless' ? 'title' : 'map')}
        />
      );
    }
    if (screen === 'stats') {
      return <StatsScreen save={{ ...save, unlockAll }} onBack={() => setScreen('title')} />;
    }
    if (screen === 'map') {
      return (
        <ParkMap
          save={{ ...save, unlockAll }}
          onPlay={(id) => pickRide(id)}
          onBack={() => setScreen('title')}
          onUnlockAll={debug ? save.setUnlockAll : undefined}
        />
      );
    }
    return (
      <>
        <TitleScreen
          save={{ ...save, unlockAll }}
          player={player}
          onTutorial={() => playRide('tutorial')}
          onRides={() => setScreen('map')}
          onEndless={() => {
            setPairMode('endless');
            setScreen('pair');
          }}
          onHowTo={() => setShowHowTo(true)}
          onStats={() => setScreen('stats')}
          onDemo={startDemo}
          onSettings={() => setShowSettings(true)}
          onReset={save.resetProgress}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  const levelId = session.config.levelId;
  const nextId = levelId ? LEVEL_IDS[LEVEL_IDS.indexOf(levelId) + 1] : undefined;
  const nextOpen =
    nextId !== undefined &&
    isRideUnlocked({ rides: save.rides, unlockAll, tutorialDone: save.tutorialDone }, nextId);
  const result = finished?.result;
  const rideOutcome = finished?.outcome?.kind === 'ride' ? finished.outcome : null;
  /** Friends this ride brought in (not the Tutorial's first partner: there's no pair to choose yet). */
  const joined: RiderId[] = [];
  if (rideOutcome?.update.newFriend && levelId !== 'tutorial') joined.push(rideOutcome.update.newFriend);
  if (rideOutcome?.secretUnlocked) joined.push(SECRET_RIDER);

  return (
    <main
      data-paused={paused}
      className="flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4"
      onPointerDown={() => sound.unlock()}
    >
      <GameCanvas
        key={session.id}
        controller={controller}
        sound={sound}
        golden={session.golden}
        paused={paused}
        onHud={setHud}
        onEvents={onEvents}
        onResult={onResult}
      >
        {hud && (
          <Hud
            hud={hud}
            muted={save.muted}
            equalStats={session.config.equalStats === true}
            showMeters={save.showMeters && !session.demo}
            onPause={() => controller.pause()}
            onToggleMute={toggleMute}
          />
        )}
        <CalloutBanner callout={callout} onDone={() => setCallout(null)} />
        <CountdownBanner countdown={countdown} onDone={() => setCountdown(null)} />
        <TutorialPromptBanner prompt={prompt} onDone={() => setPrompt(null)} />
      </GameCanvas>
      {paused && !finished && (
        <PauseMenu
          onResume={() => controller.resume()}
          onRestart={() => relaunch(() => launch(session.config))}
          onSettings={() => setShowSettings(true)}
          onQuit={() => quit(session.config.mode === 'ride' ? 'map' : 'title')}
        >
          <PauseWhere levelId={levelId ?? null} theme={controller.state.theme} />
          <ControlsCard />
        </PauseMenu>
      )}
      {down && (
        <DownMenu
          cause={hud?.fail ?? null}
          checkpoint={hud?.checkpoint === true}
          onRetry={() => controller.continueRun()}
          onQuit={() => quit('map')}
        />
      )}
      {result?.kind === 'ride' && (
        <RideResults
          result={result}
          outcome={finished?.outcome?.kind === 'ride' ? finished.outcome : null}
          onRetry={() => relaunch(() => launch(session.config))}
          onNext={
            nextId && nextOpen
              ? joined.length > 0
                ? () => {
                    quit('pair');
                    pickRide(nextId, joined);
                  }
                : () => relaunch(() => playRide(nextId))
              : null
          }
          onMap={() => quit('map')}
          onHome={() => quit('title')}
          playerId={save.playerId}
        />
      )}
      {result?.kind === 'endless' && (
        <EndlessResults
          result={result}
          outcome={finished?.outcome?.kind === 'endless' ? finished.outcome : null}
          bestDistanceM={save.endless.bestDistanceM}
          onRetry={() => relaunch(() => launch(session.config))}
          onHome={() => quit('title')}
        />
      )}
      {coarsePointer && !session.demo && !paused && !down && !finished && (
        <TouchControls controller={controller} onPress={() => sound.unlock()} swap={hud?.back != null} />
      )}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
