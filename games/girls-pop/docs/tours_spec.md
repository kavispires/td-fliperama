# Girls Pop! — 3-Tour Expansion Specification

> The original plan for expanding **Girls Pop!** (`games/girls-pop/`) from 10 stages to **30 stages across 3 sequential tours**, with 7 _Super Pang_-inspired mechanics and 6 procedural themes (no new PNG art). It has shipped; the notes below record where the build differs from the plan.

### What shipped (differences from the plan)

- **Paths and data:** the game is in `games/girls-pop/` and saves to `girls-pop:v1`. Stages keep the existing format (`col`/`row`, tier numbers, a `hint`) and gain only the new optional fields. Encore and Superstar live in `src/engine/stagesEncore.ts` and `stagesSuperstar.ts`; `STAGES` stays one flat list of all 30, with `TOURS` and helpers in `stages.ts`.
- **Moving blocks:** `speed` is the average speed in tiles per second, so a full back-and-forth takes `2 × span / speed` seconds. Blocks always move from their start position toward `+span`; `phase: 0.5` starts them at the far end.
- **Armored balloons:** losing the armor scores nothing and doesn't extend the combo. Star balloons pop armored ones outright.
- **Music:** one new song per new theme (beach, desert, carnival, forest, volcano, cosmos). Later stages drawn in a Classic backdrop (`2-07` night, `3-09` glacier) reuse that scenery's Classic song.
- **Endings:** the credits play only after `3-10`. Clearing `1-10` or `2-10` shows the Tour's victory card with a button for the next Tour, plus a "Next Tour Unlocked!" banner the first time.
- **Panic:** a Tour's three backdrops join Panic's cycle once that Tour is unlocked.
- **Scores:** `highScoresByTour` keeps each Tour's best; `highScores.tour` stays the best across all Tours.
- **Stage tweak:** `3-04` starts the player at the far left, clear of the falling XL.

---

## 1. Overview & Tour Structure

All three tours are playable in both Classic and Extended Roster modes (with Bia, Alessia, or Liana). Because **Girls Pop!** shares the exact same stages and high scores across all playable characters, it continues to **skip** the hub's `rosterMode` reset prompt.

- **Tour 1 — Classic Tour** (`classic` | PT-BR: _Turnê Clássica_)
  - **Stages:** `1-01` to `1-10`
  - **Unlock:** Unlocked from the start.
  - **Content:** Keeps the existing 10 stages and 5 themes (`sunset`, `temple`, `city`, `night`, `glacier`) untouched.
- **Tour 2 — Encore Tour** (`encore` | PT-BR: _Turnê Bis_)
  - **Stages:** `2-01` to `2-10`
  - **Unlock:** Unlocks immediately after clearing **`1-10`**.
  - **Content:** Introduces placed special balloons, regenerating glass, moving blocks, and 3 new procedural themes (`beach`, `desert`, `carnival`).
- **Tour 3 — Superstar Tour** (`superstar` | PT-BR: _Turnê Estrela_)
  - **Stages:** `3-01` to `3-10`
  - **Unlock:** Unlocks immediately after clearing **`2-10`**.
  - **Content:** Introduces conveyor floors/blocks, armored balloons, delayed drop-in waves, low gravity, and 3 new procedural themes (`forest`, `volcano`, `cosmos`).

### Run & Progression Rules

- **Fresh runs per tour:** Starting any tour always begins with the standard **3 lives** and the **`single`** harpoon so per-tour high scores remain fair and later tours are not trivialized by stockpiled lives.
- **Sequential unlock:** Tours cannot be skipped; locked tours display a clear lock badge and a short hint (e.g., _"Clear 1-10 to unlock"_).
- **Zero new PNG art:** All 6 new backdrops and all new block/balloon visual treatments are drawn procedurally inside `src/renderer/sprites.ts` and `src/renderer/canvasRenderer.ts`.
- **Panic Mode bonus:** Rotate the 6 new procedural themes into Panic Mode's backdrop cycle (either immediately or as each tour is unlocked) for extra visual variety.

---

## 2. New Mechanics (Built for the Existing Engine)

Every mechanic fits directly onto the existing $46 \times 24$ tile grid and fixed-tick simulation in `games/bia-pop/src/engine/`.

### Tour 2 — Encore Tour Mechanics

1. **Placed Special Balloons (`special?: 'clock' | 'star'`):**
   - Reuses the freeze (`clock`) and board-clear (`star`) balloon logic already present in `simulation.ts` for Panic Mode.
   - Exposes an optional `special` field on `StageDefinition['balloons']` so designers can place them as intentional risk/reward targets in Tour stages.
