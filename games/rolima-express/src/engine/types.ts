import type { RosterMode } from '@shared/rosterMode';
import type { RunStats } from './stats';

/*
 * Rolimã Express engine types. World units are logical pixels of the 480×360 stage; +x runs along the ride and
 * +y points down (screen space), so a smaller y is higher up.
 */

/** The 7 park settings, in Park Map order (see `themes.ts`). */
export type ThemeId = 'boardwalk' | 'jungle' | 'midway' | 'canyon' | 'alpine' | 'volcano' | 'neon_park';

/** How the rails and trestles are drawn. */
export type TrackStyle = 'wood' | 'bamboo' | 'steel' | 'iron' | 'ice' | 'neon';

/** The parallax backdrop motif behind a theme (the spec's `ThemeMotif`). */
export type BackdropMotif = 'ferris' | 'ruins' | 'spooky' | 'mesa' | 'peaks' | 'lava' | 'skyline';

/**
 * Each ride's single headline mechanic, one per ride (21). A park's exclusive mechanic (`ThemeSpec.exclusive`)
 * never appears in the other parks' rides.
 */
export type GimmickId =
  | 'classic'
  | 'twin_rails'
  | 'gates'
  | 'bouncy'
  | 'cannons'
  | 'race'
  | 'dark'
  | 'pendulums'
  | 'chase'
  | 'crumble'
  | 'tnt'
  | 'traffic'
  | 'updrafts'
  | 'snowball'
  | 'switch_race'
  | 'ceiling'
  | 'flames'
  | 'pistons'
  | 'glass'
  | 'beat_flip'
  | 'air_raid';

/** The 5 bonus power barrels (`POWER_SEC` holds their durations). */
export type PowerUpId = 'glitter_mug' | 'magnet' | 'nitro' | 'slow_mo' | 'balloon';

/** The named, parameterized track chunks (see `trackBuilder.ts`): shared staples plus one family per mechanic. */
export type ChunkKind =
  | 'warmup_hills'
  | 'gap_hops'
  | 'big_drop'
  | 'bounce_chain'
  | 'barrel_gauntlet'
  | 'boost_sprint'
  | 'finale_run'
  | 'cruiser_run'
  | 'twin_rails'
  | 'gate_puzzle'
  | 'stomp_chain'
  | 'cannon_vault'
  | 'cannon_shortcut'
  | 'dark_tunnel'
  | 'pendulum_alley'
  | 'chase_strip'
  | 'crumble_bridge'
  | 'tnt_run'
  | 'traffic_jam'
  | 'updraft_valley'
  | 'avalanche_run'
  | 'switch_junction'
  | 'ceiling_flip'
  | 'flame_run'
  | 'piston_works'
  | 'glass_run'
  | 'beat_rails'
  | 'air_raid';

/** The 4 front-seat roles; only the front rider's perk is active. */
/** The four friend roles, plus `wild` for the secret rider (all four powers at once). */
export type RoleId = 'acrobat' | 'turbo' | 'heavy' | 'glamour' | 'wild';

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

/** The villains: Yvolanda chases on `chase` rides; Kafladidristemarmaris leads the `air_raid` finale. */
export type VillainId = 'yvolanda' | 'kafladidristemarmaris';

/**
 * Anyone who can sit in the car: the friends plus Kafladidristemarmaris, the secret rider unlocked by the
 * golden-mug stamp on all 21 rides. Rivals, "Who are you?" and the Demo only ever use `FriendId`.
 */
export type RiderId = FriendId | 'kafladidristemarmaris';

/** The collectible ride-card letters, in order. */
export type Letter = 'T' | 'A' | 'R' | 'D' | 'E';

/**
 * The 21 campaign rides, in order (see `levels.ts`): 7 parks × 3 (Intro, Twist, Finale), plus the solo
 * `tutorial` ride, which is not part of the campaign (`LEVEL_IDS`, stamps and hub progress leave it out).
 */
