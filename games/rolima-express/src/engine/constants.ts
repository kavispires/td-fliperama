/*
 * Tuning for the 480×360 logical stage. The spec's numbers assume 960×540, so every distance, speed and
 * acceleration is scaled ×0.5 (arcs keep the same shape relative to the screen); times are unchanged.
 */

/** Fixed simulation step (60 Hz). */
export const FIXED_DT = 1 / 60;
/** The UI clamps a long frame to this before running fixed steps. */
export const MAX_FRAME_DT = 0.05;

/** Logical gameplay resolution (4:3). */
export const VIEW_WIDTH = 480;
export const VIEW_HEIGHT = 360;
/** Where the renderer keeps the car horizontally (px from the left edge). */
export const CAMERA_LEAD_X = 150;
/** How far ahead the player (and the autopilot) can see. */
export const VISIBLE_AHEAD = VIEW_WIDTH - CAMERA_LEAD_X;

/** Pixels per meter for Endless distance. */
export const PX_PER_METER = 16;

// Physics (spec ×0.5).
export const GRAVITY = 790;
export const JUMP_VELOCITY = -310;
/** Releasing jump while rising multiplies vy by this (variable jump height). */
export const JUMP_CUT_MULT = 0.52;
export const BOUNCE_VELOCITY = -280;
export const MAX_FALL_SPEED = 460;
export const COYOTE_SEC = 0.1;
export const JUMP_BUFFER_SEC = 0.12;

// Speed.
export const DEFAULT_BASE_SPEED = 150;
export const LEAN_BRAKE = 0.8;
export const LEAN_BOOST = 1.2;
export const BOOST_PAD_MULT = 1.48;
export const BOOST_PAD_SEC = 1.1;
/** Speed multiplier during a stomp burst. */
export const STOMP_BURST_MULT = 1.25;
/** Stomp burst length without the Turbo/Heavy perks. */
export const STOMP_BURST_SEC = 0.5;
/** px/s² the speed eases toward its target. */
export const SPEED_ACCEL = 260;
/** How much slopes speed the car up (downhill) or slow it (uphill). */
export const SLOPE_SPEED_FACTOR = 0.22;

// Lift-hill intro. Every start (Ride, derby, Endless) climbs the long lift from off-screen with a 3-2-1-GO!;
// a respawn with no checkpoint yet uses the short lift (no countdown).
export const LIFT_SEC = 1.05;
export const LIFT_SPEED = 40;
export const LIFT_LONG_SEC = 3;
export const LIFT_LONG_SPEED = 64;
export const LIFT_CLACK_SEC = 0.15;
/** Fractions of the long lift where the countdown shows 3, 2, 1 and GO! (GO! as the lift ends). */
export const COUNTDOWN_MARKS = [
  [0.25, 3],
  [0.5, 2],
  [0.75, 1],
  [1, 0],
] as const;

// Car body (center-based box).
export const CAR_WIDTH = 40;
export const CAR_HEIGHT = 22;
export const CAR_HALF_W = CAR_WIDTH / 2;
export const CAR_HALF_H = CAR_HEIGHT / 2;
/** Seat hip points relative to the car's centre (the renderer draws riders there; a bail-out starts in front). */
export const CAR_SEATS = { back: { x: -9, y: -2 }, front: { x: 5, y: -2 } } as const;
/** Hazards use a slightly smaller box than pickups. */
export const HAZARD_INSET = 4;
/** Max vertical step the car follows while riding before it becomes airborne. */
export const SNAP_DOWN = 8;
/** How far below a surface a falling car may be and still land on it. */
export const LAND_TOLERANCE = 10;

// Rails.
export const CEILING_IGNORE_SEC = 0.35;
export const UPPER_IGNORE_SEC = 0.3;
/** Ceiling rails sit this far above the ground under them. */
export const CEILING_CLEARANCE = 74;
/** Upper rails sit this far above the ground under them. */
export const UPPER_CLEARANCE = 46;

// Pickups and hazards.
export const PICKUP_RADIUS = 7;
export const BARREL_RADIUS = 9;
/** Coins on the main line float this far above the ground. */
export const COIN_LIFT = 14;
/** Half the mystery box's size; it also serves as its touch reach. */
export const MYSTERY_BOX_HALF = 13;
export const ROLLING_BARREL_SPEED = 55;
/** Rolling barrels start moving when the car is this close. */
export const BARREL_WAKE_DISTANCE = 400;
export const GATE_HEIGHT = 96;
export const BUMPER_WIDTH = 52;
export const BUMPER_HEIGHT = 10;

