# Metralhadores — 12-Stage Campaign & Enemy Expansion Spec

> **Superseded in part:** the tall mutants' stats, entrance and stage cadence now follow `tall_enemies_spec.md`.
>
> **How to use this file:** Drop this file into your repository under `games/metralhadores/expansion_spec.md`. It replaces the old flat `elite` / `isFlier` flags with a **4-axis enemy taxonomy**, adds **15 new mutants** (9 stage exclusives, 3 multi-cell tall enemies, and 3 alternating weak swarmers), and expands the campaign from **9 to 12 stages** by inserting **3 no-boss Megamix horde levels** (_A Feira_, _O Metrô_, and _A Obra_). Feed the **Phased Copilot Prompts** in Section 7 to GitHub Copilot one phase at a time.

---

## 1. Overview & Key Design Decisions

- **4-Axis Enemy Classification:** Split enemy metadata into `tier`, `movement`, `role`, and `traits` (plus `pool`) so spawning, wave pacing, the Trophy Room, and benchmarks can read real categories instead of hardcoded enemy IDs.
- **15 New Mutants (42 Total Enemies):**
  - **9 Stage Exclusives** — 1 new exclusive for each of the 9 original stages, giving every biome a contrasting 2-enemy signature duo.
  - **3 Tall Enemies** — 2–3 sprite cells tall (`cellRows: 2 | 3`) to add vertical scale to the flat-ground lane (capped at 1 active at a time).
  - **3 Weak Alternates** — Swap in for `piacava`, `chineloquero`, and `benjasapo` on alternating standard stages (4 Odd / 4 Even) so you never fight the same popcorn cast twice in a row.
  - **Zero repeats:** No animal or object repeats across all 18 existing mutants, 9 bosses (including Mega-Carrinhão's pressure cookers), and 15 new mutants.
- **12-Stage Structure (9 Boss Stages + 3 Megamix Horde Stages):**
  - Inserts 3 brand-new Brazilian biomes (**A Feira**, **O Metrô**, **A Obra**) with **no bosses**—each ends with an **extra-hard Final Horde** mixing the enemies of the preceding stages.
  - **Pacing note on Yvolanda's Tower:** Placing the third Megamix (_A Obra_) at **Stage 11** right _before_ **Stage 12 (Yvolanda's Tower)** keeps Yvolanda as the true climax of the campaign while still giving you a Megamix gauntlet after Act 1 (Stage 4), Act 2 (Stage 8), and right before the finale (Stage 11).
  - **Bonus — Clean Extended Roster Rescue Math:** With 11 pre-Tower stages (8 boss stages + 3 Megamix stages):
    - **Classic Mode (9 friends = 1 starter + 8 rescues):** Each of the 8 boss stages rescues 1 friend. The 3 Megamix stages have no empty cages—they drop a guaranteed **bonus supply / Biotônico crate** on clear.
    - **Extended Mode (12 friends = 1 starter + 11 rescues):** Every single one of the 11 pre-Tower stages rescues **1 friend** (1-to-1!), eliminating the need for double-rescue cages (you can still keep `stageRescue: CharacterId[]` for safety).
- **Procedural Backdrops First:** All 3 new Megamix biomes render via 4-layer procedural parallax in `backdropArt.ts`, so the full 12-stage campaign is immediately playable before custom PNG layers or an updated `overworld/map.jpg` are painted.

---

## 2. The 4-Axis Enemy Classification

Replace the old `elite`, `isFlier`, and `noKnockback` booleans on `EnemySpec` with four independent fields plus a spawn `pool`:

```ts
export type EnemyTier = 'swarmer' | 'standard' | 'elite';

export type EnemyMovement = 'walker' | 'hopper' | 'flier' | 'perched' | 'burrower' | 'hanger';

export type EnemyRole = 'melee' | 'charger' | 'ranged' | 'controller' | 'tank' | 'support';

export type EnemyTrait =
  | 'steady' // immune to knockback
  | 'shielded' // blocks front shots
  | 'armored' // reduced damage (50%) while tucked/rolled
  | 'explosive' // blasts or bursts projectiles on death
  | 'splitter' // spawns smaller enemies on death
  | 'stealth' // untargetable while hidden underground/in puddle
  | 'weakspot' // bonus damage zone (e.g. 2x)
  | 'tall' // multi-cell vertical silhouette (max 1 active)
  | 'teleporter'; // blinks across the arena

export type EnemyPool = 'core' | 'odd' | 'even' | 'exclusive' | 'tall' | 'summon';

/** True for enemies that sit or move off the floor (replaces `isFlier`). */
export const isAirborne = (movement: EnemyMovement): boolean =>
  movement === 'flier' || movement === 'perched' || movement === 'hanger';
```

