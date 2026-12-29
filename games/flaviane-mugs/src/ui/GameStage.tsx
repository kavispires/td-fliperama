import { useControls } from '@shared/controls';
import { connectedGamepad, PAD_START, STICK_DEADZONE } from '@shared/gamepad';
import { useLanguage, useTranslation } from '@shared/i18n';
import { PauseMenu } from '@shared/ui/kit';
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MapBackdrop } from '../art/MapBackdrop';
import { type SpokespersonExpression, spokespersonExpression } from '../art/spokespersonSheet';
import { ToppingGlyph } from '../art/ToppingIcon';
import { sound } from '../audio/soundEngine';
import { autopilotAction, DEFAULT_AUTOPILOT } from '../engine/autopilot';
import { MAP_HEIGHT, MAP_WIDTH, TOP_BAR_HEIGHT } from '../engine/constants';
import {
  computeDayResult,
  createInitialState,
  type DaySetup,
  dispatchAction,
  drainEvents,
  stepSimulation,
  toHudSnapshot,
} from '../engine/simulation';
import type { DayResult, GameAction, GameEvent, GameState, Point } from '../engine/types';
import { MODE_TEXT, productName, stopName, tierName } from '../i18n/content';
import { text } from '../i18n/text';
import { PIP_HEIGHT, PIP_WIDTH, SpokespersonCam, TICKER_HEIGHT, Ticker } from './Broadcast';
import { ControlsCard } from './controlBindings';
import {
  CURSOR_SPEED,
  collectTargets,
  findDirectionalTarget,
  findNearestCollectible,
  findNextCycleTarget,
  findSnapTarget,
  type NavTarget,
  snapContext,
} from './cursorNav';
import { BottomTray, money, TopBar } from './GameHud';
import { MapLayer, type Popup } from './MapLayer';
import { ScaledStage, svgPoint } from './ScaledStage';

interface Banner {
  text: string;
  sub?: string;
  ttl: number;
  tone: 'gold' | 'red' | 'blue' | 'green';
}

const BANNER_TONE: Record<Banner['tone'], string> = {
  gold: 'from-amber-300 to-orange-500 text-[#78350f]',
  red: 'from-rose-500 to-red-700 text-white',
  blue: 'from-sky-400 to-indigo-600 text-white',
  green: 'from-emerald-400 to-teal-600 text-white',
};

export interface GameStageProps {
  setup: DaySetup;
  muted: boolean;
  coach: boolean;
  /** Title-screen Demo: the balance bot's autopilot dispatches every call. */
  demo?: boolean;
  onToggleMute: () => void;
  onFinish: (result: DayResult, outcome: 'complete' | 'failed') => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
  /** Tells the app when the pause menu opens or closes (gamepad menus run only then). */
  onPauseChange?: (paused: boolean) => void;
}

type StageText = (typeof text)['en']['stage'];

function coachHint(state: GameState, t: StageText): string | null {
  if (state.phase !== 'playing') return null;
  if (state.tips.length > 0 && !state.held) return t.coachTip;
  if (state.held) return t.coachHeld;
  if (state.orders.length > 0) return t.coachOrder;
  return null;
}

const REACTION_TIME = 1.4;