2. **Regenerating Glass (`respawn?: number` on `breakable` blocks):**
   - Classic _Super Pang_ behavior. When shattered, the block leaves a faint blinking wireframe outline and reforms after `respawn` seconds (default `5.0`).
   - **Anti-crush guard:** While the timer is at `0`, if the player's hitbox or any active balloon overlaps the tile, pause regeneration and keep blinking until the tile is clear so nothing gets trapped.
3. **Moving Blocks (`move?: MovingBlockSpec` on `solid` or `breakable` blocks):**
   - Horizontal (`'x'`) or vertical (`'y'`) ping-pong platforms/barriers driven by `axis`, `span` (in tiles), `speed` (cycles/sec or tiles/sec), and `phase` ($0 \dots 1$).
   - Carries the player smoothly when standing on top of the platform, blocks harpoons (or shatters if `breakable`), and bounces balloons cleanly off its updated bounds.

### Tour 3 — Superstar Tour Mechanics

4. **Conveyor Floors & Blocks (`conveyor?: -1 | 1`):**
   - Can be set as a stage-wide floor property or on individual `solid` blocks (`-1` pushes left, `1` pushes right).
   - Applies a steady horizontal drift to the player while grounded, reusing the same movement hook as `iceFloor`.
5. **Armored Balloons (`armored?: boolean`):**
   - Rendered with a distinct metallic rim/sheen (and subtle rivets or shine highlight).
   - Absorbs **1 extra hit**: the first hit strips the armor with a crisp metallic spark/SFX and gives the balloon a small upward hop instead of splitting it. The next hit pops and splits it normally.
   - **Dynamite interaction:** Dynamite waves crack armor cleanly (removing `armored` without wasting the wave or leaving the balloon untouched).
6. **Delayed Drop-Ins (`delay?: number` in seconds on `StageDefinition['balloons']`):**
   - Reinforcement balloons wait in a pending queue until `stageElapsed >= delay`, then drift down from the top using the existing `enteringArena` and `PANIC_ENTRY_VY` logic from Panic Mode.
   - Display a short blinking warning chevron at the ceiling `1.5s` before the balloon enters.
   - **No dead air:** If the player clears all _active_ balloons while pending balloons remain, automatically fast-forward the earliest pending wave's remaining timer to `1.0s`.
   - **Clear guard:** Only trigger `stage_clear` when **both** active and pending balloon lists are empty.
7. **Low Gravity (`gravityScale?: number` on `StageDefinition`):**
   - Defaults to `1.0`. Used on `cosmos` stages (e.g., `0.68`).
   - Multiplies `GRAVITY` in `physics.ts` so balloons soar higher and slower for floaty, tense dodges (keep harpoon speed and player walk speed crisp).

---

## 3. New Procedural Themes (`sprites.ts`)

Add 6 new theme IDs to the backdrop renderer:

- **`beach`** _(Tour 2)_: Bright sky, turquoise ocean band with gentle horizon shimmer, warm sun, and swaying palm silhouettes.
- **`desert`** _(Tour 2)_: Amber dusk gradient, layered golden dunes, and distant cacti/pyramid silhouettes.
- **`carnival`** _(Tour 2)_: Twilight indigo sky, colorful overhead string flags, and a softly lit Ferris wheel silhouette.
- **`forest`** _(Tour 3)_: Deep emerald canopy, layered misty tree trunks, and drifting glowing fireflies.
- **`volcano`** _(Tour 3)_: Crimson/amber ember sky, jagged dark volcanic ridges, and a glowing magma horizon edge.
- **`cosmos`** _(Tour 3)_: Deep starfield, a ringed pastel/neon planet, and a subtle retro arcade grid horizon.

---

## 4. Stage-by-Stage Plan

### Tour 1 — Classic Tour (`1-01` to `1-10`)

Keep the existing 10 stages in `stages.ts` unchanged, tagged under `tour: 'classic'` with codes `1-01` through `1-10`.

### Tour 2 — Encore Tour (`2-01` to `2-10`)

