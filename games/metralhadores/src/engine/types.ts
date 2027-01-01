/** Engine types for Metralhadores (spec §10). Pure data: no React, DOM or canvas. */
import type { RosterMode } from '@shared/rosterMode';
import type { HeroBook } from './stats';

export type CharacterId =
  | 'flaviane'
  | 'maris'
  | 'didigo'
  | 'bia'
  | 'mariana'
  | 'marcelo'
  | 'drica'
  | 'astephanie'
  | 'kavis'
  | 'alessia'
  | 'liana'
  | 'mateus';

/**
 * The 16 regular mutants (7 core + 9 stage-exclusive), plus the cheese puffs a Capiqueijo pops into and the
 * Micadeiras the Boiteco calls in.
 */
export type EnemyKind =
  | 'piacava'
  | 'benjasapo'
  | 'chineloquero'
  | 'tucachuveiro'
  | 'tatubotijao'
  | 'jabutifiltro'
  | 'capiqueijo'
  | 'motomelo'
  | 'micadeira'
  | 'ventilobo'
  | 'pneuanta'
  | 'desentupiranha'
  | 'cervejego'
  | 'samambacuri'
  | 'fogaoonca'
  | 'jacarecaixa'
  | 'antenagaviao'
  | 'queijinho'
  | 'pomborelhao'
  | 'raquetilongo'
  | 'conelango'
  | 'ratoeirao'
  | 'ouricoametista'
  | 'ararapipa'
  | 'escorpiaoalicate'
  | 'tintajura'
  | 'corujatv'
  | 'emasemaforo'
  | 'tuiuiucano'
  | 'torremacaco'
  | 'quatirodo'
  | 'beijapeteca'
  | 'pregafanhoto'
  | 'pinguimgeladeira'
  | 'louvaescada'
  | 'marimbondochamine';

export type BossId =
  | 'boi_boteco'
  | 'mega_carrinhao'
  | 'kombi_gamba'
  | 'barata_bueiro'
  | 'lampiao_aranha'
  | 'picaserra'
  | 'urubu_churrasqueira'
  | 'siridificador'
  | 'yvolanda';

export type StageId =
  | 'street'
  | 'store'
  | 'parking'
  | 'feira'
  | 'sewer'
  | 'cave'
  | 'wood'
  | 'metro'
  | 'junkyard'
  | 'factory'
  | 'obra'
  | 'tower';

/** A boss stage ends on its mini-boss (or Yvolanda); a Megamix on an Extra-Hard Final Horde. */
export type StageFinale = 'boss' | 'horde';

/** Which swarmers fill a stage's waves: the odd-stage trio, the even-stage trio, or both. */
export type SwarmerSet = 'odd' | 'even' | 'mixed';

export type Behavior =
  | 'grunt'
  | 'hopper'
  | 'diver'
  | 'perch'
  | 'roller_bomb'
  | 'shield_turret'
  | 'splitter'
  | 'puff'
  | 'rusher'
  | 'pusher'
  | 'rebound'
  | 'puddle'
  | 'dripper'
  | 'hanger'
  | 'burner'
  | 'flood'
  | 'laser_diver'
  | 'tosser'
  | 'token_perch'
  | 'zapper'
  | 'cone_tuck'
  | 'trapper'
  | 'crystal_drop'
  | 'kite'
  | 'stinger'
  | 'painter'
  | 'static_owl'
  | 'traffic_light'
  | 'pipe_mortar'
  | 'lightning_tower'
  | 'squeegee'
  | 'shuttle_dive'
  | 'peg_hopper'
  | 'fridge'
  | 'ladder_chop'
  | 'chimney';

export type WeaponSpec = {
  id: CharacterId;
  /** Projectile look (and sound profile). */
  shot: ShotKind;
  damage: number;
  /** Shots (or bursts) per second. */
  fireRate: number;
  /** Max reach in px (≤ 480). */
  range: number;
  projectileSpeed: number;
  pellets: number;
  spreadDeg: number;
  burstCount?: number;
  burstGap?: number;
  splashRadius?: number;
  /** Floor bounces before a lobbed shell explodes. */
  bounces?: number;
  /** Hops on to the nearest other mutant after a hit (Liana's gumballs). */
  ricochets?: number;
  /** Passes through every mutant. */
  piercing?: boolean;
  /** Passes through this many mutants before it's spent (ignored with `piercing`). */
  pierce?: number;
  /** Burn damage per second while a mutant burns (default `BURN_DPS`). */
  burnDps?: number;
  /** Scales the shot's hitbox (a fatter sonic wave). */
  radiusMult?: number;
  armorPiercing?: boolean;
  burnTime?: number;
  /** Every Nth shot is a crit (Marcelo's Nat 20). */
  critEveryN?: number;
  /** Homing turn rate (rad/s) toward the locked target. */
  homing?: number;
  knockback: number;
  moveSpeedMult: number;
  dashCooldown: number;
};

