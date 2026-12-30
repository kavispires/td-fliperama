import type { RosterMode } from '@shared/rosterMode';

/*
 * Rolimã Express engine types. World units are logical pixels of the 480×360 stage; +x runs along the ride and
 * +y points down (screen space), so a smaller y is higher up.
 */

/** The 4 reusable park settings (see `themes.ts`). */
export type ThemeId = 'boardwalk' | 'midway' | 'alpine' | 'neon_park';

/** How the rails and trestles are drawn. */
export type TrackStyle = 'wood' | 'steel' | 'ice' | 'neon';

/** The parallax backdrop motif behind a theme. */
export type BackdropMotif = 'ferris' | 'spooky' | 'peaks' | 'skyline';

/** The 8 composable mechanics a ride can switch on. */
export type GimmickId = 'gates' | 'race' | 'ceiling' | 'chase' | 'dark' | 'flames' | 'boosts' | 'splits';

/** The 12 named, parameterized track chunks (see `trackBuilder.ts`). */
export type ChunkKind =
  | 'warmup_hills'
  | 'gap_hops'
  | 'big_drop'
  | 'gate_puzzle'
  | 'ceiling_flip'
  | 'split_shortcut'
  | 'flame_run'
  | 'boost_sprint'
  | 'barrel_gauntlet'
  | 'bounce_chain'
  | 'chase_strip'
  | 'finale_combo';

/** The 4 front-seat roles; only the front rider's perk is active. */
export type RoleId = 'acrobat' | 'turbo' | 'heavy' | 'glamour';

/** The 12 friends (Alessia, Liana and Mateus only in the Extended Roster). */
export type FriendId =
  | 'bia'
  | 'astephanie'
  | 'alessia'
  | 'kavis'
  | 'didigo'
  | 'drica'
  | 'marcelo'
  | 'maris'
  | 'mateus'
  | 'flaviane'
  | 'mariana'
  | 'liana';

/** The chase villains: invulnerable, they only end a run when the countdown hits zero. */
export type VillainId = 'yvolanda' | 'kafladidristemarmaris';

/** The collectible ride-card letters, in order. */
export type Letter = 'T' | 'A' | 'R' | 'D' | 'E';

/** The 12 campaign rides, in order (see `levels.ts`). */
export type LevelId =
  | 'timber_drop'
  | 'gate_crasher'
  | 'trestle_derby'
  | 'sky_hangar'
  | 'ghost_train'
  | 'neon_tunnel'
  | 'alpine_rush'
  | 'canyon_split'
  | 'volcano_plunge'
  | 'flaviane_express'
  | 'phantom_grand_prix'
  | 'starlight_colossus';

/** A friend's data: display name, front-seat role and a signature color for the renderer/HUD. */
export type CharacterSpec = {
  id: FriendId;
  name: string;
  role: RoleId;
  color: string;
};

/**
 * The numbers a front-seat role changes. `rolePerks(role, equalStats)` returns the neutral set when
 * `equalStats` (Pure Skins) is on.
 */
export type RolePerks = {
  /** Multiplies the jump peak height (Acrobat 1.07). */
  jumpPeakMult: number;
  /** Multiplies the bounce peak height off rivals, barrels and bounce pads (Acrobat 1.14). */
  bouncePeakMult: number;
  /** Multiplies the lean-boost speed factor (Turbo 1.10). */
  leanBoostMult: number;
  /** Seconds of stomp speed burst (Turbo 0.70, Heavy 0.85). */
  stompBurstSec: number;
  /** Heavy rides through small rolling barrels safely. */
  smashesBarrels: boolean;
  /** Extra pickup reach in px (Glamour +17). */
  magnetBonus: number;
  /** Extra coyote time in seconds (Glamour +0.04). */
  coyoteBonus: number;
};

/** Per-chunk options for `ch(kind, opts)`. `intensity` is 0 (easy) to 2 (hard), default 1. */
export type ChunkOptions = {
  letter?: Letter;
  golden?: boolean;
  buddy?: boolean;
  intensity?: number;
};

/** One chunk entry in a level recipe. */
export type ChunkSpec = ChunkOptions & { kind: ChunkKind };