// Buddy system.
export const INVULN_SEC = 1.4;
export const COIN_BONUS_AT = 50;
export const SWAP_COOLDOWN_SEC = 0.25;

// Role perks.
export const ACROBAT_JUMP_PEAK = 1.07;
export const ACROBAT_BOUNCE_PEAK = 1.14;
export const TURBO_LEAN_BOOST = 1.1;
export const TURBO_BURST_SEC = 0.7;
export const HEAVY_BURST_SEC = 0.85;
export const GLAMOUR_MAGNET = 17;
export const GLAMOUR_COYOTE = 0.04;

// Gimmicks.
export const CHASE_START_SEC = 14;
export const CHASE_CAP_SEC = 18;
export const CHASE_PLUS_SEC = 4.2;
export const CHASE_MINUS_SEC = 3;
/** Villain distance behind the car: `CHASE_NEAR + timer·CHASE_PX_PER_SEC`. */
export const CHASE_NEAR = 30;
export const CHASE_PX_PER_SEC = 9;

export const FLAME_IDLE_SEC = 2.4;
export const FLAME_TELEGRAPH_SEC = 0.85;
export const FLAME_ERUPT_SEC = 0.7;
export const FLAME_CYCLE_SEC = FLAME_IDLE_SEC + FLAME_TELEGRAPH_SEC + FLAME_ERUPT_SEC;
export const FLAME_WIDTH = 20;
export const FLAME_HEIGHT = 48;

/** 6-cart Derby: the car plus 5 rival pairs. */
export const RIVAL_COUNT = 5;
/** Rival cruise speeds relative to the ride's base speed. */
export const RIVAL_SPEED_MULTS = [1.0, 1.04, 1.08, 1.12, 1.15] as const;
/** Rivals start this far ahead of the car, by index. */
export const RIVAL_HEAD_STARTS = [50, 100, 150, 200, 250] as const;
export const RIVAL_STUN_SEC = 1.0;
export const RIVAL_STUN_MULT = 0.45;
/** Top this place or better clears a race. */
export const RACE_CLEAR_RANK = 3;

// Respawn and results.
export const RESPAWN_SEC = 0.6;
/** Seconds the crash plays out (the car tumbling off) before the respawn or the Endless results. */
export const CRASH_SEC = 2;
/** Upward pop (px/s) and spin (rad/s) of a crashed car; pit falls just keep falling. */
export const CRASH_POP_VY = -260;
export const CRASH_SPIN = 7;
export const ENDLESS_SPEED_START = 150;
/** Endless speed grows by this fraction per 1000 m, capped at `ENDLESS_SPEED_MAX_MULT`. */
export const ENDLESS_SPEED_PER_KM = 0.35;
export const ENDLESS_SPEED_MAX_MULT = 1.6;
/** Endless keeps this much track built ahead of the car. */
export const ENDLESS_BUILD_AHEAD = 1400;
/** Endless forgets track this far behind the car. */
export const ENDLESS_PRUNE_BEHIND = 700;

/** Stamps per ride (21 rides × 4 = 84 in total). */
export const STAMPS_PER_RIDE = 4;
/** Total stamps for the Golden Coaster Car skin (two-thirds of 84). */
export const GOLDEN_CAR_STAMPS = 56;

export const LETTERS = ['T', 'A', 'R', 'D', 'E'] as const;

/** Ground stays inside this band so rides fit the 360 px stage. */
export const TRACK_MIN_Y = 170;
export const TRACK_MAX_Y = 290;

// Forward-moving enemies (spec §4, ×0.5).
/** Enemies wake when `baseX` is within the view's right edge plus this margin. */
export const ENEMY_WAKE_MARGIN = 20;
export const ENEMY_SPEED_FACTORS = {
  cruiser: 0.45,
  spring_cruiser: 0.35,
  drifter: 0.4,
  tosser: 0.6,
  spiky: 0.4,
} as const;
/** Coins every stomp pops (enemy or crate, at any point in a chain). */
export const STOMP_COINS = 1;
/** Enemy body half-size (a 26×20 box). */
export const ENEMY_HALF_W = 13;
export const ENEMY_HALF_H = 10;
/** Stomps count while the car's vy is at least this (i.e. falling or barely rising). */
export const STOMP_MIN_VY = -40;
/** Bounce height multipliers: Jump held on contact vs released. */
export const HIGH_BOUNCE_MULT = 1.15;
export const LOW_BOUNCE_MULT = 0.85;
/** Spring cruisers launch this much higher (peak multiplier). */
export const SPRING_BOUNCE_PEAK = 1.3;
/**
 * A spring bounce never strands the car: it must land on a rail with at least this much ride time (s) before
 * the next gap, else the launch scales to the nearest safe one (`SPRING_SAFE_SCALES`, closest first).
 */
