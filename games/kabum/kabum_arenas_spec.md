# Kabum! — Arena Themes, Four Rooms & 20-Stage Campaign Spec

> **How to use this file:** Drop this file into your repository under `games/kabum/kabum_arenas_spec.md`. It expands **Kabum!** from 4 to **8 arena themes** (a clean $4 \times 2$ picker grid), adds the **`four_rooms`** board layout, reduces CPU offensive sight inside **Dark Cave**, and stretches the campaign from 16 to **20 stages** so every theme and layout gets room to breathe. All 4 new arenas render procedurally until custom $512 \times 256$ PNG tile sheets are dropped in. Feed the **Phased Copilot Prompts** in Section 7 to GitHub Copilot one phase at a time.

---

## 1. Overview & Key Decisions

- **8 Arena Themes (`ArenaTheme`):** Keeps `courtyard`, `factory`, `frost`, and `temple`, and adds:
  1. `swamp` — **Muddy Swamp** (slow & sticky mud patches)
  2. `castle` — **Castle Battlement** (directional catapult pads)
  3. `cave` — **Dark Cave** (dynamic lighting overlay + weaker CPU sight)
  4. `volcano` — **Magma Volcano** (staggered flame vents)
- **3 Board Layouts (`ArenaLayoutKind`):** `'classic' | 'boxes' | 'four_rooms'`.
- **20-Stage Campaign:** Replaces the 16-stage campaign with 20 stages (Stage 20 remains the sealed boss fight against **Kafladidristemarmaris**). Existing saves that cleared Stage 16 resume cleanly at Stage 17.
- **Extended Roster Compatibility:** `NEWCOMER_STAGES` continues to handle both Classic (Stages 1–8) and Extended Roster (Stages 1–11) smoothly inside the 20-stage arc. Respect the global `rosterMode` and `unlockAllPartyMode` rules.
- **Procedural Fallbacks First:** Register all 4 new arenas in the procedural tile renderer and `SpriteInspector` using the existing $512 \times 256$ ($4 \times 2$ cell) sheet convention, including `special_tile_1` and `special_tile_2`.

---

## 2. The 4 New Arena Themes

All coordinates below refer to the $15 \times 13$ board with playable interior $x \in [1, 13]$, $y \in [1, 11]$.

### 1. Muddy Swamp (`swamp`) — Slow & Sticky