/** A campaign ride: one declarative entry in `LEVELS`. English names live here; Portuguese ones in i18n. */
export type LevelSpec = {
  id: LevelId;
  /** 0-based position in the campaign. */
  index: number;
  name: string;
  theme: ThemeId;
  gimmicks: readonly GimmickId[];
  /** Cruising speed in px/s before lean, boosts and slopes. */
  baseSpeed: number;
  chunks: readonly ChunkSpec[];
  /** Who chases on `chase` rides. */
  villain?: VillainId;
  /** Show the Flaviane Mugs billboards (Stage 10). */
  billboards?: boolean;
};

/** A main-line piece. `gap` has no ground; `boost` is flat ground carrying a boost strip. */
export type SegmentKind = 'flat' | 'hill' | 'ramp' | 'gap' | 'boost';

/**
 * A main-line piece from `x0` to `x1`. Ground height eases from `y0` to `y1` (`hill`: cosine ease minus a
 * `amp`·sin bump; `ramp`: linear). For a `gap`, `y0` is the lip and `y1` the landing height.
 */
export type Segment = {
  kind: SegmentKind;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  amp: number;
};

/** `upper`: a one-way elevated rail (Drop falls through). `ceiling`: an overhead rail the car latches under. */
export type RailKind = 'upper' | 'ceiling';

/** A straight auxiliary rail from (`x0`, `y0`) to (`x1`, `y1`). */
export type Rail = {
  id: number;
  kind: RailKind;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
};

/** Fields every pickup shares. `taken` flips when the car grabs or smashes it. */
type PickupBase = { id: number; x: number; y: number; taken: boolean };

/**
 * Things the car collects or smashes by touching them: coins, the T-A-R-D-E letters, the Golden Flaviane Mug,
 * Buddy Barrels, chase `+`/`-` barrels and gate switch barrels (green `open` ✔ / red `close` ✖).
 */
export type Pickup =
  | (PickupBase & { kind: 'coin' })
  | (PickupBase & { kind: 'letter'; letter: Letter })
  | (PickupBase & { kind: 'golden' })
  | (PickupBase & { kind: 'buddy' })
  | (PickupBase & { kind: 'chase'; sign: 1 | -1 })
  | (PickupBase & { kind: 'switch'; action: 'open' | 'close'; gateId: number });

export type PickupKind = Pickup['kind'];

/** A gate across the main line. Closed gates cost a hit (and get smashed open). */
export type Gate = {
  id: number;
  x: number;
  /** Ground height at the gate. */
  y: number;
  open: boolean;
  initialOpen: boolean;
  smashed: boolean;
};

/** A flame vent; its cycle is `idle → telegraph → erupt`, offset by `offset` seconds. */
export type FlameVent = {
  id: number;
  x: number;
  /** Ground height at the vent. */
  y: number;
  offset: number;
};

/** The phase of a flame vent at a moment, and the seconds left in it. */
export type FlamePhase = { phase: 'idle' | 'telegraph' | 'erupt'; remaining: number };

/** A small barrel that starts rolling toward the car when it comes into view. */
export type RollingBarrel = {
  id: number;
  spawnX: number;
  x: number;
  y: number;
  /** Rolling angle for the renderer. */
  spin: number;
  active: boolean;
  /** Smashed, stomped or fallen into a pit. */
  done: boolean;
};

/**
 * A floating bounce pad over a gap (bounce chains): landing on it bounces the car and sets its speed to
 * `speed`, the cruise speed the chain was laid out for.
 */
export type Bumper = { id: number; x: number; y: number; width: number; speed: number };

/** Scenery warnings before tricky bits (visual only). */
export type SignKind = 'gap' | 'ceiling' | 'gate' | 'flame' | 'split' | 'boost' | 'barrel';

export type Sign = { x: number; y: number; kind: SignKind };

/** Everything on a ride. `checkpointX`/`finishX` are null in Endless. */
export type Track = {
  segments: Segment[];
  rails: Rail[];
  pickups: Pickup[];
  gates: Gate[];
  vents: FlameVent[];
  barrels: RollingBarrel[];
  bumpers: Bumper[];
  signs: Sign[];
  /** Where the car starts its lift-hill climb. */
  startX: number;
  checkpointX: number | null;
  finishX: number | null;
  /** Below this y the car is lost in a pit. */
  deathY: number;
  /** x where the built track currently ends. */
  length: number;
};

/** Which surface the car is riding; `air` while jumping or falling. */
export type Surface = 'ground' | 'upper' | 'ceiling' | 'air';