### Reclassified 18 Existing Mutants

| Enemy                | Pool        | Tier       | Movement   | Role         | Traits                 |
| :------------------- | :---------- | :--------- | :--------- | :----------- | :--------------------- |
| **Tamanduá-Piaçava** | `odd`       | `swarmer`  | `walker`   | `melee`      | —                      |
| **Benja-Sapo**       | `odd`       | `swarmer`  | `hopper`   | `ranged`     | —                      |
| **Chinelo-Quero**    | `odd`       | `swarmer`  | `flier`    | `charger`    | —                      |
| **Queijinho**        | `summon`    | `swarmer`  | `hopper`   | `melee`      | —                      |
| **Micadeira**        | `summon`    | `swarmer`  | `walker`   | `ranged`     | —                      |
| **Tucachuveiro**     | `core`      | `standard` | `perched`  | `ranged`     | —                      |
| **Motomelo**         | `exclusive` | `standard` | `walker`   | `charger`    | —                      |
| **Ventilobo**        | `exclusive` | `standard` | `walker`   | `controller` | —                      |
| **Desentupiranha**   | `exclusive` | `standard` | `burrower` | `melee`      | `stealth`              |
| **Cervejego**        | `exclusive` | `standard` | `flier`    | `ranged`     | —                      |
| **Samambacuri**      | `exclusive` | `standard` | `hanger`   | `melee`      | `armored`              |
| **Antena-Gavião**    | `exclusive` | `standard` | `flier`    | `charger`    | —                      |
| **Tatu-Botijão**     | `core`      | `elite`    | `walker`   | `charger`    | `armored`, `explosive` |
| **Jabutifiltro**     | `core`      | `elite`    | `walker`   | `tank`       | `steady`, `shielded`   |
| **Capiqueijo**       | `core`      | `elite`    | `walker`   | `tank`       | `steady`, `splitter`   |
| **Pneu-Anta**        | `exclusive` | `elite`    | `walker`   | `charger`    | —                      |
| **Fogão-Onça**       | `exclusive` | `elite`    | `walker`   | `controller` | —                      |
| **Jacaré-Caixa**     | `exclusive` | `elite`    | `walker`   | `tank`       | `steady`, `weakspot`   |

### Engine Wins

- **Spawning (`simulation.ts`):** Replace the hardcoded `kind === 'piacava'` check with:

  ```ts
  const count = spec.tier === 'swarmer' ? size : spec.tier === 'elite' ? 1 : Math.min(2, size);
  ```
- **Wave guards (`stages.ts`):** Enforce clean automatic caps—max `1` enemy with `tall` active at once, max `1` `support` active at once, and avoid spawning two `charger` elites on the exact same tick (with slightly looser caps during Megamix final hordes).
- **Trophy Room (`TrophyRoom.tsx`):** Render localized (EN/PT-BR) badges automatically from `tier`, `movement`, `role`, and `traits` instead of just `elite / flier / steady`.
- **Benchmarks (`yarn bench:metralhadores`):** Add optional rollup groupings by `role` and `movement` so gun strengths against `flier`, `swarmer`, and `charger` enemies are easy to inspect.

---

## 3. The 15 New Mutants

### A. 9 Stage Exclusives (`pool: 'exclusive'`)

