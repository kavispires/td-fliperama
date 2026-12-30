# Rolimã Express — Full Game Specification

> **As built (source of truth where it differs from the spec below):**
>
> - **Hidden for now:** registered in `src/games.ts` with `hidden: true` (no minor-version bump until it reaches the hub). Hub progress is ready: `src/progress.ts` reports rides cleared / 12.
> - **4:3 stage:** gameplay runs at a **480×360** logical resolution (not 960×540). Every distance, speed and gravity constant is scaled ×0.5 so arcs feel the same relative to the screen: `GRAVITY = 790`, `JUMP_VELOCITY = -310`, `BOUNCE_VELOCITY = -280`, `MAX_FALL_SPEED = 460`, Glamour magnet `+17 px`. Times (coyote, buffer, boosts, flames, chase) are unchanged. See `src/engine/constants.ts`.
> - **Pass 1 + 2 built:** headless engine (`src/engine/`), save store, hub progress, Canvas renderer (`src/renderer/`, cached parallax layers per park), Web Audio SFX + 5 `Theme` songs (`src/audio/`, `yarn midi:rolima-express`), EN/PT-BR i18n and all menus (`src/ui/`).
> - **Flow:** "Who are you?" → Title → Pair select → Park Map → ride → Results. Endless goes Title → Pair select → run → Endless results. Pair select also has the **Golden Car** skin toggle (locked until 32 stamps, stored as a save preference) and the **Pure Skins** (`equalStats`) toggle.
> - **Controls:** keys ←/→ or A/D lean, Space/W/↑ jump (hold = higher), S/↓ drop from a rail, Shift/C/E swap seats, Esc/P pause, M mute. Pad: stick/D-pad lean, A jump, B/D-pad ↓ drop, X swap, Start pause, View mute. Touch: hold anywhere to jump, Drop + Swap buttons bottom-left, pause/mute top-right. Pause freezes everything.
> - **Unlocks:** the debug-only **Unlock All (Test)** checkbox on the Park Map (`unlockAll` in this game's save). There's no cross-game party mode (`unlockAllPartyMode` is Metralhadores-only), so it isn't read.
> - **Demo never saves:** a Demo run (random open ride, random pair) is never recorded; it returns to the title 3 s after finishing or on any input.
> - **Roster changes:** when the extended roster setting changes, `resetForRoster` drops the profile and pair picks that left the roster (progress is kept).
> - **Art:** riders are drawn procedurally (3 frames: riding / hands-up / scared). Optional sprite sheets dropped in `assets/riders/<id>.png` replace them (see `assets/riders/README.md`). Painted in-world labels (PHOTO, FINISH, meters) stay in English.
> - **Extras:** a **Demo** autopilot (`src/engine/autopilot.ts`, visible information only) and the debug **SKIP** auto-win (`cheatWin(state)`, false in Endless) follow the house rules.
> - **Endless Coaster:** streams seeded chunks (no `chase`/`race`/`dark`), speed ramps with distance, one crash or pit ends the run; it records best distance (1 m = 16 px) and coins.
> - **Rules decided while building:** a race has 3 rival pairs (Top 3 of 4 clears, 1st = Gold Trophy); being caught by the chase villain, a pit, or a hit with one rider left all respawn at the checkpoint (or the start) with both riders back; hitting a closed gate costs a hit and smashes it open; bounce pads (`bounce_chain`) re-center the car's speed; lean only changes speed on rails, not mid-air.
> - **Tuning as built:** every ride is balanced to exactly 170 coins (top of the 140–175 band); rival pairs ride at ×1.02 / ×1.08 / ×1.14 of the ride speed; mastery stamps (coins, letters, golden mug) are kept even on a run that doesn't clear (e.g. 4th place in a race).

> **How to use this file:** Drop this file into your repository under `games/rolima-express/rolima_express_spec.md`. It defines **Cabinet #9** for _TD Fliperama_ (completing a clean $3 \times 3$ hub grid): a fast, rollercoaster-themed side-scrolling runner inspired by _Donkey Kong Country 2 & 3_'s rail levels. Built with an expandable _Kabum!_-style architecture (**4 reusable park settings $\times$ 8 composable gimmicks $\times$ 12 named chunk recipes**), **whole-cart jumps**, **2-seat buddy pairs** with 4 swappable roles, and the **4-stamp ride card** (including the 5 collectible **`T-A-R-D-E`** letters). Feed the **Phased Copilot Prompts** in Section 8 to GitHub Copilot one phase at a time.

---

## 1. Overview & Key Design Decisions

- **Title:** **`Rolimã Express`** _(same in EN and PT-BR)_
- **Theme:** A giant, slightly unhinged Brazilian amusement park (_Parque TD_) combining wooden and steel rollercoasters with DIY _rolimã_ ball-bearing wheels throwing sparks down the tracks. _(Rollercoaster theme rather than mine carts.)_
- **Whole-Cart Jumps Only:** Unlike _DKC1_'s _Mine Cart Madness_, the **entire coaster car jumps** with both riders seated inside (matching _DKC2_ and _DKC3_). This keeps muscle memory consistent across all 12 rides, plays cleanly with ceiling rails and derby stomps, and dramatically reduces art scope.
- **Expandable _Kabum!_-Style Architecture:** Separate visual settings (`themes.ts`), composable mechanics (`GimmickId`), and reusable track chunks (`trackBuilder.ts`). Adding a new ride later only requires appending one declarative `LevelSpec` entry in `levels.ts`.
- **Finish-Line Progression + Optional Mastery:** Crossing the finish arch is the **only** mandatory requirement to unlock the next ride. Collecting **100 coins**, all **5 `T-A-R-D-E` letters**, and the **Golden Flaviane Mug** are optional mastery stamps so a missed jump early on never ruins a run.
- **All 3 Input Methods from Day One:** Full **keyboard**, **Xbox controller**, and **phone/touch** support wired through `@shared/controls`, `@shared/gamepad`, and `@shared/useGamepadMenu`.
- **Procedural First:** Render parallax backdrops, trestle beams, coaster cars, hazards, and seated rider portraits procedurally on Canvas 2D so the full game is playable before drawing custom sprite sheets.

---

## 2. 2-Seat Pairs & The 12 Characters

Players pick any **Driver (front)** + **Co-Pilot (back)** pair from the 12 unlocked friends (with a **Random Pair** button).

- **Extended Roster Support:** Read `tdfliperama:extended-roster` via `shared/rosterMode.ts`. Classic mode includes 9 friends; Extended mode adds **Alessia**, **Liana**, and **Mateus**. Because every role still has 2–3 friends in Classic mode, the roster toggle stays balanced.
- **Built-In Buddy System ($2\text{ HP}$):** Clipping a hazard pops the front rider out in a cartoon parachute while the back rider takes over. Smash a **Buddy Barrel** (or hit **100 coins** mid-run) to bring your partner back. If both riders are already seated, hitting 100 coins grants a **1-hit spark shield**.
- **Art Shortcut:** Because everyone stays seated inside a shared coaster car, each friend only needs a compact upper-body sprite with **3 frames** (_riding, hands-up airtime, scared/hit_).
- **Golden Coaster Car Unlock:** Earning **$32 / 48$ total stamps** unlocks a shiny **Golden Coaster Car** skin.

### 4 Swappable Front-Seat Roles + `equalStats` Toggle

Only the **front-seat rider's** role perk is active. Pressing **Swap** mid-ride makes the two friends hop seats, turning tagging into a quick tactical move. Include a **Pure Skins (`equalStats`)** toggle (just like _Kabum!_) so players can disable all perks for fair time trials.

| Role        | Active Front-Seat Perk                                                              | Best For                                   | Trio _(Classic + Extended)_ |
| :---------- | :---------------------------------------------------------------------------------- | :----------------------------------------- | :-------------------------- |
| **Acrobat** | $+7\%$ jump peak, $+14\%$ enemy/rival bounce height                                 | High `T-A-R-D-E` arcs & ceiling rail flips | Bia, AStephanie, _Alessia_  |
| **Turbo**   | $+10\%$ lean-boost speed, longer stomp speed burst ($0.70\text{ s}$)                | Derby races & phantom chases               | Kavis, Didigo, Drica        |
| **Heavy**   | Smashes small stray rolling barrels safely, strongest stomp burst ($0.85\text{ s}$) | Crowded tracks & derby chaos               | Marcelo, Maris, _Mateus_    |
| **Glamour** | Wider coin/letter/barrel magnet ($+34\text{ px}$), $+0.04\text{ s}$ coyote time     | First clears & 100-coin runs               | Flaviane, Mariana, _Liana_  |

---

## 3. Whole-Cart Physics & Ride Feel

Model every track as a **piecewise spline / segment list** (`flat`, `hill`, `ramp`, `gap`, `boost`) paired with optional auxiliary rails (`upper`, `ceiling`). No external physics engine is needed—sample `groundY(x)` directly and tilt the car using $\operatorname{atan2}(dy, dx)$.

- **Jump & Gravity:** `GRAVITY = 1580`, `JUMP_VELOCITY = -620`, `JUMP_CUT_MULT = 0.52` (variable jump height on early release), `BOUNCE_VELOCITY = -560`, `MAX_FALL_SPEED = 920`.
- **Arcade Forgiveness:** `COYOTE_SEC = 0.10`, `JUMP_BUFFER_SEC = 0.12`.
- **Speed & Leaning:** Brake (`0.80×`), Lean Boost (`1.20×`), Boost Pad (`1.48×` for `1.10 s`).
- **Ceiling & Upper Rails:** Jumping into an overhead `ceiling` rail latches the car upside-down; pressing **Drop** (`S`/`↓` or `B`) releases it back to the ground (with a brief ignore timer so it does not re-attach immediately). Elevated `upper` rails act as one-way platforms (press **Drop** to fall through).

### Rollercoaster Juice & Checkpoints

- **Lift-Hill Start:** Open every ride with a $1.05\text{ s}$ _clack-clack-clack_ ratchet as the car crests the starting hill and drops into gameplay.
- **Halfway Ride-Photo Checkpoint:** Passing the checkpoint arch triggers a brief white camera flash and saves a **`CheckpointSnapshot`** (`coins`, `letters`, `golden`, `coinBonusClaimed`, `gateStates`).
- **Fair Respawns (No Farming):** Falling into a pit resets you at the checkpoint immediately with zero menu lag—keeping everything collected _before_ the arch and resetting only items _after_ it so players cannot farm coins or letters.
- **Sparks & Reactions:** Emit _rolimã_ wheel sparks along rails, throw both riders' hands up during big jumps/drops, and show deep vertical trestle support beams scrolling beneath the spline.

---

## 4. Goals & The 4-Stamp Ride Card

Every coaster displays a 4-stamp amusement-park card on the Park Map ($12 \times 4 = 48$ total stamps).

| Stamp                       | Requirement                               | Notes                                                                                                                                                                                                                                    |
| :-------------------------- | :---------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ride Clear** _(Required)_ | Cross the finish arch                     | Unlocks the next ride. On **Derby (`race`)** rides, finishing **Top 3** clears; **1st place** upgrades the stamp to a Gold Trophy.                                                                                                       |
| **100 Coins**               | Collect $\ge 100$ coins in one run        | Over-stock every ride with **$140\text{--}175$ coins** ($\sim 30\%$ wiggle room). Coins trace safe jump arcs on the main line and cluster on risky routes. Hitting 100 mid-run triggers a chime + buddy restore (or 1-hit spark shield). |
| **`T-A-R-D-E`**             | Collect all 5 letters in one run          | Placed on riskier upper arcs, ceiling rails, or bounce chains. Plays rising musical notes as each letter is grabbed.                                                                                                                     |
| **Golden Mug**              | Find the 1 hidden **Golden Flaviane Mug** | Tucked on a sneaky secret branch (e.g., upper shortcut, late drop, or behind a gate).                                                                                                                                                    |

---

## 5. Expandable Architecture: Themes, Gimmicks & Chunks

### A. 4 Reusable Park Settings (`themes.ts`)

| ID          | Name (EN / PT-BR)                          | Track Style | Backdrop Motif & Palette                                                                        |
| :---------- | :----------------------------------------- | :---------- | :---------------------------------------------------------------------------------------------- |
| `boardwalk` | **Sunny Boardwalk** / _Calçadão do Parque_ | `wood`      | Daytime blue sky, warm wooden trestles, Ferris wheel & carnival tents.                          |
| `midway`    | **Spooky Midway** / _Feira Sombria_        | `steel`     | Sunset-to-purple night sky, stars, spooky spires & orange midway lights.                        |
| `alpine`    | **Alpine Thrill** / _Pico Gelado_          | `ice`       | Deep navy-to-cyan sky, stars, drifting snow, jagged snow peaks & icy beams.                     |
| `neon_park` | **Neon Mega-Park** / _Mega-Parque Neon_    | `neon`      | Electric night skyline, magenta/gold rails (plus _Flaviane Mugs_ cameo billboards on Stage 10). |

### B. 8 Composable Gimmicks (`GimmickId`)

1. **`gates`** — Hit green `✔` barrels to snap closed gates open; dodge red `✖` barrels so open gates don't slam shut.
2. **`race`** — Derby against rival friend pairs; bounce off their roofs for a speed burst and to briefly stun them.
3. **`ceiling`** — Overhead inverted rails; jump to latch, press Drop to fall back down.
4. **`chase`** — Invulnerable villain (**Yvolanda** or **Kafladidristemarmaris**) chases you on a countdown (`14 s` start, `18 s` cap); grab `+` barrels (`+4.2 s`) and dodge `-` barrels (`-3.0 s`).
5. **`dark`** — Dimmed indoor tunnel lit by the coaster's headlight beam, glowing switch signs, and neon arches.
6. **`flames`** — Timed rising flame vents (`2.4 s` idle $\to$ `0.85 s` telegraph $\to$ `0.70 s` eruption).
7. **`boosts`** — Glowing boost strips launching the car to $1.48\times$ speed.
8. **`splits`** — Branching high/low rails with denser coin clusters and shortcuts up top.

### C. 12 Named Chunk Recipes (`trackBuilder.ts`)

Compose any level by chaining 7–8 parameterized chunks (`ch(kind, { letter?, golden?, buddy?, intensity? })`):

- `warmup_hills`, `gap_hops`, `big_drop`, `gate_puzzle`, `ceiling_flip`, `split_shortcut`, `flame_run`, `boost_sprint`, `barrel_gauntlet`, `bounce_chain`, `chase_strip`, `finale_combo`.

### D. How to Expand Later

- **New level:** Append one `LevelSpec` entry to `LEVELS` in `src/engine/levels.ts`, picking any `theme`, `gimmicks`, and chunks carrying `T`, `A`, `R`, `D`, `E`, and `golden: true`.
- **New setting:** Add an ID to `ThemeId` (`types.ts`) and a palette block in `themes.ts`.
- **New chunk mechanic:** Add a name to `ChunkKind` (`types.ts`) and a builder branch in `appendChunk()` (`trackBuilder.ts`).

---

## 6. The 12-Ride Campaign & Endless Mode

|   \#   | Theme       | Ride Name (EN / PT-BR)                     | Gimmicks                                        | Vibe / Notes                                               |
| :----: | :---------- | :----------------------------------------- | :---------------------------------------------- | :--------------------------------------------------------- |
| **1**  | `boardwalk` | **Timber Drop** / _Queda de Madeira_       | —                                               | Warm-up hills, ramps, and coin-arc jumps.                  |
| **2**  | `boardwalk` | **Gate Crasher** / _Portões do Terror_     | `gates`                                         | Introduces `✔` / `✖` switch gates and rolling barrels.     |
| **3**  | `boardwalk` | **Trestle Derby** / _Corrida dos Trilhos_  | `race`                                          | Race against rival friend pairs; stomp roofs for speed.    |
| **4**  | `midway`    | **Sky Hangar** / _Trilho Invertido_        | `ceiling`                                       | Introduces inverted overhead rails.                        |
| **5**  | `midway`    | **Ghost Train** / _Trem Fantasma_          | `chase`                                         | Chased by **Yvolanda**; grab `+` / dodge `-` barrels.      |
| **6**  | `midway`    | **Neon Tunnel** / _Túnel no Escuro_        | `dark`, `gates`                                 | Dark indoor ride with headlight beam and glowing switches. |
| **7**  | `alpine`    | **Alpine Rush** / _Montanha Gelada_        | `splits`                                        | Steep snowy drops, bounce chains, and upper shortcuts.     |
| **8**  | `alpine`    | **Canyon Split** / _Desfiladeiro Rolimã_   | `race`, `splits`                                | High-speed rival derby with branching high/low lines.      |
| **9**  | `alpine`    | **Volcano Plunge** / _Vulcão em Chamas_    | `ceiling`, `flames`                             | Flip onto ceiling rails to dodge timed rising flame vents. |
| **10** | `neon_park` | **Flaviane Express** / _Expresso Flaviane_ | `boosts`, `gates`                               | VIP neon coaster past _Flaviane Mugs_ billboards.          |
| **11** | `neon_park` | **Phantom Grand Prix** / _GP Fantasma_     | `race`, `chase`                                 | Midnight derby while outrunning **Kafladidristemarmaris**. |
| **12** | `neon_park` | **Starlight Colossus** / _Colosso Estelar_ | `gates`, `ceiling`, `boosts`, `chase`, `splits` | All-gimmick skyscraper finale into fireworks.              |

### Endless Coaster Mode

Streams seeded chunks indefinitely with steadily ramping speed and no finish arch, tracking best distance in meters (and coins) for quick arcade high-score runs.

---

## 7. Controls (Keyboard, Xbox & Phone/Touch)

### In-Game Controls

| Action                             | Keyboard                            | Xbox Controller                  | Phone / Touch                         |
| :--------------------------------- | :---------------------------------- | :------------------------------- | :------------------------------------ |
| **Jump** _(hold for higher arc)_   | `Space`, `W`, or `ArrowUp`          | `A` _(button `0`)_               | Tap & hold right half _(or anywhere)_ |
| **Drop from ceiling / upper rail** | `S` or `ArrowDown`                  | `B` _(button `1`)_ or `Down`     | Compact bottom-left **Drop** button   |
| **Lean Brake / Speed Boost**       | `A`/`D` or `ArrowLeft`/`ArrowRight` | Left stick / D-Pad               | Auto-run default _(optional)_         |
| **Swap Front / Back Seat**         | `Shift`, `C`, or `E`                | `X` _(button `2`)_               | Compact bottom-left **Swap** button   |
| **Pause / Resume**                 | `Esc` or `P`                        | `Start` / `Menu` _(`PAD_START`)_ | Top-right **Pause** button            |
| **Mute / Unmute**                  | `M`                                 | `View` _(button `8`)_            | Top-right **Mute** button             |

### Menus & Shared Wiring

- Wire `@shared/controls` (`setControls`), `@shared/gamepad` (`connectedGamepad`, `padPressed`, `padDirections`, `PAD_START`), `@shared/useGamepadMenu`, and `@shared/HubLink`.
- Include an **Unlock All (Test)** toggle on the Park Map (and respect `unlockAllPartyMode`).
- Persist per-level stamps (`cleared`, `firstPlace`, `coins`, `tarde`, `golden`, `bestCoins`, `bestTimeSec`, `bestRank`), Endless best distance, selected pair, `equalStats`, and mute state in Zustand (`rolima-express:v1`).

---

## 8. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Core Engine, Themes & Expandable Track Builder

> Read `games/rolima-express/rolima_express_spec.md` (Sections 1, 2, 3, and 5).
>
> 1. Scaffold `games/rolima-express/` using strict TypeScript `type` aliases (no `interface` declarations) and multi-line JSDoc comments.
> 2. Create `src/engine/types.ts`, `src/engine/constants.ts`, `src/engine/prng.ts` (deterministic Mulberry32), `src/engine/characters.ts` (12 friends in 4 swappable roles + Extended Roster flag), and `src/engine/themes.ts` (4 reusable park settings: `boardwalk`, `midway`, `alpine`, `neon_park`).
> 3. Create `src/engine/trackBuilder.ts` supporting piecewise track segments (`flat`, `hill`, `ramp`, `gap`, `boost`), auxiliary rails (`upper`, `ceiling`), warning signs, and the **12 named chunk recipes** (`warmup_hills` through `finale_combo`).
> 4. Create `src/engine/levels.ts` defining all **12 rides** per Section 6, verifying each ride contains `140–175` coins, all 5 `T-A-R-D-E` letters, and 1 hidden Golden Flaviane Mug.

#### Phase 2 — Whole-Cart Simulation, Gimmicks & Unit Tests

> Read `games/rolima-express/rolima_express_spec.md` (Sections 2, 3, 4, and 5B).
>
> 1. Create `src/engine/simulation.ts` implementing fixed-timestep (`60 Hz`) whole-cart physics: `groundY(x)` spline sampling, slope angle, coyote time (`0.10 s`), jump buffering (`0.12 s`), variable jump height, lean brake/boost, boost pads, lift-hill ratchet intro (`1.05 s`), and upper/ceiling rail latching and dropping.
> 2. Implement the 2-seat Buddy system (`2 HP`, parachute knockout, Buddy Barrels), mid-ride seat swapping with active front-seat role modifiers (and `equalStats` toggle), and the 100-coin mid-run buddy restore / 1-hit spark shield.
> 3. Implement all 8 gimmicks (`gates`, `race`, `ceiling`, `chase`, `dark`, `flames`, `boosts`, `splits`), the halfway ride-photo checkpoint with snapshot restore (preventing post-checkpoint farming), and Endless Coaster chunk streaming.
> 4. Add `src/engine/engine.test.ts` (Vitest) covering all 12 level invariants (coin count $\ge 140$, exact `T-A-R-D-E` set, 1 golden mug), spline sampling, jump/coyote/buffer, role swapping, and checkpoint anti-farming.

#### Phase 3 — Procedural Renderer, Audio & Unified Controls

> Read `games/rolima-express/rolima_express_spec.md` (Sections 5A and 7).
>
> 1. Create `src/renderer/gameRenderer.ts` (Canvas 2D, `960×540` logical stage) with parallax themed backdrops (`ferris`, `spooky`, `peaks`, `skyline` + _Flaviane Mugs_ billboards on Stage 10), deep trestle beams, 4 track styles (`wood`, `steel`, `ice`, `neon`), dark-tunnel headlight overlay, 2-seat coaster car (plus Golden Car skin), seated 3-frame rider portraits, wheel sparks, and ride-photo flash.
> 2. Create `src/audio/soundEngine.ts` (Web Audio procedural SFX, including lift-hill ratchet and rising notes across `T-A-R-D-E`).
> 3. Create `src/ui/GameCanvas.tsx` handling keyboard (`WASD`/Arrows, `Space`, `Shift`/`C`/`E`, `Esc`/`P`, `M`), Xbox controller (`@shared/gamepad` polling with `STICK_DEADZONE`, `A`/`B`/`X`/`Start`/`View`), and phone/touch input, updating `@shared/controls` automatically.

#### Phase 4 — Menus, Persistence, i18n & Repo Registration

> Read `games/rolima-express/rolima_express_spec.md` (Sections 2, 4, 6, and 7).
>
> 1. Create `src/state/useSaveStore.ts` (Zustand, key `rolima-express:v1`) storing 4-stamp records per ride, Endless best distance, selected pair, `equalStats`, Golden Car unlock (`32/48` stamps), and Unlock All (Test) flag.
> 2. Create `src/i18n/content.ts` (EN + PT-BR), `src/ui/Hud.tsx` (coins, `T-A-R-D-E` tracker, active pair/swap indicator, chase timer, race rank, and compact touch buttons), `src/ui/Menus.tsx` (Title, Pair Select, 12-Ride Park Map with 4-stamp cards, Pause, and Result screen), and `src/App.tsx`.
> 3. Register `rolima-express` in `src/games.ts` (accent `#facc15`) and add its Vitest project entry in `vite.config.ts`.
> 4. Run lint, typecheck, `yarn test`, and `yarn build` without committing yet.