export const SPRING_RUNWAY_SEC = 0.35;
export const SPRING_SAFE_SCALES = [
  1, 0.95, 1.05, 0.9, 1.1, 0.85, 1.15, 0.8, 1.2, 0.75, 1.25, 0.7, 1.3, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35,
  0.3,
] as const;
/** Tumble-off kick (px/s) and how long the tumble is drawn. */
export const TUMBLE_VX = -40;
export const TUMBLE_VY = -110;
export const TUMBLE_SEC = 1.6;
/** Small automatic hop enemies use to clear gaps. */
export const ENEMY_HOP_VELOCITY = -230;
/** Drifters' hover height (px from the ground to their center). */
export const DRIFTER_HOVER = 45;
/** Drifters bob this much (px) around `baseY` with this period. */
export const DRIFTER_BOB = 10;
export const DRIFTER_BOB_SEC = 1.4;
/** Seconds between a tosser's barrels, and the most it throws. */
export const TOSS_SEC = 2.2;
export const TOSS_MAX = 3;
/** Popped coins hang in the air this long before vanishing. */
export const POPPED_COIN_SEC = 2.5;
/** Glamour's extra reach for popped coins on top of its magnet. */
export const GLAMOUR_POPPED_REACH = 30;

// Twin Rails and lane walls.
/** A Drop press stays buffered this long. */
export const DROP_BUFFER_SEC = 0.1;
/** Downward snap speed when dropping off an upper rail. */
export const DROP_SNAP_VY = 200;
export const BARRICADE_HEIGHT = 34;
export const WALL_HALF_W = 6;

// Power barrels.
export const POWER_SEC = {
  glitter_mug: 5,
  magnet: 5,
  nitro: 3,
  slow_mo: 3.5,
  balloon: 4,
} as const;
/** Magnet barrel extra coin reach. */
export const MAGNET_REACH = 70;
/** A magnetised coin flies to the car: starting pull speed (px/s, on top of the car's own motion) and its gain. */
export const MAGNET_PULL_START = 90;
export const MAGNET_PULL_ACCEL = 1400;
export const NITRO_MULT = 1.55;
/** Slow-Mo world speed. */
export const SLOW_MO_MULT = 0.65;
export const BALLOON_GRAVITY_MULT = 0.55;
export const BALLOON_FALL_MULT = 0.5;
/** Coins popped when the Glitter Mug smashes an enemy. */
export const GLITTER_SMASH_COINS = 2;

// Set pieces.
/** Distance (px) from a cannon's mouth that loads the car. */
export const CANNON_RADIUS = 22;
export const CANNON_AUTO_SEC = 0.3;
export const CANNON_IGNORE_SEC = 0.4;
/** A rotating cannon fires on its own after this long (so it can never trap the car). */
export const CANNON_ROTATE_MAX_SEC = 4;
/** Seconds a Flare barrel lights a dark ride. */
export const FLARE_SEC = 4;
/** Crumbling trestles drop this long after being touched. */
export const CRUMBLE_DELAY_SEC = 0.45;
/** Updraft lift: vy eases toward `UPDRAFT_RISE` while Jump is held in the column. */
export const UPDRAFT_RISE = -150;
export const UPDRAFT_ACCEL = 1600;
/** Rolling Snowball. */
export const SNOWBALL_RADIUS = 34;
/** Starts this far behind the car; rubber-bands so it never trails further than `SNOWBALL_MAX_GAP`. */
export const SNOWBALL_START_GAP = 130;
export const SNOWBALL_MAX_GAP = 170;
export const SNOWBALL_SPEED_MULT = 1.0;
/** Catching the car costs a hit and shoves the snowball back this far. */
export const SNOWBALL_PUSHBACK = 110;
/** Switch-race upper ice rails are fast. */
export const FAST_RAIL_MULT = 1.25;
/** Beat-flip clock. */
export const BEAT_SEC = 0.5;
export const BEATS_PER_BAR = 4;
/** Boss air raid. */
export const RETICLE_SEC = 1.2;
export const RETICLE_EVERY_SEC = 1.6;
/** Reticles are painted this many seconds of travel ahead of the car. */
export const RETICLE_LEAD_SEC = 1.5;
export const CRATE_HALF = 11;
export const CRATE_FALL_VY = 260;