|       Stage        | ID / Name                                | Hybrid _(Object + Animal)_                             | Tier · Movement · Role                 | Traits                 |      HP / Dmg      | Behavior & Goo                                                                                                                                                                                                             |
| :----------------: | :--------------------------------------- | :----------------------------------------------------- | :------------------------------------- | :--------------------- | :----------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  **1** _(Street)_  | `pomborelhao` **Pomborelhão**            | _Orelhão_ (payphone) + **Pombo** (pigeon)              | `standard` · `perched` · `ranged`      | —                      | `24 HP` / `0.25 ♥` | Rises on a low sidewalk post ($\approx 55\text{ px}$ high so short-range guns reach it), rings briefly, and spits a slow bouncing phone token (_ficha_). **Goo:** cobalt blue; dome shards, feathers, brass tokens.        |
|  **2** _(Store)_   | `raquetilongo` **Raquetilongo**          | _Raquete elétrica_ + **Pernilongo** (mosquito)         | `swarmer` · `flier` · `ranged`         | —                      | `18 HP` / `0.25 ♥` | Buzzes near head height while _Ventilobo_ pushes you back, pauses with a spark flash, and snaps a short downward zap. **Goo:** neon yellow-green; wire mesh, wings, sparks.                                                |
| **3** _(Parking)_  | `conelango` **Conelango**                | _Cone de trânsito_ + **Calango** (lizard)              | `standard` · `walker` · `tank`         | `armored`              | `45 HP` / `0.25 ♥` | Scurries in ahead of _Pneu-Anta_, then tucks under its cone for $50\%$ reduced damage (never full immunity). **Goo:** bright orange; striped plastic, lizard tail, eyeball.                                                |
|  **5** _(Sewage)_  | `ratoeirao` **Ratoeirão**                | _Ratoeira_ (mousetrap) + **Ratazana** (sewer rat)      | `standard` · `burrower` · `controller` | `stealth`              | `38 HP` / `0.25 ♥` | Pops up from a cracked sewer grate, lobs an armed snap-trap onto the floor (lasts $3\text{ s}$; brief slow + `0.25 ♥` if stepped on), then ducks back under. **Goo:** murky olive; wood splinters, spring, fur.            |
|   **6** _(Cave)_   | `ouricoametista` **Ouriço-Ametista**     | _Drusa de ametista_ + **Ouriço-cacheiro** (porcupine)  | `standard` · `hanger` · `tank`         | `armored`, `explosive` | `60 HP` / `0.5 ♥`  | Hangs disguised as a glowing crystal cluster on the roof, trembles, and drops curled up ($50\%$ armor while tucked). Bursts 4 slow crystal quills outward on death. **Goo:** deep violet; crystal shards, quills, eyeball. |
|   **7** _(Wood)_   | `ararapipa` **Arara-Pipa**               | _Pipa_ (kite) + **Arara-azul** (hyacinth macaw)        | `standard` · `flier` · `ranged`        | —                      | `26 HP` / `0.25 ♥` | Glides in a sine wave above _Samambacuri_ and tosses a spinning _carretilha_ (kite spool) that arcs down and whips back up like a boomerang. **Goo:** sky blue; tissue paper, feathers, spool.                             |
| **9** _(Junkyard)_ | `escorpiaoalicate` **Escorpião-Alicate** | _Alicate_ (pliers) + **Escorpião-amarelo** (scorpion)  | `standard` · `burrower` · `controller` | `stealth`              | `55 HP` / `0.5 ♥`  | Burrows under scrap, bursts up with a spark telegraph, and snaps a spring-stinger that yanks the player toward it (opposite of _Ventilobo_). **Goo:** amber gold; rubber grip bits, pincer, stinger.                       |
| **10** _(Factory)_ | `tintajura` **Tintajura**                | _Lata de tinta_ (paint can) + **Tanajura** (queen ant) | `standard` · `walker` · `support`      | —                      | `48 HP` / `0.25 ♥` | Hangs back behind _Jacaré-Caixa_ and splashes a pulsing magenta paint puddle that heals nearby mutants ($+20\text{ HP}$ per burst). **Goo:** hot magenta; bent tin lid, paint drops, antennae.                             |
|  **12** _(Tower)_  | `corujatv` **Coruja-TV**                 | _TV de tubo_ (CRT TV) + **Coruja** (owl)               | `elite` · `perched` · `ranged`         | `teleporter`           | `110 HP` / `0.5 ♥` | Flashes static for $0.7\text{ s}$, blinks between high left/right perches (never directly on top of the player), and fires a slow angled static wave. **Goo:** electric indigo; glass shards, antenna, feathers.           |

### B. 3 Tall Enemies (`pool: 'tall'`, `cellRows: 2 | 3`)