export type LevelId =
  | 'tutorial'
  | 'timber_drop'
  | 'twin_rails'
  | 'gate_crasher'
  | 'canopy_bounce'
  | 'blast_off_vines'
  | 'jungle_derby'
  | 'blackout_express'
  | 'clocktower_swing'
  | 'ghost_train'
  | 'crumble_bridge'
  | 'dynamite_run'
  | 'rush_hour'
  | 'glacier_glide'
  | 'avalanche_drop'
  | 'frostbite_derby'
  | 'sky_hangar'
  | 'eruption_line'
  | 'piston_works'
  | 'flaviane_express'
  | 'disco_flip'
  | 'boss_bombardment';

/** A friend's data: display name, front-seat role and a signature color for the renderer/HUD. */
export type CharacterSpec = {
  id: RiderId;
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
  /** `stomp_chain` only: 0-based critter platforms whose trailing gap is solid ground instead. */
  bridged?: number[];
  /** `cannon_vault` only: a ramp low in the chasm catches a fall and climbs back up to the far side. */
  catchRamp?: boolean;
  /** A tutorial prompt at the chunk's start. */
  callout?: CalloutId;
};

/** Tutorial prompts the sim announces (`callout` events) as the car passes their track markers. */
export type CalloutId = 'jump' | 'coins' | 'letters' | 'mug' | 'lean';

/** A tutorial prompt marker on the track. */
export type Callout = { x: number; id: CalloutId };

/** One chunk entry in a level recipe. */
export type ChunkSpec = ChunkOptions & { kind: ChunkKind };

/** A campaign ride: one declarative entry in `LEVELS`. English names live here; Portuguese ones in i18n. */
export type LevelSpec = {
  id: LevelId;
  /** 0-based position in the campaign (-1 for the tutorial). */
  index: number;
  name: string;
  theme: ThemeId;
  /** The ride's single headline mechanic. */
  gimmick: GimmickId;
  /** Bonus power barrels, placed in order near the start of chunks 1, 3, 5… (see `buildLevelTrack`). */
  powerUps?: readonly PowerUpId[];
  /** Extra power barrels on the floor at these distances (m from the start line; nudged forward off gaps). */
  powersAt?: readonly { meters: number; power: PowerUpId }[];
  /** Cruising speed in px/s before lean, boosts and slopes. */
  baseSpeed: number;
  chunks: readonly ChunkSpec[];
  /** Who chases on `chase` rides / flies the `air_raid`. */
  villain?: VillainId;
  /** Show the Flaviane Mugs billboards. */
  billboards?: boolean;
};

/** A main-line piece. `gap` has no ground; `boost` is flat ground carrying a boost strip. */
export type SegmentKind = 'flat' | 'hill' | 'ramp' | 'gap' | 'boost';

/**
 * A main-line piece from `x0` to `x1`. Ground height eases from `y0` to `y1` (`hill`: cosine ease minus a
 * `amp`·sin bump; `ramp`: linear). For a `gap`, `y0` is the lip and `y1` the landing height. A segment with
 * `crumbleId` is a crumbling trestle (replaced by a gap once it falls).
 */
export type Segment = {
  kind: SegmentKind;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  amp: number;
  crumbleId?: number;
};

/** `upper`: a one-way elevated rail (Drop falls through). `ceiling`: an overhead rail the car latches under. */
export type RailKind = 'upper' | 'ceiling';

/** Beat-flip rail colors: one is solid while the other is a ghost, swapping every 4 beats. */
export type BeatColor = 'pink' | 'cyan';

/**
 * A straight auxiliary rail from (`x0`, `y0`) to (`x1`, `y1`). Rails that touch end-to-start at the same
 * height carry the car straight on (Twin Rails' top lane is a chain of them).
 */
