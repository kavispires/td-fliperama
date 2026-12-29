# Metralhadores — Tall Enemies Update Specification

> **How to use this file:** Drop this file into your repository under `games/metralhadores/tall_enemies_spec.md`. This is a **delta spec** built on top of the already-implemented 12-stage expansion (`expansion_spec.md`), assuming the 4-axis enemy taxonomy, `cellRows` sheet support, 12 stages, and the first 3 tall enemies (`emasemaforo`, `tuiuiucano`, `torremacaco`) are already in place. Feed the **Copilot Prompts** in Section 6 to GitHub Copilot one phase at a time.

---

## 1. Overview & Design Goals

- **6 Tall Enemies Total (2 per Act):** Expands the `tall` pool from 3 to 6, split evenly into **three `2-tall`** ($512 \times 512\text{ px}$ sheets) and **three `3-tall`** ($512 \times 768\text{ px}$ sheets) so enemies physically escalate in height as you approach Yvolanda's Tower.
- **Zero Repeats:** None of the 3 new mutants repeat an animal or object across the full 45-enemy roster.
- **Mini-Boss Feel (High HP, Barely Move):** Instead of jogging across the screen as standard elites, all 6 tall enemies act like dramatic, heavy mini-bosses—jumping straight into frame fast, then planting in place or creeping slowly (`0–10 px/s`) with **`200–320 HP`** ($\approx 3.5\text{--}5\text{ s}$ of focused base-gun fire).
- **Rare, Scripted Cadence:** Remove tall enemies from random scrolling push-leg spawns (so players never run past them and leave them behind). Spawn them as scripted beats inside ambush locks: **2 per standard stage**, **3 per Megamix stage and Tower**, strictly capped at **1 active at a time**.
- **Sprite-Art Friendly:** Because tall enemies are rooted (`0`) or barely creeping (`6–10`), `move1` / `move2` frames can be animated as a heavy **idle rumble, sway, or slow stomp** rather than a full stride cycle.

---

## 2. The 3 New Tall Enemies

### 1. `pinguimgeladeira` — Pinguim-Geladeira

- **Hybrid:** _Geladeira antiga_ (retro fridge) + **Pinguim** (Magellanic penguin)
- **Size:** `cellRows: 2` ($\approx 66\text{ px}$ tall) · **Sheet:** $512 \times 512\text{ px}$
- **Class:** `elite` · `walker` · `tank` · `pool: 'tall'`
- **Traits:** `['steady', 'tall', 'armored']`
- **Stats:** `200 HP` · `speed: 8` · `damage: 0.5 ♥` _(2 quarters)_
- **Appears In:** Stage 2 (Store), Stage 4 (_A Feira_), Stage 12 (Tower)
- **Behavior:** A chunky, rattling cream-colored fridge with an angry penguin fused into the top freezer compartment. Marches slowly with its door clamped shut (`armored`: $50\%$ damage from the front, never full immunity). Periodically rattles for `$0.6\text{ s}$`, then flings its door wide open—**dropping its armor**—to spit **3 bouncing ice cubes** and a frosty low gust that briefly slows the player.
- **Goo & Gibs:** Frosty pale-blue goo; dented enamel door, ice cubes, cracked glass shelf, tuxedo feathers.

### 2. `louvaescada` — Louva-Escada

- **Hybrid:** _Escada extensível de alumínio_ (extension ladder) + **Louva-a-deus** (praying mantis)
- **Size:** `cellRows: 3` ($\approx 96\text{ px}$ tall) · **Sheet:** $512 \times 768\text{ px}$
- **Class:** `elite` · `walker` · `melee` · `pool: 'tall'`
- **Traits:** `['steady', 'tall']`
- **Stats:** `260 HP` · `speed: 10` · `damage: 0.75 ♥` _(3 quarters)_
- **Appears In:** Stage 9 (Junkyard), Stage 11 (_A Obra_), Stage 12 (Tower)
- **Behavior:** A razor-thin praying mantis whose scythe arms are hinged aluminum ladder segments. Folds back rattling its rungs (`$0.7\text{ s}$` telegraph), then **snaps its telescoping ladder-claw straight down** in a wide vertical chop with extended reach (`$\approx 150\text{ px}$` so it stays threatening while barely moving). The claw briefly sticks in the floor (`$0.5\text{ s}$` recovery) so players can dash through and punish it.
  - _(Optional alternative: if you prefer a shorter `80 px` chop during playtesting, add a quick repositioning hop every 2 chops instead.)_
- **Goo & Gibs:** Acid lime-and-silver goo; bent aluminum rungs, rubber ladder feet, serrated claw, antennae.

### 3. `marimbondochamine` — Marimbondo-Chaminé

