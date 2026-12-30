/** Tunables for the Metralhadores engine (spec §3–§4). Units: logical pixels and seconds. */

export const FIXED_DT = 1 / 60;
/** Raw frame deltas are clamped to this before feeding the accumulator. */
export const MAX_FRAME_DT = 0.05;

export const VIEW_WIDTH = 480;
/** The 480x270 playfield every world y lives in. */
export const WORLD_HEIGHT = 270;
/** Open sky above the playfield so the view is 4:3; world y = 0 sits this far down the screen. */
export const HEADROOM = 90;
/** The 4:3 view (480x360). */
export const VIEW_HEIGHT = WORLD_HEIGHT + HEADROOM;
/** Feet of everyone on the ground stand on this line. */
export const FLOOR_Y = 240;
/** Feet line of the ceiling hangers (Samambacuri, Crystalpine) before they drop. */
export const HANGER_Y = 84;
/** Ambush locks and boss fights keep everyone inside [cameraX + 12, cameraX + 468] (spec §11.3). */
export const LOCK_MARGIN = 12;
/** The camera scrolls forward once the player passes this far into the view; it never scrolls back. */
export const CAMERA_PUSH_X = 190;

// --- Player --------------------------------------------------------------------------------------
export const PLAYER_SPEED = 112;
export const PLAYER_WIDTH = 16;
export const PLAYER_HEIGHT = 34;
/** Gun height above the feet. */
export const MUZZLE_HEIGHT = 20;
/**
 * Health is counted in quarter hearts (`QUARTERS` in damage.ts). Every friend starts with 3 hearts; each Biotônico
 * adds one more (up to `TONIC_MAX` for the campaign).
 */
export const MAX_HEARTS = 3;
export const MAX_HP = MAX_HEARTS * 4;
/** Quarters a Biotônico adds to the heart pool. */
export const TONIC_HP = 4;
export const HURT_INVULN = 1.0;
export const START_BOMBS = 2;
export const MAX_BOMBS = 3;
/** About 104 px per dash (473 × 0.22 s): 10% past the original 430 px/s, same duration and i-frames. */
export const DASH_SPEED = 473;
export const DASH_TIME = 0.22;
/** Longer than the dash itself so a dash through a wide body never clips on the last frame (spec §11.2). */
export const DASH_IFRAMES = 0.26;
export const DASH_COOLDOWN = 0.85;
/** Brigadeiro rampage: invincible, twice the shots per second, rampage music, for this long. */
export const OVERCHARGE_TIME = 5;
export const OVERCHARGE_RATE = 2;
/** A health pickup restores one heart. */
export const HEAL_AMOUNT = 4;
export const FULL_HEAL_SCORE = 500;

// --- Combat ------------------------------------------------------------------------------------------
/** Every lunge, roll and sweeping shot flashes this long first so it can be dashed (spec §6). */
export const TELEGRAPH = 0.5;

/** A tall mutant's leap-in (`tall_enemies_spec.md` §4): warning, airtime, settle (s), and its landing rules. */
export const LEAP_WARN = 0.25;
export const LEAP_AIR = 0.45;
export const LEAP_SETTLE = 0.35;
export const LEAP_TIME = LEAP_WARN + LEAP_AIR + LEAP_SETTLE;
/** Landings stay this far inside the view's edges (px). */
export const LEAP_MARGIN = 48;
/** Height of the leap's arc (px). */
export const LEAP_PEAK = 70;
export const COMBO_WINDOW = 2.2;
/** A chained Tatu-Botijão blast waits this long after the one that killed it (spec §11.4). */
export const CHAIN_DELAY = 0.06;
export const TATU_BLAST_RADIUS = 46;
export const TATU_BLAST_DAMAGE = 70;
/** Chamibondo's death: the hive bloats this long (s), then bursts in a blast this wide (px). */
export const CHIMNEY_BLOAT = 0.5;
export const CHIMNEY_BLAST_RADIUS = 48;
export const BOMB_DAMAGE = 260;
/** Bosses take this share of their max HP from an Emergency Bomb. */
export const BOMB_BOSS_SHARE = 0.08;
export const BURN_DPS = 9;
export const CRATE_HP = 30;
/** Seconds a dropped heart, bomb or Brigadeiro waits before fading. */
export const PICKUP_LIFE = 12;
/** Chance an elite mutant drops a heart when it dies. */
export const ELITE_HEART_DROP = 0.2;
/** A Queijinho can't be hurt (or auto-aimed) for this long after popping out of its Capiqueijo. */
export const QUEIJINHO_SHIELD = 2;
/** Damage multiplier for shots into a tall mutant's weak spot. */
export const WEAKSPOT_MULT = 2;
/** Player speed while slowed by a snap-trap, soap streak or static wave. */
export const SLOW_MULT = 0.55;
/** How long a snap-trap or a static wave slows you (s). */
export const SLOW_TIME = 1.2;
/** HP a Tintajura paint puddle gives each mutant standing in it, per pulse. */
export const PAINT_HEAL = 20;
/** Speed boost from an Emáforo's green light. */
export const HASTE_MULT = 1.5;
/** Kombi-Gambá's stink clouds only hurt once the friend has stood in one this long (stepping out resets it). */
export const STINK_GRACE = 0.5;

