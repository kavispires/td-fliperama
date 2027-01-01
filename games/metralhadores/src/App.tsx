import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { useLanguage, useTranslation } from '@shared/i18n';
import { RosterGuard } from '@shared/RosterGuard';
import { CreditsRoll } from '@shared/ui/Ending';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { Pause, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import type { SongId } from './audio/soundtrack';
import { CHARACTERS, charactersFor } from './engine/characters';
import { banksKills } from './engine/hordeOptions';
import { newestStage } from './engine/overworld';
import { freshSeed } from './engine/prng';
import {
  type ClearOutcome,
  type Foe,
  hordeBossChoices,
  hordeChoices,
  isStageUnlocked,
  playableCharacters,
  runCharacter,
  stageRescue,
  tonicBottle,
  tonicLevel,
  tonicProgress,
} from './engine/progress';
import { lastWonLock } from './engine/simulation';
import { FINAL_STAGE, STAGES } from './engine/stages';
import { countsForStats, type HeroBook, tallyClear, tallyEvent, tallyStart } from './engine/stats';
import type { CharacterId, GameConfig, GameEvent, HudSnapshot, SaveData } from './engine/types';
import { foeName, stageName } from './i18n/content';
import { metralhadoresText } from './i18n/text';
import { useSaveStore } from './state/useSaveStore';
import { GameCanvas } from './ui/GameCanvas';
import { GameController } from './ui/gameController';
import { HordeOptionsScreen } from './ui/HordeOptions';
import { type Banner, BannerCallout, BossIntroCard, HudOverlay } from './ui/Hud';
import {
  CharacterSelect,
  GameOverOverlay,
  HowToPlay,
  PauseOverlay,
  type RunStats,
  StageClearOverlay,
  Title,
  VictoryOverlay,
  WhoAreYou,
} from './ui/Menus';
import { Overworld } from './ui/Overworld';
import { PickupCallout } from './ui/PickupCallout';
import { type PickupSplash, splashFor } from './ui/pickupSplash';
import { SpriteInspector } from './ui/SpriteInspector';
import { StatsScreen } from './ui/Stats';
import { StorySlides } from './ui/Story';
import { type Story, storyAfterStage, storyBeforeStage } from './ui/storyline';
import { TouchControls } from './ui/TouchControls';
import { TrophyRoom } from './ui/TrophyRoom';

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

/**
 * `pick` asks who plays before a campaign stage (`pickFor`) or a Trophy Room horde; a horde first passes
 * through `hordeOptions` (Trophy Room → options → friend → fight).
 */
type ScreenId = 'title' | 'map' | 'pick' | 'trophies' | 'hordeOptions' | 'stats' | 'sprites';
type PickFor = { kind: 'stage'; stage: number } | { kind: 'horde' };

/** `demo`: the autopilot plays (nothing is saved). */
type Session = { id: number; config: GameConfig; demo?: boolean };

/** What the end-of-stage card shows (recorded exactly once per session). */
/** `kills`: what this run splatted, per mutant or boss (already added to the save's global count). */
type Result =
  | {
      sessionId: number;
      kind: 'won';
      outcome: ClearOutcome;
      stats: RunStats;
      kills: Kills;
      tonicKept?: boolean;
      /** The run's kills earned the friend a free Biotônico: their new level. */
      tonicGift?: number;
      /** A Classic Megamix's first clear gifted the friend a Biotônico: their new level. */
      megamixGift?: number;
    }
  /**
   * `checkpoint`: Try again resumes after the last NO ESCAPE! won (`tonicDrunk`: with this stage's bottle;
   * `tonicDropped`: the stage's bottle already fell, so it won't again).
   */
  | {
      sessionId: number;
      kind: 'lost';
      kills: Kills;
      checkpoint?: Checkpoint;
      tonicGift?: number;
    };
type Checkpoint = { lock: number; tonicDrunk: boolean; tonicDropped: boolean };
type Kills = Partial<Record<Foe, number>>;

/** Story slides on screen: `onFinish` runs once they're done or skipped; `back` leaves before a stage. */
type StoryPlay = { id: number; story: Story; onFinish: () => void; back?: () => void };

/** The save's part of a run: who is in the cage, the friend's Biotônico level and whether a bottle waits. */
type NextPick = { kind: 'next'; stage: number } | { kind: 'retry'; checkpoint?: Checkpoint };

function runExtras(save: SaveData, characterId: CharacterId, stageIndex: number) {
  return {
    rescues: stageRescue(save, stageIndex),
    tonicLevel: tonicLevel(save, characterId),
    tonicBottle: tonicBottle(save, characterId, stageIndex),
    tonicDue: tonicProgress(save, characterId).due,
  };
}

export function App() {
  const rosterMode = useSaveStore((state) => state.save.rosterMode);
  const hasProgress = useSaveStore((state) => state.save.who !== null);
  const resetForRoster = useSaveStore((state) => state.resetForRoster);
  return (
    <RosterGuard savedMode={rosterMode} hasProgress={hasProgress} onReset={resetForRoster}>
      <Metralhadores />
    </RosterGuard>
  );
}

function Metralhadores() {
  const store = useSaveStore();
  const { save } = store;
  const language = useLanguage();
  const text = useTranslation(metralhadoresText);
  const debug = useMemo(() => isDebugMode(), []);
  const [screen, setScreen] = useState<ScreenId>('title');
  const [session, setSession] = useState<Session | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [pickupSplash, setPickupSplash] = useState<PickupSplash | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showVictory, setShowVictory] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  /** After a clear: the stage the player is choosing a friend for, in a modal over the finished run. */
  /** After a campaign run, the friend picker over the result: for the next stage, or a retry after falling. */
  const [nextPick, setNextPick] = useState<NextPick | null>(null);
  const [story, setStoryPlay] = useState<StoryPlay | null>(null);
  const [mapNode, setMapNode] = useState(() => newestStage(useSaveStore.getState().save));
  const [pickFor, setPickFor] = useState<PickFor>({ kind: 'stage', stage: 0 });
  const [hordePick, setHordePick] = useState<Foe[]>([]);
  // Kills and the hero's stats pile up here during a run and reach the save once it ends, so the store
  // isn't written per splat. `pendingHero` is null when nothing counts (the Demo, a cheat horde).
  const pendingKills = useRef<Kills>({});
  const pendingHero = useRef<{ id: CharacterId; campaign: boolean; stats: HeroBook } | null>(null);
  const flushKills = useCallback(() => {
    const counts = pendingKills.current;
    const hero = pendingHero.current;
    pendingKills.current = {};
    if (hero) pendingHero.current = { ...hero, stats: {} };
    const store = useSaveStore.getState();
    if (Object.keys(counts).length) store.recordKills(counts);
    if (hero) {
      store.recordStats(hero.stats);
      store.recordTonicKills(hero.id, hero.stats[hero.id]?.kills ?? 0, hero.campaign);
    }
  }, []);
  const storyCount = useRef(0);
  const setStory = useCallback((play: Omit<StoryPlay, 'id'> | null) => {
    storyCount.current += 1;
    setStoryPlay(play && { ...play, id: storyCount.current });
  }, []);
  const sessionCount = useRef(0);
  const bannerCount = useRef(0);

  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const shortLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');
  const portrait = useMediaQuery('(orientation: portrait)');

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  const controller = useMemo(
    () => (session ? new GameController(session.config, { cheats: debug, demo: session.demo }) : null),
    [session, debug],
  );

  // A run ending any way (quit, retry, leaving the page) banks its kills and stats.
  useEffect(() => {
    if (!session) return;
    pendingHero.current = countsForStats(session.config, session.demo)
      ? { id: session.config.characterId, campaign: !session.config.horde, stats: {} }
      : null;
    if (pendingHero.current?.campaign) tallyStart(pendingHero.current.stats, pendingHero.current.id);
    return flushKills;
  }, [session, flushKills]);
  useEffect(() => {
    window.addEventListener('pagehide', flushKills);
    return () => window.removeEventListener('pagehide', flushKills);
  }, [flushKills]);

  useEffect(() => {
    if (debug && controller) (window as { __metralhadores?: unknown }).__metralhadores = { controller };
  }, [debug, controller]);

  useEffect(() => {
    if (!controller) return;
    controller.onPauseToggle = () => {
      if (controller.paused) {
        controller.resume();
        setPaused(false);
      } else if (!controller.over) {
        controller.pause();
        setPaused(true);
      }
    };
    controller.onMute = () => {
      sound.unlock();
      useSaveStore.getState().toggleMute();
    };
  }, [controller, sound]);

  const runOver = hud?.phase === 'won' || hud?.phase === 'lost';
  const resultReady = !!session && result?.sessionId === session.id && runOver;
  // After a clear the slides wait for the run to end, so they sit where the clear card would.
  const storyOpen = !!story && (!session || resultReady);
  const overlayOpen = showSettings || showHowTo || showVictory || showCredits || storyOpen;
  // Every menu screen is pad-driven; the campaign map reads the pad itself (move, A/Start to enter, B back).
  useGamepadMenu(!session ? screen !== 'map' || overlayOpen : paused || resultReady || overlayOpen);

  const song: SongId = session
    ? hud?.phase === 'won' || hud?.phase === 'rescue' || hud?.phase === 'finale'
      ? 'victory'
      : hud?.phase === 'playing' && hud.overchargeSec > 0
        ? 'rampage'
        : hud?.bossId === 'yvolanda'
          ? 'yvolanda'
          : hud?.bossId || hud?.horde
            ? 'boss'
            : 'stage'
    : showVictory || showCredits
      ? 'victory'
      : 'menu';
  useEffect(() => {
    sound.muted = store.muted;
    sound.setEffectsVolume(store.muted ? 0 : store.effectsVolume / 100);
    const update = () => {
      const level = !session ? 0.5 : paused || runOver ? 0.25 : 0.55;
      sound.setMusic(song, store.muted || document.hidden ? 0 : level * (store.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, store.muted, store.effectsVolume, store.musicVolume, song, session, paused, runOver]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    const onKey = (event: KeyboardEvent) => {
      if (session) return; // The run controller owns M during a stage.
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
  }, [sound, session]);

  const showBanner = useCallback((value: string, tone: Banner['tone']) => {
    bannerCount.current += 1;
    setBanner({ id: bannerCount.current, text: value, tone });
  }, []);

  const begin = useCallback(
    (config: GameConfig, demo = false) => {
      sound.unlock();
      sessionCount.current += 1;
      setHud(null);
      setPaused(false);
      setResult(null);
      setBanner(null);
      setPickupSplash(null);
      setNextPick(null);
      // A campaign run is the round a fallen friend sits out, so they're back for the one after.
      if (!demo && !config.horde) {
        useSaveStore.getState().restCharacter(null);
        useSaveStore.getState().recordDebut(config.characterId, config.stageIndex);
      }
      setSession({ id: sessionCount.current, config, demo });
    },
    [sound],
  );

  const launch = useCallback(
    (stageIndex: number) => {
      const state = useSaveStore.getState().save;
      if (!isStageUnlocked(state, stageIndex)) return;
      const characterId = runCharacter(state);
      begin({ characterId, stageIndex, seed: freshSeed(), ...runExtras(state, characterId, stageIndex) });
    },
    [begin],
  );

  /**
   * A Trophy Room horde: a quick stage on the chosen (or a random) unlocked stage's scenery with only the
   * picked mutants, then the picked mini-bosses one after another, played with the horde options; nothing
   * but kills is saved (and not even those for Mighty or Can't die runs).
   */
  const launchHorde = () => {
    const state = useSaveStore.getState().save;
    const kinds = hordeChoices(state).filter((kind) => hordePick.includes(kind));
    const bosses = hordeBossChoices(state).filter((id) => hordePick.includes(id));
    if (!kinds.length && !bosses.length) return;
    const characterId = runCharacter(state, false);
    const { hordeOptions, hordeScenery } = useSaveStore.getState();
    const stages = STAGES.map((_, i) => i).filter((i) => isStageUnlocked(state, i));
    const stageIndex =
      hordeScenery !== null && stages.includes(hordeScenery)
        ? hordeScenery
        : (stages[Math.floor(Math.random() * stages.length)] ?? 0);
    begin({
      characterId,
      stageIndex,
      seed: freshSeed(),
      horde: kinds,
      hordeBosses: bosses,
      hordeOptions,
      rescues: null,
      tonicLevel: tonicLevel(state, characterId),
      tonicBottle: false,
    });
  };

  const names = (stageIndex: number) => {
    const spec = STAGES[stageIndex];
    const friendId = stageRescue(useSaveStore.getState().save, stageIndex);
    return {
      stage: stageName(language, spec.id),
      boss: spec.bossId ? foeName(language, spec.bossId) : '',
      friend: friendId ? { id: friendId, name: CHARACTERS[friendId].name } : null,
    };
  };

  /** Launches a stage from the stage select or the clear card, after its story slides. */
  const playStage = (stageIndex: number, back: () => void) => {
    const state = useSaveStore.getState().save;
    if (!isStageUnlocked(state, stageIndex)) return;
    const heroId = runCharacter(state);
    const { stage, boss, friend } = names(stageIndex);
    const slides = storyBeforeStage(
      text.story,
      state.storySeen,
      { id: heroId, name: CHARACTERS[heroId].name },
      stageIndex,
      { stage, boss, caged: friend },
      charactersFor(state.rosterMode),
    );
    setStory({
      story: slides,
      onFinish: () => launch(stageIndex),
      back: () => {
        setStory(null);
        back();
      },
    });
  };

  const finishStory = () => {
    if (!story) return;
    store.markStorySeen(story.story.keys);
    setStory(null);
    story.onFinish();
  };

  const toScreen = (next: ScreenId) => {
    if (next === 'map') setMapNode((node) => (isStageUnlocked(save, node) ? node : newestStage(save)));
    setStory(null);
    setNextPick(null);
    setSession(null);
    setResult(null);
    setPaused(false);
    setBanner(null);
    setPickupSplash(null);
    setScreen(next);
  };

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setResult(null);
    setPaused(false);
    setBanner(null);
    setPickupSplash(null);
    setScreen('title');
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);

  /** The autopilot runs a stage already reached with a friend already rescued; nothing is saved. */
  const startDemo = () => {
    const state = useSaveStore.getState().save;
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
    const stages = STAGES.map((_, i) => i).filter((i) => isStageUnlocked(state, i));
    const stageIndex = pick(stages.length ? stages : [0]);
    const characterId = pick(playableCharacters(state));
    begin(
      {
        characterId,
        stageIndex,
        seed: freshSeed(),
        ...runExtras(state, characterId, stageIndex),
        // The demo saves nothing, so it never finds a bottle.
        tonicBottle: false,
      },
      true,
    );
  };

  const onEvents = (events: GameEvent[]) => {
    if (!controller || !session) return;
    const b = text.banners;
    const { state } = controller;
    const splash = splashFor(events, state, text.pickups, text.perks);
    if (splash) setPickupSplash({ ...splash, key: Date.now() });
    for (const e of events) {
      const counting = pendingHero.current;
      if (counting) tallyEvent(counting.stats, counting.id, e);
      switch (e.type) {
        case 'stage_start':
          if (state.stage.horde) showBanner(b.horde, 'alarm');
          else
            showBanner(
              b.stage(e.stageIndex + 1, stageName(language, STAGES[e.stageIndex].id).toUpperCase()),
              'stage',
            );
          break;
        case 'kill':
          if (!session.demo && banksKills(session.config.hordeOptions))
            pendingKills.current[e.kind] = (pendingKills.current[e.kind] ?? 0) + 1;
          break;
        case 'lock':
          if (e.tag === 3) showBanner(b.finalHorde, 'boss');
          else showBanner(e.tag === 1 ? b.ambush : b.noEscape, 'alarm');
          break;
        case 'checkpoint':
          if (!session.demo) useSaveStore.getState().recordTonicDue(session.config.characterId, e.due);
          break;
        case 'tonic_drop':
          if (!session.demo) useSaveStore.getState().recordTonicDue(session.config.characterId, 0);
          break;
        case 'boss_fight':
          showBanner(b.boss(foeName(language, e.bossId).toUpperCase()), 'boss');
          break;
        case 'boss_phase':
          if (state.bossId === 'yvolanda' && e.phase >= 2)
            showBanner(e.phase === 2 ? b.phase2 : b.phase3, 'boss');
          break;
        case 'boss_defeated':
          if (state.stage.rescues) showBanner(b.smash, 'good');
          break;
        case 'rescue': {
          showBanner(b.rescued(CHARACTERS[e.characterId].name.toUpperCase()), 'good');
          break;
        }
        case 'player_down':
          showBanner(b.down, 'bad');
          break;
        case 'stage_clear':
        case 'game_over':
          if (session.demo) {
            window.clearTimeout(demoEnd.current);
            demoEnd.current = window.setTimeout(leaveDemo, 3000);
          } else if (result?.sessionId !== session.id) {
            const kills = { ...pendingKills.current };
            const hero = session.config.characterId;
            const levelBefore = tonicLevel(useSaveStore.getState().save, hero);
            const run = pendingHero.current;
            if (e.type === 'stage_clear' && run?.campaign) tallyClear(run.stats, run.id, e.score);
            flushKills();
            const levelAfter = tonicLevel(useSaveStore.getState().save, hero);
            const tonicGift = levelAfter > levelBefore ? levelAfter : undefined;
            if (e.type === 'game_over') {
              // A friend who falls in the campaign must sit the next round out.
              if (!session.config.horde) useSaveStore.getState().restCharacter(session.config.characterId);
              const lock = lastWonLock(state);
              const checkpoint =
                lock === null
                  ? undefined
                  : {
                      lock,
                      tonicDrunk: state.player.tonic > (session.config.tonicLevel ?? 0),
                      tonicDropped: state.tonicDropped,
                    };
              setResult({ sessionId: session.id, kind: 'lost', kills, checkpoint, tonicGift });
              break;
            }
            const stats = {
              time: e.time,
              kills: state.kills,
              bestCombo: state.bestCombo,
              hits: state.hitsTaken,
              score: e.score,
            };
            if (state.stage.horde) {
              // Hordes are just for fun: no progress, no best score, no story.
              const outcome = {
                save: useSaveStore.getState().save,
                gift: false,
                rescued: null,
                newlyUnlocked: false,
                newBest: false,
                gameComplete: false,
              };
              setResult({ sessionId: session.id, kind: 'won', outcome, stats, kills, tonicGift });
            } else {
              const outcome = useSaveStore.getState().recordClear(e.stageIndex, e.score, hero);
              const megamixGift = outcome.gift ? tonicLevel(useSaveStore.getState().save, hero) : undefined;
              const tonicKept = state.player.tonic > (session.config.tonicLevel ?? 0);
              if (tonicKept) useSaveStore.getState().recordTonic(state.player.characterId, e.stageIndex);
              setMapNode(Math.min(FINAL_STAGE, e.stageIndex + (outcome.gameComplete ? 0 : 1)));
              setResult({
                sessionId: session.id,
                kind: 'won',
                outcome,
                stats,
                kills,
                tonicKept,
                tonicGift,
                megamixGift,
              });
              // Every clear of the last stage ends the game again: the victory card, then the credits.
              if (e.stageIndex === FINAL_STAGE) setShowVictory(true);
              const { stage, boss, friend } = names(e.stageIndex);
              const after = useSaveStore.getState().save;
              setStory({
                story: storyAfterStage(
                  text.story,
                  after.storySeen,
                  e.stageIndex,
                  { stage, boss, rescued: friend },
                  charactersFor(after.rosterMode),
                ),
                onFinish: () => {},
              });
            }
          }
          break;
        default:
          break;
      }
    }
  };

  const gooSettings = (
    <label className="flex w-full cursor-pointer items-start gap-2 text-left text-sm">
      <input
        type="checkbox"
        checked={save.exaggeratedGoo}
        onChange={(event) => store.setExaggeratedGoo(event.currentTarget.checked)}
        className="mt-1 accent-accent"
      />
      <span>
        <span className="font-black">{text.settings.goo}</span>
        <span className="block text-xs text-white/65">{text.settings.gooHint}</span>
      </span>
    </label>
  );

  const settings = showSettings && (
    <SettingsModal
      preferences={store}
      onToggleMute={() => {
        sound.unlock();
        store.toggleMute();
      }}
      onVolume={store.setVolume}
      onClose={() => setShowSettings(false)}
    >
      {gooSettings}
      {debug && (
        <label className="flex w-full cursor-pointer items-center gap-2 text-left text-sm">
          <input
            type="checkbox"
            checked={save.unlockAllPartyMode}
            onChange={(event) => store.setUnlockAll(event.currentTarget.checked)}
            className="accent-accent"
          />
          {text.title.unlockAll}
        </label>
      )}
    </SettingsModal>
  );

  if (!session || !controller) {
    if (!save.who) {
      return (
        <>
          <WhoAreYou
            onPick={(id: CharacterId) => {
              sound.unlock();
              store.setWho(id);
              store.selectCharacter(id);
              setScreen('title');
            }}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'sprites' && debug) return <SpriteInspector onClose={() => setScreen('title')} />;
    if (screen === 'map') {
      return (
        <>
          <Overworld
            save={save}
            node={mapNode}
            heroId={runCharacter(save)}
            active={!showSettings}
            onNode={setMapNode}
            onEnter={(stage) => {
              sound.unlock();
              setPickFor({ kind: 'stage', stage });
              setScreen('pick');
            }}
            onTitle={() => setScreen('title')}
          />
          {settings}
          <HubLink />
        </>
      );
    }
    if (screen === 'trophies') {
      return (
        <>
          <TrophyRoom
            save={save}
            picked={hordePick}
            onPick={setHordePick}
            onFight={() => {
              sound.unlock();
              setPickFor({ kind: 'horde' });
              setScreen('hordeOptions');
            }}
            onBack={() => setScreen('title')}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'stats') {
      return (
        <>
          <StatsScreen save={save} onBack={() => setScreen('title')} />
          <HubLink />
        </>
      );
    }
    if (screen === 'hordeOptions') {
      return (
        <>
          <HordeOptionsScreen
            save={save}
            options={store.hordeOptions}
            scenery={store.hordeScenery}
            mutants={hordeChoices(save).some((kind) => hordePick.includes(kind))}
            onChange={store.setHordeOptions}
            onNext={() => setScreen('pick')}
            onBack={() => setScreen('trophies')}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'pick') {
      const back = () => setScreen(pickFor.kind === 'horde' ? 'hordeOptions' : 'map');
      return (
        <>
          <CharacterSelect
            save={save}
            horde={pickFor.kind === 'horde'}
            onPick={store.selectCharacter}
            onNext={() => (pickFor.kind === 'horde' ? launchHorde() : playStage(pickFor.stage, () => {}))}
            onBack={back}
          />
          {story && (
            <StorySlides key={story.id} story={story.story} onDone={finishStory} onBack={story.back} />
          )}
          <HubLink />
        </>
      );
    }
    return (
      <>
        <Title
          save={save}
          debugTools={debug}
          onCampaign={() => {
            sound.unlock();
            toScreen('map');
          }}
          onTrophies={() => {
            sound.unlock();
            setScreen('trophies');
          }}
          onStats={() => setScreen('stats')}
          onDemo={startDemo}
          onSettings={() => setShowSettings(true)}
          onHowTo={() => setShowHowTo(true)}
          onInspector={() => setScreen('sprites')}
          onUnlockAll={store.setUnlockAll}
          onReset={() => {
            store.resetSave();
            setScreen('title');
          }}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  const { config } = session;
  const finished = resultReady ? result : null;
  // A retry re-reads the save: a bottle drunk on the failed run is already part of the friend.
  const retry = () =>
    begin({
      ...config,
      seed: freshSeed(),
      ...runExtras(useSaveStore.getState().save, config.characterId, config.stageIndex),
      ...((session.demo || config.horde) && { tonicBottle: false }),
    });
  // A campaign retry goes through the picker (the fallen friend needs to recover); a death past a NO ESCAPE!
  // resumes right after the last one won. A bottle drunk on the failed run stays with that friend.
  const replayWithPick = (pick: Exclude<NextPick, { kind: 'next' }>) => {
    const save = useSaveStore.getState().save;
    const characterId = runCharacter(save);
    const checkpoint = pick.kind === 'retry' ? pick.checkpoint : undefined;
    begin({
      ...config,
      characterId,
      seed: freshSeed(),
      ...runExtras(save, characterId, config.stageIndex),
      ...(checkpoint && {
        ...(checkpoint.tonicDropped && { tonicBottle: false }),
        checkpoint: checkpoint.lock,
        tonicDrunk: checkpoint.tonicDrunk && characterId === config.characterId,
      }),
    });
  };
  const horde = !!config.horde;
  const leave = () => toScreen(horde ? 'trophies' : 'map');
  let overlay = null;
  if (storyOpen && story) {
    overlay = <StorySlides key={story.id} story={story.story} onDone={finishStory} onBack={story.back} />;
  } else if (finished && nextPick) {
    overlay = (
      <CharacterSelect
        modal
        save={save}
        onPick={store.selectCharacter}
        onNext={() => {
          setNextPick(null);
          if (nextPick.kind === 'next') playStage(nextPick.stage, () => toScreen('map'));
          else replayWithPick(nextPick);
        }}
        onBack={() => setNextPick(null)}
      />
    );
  } else if (finished?.kind === 'won' && showCredits) {
    overlay = <CreditsRoll onDone={() => setShowCredits(false)} />;
  } else if (finished?.kind === 'won' && showVictory) {
    overlay = (
      <VictoryOverlay
        onContinue={() => {
          setShowVictory(false);
          setShowCredits(true);
        }}
      />
    );
  } else if (finished?.kind === 'won') {
    overlay = (
      <StageClearOverlay
        outcome={finished.outcome}
        stats={finished.stats}
        kills={finished.kills}
        tonicKept={finished.tonicKept ? CHARACTERS[config.characterId].name : undefined}
        tonicGift={finished.tonicGift ? { id: config.characterId, level: finished.tonicGift } : undefined}
        megamixGift={
          finished.megamixGift ? { id: config.characterId, level: finished.megamixGift } : undefined
        }
        hasNext={!horde && config.stageIndex < FINAL_STAGE}
        onNext={() => setNextPick({ kind: 'next', stage: config.stageIndex + 1 })}
        onReplay={retry}
        onStages={leave}
        horde={horde}
      />
    );
  } else if (finished?.kind === 'lost') {
    const { checkpoint } = finished;
    overlay = (
      <GameOverOverlay
        kills={finished.kills}
        checkpoint={!!checkpoint}
        tonicGift={finished.tonicGift ? { id: config.characterId, level: finished.tonicGift } : undefined}
        onRetry={horde ? retry : () => setNextPick({ kind: 'retry', checkpoint })}
        onStages={leave}
        horde={horde}
      />
    );
  }

  return (
    <main
      className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4 ${
        coarsePointer && shortLandscape ? 'pr-44! pl-44!' : ''
      }`}
      data-paused={paused}
      onPointerDown={() => sound.unlock()}
    >
      {coarsePointer && portrait && (
        <p className="flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-xs text-white/80">
          <Smartphone className="size-4 rotate-90" aria-hidden="true" /> {text.touch.rotate}
        </p>
      )}
      <GameCanvas
        key={session.id}
        controller={controller}
        sound={sound}
        exaggeratedGoo={save.exaggeratedGoo}
        onHud={setHud}
        onEvents={onEvents}
      >
        <HudOverlay hud={hud} />
        <BossIntroCard hud={hud} />
        <BannerCallout banner={banner} onDone={() => setBanner(null)} />
        {pickupSplash && <PickupCallout splash={pickupSplash} onDone={() => setPickupSplash(null)} />}
        {!runOver && !session.demo && (
          <button
            type="button"
            aria-label={text.hud.pause}
            onClick={() => controller.togglePause()}
            className="absolute top-1 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/45 p-1.5 text-white/85 hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-accent-bright"
          >
            <Pause className="size-4" aria-hidden="true" />
          </button>
        )}
      </GameCanvas>
      {coarsePointer && !runOver && !session.demo && (
        <TouchControls
          controller={controller}
          onPress={() => sound.unlock()}
          overlay={shortLandscape}
          fire={config.hordeOptions?.firing === 'hold'}
        />
      )}
      {paused && !showSettings && (
        <PauseOverlay
          subtitle={(() => {
            const name = stageName(language, STAGES[config.stageIndex].id);
            return horde ? text.pause.horde(name) : text.pause.stage(config.stageIndex + 1, name);
          })()}
          goo={save.exaggeratedGoo}
          onToggleGoo={() => store.setExaggeratedGoo(!save.exaggeratedGoo)}
          onResume={() => controller.togglePause()}
          onRetry={retry}
          onSettings={() => setShowSettings(true)}
          onQuit={leave}
        />
      )}
      {overlay}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