- **PT-BR:** _Pântano Lamacento_
- **Gimmick:** The direct opposite of `frost`. Wide mud patches (mirroring `frost`'s patch footprint, skipping `hard` tiles and corner spawn safe zones) slow bombers to **$0.55\times$** walking speed and **stop kicked or sliding bombs immediately** on entry.
- **Block spawning:** Soft blocks **can** spawn on top of mud (just like `ice`), uncovering sticky traps as players clear lanes.
- **Tile sheet slots:**
  - `special_tile_1`: mud floor tile.
  - `special_tile_2`: decorative lily pad / puddle variant.
- **AI (`ai.ts`):** Weight `swamp` tiles slightly slower in BFS pathfinding so CPUs prefer dry lanes when both routes are comparable.

### 2. Castle Battlement (`castle`) — Catapult Spots

- **PT-BR:** _Muralha do Castelo_
- **Gimmick:** 4 directional catapult pads (`catapult_up`, `catapult_down`, `catapult_left`, `catapult_right`) that launch bombers and kicked bombs **3 tiles forward** in a brief **$0.35\text{ s}$** airborne arc, vaulting cleanly over hard walls, soft blocks, and flames.
- **Clockwise pinwheel placement** _(every pad and landing tile avoids classic even-coordinate pillars, corner safe zones, and `four_rooms` walls/pillars—no relocation needed on any layout)_:
  - `(5, 5)` **right** $\to$ `(8, 5)` _(vaults `x = 7`)_
  - `(9, 7)` **left** $\to$ `(6, 7)` _(vaults `x = 7`)_
  - `(3, 4)` **down** $\to$ `(3, 7)` _(vaults `y = 6`)_
  - `(11, 8)` **up** $\to$ `(11, 5)` _(vaults `y = 6`)_
- **Launch & landing rules:**
  - Trigger when a bomber centers on the pad or a kicked bomb enters it (subject to a **$0.8\text{ s}$** cooldown per entity, matching `warpCooldown`).
  - **Bombs:** Reuse `BombMotion`'s existing `flight` arc type.
  - **Bombers:** Add a simple airborne arc timer (`catapultFlight`) with no wall/flame/bomb collision until touchdown.
  - **Blocked landing:** If the target landing tile is occupied by a `hard` wall, `soft` block, or bomb, bounce **1 tile further** in the same direction (wrapping via `wrapX`/`wrapY` if needed until a valid open tile is found).
  - Soft blocks **never** spawn on catapult pads.
- **Tile sheet slots:**
  - `special_tile_1`: directional catapult pad (rotated per direction, matching `factory`'s conveyor).
  - `special_tile_2`: compressed/triggered spring or decorative arrow stone.
- **AI (`ai.ts`):** Mirror the existing `warpPartner` BFS step, or treat pads as low-priority tiles the AI does not intentionally path onto unless escaping danger.

### 3. Dark Cave (`cave`) — Dynamic Lighting & Weaker CPU Sight

- **PT-BR:** _Caverna Escura_
- **Gimmick:** Low-visibility cavern lit by bombers, lit bombs, fixed lanterns, and brief explosion flashes.
- **Fixed lantern tiles (`special_tile_1`):** Placed at `(4, 3)`, `(10, 3)`, `(4, 9)`, and `(10, 9)` (one centered per quadrant; valid on all 3 layouts). Soft blocks **never** spawn on lanterns. `special_tile_2` can be a subtle glowing crystal / alternate lantern glow frame.
- **Lighting overlay (renderer):**
  - Draw a dimmed offscreen canvas overlay over the board at **`0.80` alpha** (readable, never pitch black), briefly dropping to **`0.20` alpha** during any active explosion flash (fading back smoothly over `~0.25 s`).
  - Cut out soft radial light pools (`destination-out`) around:
    - Each living bomber.
    - Each lit bomb (pulsing faster as its fuse approaches `0`).
    - The 4 fixed lantern tiles.
    - Active explosions (wide bright radius).
  - Always render **sudden-death warning blocks** (and HUD/UI) **above** the darkness overlay so players are never blindsided.
- **AI ("a bit worse" without feeling buggy):**
  - Keep `buildDangerGrid` **fully intact** so CPUs still dodge bombs normally instead of walking into their own blasts.
  - Restrict **offensive awareness** on `cave`:
    - A tile is **visible** to a CPU if it is within **$4.5$ tiles** of that CPU, inside any lantern or lit bomb's light pool, or while an explosion flash is active.
    - Filter `rivals(state, me)` and the offensive `ctx.targets` map in `ai.ts` to visible rivals only.
    - When no rival is visible, CPUs fall back to clearing nearby soft blocks, grabbing visible pickups/coins, or drifting toward the nearest lantern.
    - Multiply `huntWeight` by **`0.6`** on `cave` so CPUs play more cautiously in the dark.

### 4. Magma Volcano (`volcano`) — Flame Vents

- **PT-BR:** _Vulcão de Magma_
- **Gimmick:** Fixed floor grates that telegraph and erupt on a steady, staggered rhythm.
- **Vent placement:**
  - **4 quadrant vents** at `(3, 5)`, `(11, 5)`, `(3, 7)`, and `(11, 7)` (valid on all layouts).
  - **Optional 5th center vent** at `(7, 6)` **only** when `layout !== 'four_rooms'`.
  - Soft blocks **never** spawn on vents.
- **Cycle & staggering:**
  - Split the 4 quadrant vents into two diagonal pairs so the board stays active without firing all at once (e.g., Pair A starts at `t = 0 s`, Pair B offset by `3.35 s`; center vent offset if present).
  - Cycle: **`5.0 s` idle** $\to$ **`1.2 s` glowing telegraph** $\to$ **`0.5 s` eruption**.
  - Eruptions spawn **standard engine flames** in a range-1 `+` cross, automatically damaging bombers, burning adjacent soft blocks, and chain-detonating bombs sitting on or next to the grate.
  - Disable vents when `sealed: true` (matching existing gimmick-suppression behavior).
- **Tile sheet slots:**
  - `special_tile_1`: idle metal grate.
  - `special_tile_2`: glowing/primed grate (with pulsing magma tint).
- **AI (`ai.ts`):** Feed upcoming vent eruption timestamps straight into `buildDangerGrid` (covering the grate and its 4 cardinal neighbors) so CPUs step off glowing grates cleanly.

---

## 3. The `four_rooms` Board Layout

Add `'four_rooms'` to `ArenaLayoutKind` (`'classic' | 'boxes' | 'four_rooms'`). It splits the $13 \times 11$ playable interior into four symmetric quadrants with one bomber spawning in each outer corner:

- **Dividing cross:** Indestructible `hard` walls along `x = 7` (full interior height) and `y = 6` (full interior width), meeting at `(7, 6)`.
- **4 doorways:** One-tile gaps at `(7, 3)`, `(7, 9)`, `(4, 6)`, and `(10, 6)`. Seed all 4 doorways with **`soft` blocks** at round start so everyone gets a safe opening phase before breaching into a neighbor's room.
- **8 sparse interior pillars** _(skipping the standard even-coordinate pillar grid so walls don't crowd the cross)_:
  - Top-left: `(3, 3)`, `(5, 3)`
  - Top-right: `(9, 3)`, `(11, 3)`
  - Bottom-left: `(3, 9)`, `(5, 9)`
  - Bottom-right: `(9, 9)`, `(11, 9)`
- **Soft block density:** Fill remaining eligible interior tiles (outside corner safe zones, special floors that forbid soft blocks, and doorways) using standard layout density.

---

## 4. Required Engine, Save & Audio Fixes

1. **Sudden-death spiral (`arenas.ts`):**
   - `spiralOrder()` currently skips pillars by checking `isPillarCoord(x, y)` instead of the generated board. Update it to accept the generated `tiles` array and skip any tile where `tiles[i] === 'hard'` so sudden-death pressure blocks work safely on `four_rooms` and any future layout.
2. **Special floor filtering (`arenas.ts`):**
   - Filter out any special floor tile that would land on a `hard` tile.
   - For `temple` on `four_rooms`, relocate `WARP_PADS` from `(3, 6)` / `(11, 6)` (which sit on the horizontal `y = 6` wall) to diagonal rooms **`(4, 3)`** and **`(10, 9)`**.
3. **Layout boolean refactor (`campaign.ts`, `i18n/content.ts`, `useSaveStore.ts`, UI):**
   - Replace 2-state `boxes: boolean` parameters (such as `arenaLabel(id, boxes, language)`) with `ArenaLayoutKind`.
   - Add `'four_rooms'` to the `oneOf` layout validation in `useSaveStore.ts`.
   - Track `fourRoomsArenas` alongside `boxesArenas` in `campaignUnlocks`. Beating Stage 20 unlocks all 8 arenas and all 3 layouts for Versus / Free Play.
   - Update the Versus arena selector to a clean **$4 \times 2$ grid** and the layout picker to support all 3 layouts.
4. **Save migration (`useSaveStore.ts`):**
   - Merge `bestCoins` with defaults (`{ ...emptyBest(), ...saved.bestCoins }`) so legacy saves do not break on the 4 new `ArenaTheme` keys.
   - Clamp `cleared` to the new `STAGE_COUNT` (`20`) so a player who already cleared Stage 16 automatically continues at **Stage 17 of 20**.
5. **Audio (`soundtrack.ts`):**
   - Map `swamp`, `castle`, `cave`, and `volcano` to existing fallback tracks (or stub lightweight 16-bit loops matching `THEMES`'s `Theme` shape) until custom music is composed.

---

## 5. TypeScript Data Model Updates

```ts
export type ArenaTheme =
  'courtyard' | 'factory' | 'frost' | 'temple' | 'swamp' | 'castle' | 'cave' | 'volcano';

export type ArenaLayoutKind = 'classic' | 'boxes' | 'four_rooms';

export type SpecialFloorKind =
  | 'none'
  | 'conveyor_up'
  | 'conveyor_down'
  | 'conveyor_left'
  | 'conveyor_right'
  | 'ice'
  | 'warp'
  | 'mud'
  | 'catapult_up'
  | 'catapult_down'
  | 'catapult_left'
  | 'catapult_right'
  | 'lantern'
  | 'flame_vent';

export type CatapultFlight = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsed: number;
  duration: number; // 0.35s
};

export type FlameVentState = {
  x: number;
  y: number;
  phaseOffset: number; // staggered diagonal pairs
};
```

---

## 6. The 20-Stage Campaign

Every new arena debuts on `classic`, `four_rooms` debuts on the clean `courtyard` (Stage 7), all 16 existing power-ups and both curse tiers keep a smooth ramp, and `sealed: true` remains on Stage 20.

_(Totals across Stages 1–19: 9 `classic`, 5 `boxes`, 5 `four_rooms`; 14 `battle`, 5 `coin_rush`; every arena appears 2–3 times.)_

|   \#   | Arena       | Layout       | Mode        | Rivals | Difficulty | Unlocks / Notes                                       |
| :----: | :---------- | :----------- | :---------- | :----: | :--------- | :---------------------------------------------------- |
| **1**  | `courtyard` | `classic`    | `battle`    |   1    | `easy`     | `bomb_up`, `fire_up`, `speed_up`                      |
| **2**  | `factory`   | `classic`    | `battle`    |   1    | `easy`     | `full_fire`, `heart_armor` · unlocks Battle free play |
| **3**  | `frost`     | `classic`    | `coin_rush` |   1    | `easy`     | `bomb_kick`, `slow_down` · unlocks Coin Rush          |
| **4**  | `courtyard` | `boxes`      | `battle`    |   1    | `easy`     | `pierce_bomb` · introduces `boxes`                    |
| **5**  | `swamp`     | `classic`    | `battle`    |   2    | `easy`     | `power_glove`, `bomb_pass` · introduces `swamp`       |
| **6**  | `factory`   | `classic`    | `coin_rush` |   2    | `normal`   | `boxing_glove`                                        |
| **7**  | `courtyard` | `four_rooms` | `battle`    |   2    | `normal`   | `wall_pass` · introduces `four_rooms`                 |
| **8**  | `castle`    | `classic`    | `battle`    |   2    | `normal`   | `remote_control` · introduces `castle`                |
| **9**  | `frost`     | `boxes`      | `coin_rush` |   2    | `normal`   | `skull_curse` (gentle)                                |
| **10** | `swamp`     | `four_rooms` | `battle`    |   2    | `normal`   | `line_bomb`                                           |
| **11** | `cave`      | `classic`    | `battle`    |   2    | `normal`   | `invincible_vest` · introduces `cave`                 |
| **12** | `factory`   | `boxes`      | `battle`    |   3    | `normal`   | All curses                                            |
| **13** | `temple`    | `classic`    | `battle`    |   2    | `normal`   | Introduces `temple`                                   |
| **14** | `castle`    | `four_rooms` | `coin_rush` |   3    | `hard`     | Catapults vault between rooms                         |
| **15** | `volcano`   | `classic`    | `battle`    |   3    | `hard`     | Introduces `volcano`                                  |
| **16** | `cave`      | `four_rooms` | `battle`    |   3    | `hard`     | —                                                     |
| **17** | `swamp`     | `boxes`      | `coin_rush` |   3    | `hard`     | —                                                     |
| **18** | `volcano`   | `four_rooms` | `battle`    |   3    | `hard`     | —                                                     |
| **19** | `temple`    | `boxes`      | `battle`    |   3    | `hard`     | —                                                     |
| **20** | `temple`    | `classic`    | `battle`    |   1    | `hard`     | **Boss** — Kafladidristemarmaris (`sealed: true`)     |

---

## 7. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — `four_rooms` Layout, `spiralOrder` Fix & Arena Types

> Read `games/kabum/kabum_arenas_spec.md` (Sections 1, 3, 4, and 5).
>
> 1. Extend `ArenaTheme`, `ArenaLayoutKind`, and `SpecialFloorKind` in `src/engine/types.ts` with `swamp`, `castle`, `cave`, `volcano`, `four_rooms`, and the new special floor kinds (`mud`, `catapult_*`, `lantern`, `flame_vent`).
> 2. Implement `four_rooms` in `src/engine/arenas.ts`: solid `hard` cross along `x = 7` and `y = 6`, 4 doorways at `(7, 3)`, `(7, 9)`, `(4, 6)`, `(10, 6)` seeded with `soft` blocks, and the 8 sparse interior pillars.
> 3. Fix `spiralOrder()` to skip any tile where `tiles[i] === 'hard'` instead of checking `isPillarCoord(x, y)`.
> 4. Filter `specialFloors` so none are placed on `hard` tiles, and relocate `temple`'s `WARP_PADS` to `(4, 3)` and `(10, 9)` when `layout === 'four_rooms'`.
> 5. Refactor `boxes: boolean` helpers (e.g., `arenaLabel`) to `ArenaLayoutKind`, and update `useSaveStore.ts` (`oneOf`, `fourRoomsArenas`, `bestCoins` default merge).

#### Phase 2 — The 4 Arena Gimmicks & Engine Mechanics

> Read `games/kabum/kabum_arenas_spec.md` (Section 2). Implement the 4 new arena gimmicks in `src/engine/arenas.ts` and `src/engine/simulation.ts`:
>
> 1. **`swamp`:** Place mud patches (mirroring `frost`, skipping `hard` tiles and safe zones; allow soft blocks on top). Slow walking bombers to `0.55x` speed and stop kicked/sliding bombs on entry.
> 2. **`castle`:** Place the 4 clockwise pinwheel catapult pads (`(5,5)` right, `(9,7)` left, `(3,4)` down, `(11,8)` up; no soft blocks). Launch bombers and kicked bombs 3 tiles forward over `0.35s` with a `0.8s` cooldown, reusing `BombMotion` `flight` for bombs and adding `catapultFlight` (no collision mid-air, bounce 1 tile further if blocked) for bombers.
> 3. **`cave`:** Place the 4 fixed lantern tiles at `(4,3)`, `(10,3)`, `(4,9)`, `(10,9)` (no soft blocks) and track a brief explosion-flash timer (`~0.25s`).
> 4. **`volcano`:** Place 4 staggered diagonal flame vents at `(3,5)`, `(11,5)`, `(3,7)`, `(11,7)` plus `(7,6)` when `layout !== 'four_rooms'` (no soft blocks). Run the `5.0s` idle $\to$ `1.2s` telegraph $\to$ `0.5s` eruption cycle, spawning standard range-1 `+` flames that hit bombers, burn soft blocks, and chain-detonate bombs (disabled when `sealed: true`).

#### Phase 3 — CPU AI, Procedural Visuals & Dark Cave Lighting

> Read `games/kabum/kabum_arenas_spec.md` (Sections 2 and 4).
>
> 1. **AI (`src/engine/ai.ts`):**
>    - Weight `swamp` tiles slightly slower in BFS.
>    - Feed upcoming `volcano` vent eruptions (grate + 4 neighbors) into `buildDangerGrid`.
>    - On `cave`, keep `buildDangerGrid` intact, but filter `rivals(state, me)` and offensive `ctx.targets` to tiles visible to that CPU (within `4.5` tiles, inside a lantern/lit-bomb light pool, or during an explosion flash) and multiply `huntWeight` by `0.6`.
> 2. **Renderer (`src/renderer/`):**
>    - Add expressive procedural tile fallbacks (including `special_tile_1` and `special_tile_2`) and `SpriteInspector` entries for `swamp`, `castle`, `cave`, and `volcano`.
>    - On `cave`, draw a dimmed offscreen overlay (`0.80` alpha, dropping to `0.20` on explosion flash) with soft radial cutouts around bombers, pulsing lit bombs, lanterns, and explosions. Render sudden-death warning blocks above the darkness overlay.
>    - Draw clear visual arcs/shadows for airborne `catapultFlight` bombers and glowing telegraphs for primed `volcano` vents.
> 3. **Audio (`soundtrack.ts`):** Map the 4 new arenas to existing fallback tracks.

#### Phase 4 — 20-Stage Campaign, UI, i18n & Verification

> Read `games/kabum/kabum_arenas_spec.md` (Sections 4 and 6).
>
> 1. Update `src/engine/campaign.ts` to the 20-stage table in Section 6 (updating `STAGE_COUNT` and ensuring Stage 16 saves clamp/resume cleanly at Stage 17, and Stage 20 unlocks all 8 arenas and 3 layouts).
> 2. Update the Versus arena selector to a clean 4×2 grid and expose all 3 layouts (`classic`, `boxes`, `four_rooms`).
> 3. Add EN and PT-BR `i18n` strings for the 4 new arena names and `four_rooms`.
> 4. Add/update Vitest tests covering `four_rooms` geometry, `spiralOrder` skipping `hard` tiles, `temple` warp relocation on `four_rooms`, catapult pinwheel pads and blocked-landing bounce, `volcano` vent danger timing, `cave` CPU visibility filtering, and 20-stage campaign/save migration. Do not commit yet; verify lint, typecheck, tests, and build pass.