export type Rail = {
  id: number;
  kind: RailKind;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Renderer hint: Twin Rails top lane, the secret third rail, or a switch-race upper ice rail. */
  lane?: 'twin' | 'secret' | 'switch';
  /** Riding it multiplies the target speed by `FAST_RAIL_MULT` (switch-race upper ice rails). */
  fast?: boolean;
  /** Beat-flip rail: solid only while `beatAt(time).solid` is this color. */
  beat?: BeatColor;
  /** Moving piston: the whole rail bobs `amp`·sin(2π·t/`period` + `phase`) px vertically. */
  bob?: { amp: number; period: number; phase: number };
};

/** Fields every pickup shares. `taken` flips when the car grabs or smashes it. */
type PickupBase = { id: number; x: number; y: number; taken: boolean };

/**
 * Things the car collects or touches: coins (stocked, or `popped` out of a stomp/smash and expiring at
 * `expiresAt`), the T-A-R-D-E letters, the Golden Flaviane Mug, Buddy Barrels, chase `+`/`-` barrels, gate
 * switch barrels (green `open` ✔ / red `close` ✖), power barrels, Flare barrels, TNT plungers (blast wall
 * `wallId`), track-switch arrows (`up` ↗ / `down` ↘ for junction `switchId`) and mystery boxes.
 */
export type Pickup =
  | (PickupBase & {
      kind: 'coin';
      popped?: boolean;
      expiresAt?: number;
      /** Set while a magnet pulls the coin toward the car: its pull speed in px/s. */
      pull?: number;
      /** Where a pulled coin was placed (a respawn puts it back). */
      homeX?: number;
      homeY?: number;
    })
  | (PickupBase & { kind: 'letter'; letter: Letter })
  | (PickupBase & { kind: 'golden' })
  | (PickupBase & { kind: 'buddy' })
  | (PickupBase & { kind: 'chase'; sign: 1 | -1 })
  | (PickupBase & { kind: 'switch'; action: 'open' | 'close'; gateId: number })
  | (PickupBase & { kind: 'power'; power: PowerUpId })
  | (PickupBase & { kind: 'flare' })
  | (PickupBase & { kind: 'plunger'; wallId: number })
  | (PickupBase & { kind: 'arrow'; dir: 'up' | 'down'; switchId: number })
  /** A mystery box hiding a friend: driving or jumping into it breaks it (no damage). */
  | (PickupBase & { kind: 'mystery'; friendId: FriendId });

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

/** A small barrel rolling toward the car (it wakes when the car comes near, or a Barrel Tosser throws it). */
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
  /** Thrown by a Barrel Tosser at runtime (removed on respawn). */
  tossed?: boolean;
};

/**
 * A floating bounce pad over a gap (bounce chains): landing on it bounces the car and sets its speed to
 * `speed`, the cruise speed the chain was laid out for.
 */
export type Bumper = { id: number; x: number; y: number; width: number; speed: number };

/**
 * The forward-moving enemies (generic, no character names): round-topped `cruiser`, `spring_cruiser`,
 * `drifter` (mid-air) and `tosser` are stompable; the spiky-topped `spiky` cruiser is not.
 */
export type EnemyKind = 'cruiser' | 'spring_cruiser' | 'drifter' | 'tosser' | 'spiky';

/**
 * An enemy. It waits parked at (`baseX`, `baseY`) until it scrolls near the view, then cruises forward at
 * `speedFactor` × the ride speed, following the ground (or the Twin Rails top lane) and hopping gaps.
 * `y` is its center. Stomped/smashed enemies tumble off-track (`tumble`).
 */
export type Enemy = {
  id: number;
  kind: EnemyKind;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vy: number;
  speedFactor: number;
  lane: 'ground' | 'upper';
  /** The lane it was parked in (restored on respawn; an upper-lane enemy drops to the ground at a missing plank). */
  baseLane: 'ground' | 'upper';
  activated: boolean;
  defeated: boolean;
  airborne: boolean;
  /** Tilt in radians (follows slopes / hops). */
  angle: number;
  /** Seconds until a tosser's next throw. */
  tossTimer: number;
  tosses: number;
  /** Tumble-off visual state once defeated (null while alive, or once it fell off-screen). */
  tumble: { vx: number; vy: number; spin: number; age: number } | null;
};

