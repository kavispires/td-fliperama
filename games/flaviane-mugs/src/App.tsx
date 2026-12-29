import { DemoBadge, useDemoExit } from '@shared/demo';
import { connectedGamepad } from '@shared/gamepad';
import { HubLink } from '@shared/HubLink';
import { useLanguage, useTranslation } from '@shared/i18n';
import { getRosterMode } from '@shared/rosterMode';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { RotateCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { sound } from './audio/soundEngine';
import { autopilotKitchen } from './engine/autopilot';
import { CITIES } from './engine/cities';
import { stopClear } from './engine/progression';
import type { DaySetup } from './engine/simulation';
import { clampLevel } from './engine/toppings';
import type { ToppingLevel } from './engine/types';
import { activeFriends, type Friend } from './i18n/content';
import { text } from './i18n/text';
import { useSaveStore } from './state/useSaveStore';
import { useSessionStore } from './state/useSessionStore';
import { GameStage } from './ui/GameStage';
import {
  CityMap,
  DailyReport,
  DayFailed,
  gameTitle,
  HowToPlay,
  KitchenSetup,
  MODES,
  TitleScreen,
  UnlockScreen,
} from './ui/Menus';

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

interface UnlockInfo {
  options: string[];
  landslide: boolean;
  cityTotal: number;
  isRecord: boolean;
  endorser: Friend | null;
}

function defaultAssignment(count: number, saved: string[] | undefined, options: string[]): string[] {
  const result: string[] = [];
  for (const id of saved ?? []) {
    if (result.length < count && options.includes(id) && !result.includes(id)) result.push(id);
  }
  for (const id of options) {
    if (result.length >= count) break;
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

/** Seconds the Demo lingers on its end-of-day banner before returning to the title. */
const DEMO_OUTRO_MS = 1500;

/**
 * A Demo day: a random mode on a random open stop, stocked like the balance bot (best products first).
 * Uses the player's catalog and levels but never writes the save.
 */
export function demoSetup(
  save: { unlockedCity: number; ownedToppings: string[]; toppingLevels: Record<string, number> },
  random: () => number = Math.random,
): DaySetup {
  const pick = (count: number) => Math.min(count - 1, Math.floor(random() * count));
  const mode = MODES[pick(MODES.length)].id;
  const cityIndex = pick(Math.min(save.unlockedCity, CITIES.length - 1) + 1);
  const dayNumber = (pick(3) + 1) as 1 | 2 | 3;
  const levels = Object.fromEntries(save.ownedToppings.map((id) => [id, clampLevel(save.toppingLevels[id])]));
  const kitchenToppings = autopilotKitchen(save.ownedToppings, levels, CITIES[cityIndex].kitchenSlots.length);
  return {
    mode,
    cityIndex,
    dayNumber,
    kitchenToppings,
    toppingLevels: Object.fromEntries(
      kitchenToppings.map((id) => [id, clampLevel(levels[id]) as ToppingLevel]),
    ),
  };
}

function randomEndorser(): Friend | null {
  const friends = activeFriends(getRosterMode());
  return friends[Math.floor(Math.random() * friends.length)] ?? null;
}

export function App() {
  const session = useSessionStore();
  const save = useSaveStore();
  const t = useTranslation(text).stage;
  const language = useLanguage();
  const [showHowTo, setShowHowTo] = useState(false);
  const [assignment, setAssignment] = useState<string[]>([]);
  const [unlockInfo, setUnlockInfo] = useState<UnlockInfo | null>(null);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [stagePaused, setStagePaused] = useState(false);
  const [demo, setDemo] = useState<{ setup: DaySetup; key: number } | null>(null);
  const portraitPhone = useMediaQuery('(orientation: portrait) and (max-width: 760px)');

  const kitchenOptions = save.ownedToppings;
  const levels = useMemo(() => {
    const result: Record<string, number> = {};
    for (const id of kitchenOptions) result[id] = clampLevel(save.toppingLevels[id]);
    return result;
  }, [kitchenOptions, save.toppingLevels]);

  const city = CITIES[session.cityIndex];

  useEffect(() => {
    sound.muted = save.muted;
  }, [save.muted]);

  useEffect(() => {
    sound.setVolumes(save.musicVolume, save.effectsVolume);
  }, [save.musicVolume, save.effectsVolume]);

  // Keyboard-only and pad-only players get sound too: unlock on the first key or fresh pad button.
  useEffect(() => {
    const unlock = () => sound.unlock();
    let raf = 0;
    let held: boolean[] = [];
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const pressed = connectedGamepad()?.buttons.map((button) => button.pressed) ?? [];
      if (pressed.some((down, index) => down && !held[index])) sound.unlock();
      held = pressed;
    };
    raf = requestAnimationFrame(poll);
    window.addEventListener('keydown', unlock);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    document.title = `${gameTitle(language)} · TD Fliperama`;
  }, [language]);

  const inStage = session.screen === 'playing' || demo !== null;
  useGamepadMenu(!inStage || showSettings || stagePaused);

  const demoOutro = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoOutro.current);
    setDemo(null);
  }, []);
  useDemoExit(demo !== null, leaveDemo);
  useEffect(() => () => window.clearTimeout(demoOutro.current), []);
  const startDemo = () => {
    setShowHowTo(false);
    setDemo((was) => ({ setup: demoSetup(save), key: (was?.key ?? 0) + 1 }));
  };

  useEffect(() => {
    if (session.screen !== 'kitchen_setup') return;
    setAssignment(defaultAssignment(city.kitchenSlots.length, save.kitchenSetups[city.id], kitchenOptions));
  }, [session.screen, city, kitchenOptions, save.kitchenSetups]);

  const assign = (slot: number, id: string) => {
    const next = [...assignment];
    const other = next.indexOf(id);
    if (other >= 0) next[other] = next[slot];
    next[slot] = id;
    setAssignment(next);
    save.saveKitchenSetup(city.id, next);
  };

  const daySetup: DaySetup = {
    mode: session.mode,
    cityIndex: session.cityIndex,
    dayNumber: session.dayNumber,
    kitchenToppings: assignment,
    toppingLevels: Object.fromEntries(
      assignment.map((id) => [id, clampLevel(save.toppingLevels[id]) as ToppingLevel]),
    ),
  };

  /** Day 3's report leads straight into the stop's commercial break (the unlock screen). */
  const nextFromReport = () => {
    if (session.dayNumber === 3) {
      const clear = stopClear(
        session.cityIndex,
        save.ownedToppings,
        session.dayResults.map((r) => r.total),
      );
      const isRecord = save.recordCity(session.mode, city.id, session.cityIndex, clear.cityTotal);
      setUnlockInfo({ ...clear, isRecord, endorser: randomEndorser() });
    }
    session.nextDay();
  };

  let content: React.ReactNode = null;
  switch (demo ? 'demo' : session.screen) {
    case 'demo':
      content = demo && (
        <GameStage
          key={`demo-${demo.key}`}
          setup={demo.setup}
          muted={save.muted}
          coach={false}
          demo
          onToggleMute={save.toggleMute}
          onFinish={() => {
            demoOutro.current = window.setTimeout(leaveDemo, DEMO_OUTRO_MS);
          }}
          onRestart={leaveDemo}
          onSettings={leaveDemo}
          onQuit={leaveDemo}
        />
      );
      break;
    case 'title':
      content = (
        <TitleScreen
          mode={session.mode}
          ownedCount={save.ownedToppings.length}
          unlockedCity={save.unlockedCity}
          stopsCleared={save.clearedCities.length}
          onMode={session.chooseMode}
          onHowTo={() => setShowHowTo(true)}
          onDemo={startDemo}
          onSettings={() => setShowSettings(true)}
          onReset={() => {
            save.resetProgress();
            session.go('title');
          }}
        />
      );
      break;
    case 'city_map':
      content = (
        <CityMap
          mode={session.mode}
          unlockedCity={save.unlockedCity}
          bestScores={save.bestCityScores[session.mode]}
          onMode={session.chooseMode}
          onCity={session.startCity}
          onBack={() => session.go('title')}
        />
      );
      break;
    case 'kitchen_setup':
      content = (
        <KitchenSetup
          mode={session.mode}
          cityIndex={session.cityIndex}
          dayNumber={session.dayNumber}
          assignment={assignment}
          options={kitchenOptions}
          levels={levels}
          onAssign={assign}
          onStart={session.startDay}
          onBack={() => session.go('city_map')}
        />
      );
      break;
    case 'playing':
      content = (
        <GameStage
          key={session.runKey}
          setup={daySetup}
          muted={save.muted}
          coach={session.mode === 'speed' && session.cityIndex === 0 && session.dayNumber === 1}
          onToggleMute={save.toggleMute}
          onFinish={(result, outcome) => {
            save.applyDayResult(result);
            session.finishDay(result, outcome);
          }}
          onRestart={session.startDay}
          onSettings={() => setShowSettings(true)}
          onQuit={() => session.go('city_map')}
          onPauseChange={setStagePaused}
        />
      );
      break;
    case 'report':
      content = session.lastResult && <DailyReport result={session.lastResult} onNext={nextFromReport} />;
      break;
    case 'failed':
      content = session.lastResult && (
        <DayFailed
          result={session.lastResult}
          onRetry={() => session.go('kitchen_setup')}
          onTowns={() => session.go('city_map')}
        />
      );
      break;
    case 'unlock':
      content = unlockInfo && (
        <UnlockScreen
          cityIndex={session.cityIndex}
          dayTotals={session.dayResults.map((r) => r.total)}
          landslide={unlockInfo.landslide}
          cityTotal={unlockInfo.cityTotal}
          isRecord={unlockInfo.isRecord}
          options={unlockInfo.options}
          endorser={unlockInfo.endorser}
          stopsCleared={save.clearedCities.length}
          onPick={(id) => {
            if (id) save.unlockTopping(id);
            session.go('city_map');
          }}
        />
      );
      break;
  }

  return (
    <div onPointerDown={() => sound.unlock()}>
      {inStage ? (
        <main className="stage-safe flex h-dvh flex-col items-center gap-2 overflow-hidden">
          {portraitPhone && !rotateDismissed && (
            <div className="flex w-full items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold">
              <RotateCw size={18} className="shrink-0 text-accent-bright" />
              {t.rotate}
              <button
                type="button"
                className="-my-2 ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/15"
                onClick={() => setRotateDismissed(true)}
                aria-label={t.dismiss}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {content}
        </main>
      ) : (
        content
      )}
      {!demo && (session.screen === 'title' || session.screen === 'city_map') && <HubLink />}
      {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
      {showSettings && (
        <SettingsModal
          preferences={save}
          onToggleMute={() => {
            sound.unlock();
            save.toggleMute();
          }}
          onVolume={save.setVolume}
          onClose={() => setShowSettings(false)}
        />
      )}
      {demo && <DemoBadge />}
    </div>
  );
}