export type ShotKind =
  | 'tracer'
  | 'smg'
  | 'pellet'
  | 'soccer'
  | 'harpoon'
  | 'd20'
  | 'flame'
  | 'card'
  | 'sonic'
  | 'confetti'
  | 'gumball'
  | 'minigun';

export type EnemyShotKind =
  | 'spark'
  | 'arc_spark'
  | 'water'
  | 'gust'
  | 'beer'
  | 'flood'
  | 'sludge'
  | 'hubcap'
  | 'pressure_cooker'
  | 'ember'
  | 'sawdust'
  | 'goo'
  | 'energy_wave'
  | 'capsule'
  | 'bottlecap'
  | 'dust'
  | 'token'
  | 'zap'
  | 'snap_trap'
  | 'quill'
  | 'spool'
  | 'stinger'
  | 'paint'
  | 'static'
  | 'foam'
  | 'nut'
  | 'splinter'
  | 'ice'
  | 'frost'
  | 'wasp';

export type EnemySpec = {
  id: EnemyKind;
  behavior: Behavior;
  hp: number;
  /** Damage to the player in quarter hearts (1–3), from touching it or from its own shots and hazards. */
  attack: number;
  speed: number;
  width: number;
  height: number;
  /** Elites trigger hit-stop, bigger goo, a health bar and the odd heart; swarmers come in full packs. */
  tier: EnemyTier;
  movement: EnemyMovement;
  role: EnemyRole;
  traits: readonly EnemyTrait[];
  /** Where stages draw it from (see `expansion_spec.md` §2). */
  pool: EnemyPool;
  /** Sprite cells are this many 128 px squares tall (tall mutants); default 1. */
  cellRows?: 1 | 2 | 3;
  /** Tall mutants: how far from the player (px, min–max) their leap-in lands. */
  landingOffset?: readonly [number, number];
  gooColor: string;
  gibKinds: readonly string[];
  score: number;
};

export type EnemyTier = 'swarmer' | 'standard' | 'elite';
export type EnemyMovement = 'walker' | 'hopper' | 'flier' | 'perched' | 'burrower' | 'hanger';
export type EnemyRole = 'melee' | 'charger' | 'ranged' | 'controller' | 'tank' | 'support';
/**
 * `steady`: no knockback; `shielded`: blocks front shots; `armored`: half damage while tucked; `explosive`:
 * bursts on death; `splitter`: splits on death; `stealth`: untargetable while hidden; `weakspot`: a 2× zone;
 * `tall`: a multi-cell silhouette (one alive at a time); `teleporter`: blinks around the arena.
 */
export type EnemyTrait =
  | 'steady'
  | 'shielded'
  | 'armored'
  | 'explosive'
  | 'splitter'
  | 'stealth'
  | 'weakspot'
  | 'tall'
  | 'teleporter';
export type EnemyPool = 'core' | 'odd' | 'even' | 'exclusive' | 'tall' | 'summon';

export type BossSpec = {
  id: BossId;
  hp: number;
  width: number;
  height: number;
  /** Floating bosses hover with their centre this far above the floor (0 = walks on it). */
  hover: number;
  speed: number;
  moves: readonly BossMoveId[];
  gooColor: string;
  gibKinds: readonly string[];
  score: number;
};

export type BossMoveId =
  | 'stampede'
  | 'charge'
  | 'summon_micadeiras'
  | 'pressure_cookers'
  | 'hubcaps'
  | 'stink_clouds'
  | 'sludge'
  | 'summon_piranhas'
  | 'rocks'
  | 'sawdust'
  | 'saw'
  | 'swoop'
  | 'embers'
  | 'suction'
  | 'goo_burst'
  | 'energy_wave'
  | 'capsules'
  | 'cross_dash'
  | 'pillars'
  | 'grates';