/** Lane-blocking walls: wooden `barricade`s (Twin Rails), `glass` barriers and TNT `boulder` walls. */
export type WallKind = 'barricade' | 'glass' | 'boulder';

/** A wall standing on the surface at (`x`, `y`) and `height` px tall. Hitting an unbroken wall costs a hit. */
export type Wall = { id: number; kind: WallKind; x: number; y: number; height: number; broken: boolean };

/**
 * A Barrel Cannon. The car enters by touching it; `auto` fires after `CANNON_AUTO_SEC` along `angle`,
 * `rotate` swings `angle ± sweep` (period `period`) until Jump fires it. Angles are radians, 0 = forward,
 * negative = upward. Launch speed is `power` px/s.
 */
export type Cannon = {
  id: number;
  x: number;
  y: number;
  mode: 'auto' | 'rotate';
  angle: number;
  sweep: number;
  period: number;
  power: number;
};

/** What the track builder supplies for a cannon. */
export type CannonInit = Omit<Cannon, 'id'>;

/** A swinging carnival hammer / pirate ship: a bob of `radius` on a `length` arm from the pivot. */
export type Pendulum = {
  id: number;
  pivotX: number;
  pivotY: number;
  length: number;
  /** Max swing in radians. */
  amp: number;
  period: number;
  phase: number;
  radius: number;
  style: 'hammer' | 'ship';
};

/** A crumbling trestle: it shudders once touched (`touchedAt`) and drops away `CRUMBLE_DELAY_SEC` later. */
export type Crumble = {
  id: number;
  x0: number;
  x1: number;
  y: number;
  touchedAt: number | null;
  fallen: boolean;
};

/** A vertical wind column: holding Jump while airborne inside it rises toward `top`; releasing dives. */
export type Updraft = { id: number; x0: number; x1: number; top: number; bottom: number };

/** A track-switch junction at `x`: when `up`, a car on the ground there is lifted onto rail `railId`. */
export type TrackSwitch = {
  id: number;
  x: number;
  y: number;
  railId: number;
  up: boolean;
  initialUp: boolean;
};

/** A stretch where Kafladidristemarmaris paints reticles and drops crates. */
export type RaidZone = { x0: number; x1: number };

/** A painted target zone: a crate lands there when `timer` runs out. */
export type Reticle = { id: number; x: number; y: number; timer: number };

/** A dropped crate: falls, then sits on the rail (stomp it, jump it, or smash it with a Glitter Mug). */
export type Crate = { id: number; x: number; y: number; vy: number; landed: boolean; done: boolean };

/** Endless: the park setting changes from `x` on. */
export type ThemeZone = { x: number; theme: ThemeId };

/** Scenery warnings before tricky bits (visual only). */
export type SignKind =
  | 'gap'
  | 'ceiling'
  | 'gate'
  | 'flame'
  | 'split'
  | 'boost'
  | 'barrel'
  | 'blocker'
  | 'cannon'
  | 'pendulum'
  | 'crumble'
  | 'tnt'
  | 'wind'
  | 'glass'
  | 'beat'
  | 'raid'
  | 'enemy';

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
  enemies: Enemy[];
  walls: Wall[];
  cannons: Cannon[];
  pendulums: Pendulum[];
  crumbles: Crumble[];
  updrafts: Updraft[];
  switches: TrackSwitch[];
  raidZones: RaidZone[];
  themeZones: ThemeZone[];
  /** Tutorial prompt markers, in x order. */
  callouts: Callout[];
  /** Where the short (respawn) lift starts; distances and ride progress count from here. */
  startX: number;
  /** Where the long opening lift starts (off-screen, left of `startX`). */
  liftStartX: number;
  /** Where every lift ends (GO!) and the ride begins. */
  liftEndX: number;
  /** The top of the lift ramp, where the first drop begins (the camera holds here during the lift). */
  crestX: number;
  checkpointX: number | null;
  finishX: number | null;
  /** Below this y the car is lost in a pit. */
  deathY: number;
  /** x where the built track currently ends. */
  length: number;
};