/**
 * The coaster car. (`x`, `y`) is the center of its body (`CAR_WIDTH`×`CAR_HEIGHT`); on a ceiling rail the
 * car hangs upside-down under it (`inverted`).
 */
export type Car = {
  x: number;
  y: number;
  vy: number;
  /** Horizontal speed in px/s. */
  speed: number;
  /** Tilt in radians (atan2 of the slope or flight path). */
  angle: number;
  surface: Surface;
  /** The rail ridden when `surface` is `upper` or `ceiling`. */
  railId: number | null;
  inverted: boolean;
  /** Seconds of coyote time left after rolling off an edge. */
  coyote: number;
  /** Seconds a jump press stays buffered. */
  jumpBuffer: number;
  /** True while a jump is rising and can still be cut short by releasing. */
  jumpRising: boolean;
  /** Seconds before upper rails can catch the car again (after Drop). */
  upperIgnore: number;
  /** Seconds before ceiling rails can latch the car again (after Drop). */
  ceilingIgnore: number;
  /** Seconds of boost-pad speed left. */
  boostTimer: number;
  /** Seconds of stomp speed burst left. */
  burstTimer: number;
  /** Seconds of post-hit invulnerability left. */
  invuln: number;
  /** Seconds since leaving the ground (0 when riding). */
  airTime: number;
  /** Seconds the riders keep their hands up (big jumps and drops). */
  handsUp: number;
};

/** The two seats. `back` is null after the front rider was knocked out. */
export type Seats = {
  front: FriendId;
  back: FriendId | null;
  /** The knocked-out friend waiting for a Buddy Barrel, if any. */
  lost: FriendId | null;
  /** Seconds before Swap works again. */
  swapCooldown: number;
};

/** A knocked-out rider drifting down under a cartoon parachute (cosmetic, for the renderer). */
export type Parachute = { riderId: FriendId; x: number; y: number; age: number };

/** A rival pair in a Derby (`race`) ride. */
export type Rival = {
  index: number;
  pair: readonly [FriendId, FriendId];
  x: number;
  y: number;
  angle: number;
  speed: number;
  /** Seconds of stun left after being stomped. */
  stun: number;
  /** Ride time when it crossed the finish, or null. */
  finishTime: number | null;
};

/** The chase gimmick's countdown and the villain's position (just behind the car). */
export type ChaseState = {
  villain: VillainId;
  timer: number;
  villainX: number;
  villainY: number;
};

/** The ride-photo checkpoint snapshot: what survives a respawn. */
export type CheckpointSnapshot = {
  x: number;
  coins: number;
  letters: Letter[];
  golden: boolean;
  coinBonusClaimed: boolean;
  /** Gate id → open, as they stood at the arch. */
  gateStates: Record<number, boolean>;
  /** Pickups taken before the arch (everything after it resets). */
  takenIds: number[];
  rivals: { x: number; finishTime: number | null }[];
};

/** Endless Coaster bookkeeping: where the next chunk goes and how many have streamed. */
export type EndlessState = {
  cursorX: number;
  cursorY: number;
  chunksBuilt: number;
  nextId: number;
  lastChunk: ChunkKind | null;
  /** Last 100 m milestone announced. */
  milestone: number;
};

/** The game's phase. `respawn` is the short freeze after a fail; `over` ends an Endless run. */
export type Phase = 'lift' | 'ride' | 'respawn' | 'finished' | 'over';

/** A finished campaign ride. Stamps: clear, 100 coins, T-A-R-D-E, golden mug. */
export type RideResult = {
  kind: 'ride';
  levelId: LevelId;
  cleared: boolean;
  timeSec: number;
  coins: number;
  letters: Letter[];
  golden: boolean;
  /** Race finishing position (1–4), null on non-race rides. */
  rank: number | null;
  firstPlace: boolean;
  stamps: { clear: boolean; coins: boolean; tarde: boolean; golden: boolean };
  deaths: number;
};

/** A finished Endless run. */
export type EndlessResult = {
  kind: 'endless';
  distanceM: number;
  coins: number;
  timeSec: number;
};

export type GameResult = RideResult | EndlessResult;

/** Why a run failed. */
export type FailCause = 'pit' | 'crash' | 'caught';

/** What hit the car. */
export type HitCause = 'barrel' | 'flame' | 'gate';

/**
 * Engine events, drained by the UI each frame (`drainEvents`) to drive sounds, effects and HUD callouts.
 * They never change game state.
 */
