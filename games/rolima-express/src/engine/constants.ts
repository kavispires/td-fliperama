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

// Lift-hill intro.
export const LIFT_SEC = 1.05;
export const LIFT_SPEED = 40;
export const LIFT_CLACK_SEC = 0.15;

// Car body (center-based box).
export const CAR_WIDTH = 40;
export const CAR_HEIGHT = 22;
export const CAR_HALF_W = CAR_WIDTH / 2;
export const CAR_HALF_H = CAR_HEIGHT / 2;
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
export const ROLLING_BARREL_SPEED = 55;
/** Rolling barrels start moving when the car is this close. */
export const BARREL_WAKE_DISTANCE = 400;
export const GATE_HEIGHT = 96;
export const BUMPER_WIDTH = 52;
export const BUMPER_HEIGHT = 10;

// Buddy system.
export const INVULN_SEC = 1.4;
export const COIN_BONUS_AT = 100;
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

export const RIVAL_COUNT = 3;
/** Rival cruise speeds relative to the ride's base speed. */
export const RIVAL_SPEED_MULTS = [1.02, 1.08, 1.14] as const;
/** Rivals start this far ahead of the car, by index. */
export const RIVAL_HEAD_STARTS = [70, 150, 230] as const;
export const RIVAL_STUN_SEC = 1.0;
export const RIVAL_STUN_MULT = 0.45;
/** Top this place or better clears a race. */
export const RACE_CLEAR_RANK = 3;

// Respawn and results.
export const RESPAWN_SEC = 0.6;
export const ENDLESS_SPEED_START = 150;
/** Endless speed grows by this fraction per 1000 m, capped at `ENDLESS_SPEED_MAX_MULT`. */
export const ENDLESS_SPEED_PER_KM = 0.35;
export const ENDLESS_SPEED_MAX_MULT = 1.6;
/** Endless keeps this much track built ahead of the car. */
export const ENDLESS_BUILD_AHEAD = 1400;
/** Endless forgets track this far behind the car. */
export const ENDLESS_PRUNE_BEHIND = 700;

/** Stamps per ride and in total (12 rides × 4). */
export const STAMPS_PER_RIDE = 4;
/** Total stamps for the Golden Coaster Car skin. */
export const GOLDEN_CAR_STAMPS = 32;

export const LETTERS = ['T', 'A', 'R', 'D', 'E'] as const;

/** Ground stays inside this band so rides fit the 360 px stage. */
export const TRACK_MIN_Y = 170;
export const TRACK_MAX_Y = 290;