- **`emasemaforo` — Ema-Semáforo** (_Semáforo_ + **Ema** / rhea)
  - **Size:** `cellRows: 2` ($\approx 68\text{ px}$ tall) · **Class:** `elite` · `walker` · `support` · `steady`, `tall` · `140 HP` · `speed: 22` · `0.5 ♥`
  - **Stages:** 2, 3, 4 _(Megamix 1)_, 12 _(Tower)_
  - **Behavior:** Cycles its traffic-light head: **Green** briefly speeds up nearby swarmers; **Yellow** chimes and flashes for $0.6\text{ s}$; **Red** emits a wide crimson shock ring around its feet (dash away or through).
  - **Goo & Gibs:** Bright amber-green goo; colored lenses, long feathers, bent aluminum.

- **`tuiuiucano` — Tuiuiú-Cano** (_Tubulação de PVC_ + **Tuiuiú** / jabiru stork)
  - **Size:** `cellRows: 2` ($\approx 72\text{ px}$ tall) · **Class:** `elite` · `walker` · `ranged` · `steady`, `tall` · `155 HP` · `speed: 20` · `0.5 ♥`
  - **Stages:** 5, 6, 8 _(Megamix 2)_, 12 _(Tower)_
  - **Behavior:** Pumps its stacked-pipe neck like a piston, lobbing 2–3 high-arcing pressurized foam/sludge bombs that bounce once across the lane.
  - **Goo & Gibs:** Murky teal goo; cracked PVC rings, rusty bolts, black-and-white feathers.

- **`torremacaco` — Torre-Macaco** (_Torre de transmissão_ + **Macaco-prego** troop)
  - **Size:** `cellRows: 3` ($\approx 100\text{ px}$ tall) · **Class:** `elite` · `walker` · `controller` · `steady`, `tall`, `weakspot` · `185 HP` · `speed: 18` · `0.5 ♥`
  - **Stages:** 7, 9, 10, 11 _(Megamix 3)_, 12 _(Tower)_
  - **Behavior:** Strides slowly, calling down vertical lightning bolts from its crossbar (bright floor telegraphs with safe gaps) while monkeys scramble along the lattice tossing tiny arcing nuts and bolts. Shots hitting the sparking insulator nest in the **top third** deal **$2\times$ `weakspot` damage**. _(Optional: swap to **bugio** howler monkeys if you want zero monkey overlap with Micadeira.)_
  - **Goo & Gibs:** Electric cyan-yellow goo; steel struts, ceramic insulators, bolts, tail tufts.

### C. 3 Weak Alternates (`pool: 'even'`)

Swap in on even standard stages (2, 5, 7, 10) while the odd trio holds (1, 3, 6, 9). Mixed together on Megamix stages (4, 8, 11) and Tower (12).

- **`quatirodo` — Quati-Rodo** (_Rodo_ + **Quati** / coati) — _alternates with Tamanduá-Piaçava_
  - **Class:** `swarmer` · `walker` · `melee` · `16 HP` · `0.25 ♥`
  - **Twist:** Stop-and-scoot lunge—shuffles in, drops onto its squeegee, and slides forward $\approx 40\text{ px}$, leaving a tiny soapy streak that fades in $1.5\text{ s}$.
  - **Goo & Gibs:** Mint teal goo; rubber strip, handle bits, striped fur.

- **`beijapeteca` — Beija-Peteca** (_Peteca_ + **Beija-flor** / hummingbird) — _alternates with Chinelo-Quero_
  - **Class:** `swarmer` · `flier` · `charger` · `10 HP` · `0.25 ♥`
  - **Twist:** Hovers buzzing for $0.4\text{ s}$ to lock on, then spikes **straight down** like a shuttlecock—bouncing back up off the floor in a sharp V-arc if it misses.
  - **Goo & Gibs:** Coral red goo; shuttlecock feathers, rubber pad.

- **`pregafanhoto` — Pregafanhoto** (_Pregador de roupa_ + **Gafanhoto** / grasshopper) — _alternates with Benja-Sapo_
  - **Class:** `swarmer` · `hopper` · `ranged` · `20 HP` · `0.25 ♥`
  - **Twist:** Takes one high looping hop and snaps a **twin-pinch shot at the peak** of its jump (two parallel wood-splinter pellets angled downward).
  - **Goo & Gibs:** Pale chartreuse goo; wooden peg halves, antennae, eyeball.

---

## 4. Tall Sprite Sheet & Auto-Aim Support

Standard mutant sheets are $512 \times 256\text{ px}$ ($4 \times 2$ grid of $128 \times 128$ square cells). The virtual playfield is $480 \times 270$ (`FLOOR_Y = 240`, `HEADROOM = 90`, `PLAYER_HEIGHT = 34`, `MUZZLE_HEIGHT = 20`), which leaves ample room for $68\text{--}100\text{ px}$ enemies.