- **Hybrid:** _Chaminé de fábrica_ (smokestack) + **Marimbondo** (paper wasp)
- **Size:** `cellRows: 3` ($\approx 104\text{ px}$ tall) · **Sheet:** $512 \times 768\text{ px}$
- **Class:** `elite` · `walker` · `ranged` · `pool: 'tall'`
- **Traits:** `['steady', 'tall', 'weakspot', 'explosive']`
- **Stats:** `320 HP` · `speed: 0` · `damage: 0.5 ♥` _(2 quarters)_
- **Appears In:** Stage 10 (Factory), Stage 11 (_A Obra_), Stage 12 (Tower)
- **Behavior:** The slowest, tallest, heaviest walking enemy in the game—a smoking brick-and-iron factory chimney crowned with a pulsing paper-wasp hive. Stays completely rooted where it lands and lobs **3 slow, drifting wasp-ember arcs** that gently weave downward. Shots hitting the glowing hive in the **top third** deal **$2\times$ `weakspot` damage**. On death, triggers a `$0.5\text{ s}$` bloat warning followed by an **`explosive`** soot-and-ember blast around its base.
- **Goo & Gibs:** Charcoal-and-amber goo; cracked red bricks, papery nest scraps, smoky embers, striped wings.

---

## 3. Full 6-Tall Lineup & Retuning Table

Update the 3 existing tall enemies (`emasemaforo`, `tuiuiucano`, `torremacaco`) alongside the 3 new ones so all 6 share the high-HP, low-speed mini-boss profile. Note that `emasemaforo` moves to Stage 3 (making room for `pinguimgeladeira` in Stage 2) and `torremacaco` shifts strictly to Act 2 (making room for both new `3-tall` giants in Act 3).

|  Act  | ID / Name                                          |   Size   | Role & Key Traits                                    |        HP         |     Speed      |   Dmg    | Landing Offset | Appears In         |
| :---: | :------------------------------------------------- | :------: | :--------------------------------------------------- | :---------------: | :------------: | :------: | :------------: | :----------------- |
| **1** | `pinguimgeladeira` **Pinguim-Geladeira** _(NEW)_   | `2-tall` | `tank` · `steady`, `tall`, `armored`                 |       `200`       |      `8`       | `0.5 ♥`  |  `140–200 px`  | Stages 2, 4, 12    |
| **1** | `emasemaforo` **Ema-Semáforo**                     | `2-tall` | `support` · `steady`, `tall`                         | `220` _(was 140)_ | `0` _(was 22)_ | `0.5 ♥`  |  `180–240 px`  | Stages 3, 4, 12    |
| **2** | `tuiuiucano` **Tuiuiú-Cano**                       | `2-tall` | `ranged` · `steady`, `tall`                          | `250` _(was 155)_ | `8` _(was 20)_ | `0.5 ♥`  |  `180–240 px`  | Stages 5, 6, 8, 12 |
| **2** | `torremacaco` **Torre-Macaco**                     | `3-tall` | `controller` · `steady`, `tall`, `weakspot`          | `280` _(was 185)_ | `6` _(was 18)_ | `0.5 ♥`  |  `160–220 px`  | Stages 7, 8, 12    |
| **3** | `louvaescada` **Louva-Escada** _(NEW)_             | `3-tall` | `melee` · `steady`, `tall`                           |       `260`       |      `10`      | `0.75 ♥` |  `100–130 px`  | Stages 9, 11, 12   |
| **3** | `marimbondochamine` **Marimbondo-Chaminé** _(NEW)_ | `3-tall` | `ranged` · `steady`, `tall`, `weakspot`, `explosive` |       `320`       |      `0`       | `0.5 ♥`  |  `180–240 px`  | Stages 10, 11, 12  |

---

## 4. Leap-In Entry Mechanic (All 6 Tall Enemies)

Give every enemy with the `'tall'` trait a dedicated ballistic entrance state (e.g., `state: 'leap_in'`) so they never get stuck slowly shuffling in from off-screen:

1. **Telegraph (`~0.25s`):** Display a brief edge warning chevron on the spawning side and a growing dark ellipse shadow at the target landing `x` on `FLOOR_Y`.
2. **Ballistic Arc (`0.4–0.5s`):** Launch the enemy from just off-screen (`cameraX - 40` or `cameraX + 520`) along a crisp parabolic arc straight to its target landing `x` on `FLOOR_Y`.
3. **Fairness & Clamping:**
   - **Zero contact damage** while `state === 'leap_in'`.
   - Pick the landing `x` inside `[cameraX + 48, cameraX + 432]` (staying `48 px` inside the `480 px` viewport edges).
   - Enforce a minimum horizontal distance from the player matching the enemy's **Landing Offset** in Section 3 (at least `110–140 px` away generally, `100–130 px` for `louvaescada`, so it never lands directly on the player's head). Prefer spawning on the side with more open room.
4. **Impact & Settle (`0.35s`):** On touchdown, spawn a heavy dust-puff burst, trigger a low thud SFX and crisp small screen shake, and hold in a brief `0.35s` settle pause before transitioning into normal AI behavior.

### Suggested Spec Fields (`types.ts`)