- **`2-01` · Sunny Catch** (`beach`) — Introduces **clock balloons**. Open beach with two low solid blocks; a red XL bounces alongside a small green `clock` balloon so players learn to freeze the screen on demand.
- **`2-02` · Glass Greenhouse** (`beach`) — Introduces **regenerating glass**. Two regenerating bridges hiding a `double` harpoon and `shield`; break through to hit fast blue and red balloons above before the panes close again.
- **`2-03` · Wishing Star** (`carnival`) — Introduces **star balloons**. A central breakable cage packed with standard balloons, plus a high `star` balloon tucked behind an invisible corner block as a high-reward clear.
- **`2-04` · Shifting Dunes** (`desert`) — Introduces **horizontal moving blocks**. Two sweeping stone bars at mid-height; duck underneath or time harpoons through the gaps at hexagons above.
- **`2-05` · Elevator Shaft** (`carnival`) — Introduces **vertical moving blocks**. Twin outer ladders and a rising central lift. Fast blue balloons patrol the sides while hexagons bounce near the roof.
- **`2-06` · Mirage Vault** (`desert`) — Combines **invisible and regenerating glass**. A central pyramid of invisible blocks capped by regenerating glass hiding a `grapple` and `fruit`.
- **`2-07` · Neon Sliding** (`night`) — Callback to `iceFloor`, paired with horizontal moving roofs. Slippery footing while timing shots on two XLs and a hexagon.
- **`2-08` · Clockwork Cage** (`desert`) — A tight diamond of regenerating glass boxing in a giant red XL, guarded by two orbiting hexagons, a `clock` balloon, and a hidden `machine_gun`.
- **`2-09` · High Wire** (`carnival`) — Tall twin ladders, two elevated solid ledges, and a horizontal moving bridge linking them. Fast blue balloons, regenerating glass ceiling, and a `star` balloon behind an `hp: 2` block.
- **`2-10` · Grand Carnival** (`carnival`) — Tour 2 finale. Layered moving gates, regenerating glass pockets hiding `shield` and `dynamite`, two XLs, two hexagons, and a clutch `clock` balloon.

### Tour 3 — Superstar Tour (`3-01` to `3-10`)

- **`3-01` · Canopy Drift** (`forest`) — Introduces **conveyor belts**. Two elevated shelves pushing in opposite directions, connected by ladders, with standard balloons to learn aiming while drifting.
- **`3-02` · Iron Core** (`volcano`) — Introduces **armored balloons**. Clean arena with one central pillar, two armored large balloons, and a hidden `grapple`.
- **`3-03` · Skyfall** (`forest`) — Introduces **delayed drop-ins**. Starts with a single XL, then drifts in a fast blue balloon at `12s` and a hexagon at `24s`.
- **`3-04` · Magma Belt** (`volcano`) — Full-width conveyor floor pushing right, broken up by solid stepping islands and regenerating glass roofs holding a `machine_gun` and `hourglass`.
- **`3-05` · Moonwalk** (`cosmos`) — Introduces **low gravity** (`gravityScale: 0.68`). Soaring, floaty balloons across twin ladders and open lanes, with a slow-moving `clock` balloon near the top.
- **`3-06` · Double Forge** (`volcano`) — **Armored hexagons + vertical moving blocks**. Two armored hexagons ricochet around sliding pillars while regenerating glass hides `shield` and `dynamite`.
- **`3-07` · Vine Maze** (`forest`) — Dense mix of invisible blocks, regenerating glass, and an `18s` drop-in wave of two hexagons. Hidden `double` and a `star` balloon behind an `hp: 2` block.
- **`3-08` · Orbit Factory** (`cosmos`) — Low gravity (`0.68`), opposite-direction conveyor belts, and a sliding central barrier. An armored XL drops in at `15s` to reward fast clears.
- **`3-09` · Glacier Foundry** (`glacier`) — Brutal remix: `iceFloor` below, conveyor platforms pushing inward above, moving roof gates, and fast blue armored balloons.
- **`3-10` · Supernova Encore** (`cosmos`) — True finale. Low gravity (`0.68`), twin moving platforms, regenerating glass ceiling hiding `shield`, `machine_gun`, and `clock`, opening with two armored XLs and a hexagon, followed by a second drop-in wave of two hexagons and a clutch `star` balloon at `25s`.

---

## 5. TypeScript Data Models

Extend `games/bia-pop/src/engine/types.ts` with backward-compatible optional fields:

```ts
export type TourId = 'classic' | 'encore' | 'superstar';

export type StageTheme =
  | 'sunset'
  | 'temple'
  | 'city'
  | 'night'
  | 'glacier'
  | 'beach'
  | 'desert'
  | 'carnival'
  | 'forest'
  | 'volcano'
  | 'cosmos';

export type MovingBlockSpec = {
  axis: 'x' | 'y';
  span: number; // travel distance in tiles
  speed: number; // oscillation speed
  phase?: number; // 0..1 starting offset
};

export type BlockDefinition = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'solid' | 'breakable' | 'invisible';
  hp?: number;
  drop?: string;
  respawn?: number; // seconds before a broken block reforms (e.g. 5)
  move?: MovingBlockSpec; // ping-pong movement for solid/breakable blocks
  conveyor?: -1 | 1; // horizontal push while player is grounded on top
};

export type BalloonSpawnDefinition = {
  x: number;
  y: number;
  size: 'xl' | 'l' | 'm' | 's';
  kind?: 'standard' | 'hex';
  color?: 'red' | 'blue' | 'green';
  dir?: -1 | 1;
  special?: 'clock' | 'star'; // placed Panic-style special balloon
  armored?: boolean; // absorbs 1 extra hit before splitting
  delay?: number; // seconds before drifting down from ceiling
};

export type StageDefinition = {
  id: string;
  code: string; // e.g. '1-01', '2-04', '3-10'
  nameKey: string; // i18n key
  tour: TourId;
  theme: StageTheme;
  timeLimit: number;
  iceFloor?: boolean;
  conveyorFloor?: -1 | 1; // stage-wide conveyor floor
  gravityScale?: number; // defaults to 1.0 (0.68 for cosmos)
  blocks: BlockDefinition[];
  ladders: Array<{ x: number; y: number; h: number }>;
  balloons: BalloonSpawnDefinition[];
};

export type TourDefinition = {
  id: TourId;
  index: 1 | 2 | 3;
  nameKey: string;
  requiredTourId: TourId | null;
  stages: StageDefinition[];
};
```

---

## 6. Save Data, UI & Wiring Notes

### Zero-Loss Save Migration (`bia-pop:v1`)

Update `games/bia-pop/src/state/useSaveStore.ts`:

- Replace the single `furthestStage` integer with:

  ```ts
  furthestStageByTour: Record<TourId, number>; // defaults to { classic: 0, encore: 0, superstar: 0 }
  completedTours: TourId[];
  ```
- **Legacy migration:**
  - Copy any existing `furthestStage` value into `furthestStageByTour.classic`.
  - If an existing save already has `toursCompleted >= 1`, automatically include `'classic'` in `completedTours` so **Encore Tour** unlocks immediately without forcing a replay.
- **High scores:** Keep `highScores.tour` intact and add per-tour records (`highScoresByTour: Record<TourId, number>`).
- **Unlock helper:** `isTourUnlocked(save, tourId)` returns `true` for `'classic'`, and `save.completedTours.includes(tour.requiredTourId)` for `'encore'` and `'superstar'`.

### Engine & HUD Updates

- Export `TOURS: TourDefinition[]` from `stages.ts` (keeping a flat `STAGES` export if other tests reference it).
- Update `advanceStage` in `simulation.ts` to check the **active tour's** 10 stages rather than global `STAGES.length`. When the 10th stage of a tour is cleared, mark that tour complete and transition to the tour-victory screen.
- Update HUD and "Continue from" labels to display `stage.code` (`1-01`–`3-10`).

### Menus & Victory Flow (`Menus.tsx`)

- **Tour Select:** Render 3 tour tabs/cards (`Classic`, `Encore`, `Superstar`) above the 10-stage picker. Locked tours show a lock icon, remain non-selectable, and display the unlock requirement.
- **Victory Screen:** On clearing `1-10` or `2-10` for the first time, display a bright **"Next Tour Unlocked!"** callout with a direct button to launch **`2-01`** or **`3-01`** immediately (starting a fresh 3-life run).
- **i18n (`src/i18n/`):** Add EN and PT-BR strings for the 3 tour names, unlock hints, "Next Tour Unlocked!" banner, and all 20 new stage titles.

---

## 7. Critical Edge Cases to Enforce

1. **Regenerating glass never traps entities:** If a player or balloon overlaps a broken regenerating tile when its timer expires, hold it in the blinking wireframe state until completely clear.
2. **Moving block stability:** Store `prevX` / `prevY` on moving blocks each tick so standing players inherit the exact `dx` / `dy` delta without jittering or falling through vertical lifts.
3. **Armored balloon split rules:** Stripping armor does **not** split the balloon, does **not** drop a stage pickup, and adds a small upward velocity bounce so it doesn't immediately double-hit the player.
4. **Delayed drop-in fast-forward:** When `activeBalloons.length === 0 && pendingBalloons.length > 0`, clamp the minimum remaining delay to `1.0s` (subtracting the same delta from the entire pending queue so subsequent waves keep their relative spacing).
5. **Low-gravity cap:** Apply `gravityScale` only to balloon vertical acceleration in `physics.ts` (and keep `iceFloor` / `conveyor` handling independent so `3-09` and `3-08` stay responsive).
6. **Migration idempotency:** Running save migration twice on an already-migrated `bia-pop:v1` payload must never duplicate entries in `completedTours` or overwrite `encore`/`superstar` progress.