- **Sheet dimensions (`cellRows?: 1 | 2 | 3`, default `1`):**
  - Each cell is $128 \times (128 \cdot \text{cellRows})\text{ px}$:
    - `cellRows: 2` → **$512 \times 512\text{ px}$** sheet ($4 \times 2$ of $128 \times 256$ cells).
    - `cellRows: 3` → **$512 \times 768\text{ px}$** sheet ($4 \times 2$ of $128 \times 384$ cells).
  - Update `gameRenderer.ts` and `scripts/generate-templates.ts` to read `cellRows` so tall silhouettes draw at their true aspect ratio anchored to `FLOOR_Y` instead of squishing into a square.
  - Update `SpriteInspector` to display the tall cell aspect ratio cleanly.
- **Auto-aim targeting (`simulation.ts`):**
  - `pickTarget` currently aims at `centerY(e)`. For `Torre-Macaco`, `centerY` is $50\text{ px}$ off the floor (naturally angling shots upward). Optionally bias the aim point slightly upward (e.g., top $40\%$ of the hitbox) when `e.traits.includes('weakspot')` and the player is outside close range, or let players get the $2\times$ bonus by standing at the natural angled-shot distance.
  - When a player dashes through a `tall` enemy, standard i-frames apply cleanly.

---

## 5. The 12-Stage Campaign & 3 Megamix Levels

### Trimmed `core` Lists & 3-Leg Pacing

To prevent stages from feeling bloated, drop 1–2 overlapping mid/heavy `core` enemies (`tucachuveiro`, `tatubotijao`, `jabutifiltro`, `capiqueijo`) from each standard stage so every level stays in the **6–7 unique enemy** sweet spot:

- **Leg 1:** Odd/even swarmers + 1st exclusive + light `core`.
- **Leg 2:** Introduce the 2nd exclusive.
- **Leg 3 / Climax Lock:** Introduce the stage's `tall` enemy (if applicable).

### Megamix Stage Structure (`finale: 'horde'`, No Boss)

- Uses the same 3 push legs and 2 standard ambush locks, but replaces the boss fight with an **Extra-Hard Final Horde** at the end of the stage:
  - **5–6 escalating waves** (camera locked, enemies from both sides) mixing the exclusives of the previous stages, both odd and even swarmers, and the act's tall enemy.
  - Display a distinct callout/banner (e.g., **`HORDA FINAL!`**) instead of a boss name, and a **Wave / Remaining progress bar** in the HUD slot where the boss HP bar normally sits.
  - Drop **1 guaranteed supply crate** (Guaraná heal + Overcharge) halfway through the final horde (e.g., after Wave 3) so the gauntlet stays intense and fair.
  - **On clear:** In Classic mode, award a guaranteed bonus crate / Biotônico; in Extended mode, drop the stage's **1 rescue cage** (giving all 11 pre-Tower stages 1 rescue each).

### Complete 12-Stage Order