/**
 * Biotônico Fontoura: up to `TONIC_MAX` levels per friend for the whole campaign. Each level adds a heart plus
 * that friend's own upgrade (`TONIC_UPGRADES`). A bottle drops at `TONIC_AT` of the walk after every
 * `TONIC_CHECKPOINTS` ambushes the friend wins (counted across runs), never during or after the last ambush,
 * and never fades; it's kept for good by clearing the stage. `TONIC_GIFT_KILLS` hands out free levels:
 * campaign kills for the first gift, campaign plus Trophy Room kills for the second (about 2 and 5 stages).
 */
export const TONIC_MAX = 3;
export const TONIC_AT = 0.5;
export const TONIC_CHECKPOINTS = 2;
export const TONIC_GIFT_KILLS = [350, 850] as const;
export const CAGE_HP = 40;
/** The birdcage hangs on a chain: its box (world px) above the floor, centred on `cage.x`. */
export const CAGE_WIDTH = 30;
export const CAGE_HEIGHT = 46;
export const CAGE_BOTTOM = FLOOR_Y - 16;
export const CAGE_TOP = CAGE_BOTTOM - CAGE_HEIGHT;
/** Enemies left this far behind the camera are culled. */
export const CULL_BEHIND = 140;

// --- Pools (spec §3) -----------------------------------------------------------------------------
export const MAX_ENEMIES = 80;
export const MAX_BULLETS = 150;
export const MAX_ZONES = 24;
export const MAX_BLASTS = 16;
export const MAX_CRATES = 6;
export const MAX_PICKUPS = 10;

// --- Phases -----------------------------------------------------------------------------------------
export const INTRO_TIME = 1.6;
/** How long the boss's introduction card holds the action; a dash press skips it after `BOSS_INTRO_MIN`. */
export const BOSS_INTRO_TIME = 4;
export const BOSS_INTRO_MIN = 0.8;
export const RESCUE_TIME = 2.6;
export const FINALE_TIME = 3.4;
export const DOWN_TIME = 1.6;

/** Seconds Jabutifiltro takes to swing its shell around once a friend gets behind it. */
export const JABUTI_TURN_DELAY = 1.2;
/** Seconds the Jabutifiltro's water jet takes to stretch from its nozzle to full length. */
export const JET_GROW = 0.45;
/** Seconds Laddertis's ladder-claw stays stuck in the floor (and on screen) after a chop. */
export const CHOP_STUCK = 0.5;
/** Seconds of that the chop hurts: only the slam, so the stuck claw can be dashed through. */
export const CHOP_HIT = 0.15;
/** Tankgator drains as it's shot: at 0 HP it's this fraction of its full size (hitbox and sprite). */
export const TANKGATOR_MIN_SCALE = 0.5;
/** Half-width of Stoplight Rhea's red-light shock ring (past the 80 px where it stops walking at you). */
export const SHOCK_REACH = 100;
/** Seconds a Micadeira the Boiteco just released can't be hurt. */
export const MICADEIRA_SHIELD = 1;