/** `leap_in`: a tall mutant's entrance (`tall_enemies_spec.md` §4): warning, the jump, then a short settle. */
export type EnemyState = 'move' | 'telegraph' | 'attack' | 'recover' | 'hidden' | 'leap_in';

/** One slot of the enemy pool; mini-bosses and Yvolanda live here too (`boss` set). */
export type Enemy = {
  active: boolean;
  id: number;
  /** Tick the slot was claimed (the oldest is recycled when the pool is full). */
  born: number;
  kind: EnemyKind | BossId;
  boss: boolean;
  x: number;
  /** Feet for ground mutants, body centre for fliers and floating bosses. */
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  state: EnemyState;
  timer: number;
  cooldown: number;
  /** Behaviour scratch values (hop phase, perch height, dive target, boss move index…). */
  a: number;
  b: number;
  tx: number;
  ty: number;
  /** Mid-roll (Tatu-Botijão) or in its pot (Samambacuri): takes half damage. */
  armored: boolean;
  /** Inside the lock bounds at least once (only then is it clamped). */
  entered: boolean;
  burn: number;
  /** Damage per second of the fire it's burning with. */
  burnDps: number;
  hitFlash: number;
  /** Seconds it can't be hurt or targeted (a fresh Queijinho). */
  invuln: number;
  /** Boss phase (1-based) and the current move. */
  phase: number;
  move: BossMoveId | null;
  /** Seconds left of an Emáforo's green-light speed boost. */
  haste: number;
};

export type BulletOwner = 'player' | 'enemy';

export type Bullet = {
  active: boolean;
  id: number;
  born: number;
  owner: BulletOwner;
  shot: ShotKind | EnemyShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  radius: number;
  /** Half-height for ground waves (flood, vines, rings); 0 for round shots. */
  halfH: number;
  damage: number;
  /** Seconds left. */
  life: number;
  /** Distance left before the shot fizzles (player range gating). */
  reach: number;
  pierce: boolean;
  /** Mutants a counted-pierce shot can still pass through. */
  pierceLeft: number;
  armorPiercing: boolean;
  splash: number;
  bounces: number;
  /** Hops left on to another mutant after a hit. */
  ricochets: number;
  burn: number;
  burnDps: number;
  crit: boolean;
  knockback: number;
  /** Pushes the player instead of hurting (Ventilobo's gust, px/s). */
  push: number;
  homing: number;
  targetId: number;
  /** Explodes (and maybe hatches) on landing. */
  hatch: EnemyKind | null;
  /** Enemies already hit by this piercing shot. */
  hits: number[];
};

export type ZoneKind =
  | 'fire_ring'
  | 'beer'
  | 'stink'
  | 'rock'
  | 'pillar'
  | 'whip'
  | 'saw'
  | 'bite'
  | 'jet'
  | 'swipe'
  | 'snap_trap'
  | 'soap'
  | 'paint'
  | 'shock_ring'
  | 'lightning'
  | 'chop';

/** A floor hazard or a short melee hitbox; harmless while `age < warn` (the telegraph). */
export type Zone = {
  active: boolean;
  id: number;
  born: number;
  kind: ZoneKind;
  x: number;
  w: number;
  /** Top of the hazard and its height (world y). */
  y: number;
  h: number;
  warn: number;
  ttl: number;
  age: number;
  /** Already hurt the player this activation. */
  spent: boolean;
  /** Seconds the player has stood in it without stepping out (stink clouds wait `STINK_GRACE`). */
  inside: number;
  /** Damage to the player in quarter hearts. */
  damage: number;
  /** Which way a one-sided hazard points (the jet's spray, the ladder's claw); 1 = right. */
  facing: 1 | -1;
};

export type Blast = {
  active: boolean;
  born: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  delay: number;
  /** A Tatu-Botijão blast: hurts the player too and chains into other Tatus. */
  tatu: boolean;
  owner: BulletOwner;
  /** Damage to the player in quarter hearts (enemy blasts only). */
  hurt: number;
};

/** `rich`: a final horde's supply crate, dropping a heart and a brigadeiro. */
export type CrateState = {
  active: boolean;
  id: number;
  x: number;
  hp: number;
  hitFlash: number;
  rich: boolean;
};

/** `overcharge` is TURBO (the brigadeiro); `tonic` is the Biotônico Fontoura bottle. */
export type PickupKind = 'health' | 'overcharge' | 'bomb' | 'tonic';