```ts
// Optional additions on EnemySpec (only used when traits includes 'tall')
landingOffsetMin?: number; // px from player (e.g., 100 for louvaescada, 180 for ranged)
landingOffsetMax?: number; // px from player (e.g., 130 for louvaescada, 240 for ranged)
```

---

## 5. Rare Scripted Stage Cadence (2–3 Per Stage)

- **Remove from random push-leg pools:** Do not spawn `tall` enemies during scrolling push legs where the player can walk past them.
- **Strict active cap:** Never spawn a new `tall` enemy while another `tall` enemy is still alive on screen (`max 1` active).
- **Per-stage counts:**
  - **Stage 1 (Street):** `0` tall enemies (warm-up).
  - **Standard Boss Stages (2, 3, 5, 6, 7, 9, 10):** **2 per stage** — `1` scripted in **Ambush Lock #2**, `1` scripted in **Climax Lock #3**.
  - **Megamix Horde Stages (4, 8, 11):** **3 per stage** — `1` in **Lock #1** (or Lock #2), `1` in **Lock #2** (or early Final Horde), and `1` in the **Final Horde** climax, alternating that Act's two tall enemies.
  - **Stage 12 (Yvolanda's Tower):** **3 per stage** — `1` in **Lock #1**, `1` in **Lock #2**, and `1` in **Climax Lock #3**, pulling a mix across the 6 tall enemies (e.g., 1 from each Act).

### Edge Cases

- **Rooted `speed: 0` enemies:** Ensure `ai.ts` does not divide by zero or freeze attack timers when `speed === 0`, and that `emasemaforo` and `marimbondochamine` still flip their `facing` direction toward the player when the player dashes behind them.
- **Ambush lock completion:** A tall enemy currently in `state === 'leap_in'` must still count as an active wave enemy so the ambush lock never prematurely clears and flashes `VAI →`.
- **Benchmark compatibility:** In `yarn bench:metralhadores`, spawn tall enemies directly at their `landingOffsetMin` (or let their `0.45s` leap-in finish immediately) so stationary benchmark timings remain fair and deterministic.

---

## 6. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Leap-In State, Retuning & 3 New Tall Enemies

> Read `games/metralhadores/tall_enemies_spec.md` (Sections 2, 3, and 4).
>
> 1. Add the `leap_in` entry state to `src/engine/ai.ts` / `simulation.ts` for all enemies with the `'tall'` trait: brief edge/shadow telegraph, `$0.4\text{--}0.5\text{ s}$` parabolic arc from off-screen into `[cameraX + 48, cameraX + 432]`, no contact damage during the arc, minimum distance from player via `landingOffsetMin`/`landingOffsetMax`, and a `$0.35\text{ s}$` settle pause with dust puff + thud SFX + small screen shake on touchdown. Ensure `leap_in` enemies count as active for ambush locks.
> 2. Retune the 3 existing tall enemies in `src/engine/enemies.ts` per Section 3 (`emasemaforo`: `220 HP`, `speed: 0`; `tuiuiucano`: `250 HP`, `speed: 8`; `torremacaco`: `280 HP`, `speed: 6`). Verify `speed: 0` enemies still flip facing toward the player.
> 3. Add the 3 new tall enemies to `enemies.ts`, `ai.ts`, `proceduralFallback.ts`, and `src/i18n/` (EN + PT-BR): `pinguimgeladeira` (`cellRows: 2`), `louvaescada` (`cellRows: 3`, `~150 px` telescoping chop), and `marimbondochamine` (`cellRows: 3`, top-third `2x` weakspot, `0.5s` bloat death blast).

#### Phase 2 — Scripted Stage Cadence, Templates & Verification

> Read `games/metralhadores/tall_enemies_spec.md` (Sections 3 and 5).
>
> 1. Update `src/engine/stages.ts` to remove `tall` enemies from random scrolling push-leg spawns and script them into ambush locks: **0** on Stage 1, **2** on standard boss stages (Lock #2 & Lock #3), **3** on Megamix stages (Stages 4, 8, 11, mixing their Act's two tall enemies), and **3** on Stage 12 (Yvolanda's Tower). Enforce strictly **1 tall enemy active at a time**.
> 2. Update the stage assignments per Section 3 (`pinguimgeladeira` in Stage 2, `emasemaforo` in Stage 3, `torremacaco` strictly in Act 2 + Tower, `louvaescada` in Stage 9, `marimbondochamine` in Stage 10).
> 3. Run `generate-templates` to create labeled `#FF00FF` templates for `pinguimgeladeira` ($512 \times 512$), `louvaescada` ($512 \times 768$), and `marimbondochamine` ($512 \times 768$), and confirm `TrophyRoom` and `SpriteInspector` render all 6 tall enemies cleanly.
> 4. Add/update Vitest tests covering `leap_in` clamping (no landing on player, no contact damage mid-arc), `max 1` active tall enemy, `speed: 0` facing flip, and scripted tall counts per stage (0 / 2 / 3). Do not commit yet; verify lint, typecheck, tests, and build pass.