---

## 8. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Engine Mechanics & Types

> Read `games/bia-pop/girls_pop_tours_spec.md` (Sections 2, 5, and 7). Update `games/bia-pop/src/engine/` (`types.ts`, `physics.ts`, `collision.ts`, `player.ts`, `simulation.ts`) to support the 7 new mechanics:
>
> 1. Placed special balloons (`special?: 'clock' | 'star'`) reusing existing Panic Mode behavior.
> 2. Regenerating breakable glass (`respawn` seconds) with an anti-crush overlap guard.
> 3. Horizontal/vertical moving blocks (`move: { axis, span, speed, phase }`) that carry grounded players, block harpoons, and bounce balloons.
> 4. Conveyor floors (`conveyorFloor`) and conveyor blocks (`conveyor: -1 | 1`).
> 5. Armored balloons (`armored?: boolean`) that absorb 1 extra hit (cracking off with a small hop instead of splitting) and are cleanly stripped by dynamite.
> 6. Delayed drop-in balloons (`delay` seconds) reusing `enteringArena` / `PANIC_ENTRY_VY`, with a `1.5s` warning window, `1.0s` fast-forward when active balloons hit 0, and `stage_clear` gated on empty active + pending lists.
> 7. Low gravity (`gravityScale?: number`) applied to balloon gravity in `physics.ts`. Write Vitest unit tests covering each mechanic and its edge cases.

#### Phase 2 — 3 Tours, 20 New Stages & Save Migration

> Read `games/bia-pop/girls_pop_tours_spec.md` (Sections 1, 4, and 6).
>
> 1. Refactor `src/engine/stages.ts` to export `TOURS` (`classic`, `encore`, `superstar`), tagging the existing 10 stages as `1-01`–`1-10` under `classic`, and adding all 20 new stages (`2-01`–`2-10` and `3-01`–`3-10`) matching Section 4 on the 46×24 grid.
> 2. Update `simulation.ts` (`advanceStage`) to progress within the active tour's 10 stages, and start each tour with a fresh 3-life / `single` harpoon run.
> 3. Update `src/state/useSaveStore.ts` to migrate `bia-pop:v1` cleanly to `furthestStageByTour`, `completedTours` (marking `classic` complete if `toursCompleted >= 1`), and `highScoresByTour`. Add Vitest tests for save migration idempotency, sequential tour unlocks, and 30-stage validation.

#### Phase 3 — 6 Procedural Themes & Visuals

> Read `games/bia-pop/girls_pop_tours_spec.md` (Sections 2 and 3). Update `src/renderer/sprites.ts` and `src/renderer/canvasRenderer.ts` to add the 6 new procedural backdrops (`beach`, `desert`, `carnival`, `forest`, `volcano`, `cosmos`) with zero new PNG assets, and rotate them into Panic Mode's backdrop cycle. Add crisp procedural visuals for: blinking regenerating-glass outlines, moving block tracks/rails, animated conveyor chevrons, metallic armored-balloon rims (plus crack spark effect), and blinking ceiling warning chevrons `1.5s` before delayed drop-ins enter.

#### Phase 4 — Tour Select UI, HUD & i18n

> Read `games/bia-pop/girls_pop_tours_spec.md` (Section 6). Update `src/ui/Menus.tsx`, `src/ui/GameHud.tsx`, `src/App.tsx`, and `src/i18n/` (`text.ts`, `content.ts`) with full EN and PT-BR strings:
>
> 1. Add a 3-tour tab/card selector (`Classic`, `Encore`, `Superstar`) above the 10-stage picker with lock badges and unlock hints.
> 2. Display `1-01`–`3-10` stage codes on the HUD and Continue button.
> 3. On clearing `1-10` or `2-10` for the first time, display a "Next Tour Unlocked!" callout with a direct button to start the next tour (`2-01` or `3-01`).
> 4. Keep keyboard, mouse/touch, and gamepad navigation working smoothly. Do not commit yet; verify lint, typecheck, tests, and production build pass.