export type Pickup = {
  active: boolean;
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vy: number;
  life: number;
};

export type Cage = {
  active: boolean;
  x: number;
  hp: number;
  hitFlash: number;
  characterId: CharacterId;
};

export type Player = {
  characterId: CharacterId;
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  /** Side the gun points (flips to face a target behind). */
  aimDir: 1 | -1;
  /** Snapped barrel angle for the sprite (spec §4): 0, 35 or 80 degrees. */
  aimAngle: 0 | 35 | 80;
  hp: number;
  maxHp: number;
  bombs: number;
  invuln: number;
  dashTime: number;
  dashIframes: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  overcharge: number;
  /** Biotônico level (0..TONIC_MAX) this friend has drunk across the campaign. */
  tonic: number;
  fireCooldown: number;
  burstLeft: number;
  burstTimer: number;
  shotCount: number;
  /** Locked target: enemy id, crate id (negative) or cage (-999); 0 = none. */
  targetId: number;
  /** External push from gusts and suction (px/s), decays each step. */
  push: number;
  /** Seconds left moving at `SLOW_MULT` speed (snap-traps, soap, static waves). */
  slow: number;
  moving: boolean;
  animTime: number;
};

export type InputState = {
  /** -1 left, 0, 1 right. */
  moveX: number;
  dashPressed: boolean;
  bombPressed: boolean;
  /** The fire button is held (only read in a Trophy Room horde set to hold-to-fire). */
  fireHeld?: boolean;
};

export type SegmentKind = 'push' | 'lock' | 'boss';

export type WaveEntry = { kind: EnemyKind; count: number };

export type Segment =
  | {
      kind: 'push';
      length: number;
      /** Seconds between spawn groups. */
      every: number;
      /** Max mutants alive during this push. */
      cap: number;
      /** Mutant kinds this push draws from, weighted by repetition. */
      pool: readonly EnemyKind[];
      groupSize: readonly [number, number];
      /** Progress (0–1) where a supply crate sits, or null. */
      crateAt: number | null;
    }
  | {
      kind: 'lock';
      /** 1: AMBUSH!, 2: NO ESCAPE! (the climax), 3: a Megamix's FINAL HORDE! */
      tag: 1 | 2 | 3;
      waves: readonly (readonly WaveEntry[])[];
      crate: boolean;
      /** A supply crate (heart + brigadeiro) lands as this wave index begins. */
      crateAfter?: number;
    }
  | { kind: 'boss'; bossId: BossId };

export type StageSpec = {
  index: number;
  id: StageId;
  swarmers: SwarmerSet;
  /** The stage's own mutants (a Megamix: the act's mix), revealed leg by leg. */
  exclusives: readonly EnemyKind[];
  core: readonly EnemyKind[];
  /** Its tall mini-boss mutants (scripted into its ambushes; the tower lists all six). */
  tall: readonly EnemyKind[];
  /** The tower: each lock's tall mutant is picked per run from one act's pair (`withTallPicks`). */
  tallPicks?: readonly (readonly EnemyKind[])[];
  finale: StageFinale;
  /** Null on a Megamix (no boss). */
  bossId: BossId | null;
  /** The caged friend: the 8 boss stages on the Classic Roster, every pre-tower stage on the Extended one. */
  rescues: CharacterId | null;
  segments: readonly Segment[];
  /**
   * A Trophy Room horde run: only the picked mutants, then the picked mini-bosses one after another (no
   * cage, no Yvolanda); it ends when the last segment is cleared.
   */
  horde?: boolean;
  /** A one-at-a-time horde: each lock wave is a single mutant and the next waits until it's gone. */
  oneAtATime?: boolean;
};

/** `boss_intro`: the action holds while a card introduces the boss that just arrived. */
export type GamePhase = 'intro' | 'playing' | 'boss_intro' | 'rescue' | 'finale' | 'down' | 'won' | 'lost';