|   \#   | Stage                                      | Type          | Swarmers  | Exclusives / Mix                                                                                           | Tall             | Boss / Finale                          | Rescue _(Classic / Ext.)_ |
| :----: | :----------------------------------------- | :------------ | :-------: | :--------------------------------------------------------------------------------------------------------- | :--------------- | :------------------------------------- | :-----------------------: |
| **1**  | **The Street** _(A Rua)_                   | Boss          |    Odd    | _Motomelo_, **Pomborelhão**                                                                                | —                | **Boi-Boteco**                         |           1 / 1           |
| **2**  | **Department Store** _(O Lojão)_           | Boss          |   Even    | _Ventilobo_, **Raquetilongo**                                                                              | **Ema-Semáforo** | **Mega-Carrinhão**                     |           1 / 1           |
| **3**  | **Parking Structure** _(O Estacionamento)_ | Boss          |    Odd    | _Pneu-Anta_, **Conelango**                                                                                 | **Ema-Semáforo** | **Kombi-Gambá**                        |           1 / 1           |
| **4**  | **The Street Market** _(A Feira)_          | **Megamix 1** | **Mixed** | Mix of Stages 1–3 _(Motomelo, Pomborelhão, Ventilobo, Raquetilongo, Pneu-Anta, Conelango)_                 | **Ema-Semáforo** | **Extra-Hard Final Horde** _(no boss)_ |         Bonus / 1         |
| **5**  | **Sewage** _(O Esgoto)_                    | Boss          |   Even    | _Desentupiranha_, **Ratoeirão**                                                                            | **Tuiuiú-Cano**  | **Barata-Bueiro**                      |           1 / 1           |
| **6**  | **Cave** _(A Caverna)_                     | Boss          |    Odd    | _Cervejego_, **Ouriço-Ametista**                                                                           | **Tuiuiú-Cano**  | **Lampião-Aranha**                     |           1 / 1           |
| **7**  | **The Wood** _(A Mata)_                    | Boss          |   Even    | _Samambacuri_, **Arara-Pipa**                                                                              | **Torre-Macaco** | **Pica-Pau-Motosserra**                |           1 / 1           |
| **8**  | **The Subway** _(O Metrô)_                 | **Megamix 2** | **Mixed** | Mix of Stages 5–7 _(Desentupiranha, Ratoeirão, Cervejego, Ouriço-Ametista, Samambacuri, Arara-Pipa)_       | **Tuiuiú-Cano**  | **Extra-Hard Final Horde** _(no boss)_ |         Bonus / 1         |
| **9**  | **The Junkyard** _(O Ferro-Velho)_         | Boss          |    Odd    | _Fogão-Onça_, **Escorpião-Alicate**                                                                        | **Torre-Macaco** | **Urubu-Churrasqueira**                |           1 / 1           |
| **10** | **The Goo Factory** _(A Fábrica)_          | Boss          |   Even    | _Jacaré-Caixa_, **Tintajura**                                                                              | **Torre-Macaco** | **O Liqüidificador**                   |           1 / 1           |
| **11** | **The Construction Site** _(A Obra)_       | **Megamix 3** | **Mixed** | Mix of Stages 7, 9, 10 _(Samambacuri, Arara-Pipa, Fogão-Onça, Escorpião-Alicate, Jacaré-Caixa, Tintajura)_ | **Torre-Macaco** | **Extra-Hard Final Horde** _(no boss)_ |         Bonus / 1         |
| **12** | **Yvolanda's Tower** _(A Torre)_           | **Finale**    | **Mixed** | _Antena-Gavião_, **Coruja-TV**                                                                             | **All 3 Tall**   | **YVOLANDA** _(3 phases)_              |          Victory          |

### 3 New Procedural Backdrops (`backdropArt.ts`)

- **`feira` (Stage 4 — _A Feira_):** Warm late-morning sky, colorful striped market tent awnings (_barracas_), hanging banana/fruit silhouettes, wooden pastel crates, cobblestone street.
- **`metro` (Stage 8 — _O Metrô_):** Underground tiled tunnel walls, flickering cool-white fluorescent tubes, distant arched platform silhouettes, rusted transit signage, mossy/goo-streaked tracks in the foreground (bridges the transition from _The Wood_ into _The Junkyard_).
- **`obra` (Stage 11 — _A Obra_):** Dramatic twilight orange-violet sky, exposed concrete pillars, towering steel scaffolding and crane silhouettes, flapping hazard tarps, stacked brick pallets.

---

## 6. Overworld, Scaling & Save Notes