/** Which surface the car is riding; `air` while jumping or falling, `cannon` while loaded in a Barrel Cannon. */
export type Surface = 'ground' | 'upper' | 'ceiling' | 'air' | 'cannon';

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
  /** Seconds a Drop press stays buffered (`DROP_BUFFER_SEC`). */
  dropBuffer: number;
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
  /** The Barrel Cannon the car is loaded in, and for how long. */
  cannonId: number | null;
  cannonHeld: number;
  /** Seconds before a cannon can load the car again. */
  cannonIgnore: number;
  /** True from a cannon shot until the next landing: the car sails over rival roofs. */
  cannonFlight: boolean;
  /** Stomps chained since the wheels last touched a rail (0 = none yet). */
  stompCombo: number;
  /** The updraft column lifting the car right now (Jump held inside it), if any. */
  updraftId: number | null;
};

/** The two seats. `back` is null after the front rider was knocked out. */
export type Seats = {
  front: RiderId;
  back: RiderId | null;
  /** The knocked-out friend waiting for a Buddy Barrel, if any. */
  lost: RiderId | null;
  /** Seconds before Swap works again. */
  swapCooldown: number;
};

/** A knocked-out rider drifting down under a cartoon parachute (cosmetic, for the renderer). */
export type Parachute = { riderId: RiderId; x: number; y: number; age: number };

/** A rival pair in a Derby (`race` / `switch_race`) ride. */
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

/** The active bonus power barrel and its seconds left (real time, unaffected by Slow-Mo). */
export type PowerState = { id: PowerUpId; timer: number; duration: number };

/** The Rolling Snowball behind the car (`snowball` rides). */
export type SnowballState = { x: number; y: number; radius: number; speed: number; spin: number };

/** Kafladidristemarmaris flying ahead on `air_raid` stretches. `nextReticle` counts down to the next paint. */
export type BossState = { x: number; y: number; nextReticle: number; active: boolean };

/** The beat-flip clock: `beat` 0–3 within `bar`; `solid` is the color currently solid. */
export type BeatState = { beat: number; bar: number; solid: BeatColor };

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
  /** Walls already broken (TNT, smashes) at the arch. */
  brokenWallIds: number[];
  /** Track-switch id → up, as they stood at the arch. */
  switchStates: Record<number, boolean>;
  /** Trestles already fallen at the arch. */
  fallenCrumbleIds: number[];
  /** Enemies already defeated at the arch (every other enemy resets to its parked spot). */
  defeatedEnemyIds: number[];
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
  /** The seeded park order for the current cycle of 7, and where in it the stream is. */
  parkOrder: ThemeId[];
  parkIndex: number;
};

/** The game's phase. `respawn` is the short freeze after a fail; `over` ends an Endless run. */
/** `down`: a ride crash is over and the game waits for Try again / Quit (only with `askOnDeath`). */
export type Phase = 'lift' | 'ride' | 'crashed' | 'down' | 'respawn' | 'finished' | 'over';