export type GameConfig = {
  characterId: CharacterId;
  stageIndex: number;
  seed: number;
  /** The friend in this stage's cage (from the save's `rescueOrder`); the stage's default when omitted. */
  rescues?: CharacterId | null;
  /** The friend's saved Biotônico level. */
  tonicLevel?: number;
  /** This stage may drop the friend a Biotônico bottle (they haven't drunk this stage's yet, nor maxed out). */
  tonicBottle?: boolean;
  /** Ambushes the friend has won since their last bottle dropped (`TONIC_CHECKPOINTS` drops the next one). */
  tonicDue?: number;
  /**
   * Campaign retry after dying: the index of the last lock (NO ESCAPE!) the friend won; the run resumes right
   * after it, one heart short of full.
   */
  checkpoint?: number;
  /** With `checkpoint`: the friend drank this stage's bottle before falling, so they start with it (clearing keeps it). */
  tonicDrunk?: boolean;
  /** Trophy Room horde: fight only these mutants on `stageIndex`'s backdrop… */
  horde?: readonly EnemyKind[];
  /** …then these mini-bosses, one after another. */
  hordeBosses?: readonly HordeBossId[];
  /** Trophy Room horde: how the friend and the horde play. */
  hordeOptions?: HordeOptions;
};

/** A Trophy Room horde's hero: fire rate ×0.5, ×1 or ×2. */
export type HordeHero = 'wimpy' | 'regular' | 'mighty';
/** One-hit: ¼ heart, any hit downs you; can't die: hits hurt but never below ¼ heart. */
export type HordeHearts = 'one_hit' | 'normal' | 'cant_die';
/** Auto: shoots whenever a foe is in range; hold: only while the fire button is held. */
export type HordeFiring = 'auto' | 'hold';
/** One at a time: a single mutant alive; swarm: denser pushes and bigger waves. */
export type HordeDensity = 'one' | 'normal' | 'swarm';

export type HordeOptions = {
  hero: HordeHero;
  hearts: HordeHearts;
  firing: HordeFiring;
  density: HordeDensity;
};

/** Mini-bosses a Trophy Room horde can end on (Yvolanda's fight needs her tower finale). */
export type HordeBossId = Exclude<BossId, 'yvolanda'>;

export type GameEvent =
  | { type: 'stage_start'; stageIndex: number }
  | { type: 'shot'; shot: ShotKind; x: number; y: number; angle: number; crit: boolean }
  | { type: 'enemy_hit'; x: number; y: number; boss: boolean }
  | { type: 'clink'; x: number; y: number }
  /** A player shot popped an enemy projectile. */
  | { type: 'shot_down'; x: number; y: number }
  | {
      type: 'kill';
      x: number;
      y: number;
      /** Where its feet were (world y) and which way it faced, for the death burst and the remains. */
      bottom: number;
      facing: 1 | -1;
      kind: EnemyKind | BossId;
      goo: string;
      gibs: readonly string[];
      elite: boolean;
      boss: boolean;
      size: number;
      /** Kills within the last half second (5+ = multi-kill splash). */
      multi: number;
      score: number;
    }
  | { type: 'explosion'; x: number; y: number; radius: number; chain: boolean }
  | { type: 'telegraph'; x: number; y: number }
  /** A tall mutant touched down from its leap-in. */
  | { type: 'tall_land'; x: number; size: number }
  | { type: 'player_hurt'; hp: number; lost: number }
  | { type: 'dash' }
  | { type: 'bomb'; x: number }
  | { type: 'pickup'; kind: PickupKind; full: boolean }
  | { type: 'crate_break'; x: number; y: number }
  | { type: 'nat20'; x: number; y: number }
  | { type: 'lock'; tag: 1 | 2 | 3 }
  | { type: 'go' }
  | { type: 'boss_intro'; bossId: BossId }
  | { type: 'boss_fight'; bossId: BossId }
  /** A campaign ambush won; `due`: ambushes won since the friend's last bottle dropped. */
  | { type: 'checkpoint'; due: number }
  | { type: 'tonic_drop' }
  | { type: 'boss_phase'; phase: number }
  | { type: 'boss_defeated'; bossId: BossId; x: number; y: number }
  | { type: 'cage_break'; characterId: CharacterId; x: number }
  | { type: 'rescue'; characterId: CharacterId }
  | { type: 'finale'; x: number; y: number }
  | { type: 'player_down' }
  | { type: 'stage_clear'; stageIndex: number; score: number; time: number; rescued: CharacterId | null }
  | { type: 'game_over' };