export type GameEvent =
  | { type: 'liftClack' }
  | { type: 'liftDone' }
  | { type: 'jump'; x: number; y: number }
  | { type: 'land'; x: number; y: number; hard: boolean }
  | { type: 'coin'; x: number; y: number; total: number }
  | { type: 'letter'; letter: Letter; index: number; x: number; y: number }
  | { type: 'golden'; x: number; y: number }
  | { type: 'coinBonus'; reward: 'buddy' | 'shield' }
  | { type: 'hit'; cause: HitCause; x: number; y: number }
  | { type: 'buddyLost'; riderId: FriendId; x: number; y: number }
  | { type: 'buddyBack'; riderId: FriendId }
  | { type: 'buddyBarrel'; x: number; y: number }
  | { type: 'shield' }
  | { type: 'shieldBreak' }
  | { type: 'swap'; front: FriendId; back: FriendId }
  | { type: 'checkpoint'; x: number }
  | { type: 'gateOpen'; gateId: number }
  | { type: 'gateClose'; gateId: number }
  | { type: 'gateSmash'; gateId: number }
  | { type: 'boost'; x: number; y: number }
  | { type: 'stomp'; target: 'barrel' | 'rival' | 'bumper'; x: number; y: number }
  | { type: 'barrelSmash'; x: number; y: number }
  | { type: 'rivalStomp'; rivalIndex: number }
  | { type: 'rankChange'; rank: number }
  | { type: 'chaseTime'; delta: number; timer: number }
  | { type: 'flameTelegraph'; ventId: number }
  | { type: 'flameErupt'; ventId: number }
  | { type: 'ceilingLatch'; x: number; y: number }
  | { type: 'ceilingDrop'; x: number; y: number }
  | { type: 'upperLand'; x: number; y: number }
  | { type: 'dropThrough' }
  | { type: 'milestone'; meters: number }
  | { type: 'fail'; cause: FailCause }
  | { type: 'respawn'; x: number }
  | { type: 'finish'; result: GameResult };

/**
 * One fixed step of player input. Send what is held right now; the engine detects presses itself
 * (a jump press is buffered, Drop and Swap fire on press).
 */
export type InputFrame = {
  /** Jump held (hold for a higher arc). */
  jump: boolean;
  /** Drop held: falls from a ceiling rail or through an upper rail. */
  drop: boolean;
  /** -1 brake, 0 cruise, 1 lean boost. */
  lean: -1 | 0 | 1;
  /** Swap held: front and back riders change seats. */
  swap: boolean;
};

/** Campaign ride or Endless Coaster. */
export type GameMode = 'ride' | 'endless';

/** What `createGame` needs. */
export type GameConfig = {
  mode: GameMode;
  /** Required for `ride` mode. */
  levelId?: LevelId;
  /** [front, back] at the start. */
  pair: readonly [FriendId, FriendId];
  /** Pure Skins: no role perks. */
  equalStats?: boolean;
  /** Seeds rival picks and Endless chunks (string or number). */
  seed?: string | number;
  /** Which friends can appear as race rivals (default classic). */
  rosterMode?: RosterMode;
};

/** The whole simulation; mutated in place by `stepGame`. */
export type GameState = {
  mode: GameMode;
  level: LevelSpec | null;
  theme: ThemeId;
  gimmicks: readonly GimmickId[];
  /** `dark` gimmick: the renderer dims the scene and draws a headlight beam. */
  dark: boolean;
  track: Track;
  car: Car;
  seats: Seats;
  parachute: Parachute | null;
  /** One-hit spark shield from the 100-coin bonus. */
  shield: boolean;
  equalStats: boolean;
  /** Base cruising speed right now (ramps in Endless). */
  baseSpeed: number;
  coins: number;
  letters: Letter[];
  golden: boolean;
  coinBonusClaimed: boolean;
  phase: Phase;
  /** Seconds spent in the current phase. */
  phaseTime: number;
  /** Ride time in seconds (excludes the lift hill). */
  time: number;
  /** Fixed steps simulated. */
  tick: number;
  checkpoint: CheckpointSnapshot | null;
  rivals: Rival[];
  /** Current race position (1 = leading), null outside races. */
  rank: number | null;
  chase: ChaseState | null;
  endless: EndlessState | null;
  deaths: number;
  result: GameResult | null;
  /** Mulberry32 state. */
  rngState: number;
  prevInput: InputFrame;
  events: GameEvent[];
};