/** Whether anything clickable sits under the LIVE cam in the map's top-right corner. */
function underCam(state: GameState): boolean {
  const left = MAP_WIDTH - PIP_WIDTH - 40;
  const bottom = PIP_HEIGHT + 60;
  const covered = (x: number, y: number) => x > left && y < bottom;
  return (
    state.orders.some((order) => {
      const slot = state.city.customerSlots.find((s) => s.id === order.slotId);
      return slot ? covered(slot.x, slot.y) : false;
    }) ||
    state.kitchens.some((kitchen) => covered(kitchen.x, kitchen.y)) ||
    state.tips.some((tip) => covered(tip.x, tip.y)) ||
    (state.police ? covered(state.police.x, state.police.y) : false) ||
    (state.blimp?.drops.some((drop) => covered(drop.x, drop.y)) ?? false)
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** WASD (by position, so any layout) and the arrows steer the aiming reticle. */
const MOVE_KEYS: Record<string, Point> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** Standard-mapping pad buttons used in play (Start is `PAD_START`). */
const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, view: 8 } as const;
const PAD_DIRECTIONS: Array<[number, Point]> = [
  [12, { x: 0, y: -1 }],
  [13, { x: 0, y: 1 }],
  [14, { x: -1, y: 0 }],
  [15, { x: 1, y: 0 }],
];
/** Seconds between D-pad hops while a direction is held. */
const HOP_REPEAT = 0.18;

const isLive = (state: GameState) => state.phase === 'playing' || state.phase === 'blimp';
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * The keyboard / pad aiming reticle. Free movement snaps onto the best node nearby; Tab, the D-pad and
 * LB / RB lock onto a node (following it as it moves) until the player steers again.
 */
function createNavigator(state: GameState, act: (action: GameAction) => boolean) {
  const nav = {
    cursor: { x: MAP_WIDTH / 2, y: MAP_HEIGHT * 0.55 },
    visible: false,
    lockId: null as string | null,
    target: null as NavTarget | null,
    lastBay: -1,
    hide() {
      nav.visible = false;
      nav.lockId = null;
      nav.target = null;
    },
    refresh() {
      if (!nav.visible) return;
      const targets = collectTargets(state);
      const locked = nav.lockId ? targets.find((target) => target.id === nav.lockId) : undefined;
      if (locked) {
        nav.cursor = { x: locked.x, y: locked.y };
        nav.target = locked;
        return;
      }
      nav.lockId = null;
      nav.target = findSnapTarget(nav.cursor, targets, snapContext(state));
    },
    move(dx: number, dy: number) {
      nav.visible = true;
      nav.lockId = null;
      nav.cursor = {
        x: clamp(nav.cursor.x + dx, 0, MAP_WIDTH),
        y: clamp(nav.cursor.y + dy, 0, MAP_HEIGHT),
      };
    },
    jumpTo(target: NavTarget | null) {
      nav.visible = true;
      if (!target) return;
      nav.lockId = target.id;
      nav.cursor = { x: target.x, y: target.y };
      nav.target = target;
      if (target.kind === 'kitchen') nav.lastBay = target.refId;
    },
    cycle(reverse: boolean) {
      const held = state.held;
      const productId = held && !held.isCriminal ? held.toppingId : undefined;
      const current = nav.visible ? (nav.target?.id ?? null) : null;
      nav.jumpTo(findNextCycleTarget(current, collectTargets(state), productId, reverse));
    },
    hop(direction: Point) {
      const from = nav.visible ? (nav.target ?? nav.cursor) : nav.cursor;
      nav.jumpTo(findDirectionalTarget(from, direction, collectTargets(state), nav.target?.id));
    },
    /** Steps between packing bays: from the highlighted bay, else the last one visited. */
    bay(step: number) {
      const count = state.kitchens.length;
      if (count === 0) return;
      const base = nav.visible && nav.target?.kind === 'kitchen' ? nav.target.refId : nav.lastBay;
      const index = base < 0 ? (step > 0 ? 0 : count - 1) : (base + step + count) % count;
      nav.jumpTo(collectTargets(state).find((target) => target.id === `kitchen:${index}`) ?? null);
    },
    highlightedBay(): number | null {
      if (nav.visible && nav.target?.kind === 'kitchen') return nav.target.refId;
      return nav.lastBay >= 0 ? nav.lastBay : null;
    },
    /** Takes the order, ships to the bay or desk, or grabs the tip or bag under the reticle. */
    interact() {
      if (!nav.visible) {
        nav.visible = true;
        nav.refresh();
        return;
      }
      const target = nav.target;
      if (!target) return;
      switch (target.kind) {
        case 'order':
          act({ type: 'pickup', orderId: target.refId });
          break;
        case 'kitchen':
          act({ type: 'kitchen', index: target.refId });
          break;
        case 'police':
          act({ type: 'police' });
          break;
        case 'tip':
          act({ type: 'collectTip', tipId: target.refId });
          break;
        case 'bag':
          act({ type: 'collectBag', bagId: target.refId });
          break;
      }
    },
    collectNearest() {
      const target = findNearestCollectible(nav.cursor, state);
      if (target?.kind === 'tip') act({ type: 'collectTip', tipId: target.refId });
      else if (target?.kind === 'bag') act({ type: 'collectBag', bagId: target.refId });
    },
  };
  return nav;
}

/** Keys meant for a focused menu button or an open dialog (Settings), not the switchboard. */
function isMenuKey(event: KeyboardEvent): boolean {
  if (document.querySelector('dialog[open]')) return true;
  return event.target instanceof HTMLButtonElement && (event.key === ' ' || event.key === 'Enter');
}

export function GameStage({
  setup,
  muted,
  coach,
  demo = false,
  onToggleMute,
  onFinish,
  onRestart,
  onSettings,
  onQuit,
  onPauseChange,
}: GameStageProps) {
  const [state] = useState(() => createInitialState(setup));
  const [, setFrame] = useState(0);
  const popups = useRef<Popup[]>([]);
  const banner = useRef<Banner | null>(null);
  const shake = useRef(0);
  const cursor = useRef<{ x: number; y: number } | null>(null);
  const orderPointer = useRef<number | null>(null);
  const dragPointerType = useRef('mouse');
  const heldKeys = useRef(new Set<string>());
  const scheme = useControls();
  const schemeRef = useRef(scheme);
  schemeRef.current = scheme;
  const onToggleMuteRef = useRef(onToggleMute);
  onToggleMuteRef.current = onToggleMute;
  const svgRef = useRef<SVGSVGElement>(null);
  const finished = useRef(false);
  const nextPopupId = useRef(1);
  const reaction = useRef<{ expression: SpokespersonExpression; ttl: number } | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const language = useLanguage();
  const all = useTranslation(text);
  const t = all.stage;
  const textRef = useRef({ t, language });
  textRef.current = { t, language };

  const addPopup = useCallback((text: string, x: number, y: number, color: string, big = false) => {
    popups.current.push({ id: nextPopupId.current++, text, x, y, color, age: 0, big });
  }, []);

  const showBanner = useCallback((text: string, tone: Banner['tone'], sub?: string, ttl = 1.4) => {
    banner.current = { text, sub, tone, ttl };
  }, []);

  const react = useCallback((expression: SpokespersonExpression) => {
    reaction.current = { expression, ttl: REACTION_TIME };
  }, []);

  const handleEvents = useCallback(
    (events: GameEvent[]) => {
      if (events.length === 0) return;
      const { t, language } = textRef.current;
      sound.play(events, state.comboCount);
      for (const event of events) {
        switch (event.type) {
          case 'delivered':
            addPopup(`+$${event.amount}`, event.x, event.y - 50, '#FDE047', event.count > 1);
            break;
          case 'wrong':
            addPopup(t.wrong, event.x, event.y - 50, '#F87171');
            shake.current = 0.3;
            react('miss');
            break;
          case 'out_of_order':
            addPopup(t.outOfOrder, event.x, event.y - 50, '#F87171');
            shake.current = 0.3;
            react('miss');
            break;
          case 'hangup':
            addPopup(t.hangup, event.x, event.y - 60, '#F87171');
            shake.current = 0.2;
            react('miss');
            break;
          case 'reported':
            addPopup(t.reported(event.amount), event.x, event.y - 54, '#93C5FD', true);
            break;
          case 'arrested':
            addPopup(t.arrested, event.x, event.y - 50, '#93C5FD', true);
            break;
          case 'crank':
            addPopup(t.crank, event.x, event.y - 50, '#F87171');
            react('miss');
            break;
          case 'thief':
            addPopup(t.thief(event.amount), event.x, event.y - 50, '#F87171');
            shake.current = 0.3;
            react('miss');
            break;
          case 'graffiti':
            addPopup(t.graffiti, event.x, event.y - 50, '#F472B6', true);
            react('miss');
            break;
          case 'combo':
            if (event.count > 1) react('combo');
            break;
          case 'combo_break':
            react('miss');
            break;
          case 'tip_collect':
            addPopup(`+$${event.amount}`, event.x, event.y - 20, '#86EFAC');
            break;
          case 'bag_collect':
            addPopup(`+$${event.amount}`, event.x, event.y - 20, '#FDE047');
            break;
          case 'coupon': {
            const kitchen = state.kitchens[event.kitchenIndex];
            addPopup(t.coupon(event.converted), kitchen.x, kitchen.y - 56, '#FDE047');
            break;
          }
          case 'special':
            addPopup(t.special[event.archetype], event.x, event.y - 70, '#C4B5FD', true);
            break;
          case 'frenzy':
            showBanner(
              t.frenzy,
              'gold',
              t.frenzySub(
                `${productName(event.toppingId, language)} ${tierName(event.level, language)}`,
                event.level,
              ),
              2,
            );
            reaction.current = null;
            break;
          case 'go':
            showBanner(state.mode === 'speed' ? t.goSpeed : t.goWave, 'green', undefined, 1);
            break;
          case 'wave_start':
            if (event.index > 0) showBanner(t.wave(event.index + 1), 'blue', undefined, 0.9);
            break;
          case 'recall':
            showBanner(t.recall, 'blue', state.mode === 'simon_says' ? t.recallSimon : t.recallMemory, 1.2);
            break;
          case 'blimp_start':
            showBanner(t.airForce, 'gold', t.airForceSub, 1.8);
            react('combo');
            break;
          case 'day_complete':
            showBanner(t.dayComplete, 'green', undefined, 3);
            react('combo');
            break;
          case 'day_failed':
            showBanner(t.dayFailed, 'red', t.dayFailedSub, 3);
            reaction.current = { expression: 'one_star', ttl: 5 };
            break;
          default:
            break;
        }
      }
    },
    [addPopup, showBanner, react, state],
  );

  const act = useCallback(
    (action: GameAction) => {
      sound.unlock();
      const accepted = dispatchAction(state, action);
      handleEvents(drainEvents(state));
      return accepted;
    },
    [state, handleEvents],
  );

  const nav = useMemo(() => createNavigator(state, act), [state, act]);
  const padButtons = useRef<boolean[]>([]);
  const hadPad = useRef(false);

  useEffect(() => {
    sound.muted = muted;
  }, [muted]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let finishTimer = 0;
    let botReady = 0;
    let hopTimer = 0;

    const pollPad = (dt: number) => {
      const pad = connectedGamepad();
      const buttons = pad?.buttons.map((button) => button.pressed) ?? [];
      // Kept in refs: pausing re-runs this effect, and a reset would read a still-held Start as a new press.
      const previous = padButtons.current;
      const fresh = (index: number) => buttons[index] === true && !previous[index];
      padButtons.current = buttons;
      if (!pad) {
        // A controller player who loses the pad mid-broadcast gets a pause, not a runaway day.
        if (hadPad.current && schemeRef.current === 'xbox' && isLive(state)) act({ type: 'togglePause' });
        hadPad.current = false;
        return;
      }
      hadPad.current = true;
      // While paused the shared menu drives A / B / D-pad (B is Resume's back action); Start also resumes.
      if (fresh(PAD_START)) {
        act({ type: 'togglePause' });
        return;
      }
      if (state.phase === 'paused') return;
      if (fresh(PAD.view)) onToggleMuteRef.current();
      if (!isLive(state)) return;

      const [ax = 0, ay = 0] = pad.axes;
      const tilt = Math.hypot(ax, ay);
      if (tilt > STICK_DEADZONE) {
        const speed =
          (Math.min(1, (tilt - STICK_DEADZONE) / (1 - STICK_DEADZONE)) * CURSOR_SPEED * dt) / tilt;
        nav.move(ax * speed, ay * speed);
      }
      const held = PAD_DIRECTIONS.find(([index]) => buttons[index]);
      if (!held) hopTimer = 0;
      else if (fresh(held[0])) {
        nav.hop(held[1]);
        hopTimer = HOP_REPEAT;
      } else {
        hopTimer -= dt;
        if (hopTimer <= 0) {
          nav.hop(held[1]);
          hopTimer = HOP_REPEAT;
        }
      }

      if (fresh(PAD.a)) nav.interact();
      if (fresh(PAD.b) && state.held) act({ type: 'cancel' });
      if (fresh(PAD.x)) act({ type: 'police' });
      if (fresh(PAD.y)) nav.collectNearest();
      if (fresh(PAD.lb)) nav.bay(-1);
      if (fresh(PAD.rb)) nav.bay(1);
      if (fresh(PAD.lt)) {
        const bay = nav.highlightedBay();
        if (bay !== null) act({ type: 'coupon', index: bay });
      }
    };

    const steerWithKeys = (dt: number) => {
      if (heldKeys.current.size === 0 || !isLive(state)) return;
      let dx = 0;
      let dy = 0;
      for (const code of heldKeys.current) {
        dx += MOVE_KEYS[code]?.x ?? 0;
        dy += MOVE_KEYS[code]?.y ?? 0;
      }
      const length = Math.hypot(dx, dy);
      if (length > 0) nav.move((dx / length) * CURSOR_SPEED * dt, (dy / length) * CURSOR_SPEED * dt);
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!demo) {
        pollPad(dt);
        steerWithKeys(dt);
      }
      stepSimulation(state, dt);
      handleEvents(drainEvents(state));
      if (demo && state.time >= botReady) {
        const action = autopilotAction(state, DEFAULT_AUTOPILOT);
        if (action) {
          dispatchAction(state, action);
          handleEvents(drainEvents(state));
          botReady = state.time + DEFAULT_AUTOPILOT.reaction;
        }
      }
      for (const popup of popups.current) popup.age += dt;
      popups.current = popups.current.filter((p) => p.age < 1.2);
      if (reaction.current) {
        reaction.current.ttl -= dt;
        if (reaction.current.ttl <= 0) reaction.current = null;
      }
      if (banner.current) {
        banner.current.ttl -= dt;
        if (banner.current.ttl <= 0) banner.current = null;
      }
      shake.current = Math.max(0, shake.current - dt);
      nav.refresh();
      if ((state.phase === 'complete' || state.phase === 'failed') && !finished.current) {
        finished.current = true;
        const outcome = state.phase;
        finishTimer = window.setTimeout(() => onFinishRef.current(computeDayResult(state), outcome), 1500);
      }
      setFrame((f) => (f + 1) % 1_000_000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(finishTimer);
    };
  }, [state, handleEvents, demo, act, nav]);

  const paused = state.phase === 'paused';
  useEffect(() => {
    onPauseChange?.(paused);
  }, [paused, onPauseChange]);
  useEffect(() => () => onPauseChange?.(false), [onPauseChange]);

  useEffect(() => {
    if (demo) return;
    const keys = heldKeys.current;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const live = isLive(state);
      if (live && event.target instanceof HTMLButtonElement && !document.querySelector('dialog[open]')) {
        // A HUD button clicked earlier keeps focus; in play every key belongs to the switchboard.
        event.target.blur();
        if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
      } else if (isMenuKey(event)) return;

      const move = MOVE_KEYS[event.code];
      if (move) {
        if (!live) return;
        event.preventDefault();
        keys.add(event.code);
        nav.move(0, 0);
        return;
      }
      if (event.repeat) return;
      if (event.key === 'Tab') {
        if (!live) return;
        event.preventDefault();
        nav.cycle(event.shiftKey);
      } else if (event.shiftKey && /^Digit[1-6]$/.test(event.code)) {
        act({ type: 'coupon', index: Number(event.code.slice(5)) - 1 });
      } else if (event.key === 'Enter' || event.code === 'KeyE') {
        if (!live) return;
        event.preventDefault();
        nav.interact();
      } else if (event.code === 'KeyF') nav.collectNearest();
      else if (event.key === 'Escape' || event.key === 'Backspace') {
        event.preventDefault();
        if (state.held && state.phase === 'playing') act({ type: 'cancel' });
        else act({ type: 'togglePause' });
      } else if (event.key === ' ') {
        event.preventDefault();
        act({ type: 'togglePause' });
      } else if (event.key === 'p' || event.key === 'P') act({ type: 'police' });
      else if (event.key === 'm' || event.key === 'M') onToggleMute();
      else {
        const digit = Number.parseInt(event.key, 10);
        if (digit >= 1 && digit <= 6) act({ type: 'kitchen', index: digit - 1 });
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys.delete(event.code);
    };
    const onHide = () => {
      keys.clear();
      if (document.hidden && isLive(state)) act({ type: 'togglePause' });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => {
      keys.clear();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onHide);
    };
  }, [act, onToggleMute, state, nav, demo]);

  const press = (action: GameAction) => (event: ReactPointerEvent) => {
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary) return;
    act(action);
  };

  const takeOrder = (orderId: number) => (event: ReactPointerEvent) => {
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary || orderPointer.current !== null) return;
    const svg = svgRef.current;
    if (!svg || !act({ type: 'pickup', orderId }) || !state.held?.orderIds.includes(orderId)) return;
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // Without capture the release can land outside the map, so fall back to tap-to-dispatch.
      return;
    }
    orderPointer.current = event.pointerId;
    dragPointerType.current = event.pointerType;
    cursor.current = svgPoint(svg, event.clientX, event.clientY);
  };

  const clearOrderPointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (orderPointer.current !== event.pointerId) return;
    orderPointer.current = null;
    if (event.pointerType !== 'mouse') cursor.current = null;
  };

  const dropOrder = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (orderPointer.current !== event.pointerId) return;
    clearOrderPointer(event);
    // Pointer capture keeps touch and mouse releases on the map; hit-test beneath the pointer.
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-delivery-target]');
    if (!target || !event.currentTarget.contains(target)) return;
    const destination = target.getAttribute('data-delivery-target');
    if (destination === 'police') act({ type: 'police' });
    else if (destination !== null) act({ type: 'kitchen', index: Number(destination) });
  };

  const hud = toHudSnapshot(state);
  const shakeX = shake.current > 0 ? Math.sin(shake.current * 80) * 5 * shake.current * 3 : 0;
  const hint = coach && !demo ? coachHint(state, t) : null;
  const stop = stopName(state.city.id, language);
  const expression = spokespersonExpression({
    reaction: reaction.current?.expression ?? null,
    frenzy: state.frenzyTimer > 0,
    stars: state.stars,
  });
  const held = state.held;
  const heldFirst = held ? state.orders.find((o) => o.id === held.orderIds[0]) : undefined;
  const aiming = nav.visible && !demo && (isLive(state) || state.phase === 'paused');
  const preview = aiming ? nav.cursor : cursor.current;
  // A finger would cover a badge under it, so on touch the dragged stack floats above the thumb.
  const previewOffset =
    !aiming && dragPointerType.current === 'touch' && orderPointer.current !== null
      ? { x: 0, y: -45 }
      : { x: 22, y: 22 };

  return (
    <>
      <ScaledStage>
        <div className="absolute inset-0 select-none bg-ink">
          <TopBar
            hud={hud}
            stopName={stop}
            muted={muted}
            onToggleMute={onToggleMute}
            onTogglePause={() => act({ type: 'togglePause' })}
          />
          <div
            className="absolute left-0"
            style={{ top: TOP_BAR_HEIGHT, width: MAP_WIDTH, height: MAP_HEIGHT }}
          >
            <svg
              ref={svgRef}
              width={MAP_WIDTH}
              height={MAP_HEIGHT}
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className="block touch-none"
              style={{ transform: `translateX(${shakeX}px)` }}
              onPointerMove={(event) => {
                if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) nav.hide();
                if (
                  !event.isPrimary ||
                  (event.pointerType !== 'mouse' && orderPointer.current !== event.pointerId)
                )
                  return;
                cursor.current = svgPoint(event.currentTarget, event.clientX, event.clientY);
              }}
              onPointerUp={dropOrder}
              onPointerCancel={clearOrderPointer}
              onLostPointerCapture={clearOrderPointer}
              onContextMenu={(e) => e.preventDefault()}
              onPointerLeave={() => {
                cursor.current = null;
              }}
              onPointerDownCapture={() => nav.hide()}
              onPointerDown={(event) => {
                sound.unlock();
                if (event.isPrimary && (event.button === 2 || state.held)) act({ type: 'cancel' });
              }}
              aria-label={all.board.mapAria(stop)}
              role="application"
            >
              <MapBackdrop city={state.city} />
              <MapLayer
                state={state}
                popups={popups.current}
                scheme={scheme}
                reticle={aiming ? { ...nav.cursor, target: nav.target } : null}
                onOrder={takeOrder}
                onKitchen={(index) => press({ type: 'kitchen', index })}
                onPolice={press({ type: 'police' })}
                onTip={(id) => press({ type: 'collectTip', tipId: id })}
                onBag={(id) => press({ type: 'collectBag', bagId: id })}
              />
              {held && preview && (
                <g
                  transform={`translate(${preview.x + previewOffset.x} ${preview.y + previewOffset.y})`}
                  pointerEvents="none"
                >
                  <circle r="17" fill="#FFF7ED" stroke="#7C2D12" strokeWidth="2" />
                  {held.isCriminal ? (
                    <text y="6" textAnchor="middle" fontSize="16" fontWeight="900" fill="#DC2626">
                      !
                    </text>
                  ) : heldFirst?.isHidden ? (
                    <text y="7" textAnchor="middle" fontSize="18" fontWeight="900" fill="#6366F1">
                      ?
                    </text>
                  ) : (
                    <ToppingGlyph id={held.toppingId} size={24} />
                  )}
                  {held.orderIds.length > 1 && (
                    <g transform="translate(14 -14)">
                      <circle r="9" fill="#E11D48" stroke="#fff" strokeWidth="1.5" />
                      <text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">
                        {held.orderIds.length}
                      </text>
                    </g>
                  )}
                </g>
              )}
            </svg>

            <SpokespersonCam expression={expression} faded={underCam(state)} />
            <Ticker />

            {banner.current && (
              <div className="pointer-events-none absolute inset-x-0 top-[34%] flex justify-center">
                <div
                  className={`rounded-2xl bg-gradient-to-br px-8 py-3 text-center shadow-xl shadow-black/40 ${BANNER_TONE[banner.current.tone]}`}
                >
                  <div className="font-display text-[34px] font-black italic tracking-wide">
                    {banner.current.text}
                  </div>
                  {banner.current.sub && (
                    <div className="text-[15px] font-bold opacity-90">{banner.current.sub}</div>
                  )}
                </div>
              </div>
            )}

            {state.phase === 'ready' && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/30">
                <div className="text-center text-white drop-shadow-lg">
                  <div className="font-display text-[20px] font-bold uppercase tracking-[0.3em] text-amber-200">
                    {MODE_TEXT[language][state.mode].name}
                  </div>
                  <div className="font-display text-[64px] font-black italic leading-none">
                    {t.day(state.day.dayNumber)}
                  </div>
                  <div className="mt-2 text-[16px] font-semibold">
                    {t.dayGoal(state.day.totalOrders, money(state.day.cashGoal))}
                  </div>
                </div>
              </div>
            )}

            {hint && (
              <div
                className="pointer-events-none absolute inset-x-0 flex justify-center"
                style={{ bottom: TICKER_HEIGHT + 10 }}
              >
                <div className="rounded-full bg-ink/85 px-5 py-2 text-[15px] font-bold text-amber-50 shadow-lg">
                  {hint}
                </div>
              </div>
            )}
          </div>
          <BottomTray
            hud={hud}
            onCancel={() => act({ type: 'cancel' })}
            onCoupon={(index) => act({ type: 'coupon', index })}
          />
        </div>
      </ScaledStage>
      {paused && (
        <PauseMenu
          onResume={() => act({ type: 'togglePause' })}
          onRestart={onRestart}
          onSettings={onSettings}
          onQuit={onQuit}
        >
          <div className="flex max-w-md flex-col gap-1.5 text-sm text-white/80">
            <p>{t.pauseHelp}</p>
            <ControlsCard />
          </div>
        </PauseMenu>
      )}
    </>
  );
}