- **Dynamic stage scaling:** Replace hardcoded `d = index / 8` (and any `STAGE_COUNT = 9` constants) with `index / (STAGES.length - 1)` across `stages.ts`, `overworld.ts`, and UI components.
- **Overworld map (`MAP_NODES`):** Expand `MAP_NODES` from 9 to **12** coordinates along the `480×270` map, drawing distinct icons/badges for the 3 Megamix horde stages (e.g., crossed-skulls or wave icon instead of a boss skull). _(The user can redraw `overworld/map.jpg` later.)_
- **Save compatibility:** If an existing save stores `highestUnlockedStage` or `clearedStages` as 0-based indices (`0..8`), migrate or remap cleanly (or reset stage indices if the stored count/version doesn't match `12`, while preserving audio/goo settings and high scores).

---

## 7. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — 4-Axis Classification & Tall Sprite Pipeline

> Read `games/metralhadores/expansion_spec.md` (Sections 2 and 4).
>
> 1. Refactor `EnemySpec` in `src/engine/types.ts` and `src/engine/enemies.ts` to replace `elite`, `isFlier`, and `noKnockback` with `tier`, `movement`, `role`, `traits`, `pool`, and optional `cellRows?: 1 | 2 | 3`, plus the `isAirborne(movement)` helper. Reclassify all 18 existing mutants per Section 2.
> 2. Update `simulation.ts` spawning to replace `kind === 'piacava'` with `tier`-based pack sizing, and add wave caps (max 1 `tall` and max 1 `support` active at once on standard stages).
> 3. Update `gameRenderer.ts`, `scripts/generate-templates.ts`, and `SpriteInspector` to support `cellRows: 2` ($512 \times 512$) and `cellRows: 3` ($512 \times 768$) sheets anchored to `FLOOR_Y`. Add `weakspot` top-third hitbox handling for tall enemies.
> 4. Update `TrophyRoom.tsx` to display localized (EN/PT-BR) badges for `tier`, `movement`, `role`, and `traits`. Verify tests and build pass.

#### Phase 2 — The 15 New Mutants

> Read `games/metralhadores/expansion_spec.md` (Section 3). Add all **15 new mutants** to `src/engine/enemies.ts`, `src/engine/ai.ts`, `src/renderer/proceduralFallback.ts`, and `src/i18n/` (EN + PT-BR):
>
> - **9 stage exclusives:** `pomborelhao`, `raquetilongo`, `conelango`, `ratoeirao`, `ouricoametista`, `ararapipa`, `escorpiaoalicate`, `tintajura`, `corujatv`.
> - **3 tall enemies:** `emasemaforo` (`cellRows: 2`), `tuiuiucano` (`cellRows: 2`), `torremacaco` (`cellRows: 3`, $2\times$ weakspot on top third).
> - **3 even-stage weak alternates:** `quatirodo`, `beijapeteca`, `pregafanhoto`. Implement each enemy's distinct behavior (bouncing token, snap-trap with slow, quill death-burst, boomerang spool, pull stinger, paint heal puddle, perch teleport, traffic-light cycle, pipe mortar, lightning crossbar, stop-and-scoot lunge, straight-down V-spike, peak-hop twin shot) along with goo colors, gibs, and expressive procedural fallbacks.

#### Phase 3 — 12-Stage Campaign, 3 Megamix Levels & Backdrops

> Read `games/metralhadores/expansion_spec.md` (Sections 5 and 6).
>
> 1. Expand `src/engine/stages.ts` from 9 to **12 stages**, inserting the 3 no-boss Megamix horde stages at Stage 4 (**A Feira**), Stage 8 (**O Metrô**), and Stage 11 (**A Obra**), keeping **Yvolanda's Tower** at Stage 12.
> 2. Implement the Odd/Even swarmer rotation (mixed on Megamix & Tower), assign the 9 new exclusives and 3 tall enemies, and trim overlapping `core` entries so standard stages stay at 6–7 unique enemies revealed across the 3 push legs.
> 3. Implement `finale: 'horde'` (no boss) for the 3 Megamix stages: a 5–6 wave Extra-Hard Final Horde with a mid-horde supply crate drop, a `HORDA FINAL!` banner, and a remaining-wave progress bar in the boss-bar HUD slot.
> 4. Update rescue assignment: in Classic mode, the 8 boss stages rescue 1 friend each and Megamix stages drop a bonus supply/Biotônico crate; in Extended mode, all 11 pre-Tower stages rescue 1 friend each (1-to-1).
> 5. Add the 3 new 4-layer procedural parallax backdrops (`feira`, `metro`, `obra`) in `backdropArt.ts`, replace `index / 8` with `index / (STAGES.length - 1)`, and expand `MAP_NODES` to 12 with a distinct icon for Megamix stages.

#### Phase 4 — Benchmarks, Templates & Verification

> 1. Update `yarn bench:metralhadores` to include the 15 new mutants and add rollup summaries grouped by `role` and `movement`.
> 2. Run `generate-templates` so labeled `#FF00FF` templates exist for all 15 new mutants (including $512 \times 512$ and $512 \times 768$ tall sheets) and the 3 new stages.
> 3. Add/update Vitest tests covering the 4-axis classification, `isAirborne`, Odd/Even swarmer rotation, 12-stage rescue counts (Classic vs. Extended), and Megamix `finale: 'horde'` completion. Do not commit yet; verify lint, typecheck, tests, and production build pass.