/** A finished campaign ride. Stamps: clear, 100 coins, T-A-R-D-E, golden mug. */
export type RideResult = {
  kind: 'ride';
  levelId: LevelId;
  cleared: boolean;
  timeSec: number;
  coins: number;
  letters: Letter[];
  golden: boolean;
  /** Race finishing position (1–6), null on non-race rides. */
  rank: number | null;
  firstPlace: boolean;
  stamps: { clear: boolean; coins: boolean; tarde: boolean; golden: boolean };
  deaths: number;
  /** The friend whose mystery box was broken this run (unlocked when the ride is cleared). */
  foundFriend: FriendId | null;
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
export type HitCause =
  | 'barrel'
  | 'flame'
  | 'gate'
  | 'enemy'
  | 'spiky'
  | 'barricade'
  | 'glass'
  | 'boulder'
  | 'pendulum'
  | 'crate'
  | 'snowball';

/** What a stomp landed on. */
export type StompTarget = 'barrel' | 'rival' | 'bumper' | 'enemy' | 'crate';

/**
 * Engine events, drained by the UI each frame (`drainEvents`) to drive sounds, effects and HUD callouts.
 * They never change game state.
 */
export type GameEvent =
  | { type: 'liftClack' }
  /** The opening lift's 3-2-1-GO! (`0` = GO, on the same step as `liftDone`). Short respawn lifts have none. */
  | { type: 'countdown'; value: 3 | 2 | 1 | 0 }
  | { type: 'liftDone' }
  /** The car passed a tutorial prompt marker. */
  | { type: 'callout'; id: CalloutId }
  | { type: 'boxBreak'; friendId: FriendId; x: number; y: number }
  | { type: 'jump'; x: number; y: number }
  | { type: 'land'; x: number; y: number; hard: boolean }
  | { type: 'coin'; x: number; y: number; total: number }
  | { type: 'letter'; letter: Letter; index: number; x: number; y: number }
  | { type: 'golden'; x: number; y: number }
  | { type: 'coinBonus'; reward: 'buddy' | 'shield' }
  | { type: 'hit'; cause: HitCause; x: number; y: number }
  | { type: 'buddyLost'; riderId: RiderId; x: number; y: number }
  | { type: 'buddyBack'; riderId: RiderId }
  | { type: 'buddyBarrel'; x: number; y: number }
  | { type: 'shield' }
  | { type: 'shieldBreak' }
  | { type: 'swap'; front: RiderId; back: RiderId }
  | { type: 'checkpoint'; x: number }
  | { type: 'gateOpen'; gateId: number }
  | { type: 'gateClose'; gateId: number }
  | { type: 'gateSmash'; gateId: number }
  | { type: 'boost'; x: number; y: number }
  /**
   * A stomp. `combo` is the 0-based index in the current mid-air chain (enemies and crates), `coins` how many
   * coins popped out, `high` whether Jump was held (high bounce), `enemy` the kind for enemy stomps.
   */
  | {
      type: 'stomp';
      target: StompTarget;
      x: number;
      y: number;
      combo: number;
      coins: number;
      high: boolean;
      enemy?: EnemyKind;
    }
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
  | { type: 'enemyWake'; enemyId: number; kind: EnemyKind }
  /** An enemy knocked out without a stomp (Glitter Mug) — it tumbles off like a stomped one. */
  | { type: 'enemySmash'; enemyId: number; kind: EnemyKind; x: number; y: number }
  | { type: 'toss'; enemyId: number; x: number; y: number }
  | { type: 'powerStart'; power: PowerUpId; duration: number; x: number; y: number }
  | { type: 'powerEnd'; power: PowerUpId }
  /** Every beat on beat-flip stretches; `beat === 3` is the flash before the colors swap. */
  | { type: 'beat'; beat: number; bar: number; solid: BeatColor }
  | { type: 'cannonEnter'; cannonId: number; x: number; y: number }
  | { type: 'cannonFire'; cannonId: number; x: number; y: number; angle: number }
  | { type: 'flare'; x: number; y: number }
  | { type: 'tntBlast'; wallId: number; x: number; y: number }
  | { type: 'glassSmash'; wallId: number; x: number; y: number }
  | { type: 'barricadeSmash'; wallId: number; x: number; y: number }
  | { type: 'crumble'; crumbleId: number; x: number; phase: 'shake' | 'fall' }
  | { type: 'updraft'; updraftId: number; x: number; y: number }
  | { type: 'snowball'; phase: 'start' | 'hit'; x: number; y: number }
  | { type: 'reticle'; reticleId: number; x: number; y: number }
  | { type: 'crateDrop'; crateId: number; x: number; y: number }
  | { type: 'crateSmash'; crateId: number; x: number; y: number }
  | { type: 'switchFlip'; switchId: number; up: boolean }
  | { type: 'parkChange'; theme: ThemeId }
  | { type: 'milestone'; meters: number }
  | { type: 'fail'; cause: FailCause }
  | { type: 'respawn'; x: number }
  | { type: 'finish'; result: GameResult };

/**
 * One fixed step of player input. Send what is held right now; the engine detects presses itself
 * (a jump press is buffered, Drop and Swap fire on press).
 */
export type InputFrame = {
  /** Jump held (hold for a higher arc, a high bounce or an updraft glide; press fires a rotating cannon). */
  jump: boolean;
  /** Drop held: falls from a ceiling rail or through an upper rail (buffered). */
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
  /** [front, back] at the start; a null back rides solo (the tutorial). */
  pair: readonly [RiderId, RiderId | null];
  /** Pure Skins: no role perks. */
  equalStats?: boolean;
  /** Seeds rival picks and Endless chunks (string or number). */
  seed?: string | number;
  /** Which friends can appear as race rivals (default classic). */
  rosterMode?: RosterMode;
  /** The friend hidden in this ride's mystery box (still locked). */
  boxFriend?: FriendId;
  /** The ride's box friend is already unlocked: a small coin burst stands where the box would be. */
  boxCoins?: boolean;
  /** Tally per-rider lifetime stats into `runStats` (default true; off for the Demo). */
  trackStats?: boolean;
  /** Ride mode: after a crash, wait in `down` for `continueRun` instead of respawning (default false). */
  askOnDeath?: boolean;
};

/** The whole simulation; mutated in place by `stepGame`. */
export type GameState = {
  mode: GameMode;
  level: LevelSpec | null;
  /** The park drawn right now (changes along the run in Endless). */
  theme: ThemeId;
  /** The ride's headline mechanic (null in Endless). */
  gimmick: GimmickId | null;
  /** `dark` rides: the renderer dims the scene and draws a headlight beam. */
  dark: boolean;
  /** Seconds a Flare barrel keeps the dark ride lit (`FLARE_SEC`). */
  flareTimer: number;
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
  /** The current lift is the short respawn one (no countdown). */
  liftShort: boolean;
  /** Seconds spent in the current phase. */
  phaseTime: number;
  /** Ride time in seconds (excludes the lift hill; runs at ×`SLOW_MO_MULT` during Slow-Mo). */
  time: number;
  /** Fixed steps simulated. */
  tick: number;
  checkpoint: CheckpointSnapshot | null;
  /** Wait in `down` after a ride crash (see `GameConfig.askOnDeath`). */
  askOnDeath: boolean;
  /** Why the last crash happened, or null before any. */
  lastFail: FailCause | null;
  rivals: Rival[];
  /** Current race position (1 = leading), null outside races. */
  rank: number | null;
  chase: ChaseState | null;
  /** The active power barrel, or null. */
  power: PowerState | null;
  snowball: SnowballState | null;
  boss: BossState | null;
  reticles: Reticle[];
  crates: Crate[];
  /** The beat-flip clock on rides/stretches with beat rails, else null. */
  beat: BeatState | null;
  /** Counter for runtime-spawned things (popped coins, tossed barrels, reticles, crates). */
  fxId: number;
  endless: EndlessState | null;
  deaths: number;
  /** The friend whose mystery box was broken this run (kept through respawns). */
  foundFriend: FriendId | null;
  /** How many tutorial prompt markers the car has passed. */
  calloutIndex: number;
  /** Where the car crashed, while the `crashed` phase plays out (distance stops counting there). */
  crashX: number | null;
  result: GameResult | null;
  /** Mulberry32 state. */
  rngState: number;
  prevInput: InputFrame;
  events: GameEvent[];
  /** This run's per-rider stats (see `engine/stats.ts`); null when not tracked (the Demo). */
  runStats: RunStats | null;
};