export type GameState = {
  config: GameConfig;
  stage: StageSpec;
  rngState: number;
  tick: number;
  /** Stage clock (seconds of play). */
  time: number;
  phase: GamePhase;
  phaseTimer: number;
  paused: boolean;
  cameraX: number;
  locked: boolean;
  segIndex: number;
  /** Where the current push segment ends (player x). */
  segEndX: number;
  segTimer: number;
  spawnTimer: number;
  waveIndex: number;
  waveTimer: number;
  /** Mutants waiting to join: a tall or support one while another is alive, or a staggered elite charger. */
  spawnQueue: { kind: EnemyKind; fromLeft: boolean; delay: number }[];
  crateSpawned: boolean;
  /** A Biotônico bottle is still to appear this run. */
  /** This run may drop a bottle (see `GameConfig.tonicBottle`), and whether it already has. */
  tonicAllowed: boolean;
  tonicDropped: boolean;
  /** Ambushes won since the friend's last bottle dropped, carried over from earlier runs. */
  tonicDue: number;
  /** Seconds left on the flashing VAI → arrow. */
  goArrow: number;
  player: Player;
  enemies: Enemy[];
  bullets: Bullet[];
  zones: Zone[];
  blasts: Blast[];
  crates: CrateState[];
  pickups: Pickup[];
  cage: Cage;
  /** Pool index of the boss while one is fighting, else -1. */
  bossSlot: number;
  bossId: BossId | null;
  bossMaxHp: number;
  score: number;
  combo: number;
  comboTimer: number;
  bestCombo: number;
  kills: number;
  /** Ticks of recent kills, for the 5+ multi-kill splash. */
  recentKills: number[];
  hitsTaken: number;
  /** Quarter hearts lost this run. */
  damageTaken: number;
  nextId: number;
  events: GameEvent[];
};

export type HudSnapshot = {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  bombs: number;
  score: number;
  combo: number;
  stageIndex: number;
  elapsedSec: number;
  locked: boolean;
  showGoArrow: boolean;
  overchargeSec: number;
  characterId: CharacterId;
  /** 0..1 through the stage, in steps of 0.005 (see `stageProgress`). */
  progress: number;
  dashReadyRatio: number;
  bossId: BossId | null;
  bossHpRatio: number;
  bossPhase: number;
  /** A Megamix's final horde while it runs: the wave reached and the share of the horde still standing. */
  horde: { wave: number; waves: number; remaining: number } | null;
};

export type SaveData = {
  /** "Who are you?" pick; null until chosen. */
  who: CharacterId | null;
  /** The friend caged at the end of Stages 1–8 (index = stage), shuffled when `who` is picked. */
  /** The hub roster this save was played under (switching it asks to restart). */
  rosterMode: RosterMode;
  rescueOrder: CharacterId[];
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  /** The friend who fell in the last campaign run: they sit the next one out ("X needs to recover"). */
  resting: CharacterId | null;
  /** Highest stage index (0..8) the player may start. */
  highestUnlockedStage: number;
  clearedStages: number[];
  bestScores: Record<number, number>;
  exaggeratedGoo: boolean;
  unlockAllPartyMode: boolean;
  /** Story slides already shown on this save (`prologue`, `after:<stage>`, `ending`). */
  storySeen: string[];
  /** Biotônico bottles drunk, as `<friend>:<stage>` (a friend's level is how many they have). */
  tonicsTaken: string[];
  /**
   * The stage of each friend's first campaign run: it never offers them a Biotônico. −1: they'd played before
   * this was tracked (no stage is off-limits).
   */
  debuts: Partial<Record<CharacterId, number>>;
  /** How many of each mutant and boss this save has beaten (the Trophy Room shows only these). */
  kills: Partial<Record<EnemyKind | BossId, number>>;
  /** Each friend's lifetime numbers (the Stats screen and the picker's record); see `engine/stats.ts`. */
  stats: HeroBook;
  /** Each friend's progress toward their next Biotônico (reset with the roster, like `tonicsTaken`). */
  tonicProgress: Partial<Record<CharacterId, TonicProgress>>;
};

/**
 * `campaignKills`: kills in campaign stages (the first free bottle); `kills`: those plus Trophy Room hordes (the
 * second); `due`: ambushes won since the friend's last bottle dropped.
 */
export type TonicProgress = { campaignKills: number; kills: number; due: number };

/**
 * Save v3's per-friend totals (`heroStats`), before the Stats screen: `kills`: mutants and bosses smashed;
 * `damageTaken`: quarter hearts lost. Save v4 seeds `stats` from them.
 */
export type HeroStats = { kills: number; damageTaken: number };
