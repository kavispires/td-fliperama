# Metralhadores — Complete Build & Copilot Specification

> **How to use this file:** Drop this file into your repository (e.g., `games/metralhadores/metralhadores_spec.md`). Review the **Product Defaults** table in Section 2, adjust any checkbox you want to change, and feed the **Phased Copilot Prompts** in Section 12 to GitHub Copilot one phase at a time.

> **Where the build deviates from this spec** (the code wins where they disagree):
>
> - **12-stage expansion (`expansion_spec.md`, which wins over Sections 6–7 here):** 33 mutants classified on four axes (`tier`, `movement`, `role`, `traits`, plus `pool`), shown as badges in the Trophy Room; at most one tall mutant, one support mutant and one Jabutifiltro alive at a time (a lock wave's extra one waits its turn). 15 new mutants: 9 stage exclusives, 3 tall ones on taller sheets (Emáforo, Canuiuiú, Macatorre, whose top third is a 2× weak spot) and 3 even-stage swarmers. Odd stages fill their waves with Tamanduá-Piaçava, Chinelo-Quero and Benjasapo; even stages with Quatodo, Beija-Peteca and Pregafanhoto. Each stage reveals its first exclusive in leg 1 and its second in leg 2. Three **Megamix** stages (4 A Feira, 8 O Metrô, 11 A Obra) have no boss: after the climax comes a 6-wave **Final Horde** (FINAL HORDE! / BANDO FINAL! banner, a wave bar in the boss-bar slot, a supply crate with a heart and a brigadeiro as wave 4 begins). Rescues: the Classic Roster cages one friend on each of the 8 boss stages, and a Megamix's first clear gifts the friend who cleared it a Biotônico level (saved as `<id>:<stage>+` in `tonicsTaken`); the Extended Roster cages one friend on each of the 11 stages before the tower, with no more double cages. Save v3 remaps v2's 9 stage indices (and moves each Extended double cage's second friend into the next Megamix, credited as cleared). The map has 12 nodes, with a red badge on the Megamix ones.
> - **Tall-enemies update (`tall_enemies_spec.md`, which wins over the tall parts of `expansion_spec.md`):** six tall mini-boss mutants. Emáforo (220 HP, rooted; its red-light shock ring reaches `SHOCK_REACH` 100 px each side, past the 80 px where it stops walking at you), Canuiuiú (250) and Macatorre (280) are retuned, and three join them: **Geladeirim** / Fridguin (2 tall, front door halves damage until it opens to spit ice cubes and a slowing frost gust), **Louvacada** / Laddertis (3 tall, a telegraphed 150 px ladder chop; the ladder stays on the floor for `CHOP_STUCK` 0.5 s but only the first `CHOP_HIT` 0.15 s hurts) and **Chamibondo** / Chimnwasp (3 tall, rooted, weaving wasp lobs, top-third weak spot, a soot blast 0.5 s after death). Every tall mutant **leaps in** from off-screen: a chevron and shadow warn for 0.25 s, it lands at least its landing offset from the player inside the view (untargetable and harmless in the air), then a dust thud and a 0.35 s settle. Tall mutants never roam the walking legs; they come as **scripted beats**: none on Stage 1, locks 2 and 3 on boss stages, locks 2, 3 and the Final Horde on Megamix stages (the act's pair A, B, A), and one per lock on the tower, picked per run from each act's pair. Stage pairs: Store Geladeirim; Parking Emáforo; Feira both; Sewer and Cave Canuiuiú; Wood Macatorre; Metro both; Junkyard Louvacada; Factory Chamibondo; Obra both.
> - **Screen:** 480×270 playfield plus 90 px of sky headroom = a 480×360 (4:3) canvas, like Boss Battles.
> - **Language:** full EN/PT text (`src/i18n/`), not English-only.
> - **Yvolanda** uses the same 4×2 boss sheet as everyone else (`assets/bosses/yvolanda.png`): the mad scientist riding a hovering goo cauldron, with a purple aura that turns pink in her Meltdown phase.
> - **House extras** from the hub: Demo (autopilot), the SKIP/LRLR debug cheat, shared pause menu and kit, "Who are you?". "Who are you?" picks the starter, like the other games; the other eight are shuffled into the boss stages' cages per save (`rescueOrder`).
> - **Campaign map:** the Title's Campaign opens a Boss Battles-style overworld (`ui/Overworld.tsx`, drop-in `assets/overworld/map.jpg` or `.png`); entering a node asks who plays, then runs the stage. It replaces the stage-select list.
> - **English mutant and boss names:** English shows a mash-up of each foe's object + animal (Broomeater, Toadapter, Flip-Flopwing, Showercan, Gasmadillo, Filtortoise, Cheesybara, Cheese Puff, Motomutt, Chairmoset, Fanwolf, Tapyre, Plungeranha, Brewbat, Fernaconda, Stoveguar, Tankgator, Dishhawk; bosses Pub-Bull, Mega-Carthog, Vanpossum, Manhole-Roach, Lanterantula, Sawpecker, Grillture, Crablender, Yvolanda); Portuguese keeps the original puns. `foeName(language, foe)` in `i18n/content.ts`. The rest of this spec uses the Portuguese names.
> - **Boss introduction card:** when a boss (or a horde mini-boss) walks in, the action holds in a `boss_intro` phase (`BOSS_INTRO_TIME` 4 s, skippable with dash after `BOSS_INTRO_MIN` 0.8 s) while a card shows its portrait, name, a "Boss"/"Final boss" tag and the Trophy Room's "made of" and "how it fights" lines; the fight then starts with a `boss_fight` event and the "NAME!" banner.
> - **Biotônico by ambushes and kills (replaces the bottle in the first push):** every campaign ambush won (any lock) counts toward the friend's next bottle, across runs, wins and losses (save `tonicProgress[id].due`). Once 2 are won since their last bottle, one drops halfway through the next walk, if an ambush still lies ahead (never during or after the last NO ESCAPE!); otherwise it waits for the first walk of their next stage. The count resets when the bottle drops. Still at most one per stage per friend, none on their debut stage, and it's kept for good only by clearing the stage. Free bottles by kills: one at **350** campaign kills, another at **850** kills counting Trophy Room hordes (`TONIC_GIFT_KILLS`, about 2 and 5 stages at the autopilot's ~165 kills per stage). A friend's level is bottles kept plus gifts, at most 3; the results screen names a gift when a run earns one, and the friend picker shows "Next bottle: n/2 ambushes won" and "Free bottle: k/350 smashed". Older saves count each friend's lifetime kills as campaign kills (they used to include hordes). `tonicProgress` resets with the roster, like `tonicsTaken`; Party Mode doesn't touch it.
> - **Extended Roster (hub toggle):** Bia's gun is now the **Confetti Star Cannon** (24 px pops, knockback 45; current numbers in the balance note below). With the hub's Extended roster on, three more friends join: **Alessia** (Bia's old bouncing soccer Grenade Launcher), **Liana** (Gumball Pop-Blaster: 12 dmg at 5.5/s, each gumball ricochets on to 2 more mutants, +15% speed, 0.7 s dash) and **Mateus** (Heavy Minigun: 5.2 dmg at 13/s, 9° spray, knockback 45, −15% speed, 1.0 s dash). `stageRescue` returns a list: since the 12-stage expansion, every stage before the tower cages one friend (1 starter + 11 rescued); the banner, story slides, results and map still handle a pair. The save carries `rosterMode`; after the hub switches rosters, Metralhadores asks to restart (cages, unlocks, Biotônico boosts, stories and Party Mode reset; best scores, the Trophy Room, stats, goo and sound kept). The gun sheet grew to 4×4 (row 4: the three new guns); the new friends are procedural until `assets/characters/{alessia,liana,mateus}.png` exist.
> - **Trophy Room:** every mutant and boss beaten (save `kills`, counted per run; old saves are credited with their cleared stages' rosters). Beaten mutants and mini-bosses can be picked for a **horde**, a quick stage on a random open stage: two pushes and two locks of only the picked mutants, then the picked mini-bosses one after another (Yvolanda only fights in her tower). No cage, finale or Biotônico; nothing saved but kills.
> - **Conelango / Conezard reads like its art:** it scurries in; within 110 px (or when shot) it slams its cone down and hides (`telegraph`, attack1 frame, 1.2 s, half damage), pops out spitting four short-range globs of hot goo (`attack`, attack2, 0.5 s, ¼ heart each, ~115 px reach), then sits dazed with its cone askew (`recover`, attack3, 1.1 s, full damage) before scurrying again.
> - **Enemy tweaks:** Jabutifiltro / Filtortoise has 110 HP (was 130); Motomelo / Motomutt is twice as big (48×40); Kombi-Gambá's stink clouds wait only 0.5 s before hurting; Jacaré-Caixa / Tankgator's flood wave deals double damage and it shrinks as it's shot.
> - **Horde options (Trophy Room only):** Fight opens an options screen before the friend picker (Trophy Room → Options → Friend → Fight; Back steps one screen back). **Hero:** Wimpy / Regular / Mighty fire at ×0.5 / ×1 / ×2 (on top of the gun, Biotônico and overcharge). **Hearts:** One hit (¼ heart, any hit downs the friend) / Normal / Can't die (hits still flinch, but HP never drops below ¼). **Shooting:** Auto / Hold to fire (aiming stays automatic; shots only while **J**, Xbox **RT** or the touch FIRE button is held, and a burst stops on release). **Horde** (hidden when only mini-bosses are picked): One at a time (pushes capped at 1, single-foe lock waves, the next only once the last one dies) / Normal / Swarm (faster, bigger pushes and lock waves); mini-bosses are unchanged. **Scenery:** Random or any unlocked stage, with a preview. Mighty and Can't die runs bank no kills (no Trophy Room counts, stats or Biotônico progress), and the screen says so. The last options are remembered with the sound settings (kept by resets). Engine: `GameConfig.hordeOptions`, `InputState.fireHeld`, `engine/hordeOptions.ts`, `hordeStage(…, density)`.
> - **Death checkpoint:** dying in a campaign stage after winning at least one NO ESCAPE! lock makes Try again resume right after the last lock won (straight to the boss if it was the final one), one heart short of the friend's max; before the first lock it replays the stage from the start. A Biotônico drunk before falling comes along; the pause menu's Restart still replays the whole stage.
> - **Recovery:** a friend who dies in a campaign run sits the next run out (the picker greys them out: "X needs to recover"), so Try again opens the picker; clearing a stage lets the same friend carry on. The pause menu's Restart keeps the same friend, Trophy Room hordes don't count, and nobody rests while only one friend is free.
> - **No off-screen attacks:** a mutant can't start an attack until at least three quarters of it is in view; walkers keep coming in even when already close to the player (perches, puddles and potted Samambacuris wait for the player instead).
> - **Drops:** elite mutants drop a heart 20% of the time; dropped hearts, bombs and Brigadeiros fade after 12 s.
> - **Dash:** `DASH_SPEED` is 473 px/s (about 104 px over the `0.22s` dash), 10% farther than first tuned.
> - **Cervejego** (brown beer bottle + bat) replaces Morcegarrafa; it drips foamy beer instead of coffee.
> - **Mini-boss cast:** Boiteco (`boi_boteco`), Kombi-Gambá (`kombi_gamba`), Barata-Bueiro (`barata_bueiro`), Lampião-Aranha (`lampiao_aranha`), Picaserra (`picaserra`) and Urubu-Churrasqueira (`urubu_churrasqueira`, a flier) replace Boteco-Tatu, Kombi-Tamanduá, Rei Sabugo-Sapo, Estalactite-Jacaré, Mãe Samambacuri and Caldeirão-Onça so no animal repeats a mutant's; Mega-Carrinhão throws pressure cookers instead of blenders. Pica-Pau-Motosserra is now **Picaserra** (`picaserra`) and O Liqüidificador the **Siridificador** (`siridificador`, blender + _siri_). Old saves' kills carry over to the new IDs.
> - **Micadeira** (`micadeira`, red plastic bar _cadeira_ + _mico_): the Boiteco calls in two instead of mini Motomelos. It can't be hurt for its first second, then scuttles to mid range and the mico lobs bottle caps (_tampinhas_). Never in a stage's waves, but it has its own Trophy Room card and can make up a horde alone.
> - **Endless mode is not built** (`endlessUnlocked` is dropped from the save).
> - **No softlocks:** during a camera lock, a Desentupiranha idle for 3 s slides under the floor to surface beside the player, and an idle Samambacuri drops down.
> - **Controls:** the pad's RB bombs, which overlaps the debug LB/RB cheat sequence.
> - **Birdcage, not cocoon:** each stage ends with the friend crying in a golden birdcage hanging on a chain. Shoot or bomb it to break it (walking into it does nothing); the friend drops out and cheers.
> - **Story slides** (EN/PT, Boss Battles style): a 3-slide prologue on a save's first run, an intro before each stage launched from the stage select or the clear card (never on Play again or the demo), a freed line after each rescue (shorter on replays), a tower lead-up and a 2-slide ending. Seen slides are recorded in `storySeen`.
> - **Pick a friend between stages:** the clear card's Next stage opens the friend select as a modal over the finished run (the friend just rescued is already in it), then the next stage's story.
> - **Three legs per stage:** push → ambush lock, push → ambush lock, push → climax lock, then the boss (not the 5-beat two-lock blueprint below).
> - **Balance pass (`docs/balance_plan.md`, measured with `yarn bench:metralhadores`):** multi-pellet guns spread their pellets evenly across a cone `spreadDeg` wide (it used to be the gap between pellets). Buffed base guns (Kavis, Liana, AStephanie, Mateus and Flaviane unchanged): **Bia** 15 × 5 stars, 1.45/s, 20° cone; **Didigo** 16.5 × 3, 2.8/s, 16° cone, 240 range; **Drica** 5 dmg, 200 range, 14 burn/s; **Mariana** 58 dmg, 1.5/s, passes through 1 mutant; **Alessia** 40 dmg, 1.75/s; **Marcelo** 68 dmg, 1.3/s, faster rockets; **Maris** 6.6 dmg, 12/s, 270 range. Each Biotônico now gives +1 ♥ plus that friend's own upgrade (`TONIC_UPGRADES` in `engine/weapons.ts`: fire rate, pellets, pierce, ricochets, blast, burn, dash…), listed per bottle on the friend picker and named in the bottle's pickup splash. Shots can pierce a set number of mutants (`pierce`), any gun can ricochet (`ricochets`, Liana's gumballs), and burn strength is per gun.
> - **Hearts in quarters:** every friend starts with **3** hearts (not 5); each Biotônico adds one, at most 3 more per friend for the whole campaign (3–6). Damage comes in quarter hearts: mutants deal ¼, ½ or ¾ (`EnemySpec.attack`), and only boss attacks reach a full heart (each move has its own value, ½ for touching a boss body; `engine/damage.ts`). A heart pickup restores 1 heart. The HUD fills hearts by quarters and the Trophy Room lists every foe's damage.
> - **Queijinho shield:** a Queijinho popping out of a Capiqueijo flickers and can't be hurt or auto-aimed for its first 2 s.
> - **Every enemy projectile is shootable:** a player shot that touches one (sparks, water, beer, sludge, hubcaps, pressure cookers, embers, capsules, bottle caps…) pops both; it is dismissed without bursting or hatching. Floor hazards and melee swipes are not projectiles, and Ventilobo's gust is only air: shots pass through it.
> - **Bomb glyph:** while you hold a bomb, the HUD shows the bomb button (keyboard `E`, Xbox `X`) beside the bombs; touch has its own BOMB button.
> - **Hero records:** each friend's lifetime kills and hearts lost, in quarters (`heroStats` in the save, demo runs excluded) show on the friend select. Since save v4 they come from the Stats screen's `stats` (below).
> - **As built: Stats.** The Title's **Stats** button opens the shared Stats screen: one row per open friend (caged ones counted as "still caged"), in four tabs. **Combat:** kills, boss kills, crits, shots, shots popped, multi-kills (5 within half a second). **Survival:** damage taken (quarter hearts), downs, dashes, bombs. **Loot:** pickups, crates, cages, rescues. **Progress:** stages played and cleared, ambushes won, best score. Each run's numbers go to `session.config.characterId` (`engine/stats.ts` `tallyEvent` over the event stream, plus `tallyStart`/`tallyClear` for campaign stages) and reach the save's `stats` when the run ends or is left. Trophy Room hordes count except Mighty / Can't die; the Demo never does. Save v4 seeds `stats` from the old `heroStats`, which it replaces (the friend select reads kills and hearts lost from `stats`). Reset progress clears stats; a roster switch keeps them.
> - **Guns have their own sheet** (`assets/guns/guns.png`, 4×3): the nine guns in roster order, held at a marked hand point and rotated to the aim, plus three muzzle flashes (regular, sonic for Kavis, flame for Drica).
> - **Attack effects can have art** on three optional sheets by who uses them (`assets/effects/normal.png`, `elite.png`, `boss.png`, 4 columns of 128 px cells; see its README): 28 enemy shots and 16 hazards, each owning 1–3 cells in one row (shot frames, a floor or melee patch, or a start / middle / end strip for long hazards like the water jet or Laddertis's ladder). Any effect with empty cells keeps its code drawing; the debug Sprites screen lists which have art.
> - **Pickups have their own sheet** (`assets/pickups/pickups.png`, 4×1): heart (health), bomb, brigadeiro (TURBO) and the new **Biotônico Fontoura**: one bottle per stage per friend in the first push, at most once per run, except the stage of that friend's first campaign run (their debut, saved as `debuts`; older saves count anyone who already played as debuted); a drunk bottle only counts once the stage is cleared with that friend (die or quit and it's back next time). Each kept bottle permanently gives that friend +1 heart plus their own upgrade (see the balance note), up to 3 (saved as `tonicsTaken`). Grabbing any item pops a comic-burst splash (like Bia Pop's) with its icon, name and what it just did, on the side of the screen away from the friend.
> - **Mutant and mini-boss sheets are 4×2** (8 cells): walk ×2, a three-beat attack (wind-up during the warning, strike, recover), a death burst, remains left on the floor (longer with Exaggerated goo) and a trophy portrait for the story slides. Monsters are drawn facing left (friends face right).
> - **Friend sheets are 4×4** (16 cells): idle, run, dash, a four-frame jump (rise, peak, fall, land; the freed friend uses it, the player has no jump yet), bomb throw, hurt, down, cheer, two crying caged frames, and a portrait bust plus a crying one for menus and story slides.
> - **Art:** procedural placeholders everywhere, including the stage backdrops; drop-in sheets, per-stage parallax layers and labeled templates are described in `assets/*/README.md`.

---

## 1. Project Overview

**Metralhadores** is a fast, loud, pure 2D side-scrolling **run-and-gun** (_Sunset Riders_ / _Metal Slug_ / _Broforce_ energy) built for the `td-fliperama` hub (`games/metralhadores/`). The city is overrun by grotesque, hilarious mutant hybrids—everyday Brazilian objects fused with Brazilian animals—masterminded by **Yvolanda** (returning from _TD Fight_).

### Core Pillars

- **Zero Jumping, Maximum Juice:** Flat ground + **Dodge Dash** (with invincibility frames) + **Auto-Fire** + **Smart Auto-Aim**. Just **4 total inputs** so it feels native on an **Xbox controller**, **keyboard**, and **phone touchscreen**.
- **9 Playable Characters, 9 Signature Guns:** Every friend carries a classic, grounded run-and-gun firearm archetype with distinct damage, fire rate, range, and an arcade quirk. Pickups never overwrite your character's gun.
- **9-Stage Progressive Rescue Story:** Fight through 9 seamlessly connected stages (\~**90–120 seconds** each), rescuing one captured friend at the end of Stages 1–8 to unlock them immediately, culminating in a 3-phase rooftop showdown against **Yvolanda** in Stage 9.
- **Massive Hordes & Exaggerated Explosive Goo:** Tear through waves of popcorn swarmers and armored elites. Includes a **Standard / Exaggerated Goo** toggle (mirroring _TD Fight_'s exaggerated blood option) with color-coded splatter, flying cartoon gibs, chain explosions, and permanent floor stains—engineered with object pooling and an offscreen splat canvas to lock **60 FPS** even on phones.
- **16 Regular Mutants + 8 Mini-Bosses + Yvolanda:** Built around the lean **7 Core + 1 Stage-Exclusive** rule so every biome feels fresh without ballooning the art budget.

---

## 2. Product Defaults (Configure Before Coding)

Copilot should follow the checked `[x]` options unless you change them first.

| Decision               | Default Choice                                                                            | Alternatives                                                |
| :--------------------- | :---------------------------------------------------------------------------------------- | :---------------------------------------------------------- |
| **Repo / Hub**         | `[x]` **`td-fliperama`** (`games/metralhadores/`)                                         | `[ ]` Standalone app                                        |
| **Language**           | `[x]` **English UI**; playful **Portuguese enemy/stage names & flavor**                   | `[ ]` Full `shared/i18n.ts` EN/PT                           |
| **Starter Character**  | `[x]` **Flaviane** (balanced Assault Rifle); Stages 1–8 unlock the other 8                | `[ ]` Pick any of 9 at start (Flaviane moves to their cage) |
| **Movement**           | `[x]` **Flat Ground + Dodge Dash** (no jumping)                                           | `[ ]` 3-lane street                                         |
| **Firing & Aiming**    | `[x]` **Auto-Fire + Smart Auto-Aim** (only fires when target is on screen & in range)     | `[ ]` Manual hold-to-fire                                   |
| **Goo / Gore Toggle**  | `[x]` **Exaggerated Goo ON by default** (toggleable: Standard / Exaggerated)              | `[ ]` Standard by default                                   |
| **Player Health**      | `[x]` **5 HP pips** + 1.0s invulnerability frames on hit + **2 starting Bombs**           | `[ ]` 1-hit _Metal Slug_ deaths                             |
| **Stage Length**       | `[x]` **90–120 seconds** (Stages 1–8); **\~2:15–2:30** (Stage 9 finale)                   | _(Tunable in `stages.ts`)_                                  |
| **Virtual Resolution** | `[x]` **`480x270`** crisp pixel/arcade canvas (16:9, scales cleanly)                      | _(Matches hub)_                                             |
| **Tech Stack**         | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests)           | _(Matches repo)_                                            |
| **Persistence**        | `[x]` **LocalStorage** (unlocked characters, cleared stages, best scores, goo mode, mute) | `[ ]` None                                                  |

---

## 3. Architecture & 60 FPS Horde Performance

Keep the entire combat simulation inside a **pure, headless, mutable TypeScript engine** driven by `requestAnimationFrame` with a fixed timestep (`1/60s`, clamped `dt <= 0.05s`). React only renders crisp menus, stage select, character select, and a lightweight HUD synced strictly when values change.

### The 4 Non-Negotiable 60 FPS Rules

1. **Zero React state in the combat loop:** Never store enemies, bullets, particles, or gibs in React state. Push minimal `HudSnapshot` updates only when HP, bombs, score, boss HP, or phase changes.
2. **Pre-allocated Object Pools:** Allocate fixed arrays at boot—zero runtime `new`/GC churn during massive chain explosions:
   - Enemies: **`80`** max active
   - Bullets (player + enemy): **`150`** max active
   - Flying particles & spinning gibs: **`400`** max active
   - Floating damage/callout pops: **`40`** max active
   - When a pool is full, silently recycle the oldest slot.
3. **One Persistent Offscreen "Splat Canvas":** The moment a goo droplet or bouncing gib comes to rest on the floor, **stamp it once** onto a scrolling/chunked offscreen `<canvas>` (e.g., two `1024x270` ring-buffer chunks covering the visible strip + behind the player) and immediately free the particle. Rendering thousands of permanent splatters costs **one `drawImage()` call**.
4. **Fast 1D Checks + Mobile Auto-Trim:** Reject ground bullet-vs-enemy collisions with `Math.abs(a.x - b.x)` first before checking `y` for fliers. On touch devices—or if rolling FPS drops below `45`—silently reduce _spawned particles per kill_ by `30%` while keeping the **exact same enemy horde size**.

### Shared `td-fliperama` Modules to Reuse

- `shared/gamepad.ts` & `shared/useGamepadMenu.ts`
- `shared/music/` (`score.ts`, `synth.ts`, `midi.ts`)
- `shared/ui/` (`kit.tsx`, `controls.tsx`, `CalloutBurst.tsx`, `theme.css`)
- `shared/HubLink.tsx`
- `shared/assets/dogs/` _(cheering in the Stage 9 ending screen; Nova joins in the Extended Roster)_

### Suggested Folder Structure

```text
games/metralhadores/
├── assets/
│   ├── characters/
│   │   └── <id>.png                    # 9 characters (64x64 or 4-col sheet: idle, run1, run2, dash)
│   ├── enemies/
│   │   └── <id>.png                    # 16 regular mutants + 8 mini-bosses (64x64 / 128x128)
│   ├── bosses/
│   │   └── yvolanda.png                # Yvolanda boss sheet (reusing/adapting TD Fight design)
│   ├── effects/
│   │   └── {normal,elite,boss}.png     # Optional attack-effect sheets (shots, hazards); see its README
│   └── fx/
│       └── gibs_4x4.png                # Eyeballs, bones, prongs, shards, leaves, flames
├── scripts/
│   └── generate-templates.ts           # Writes labeled #FF00FF templates
├── src/
│   ├── audio/
│   │   ├── soundEngine.ts              # Gunfire (9 profiles), squelch/pop, dash whoosh, bomb, boss alarm
│   │   ├── metal.ts                    # The stage run's metal loop (gallop riff, chugs, double kick, solo)
│   │   └── soundtrack.ts               # Stage themes, boss rush, Yvolanda finale, rescue fanfare
│   ├── engine/
│   │   ├── constants.ts                # Pool sizes, world height, dash i-frames, goo multipliers
│   │   ├── types.ts                    # Strict TS types & discriminated unions
│   │   ├── prng.ts                     # Seeded mulberry32
│   │   ├── weapons.ts                  # 9 character profiles & weapon stats
│   │   ├── enemies.ts                  # 16 regular mutants (7 core + 9 stage-exclusive)
│   │   ├── bosses.ts                   # 8 stage mini-bosses + Yvolanda 3-phase spec
│   │   ├── stages.ts                   # 9-stage campaign (palettes, three-leg timelines, unlocks)
│   │   ├── pools.ts                    # Generic fixed-size object pool
│   │   ├── gooSystem.ts                # Particle/gib physics + offscreen splat canvas stamping
│   │   └── gameEngine.ts               # Pure simulation tick, auto-aim, dash, waves, collisions
│   ├── renderer/
│   │   ├── chroma.ts                   # #FF00FF chroma-key helper
│   │   ├── spriteBank.ts               # Asset manifest & fallback flags
│   │   ├── proceduralFallback.ts       # Expressive vector/silhouette mocks for players & mutants
│   │   ├── backgroundRenderer.ts       # Multi-layer parallax backgrounds for all 9 biomes
│   │   └── gameCanvas.ts               # Main 480x270 renderer, splat buffer, shake, vignette
│   ├── state/
│   │   └── useSaveStore.ts             # LocalStorage persistence
│   ├── ui/
│   │   ├── TitleScreen.tsx             # Play, Stage Select, Goo Toggle, Settings
│   │   ├── CharacterSelect.tsx         # 9-slot grid (locked silhouettes + weapon stat bars)
│   │   ├── StageSelect.tsx             # 9-stage progressive map with rescue badges
│   │   ├── HudOverlay.tsx              # HP pips, Bombs, Score, Combo, Boss bar, "VAI →" arrow
│   │   ├── TouchControls.tsx           # Auto-shown on touch devices (←, →, DASH, BOMB)
│   │   ├── RescueCutscene.tsx          # Short comic banner when smashing a friend's cocoon
│   │   ├── PauseMenu.tsx               # Resume, Goo Toggle, Restart, Quit
│   │   └── SpriteInspector.tsx         # Preview & verify replaceable PNG sheets
│   ├── App.tsx
│   └── main.tsx
├── index.html
└── metralhadores_spec.md
```

---

## 4. Controls, Auto-Aim & Combat Rules

### Unified 4-Input Control Scheme

| Action                | Xbox Controller     | Keyboard               | Phone (Touch)                                            |
| :-------------------- | :------------------ | :--------------------- | :------------------------------------------------------- |
| **Move Left / Right** | Left Stick or D-Pad | `A` / `D` or `←` / `→` | Two large `←` `→` buttons (bottom-left)                  |
| **Dodge Dash**        | `A` or `B`          | `Space` or `Shift`     | Large `DASH` button (bottom-right) + optional double-tap |
| **Emergency Bomb**    | `X` or `RB`         | `E` or `K`             | Smaller `BOMB` button above `DASH`                       |
| **Pause**             | `Start`             | `Escape` or `P`        | Top-right pause icon                                     |
| **Shoot**             | **Automatic**       | **Automatic**          | **Automatic**                                            |

### Dodge Dash (Replaces Jumping)

- **Duration:** `0.22s` burst of high speed in facing direction (or held movement direction).
- **Invincibility Frames (i-frames):** `0.26s` — lets players dash **cleanly through** rolling enemies, lunges, horizontal projectiles, and shielded fronts.
- **Cooldown:** `0.85s` base (`0.60s` for **Maris**). Show a crisp tiny refill arc/pip under the player's feet.

### Auto-Fire & Smart Auto-Aim

- **Only fire when a valid target is on screen AND inside weapon range.** Never waste slow rockets at empty air.
- **Target priority:** Nearest visible enemy (or supply crate if no enemy is closer) in the direction the player is facing; if none ahead, lock the nearest enemy behind and flip facing.
- **3 Visual Aim Angles:** Snap the character's gun barrel to **Straight (`0°`)**, **Diagonal-Up (`35°`)**, or **Straight-Up (`80°`)** for clean sprite readability while firing actual projectile vectors directly toward the target's hitbox center.

### Pickups (Dropped by Supply Crates)

- **Guaraná / Pastel:** Restores `+2 HP` (or `+500` score if full).
- **Overcharge (brigadeiro rampage):** `5s` invincible, twice the shots per second, enlarged glowing shots (keeps your signature gun!), a golden glow on the friend and its own frantic music.
- **Emergency Bomb:** `+1 Bomb` (max 3). Clears all enemy bullets, deals massive screen-wide damage, and triggers an instant mega goo explosion.

---

## 5. The 9 Characters & Signature Guns

|  \#   | Character      | Unlock  | Gun Archetype        | Theme / Visual                                |         Dmg          |      Fire Rate       |         Range         |       Walk / Dash        | Arcade Quirk                                                                       |
| :---: | :------------- | :------ | :------------------- | :-------------------------------------------- | :------------------: | :------------------: | :-------------------: | :----------------------: | :--------------------------------------------------------------------------------- |
| **1** | **Flaviane**   | Starter | **Assault Rifle**    | Thermos/mug carbine firing hot bean tracers   |         Med          |    Fast (`6.5/s`)    |    Long (`340px`)     |           Std            | Reliable all-rounder; zero spread, crisp knockback.                                |
| **2** | **Maris**      | Stage 1 | **Dual SMGs**        | Lightweight twin machine pistols              |         Low          |  Very Fast (`11/s`)  |     Med (`220px`)     | **+20% spd, 0.60s dash** | Best mobility; melts swarms while weaving.                                         |
| **3** | **Didigo**     | Stage 2 | **Tri-Shotgun**      | Pump shotgun with 3-prong _benjamin_ muzzle   |     High _(3×)_      |  Slow–Med (`2.0/s`)  |  Short–Med (`185px`)  |           Std            | Tight 3-pellet cone; deletes close-range hordes.                                   |
| **4** | **Bia**        | Stage 3 | **Grenade Launcher** | Heavy mortar firing bouncing soccer rounds    |   High _(splash)_    |    Slow (`1.4/s`)    |  Med (`270px`, arc)   |           Std            | Shells bounce once along the floor before exploding (`52px` radius).               |
| **5** | **Mariana**    | Stage 4 | **Harpoon Sniper**   | Dark bolt-action rifle firing steel spikes    |      Very High       |    Slow (`1.2/s`)    | Full Screen (`480px`) |           Std            | **Ignores front shields & armor**; strong knockback.                               |
| **6** | **Marcelo**    | Stage 5 | **Bazooka**          | Military launcher firing chunky D20 rockets   | Very High _(splash)_ | Very Slow (`0.9/s`)  |  Very Long (`420px`)  |        `-8% spd`         | Huge blast (`76px`); every **6th shot is a "Nat 20"** (2× dmg + breaks all armor). |
| **7** | **Drica**      | Stage 6 | **Flamethrower**     | Classic pyro pack belching orange-purple fire |  Very High _(DOT)_   |   Stream (`14/s`)    |    Short (`145px`)    |        `+5% spd`         | Ignites enemies (`2s` burn); flames pierce through entire close packs.             |
| **8** | **AStephanie** | Stage 7 | **Burst Rifle**      | Tactical carbine firing razor card flechettes |    Med _(3-rnd)_     | Fast burst (`2.8/s`) |    Long (`360px`)     |           Std            | Pinpoint 3-round bursts; extra accuracy against fast fliers.                       |
| **9** | **Kavis**      | Stage 8 | **Piercing Rifle**   | Amp-barreled rifle blasting tight sonic beams |       Med–High       |    Med (`3.2/s`)     | Full Screen (`480px`) |           Std            | **Pierces infinitely** through lined-up ground hordes.                             |

---

## 6. The 16 Regular Mutant Hybrids (Unique Object + Animal)

> Grown to 33 mutants (and reclassified on four axes) by `expansion_spec.md` §2–3.

> **Design Rule:** Every mutant is a **living, organic hybrid** (no robots), with a bright **0.5s telegraph flash** before any lunge, roll, or sweeping projectile so players can reliably dash through it.

### A. Core Pool (7 Mutants — Appear Across Multiple Stages)

| ID             | Name                 | Hybrid _(Object + Animal)_          | Role / Behavior                                                                                                                                 | HP / Defense                             | Goo Color & Gibs                      |
| :------------- | :------------------- | :---------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------- | :------------------------------------ |
| `piacava`      | **Tamanduá-Piaçava** | _Vassoura de piaçava_ + Anteater    | **Popcorn Grunt.** Marches in; short dust-puff swipe when close.                                                                                | Low (1–2 hits)                           | Lime green + broom bristles, eyeballs |
| `benjasapo`    | **Benja-Sapo**       | _Benjamin_ (T-plug) + _Sapo-cururu_ | **Hopping Zapper.** Hops in; plants prongs, fires slow 3-way spark.                                                                             | Low                                      | Electric cyan + brass prongs, sparks  |
| `chineloquero` | **Chinelo-Quero**    | _Chinelo_ + _Quero-quero_           | **Dive-Bomb Flier.** Flies high, swoops diagonally at player.                                                                                   | Very Low (1 hit)                         | Yellow-green + rubber soles, feathers |
| `tucachuveiro` | **Tucachuveiro**     | _Chuveiro elétrico_ + Toucan        | **Perch Sniper.** Sits on background lampposts/beams; lobs spark arcs.                                                                          | Med                                      | Sky blue + wires, plastic shards      |
| `tatubotijao`  | **Tatu-Botijão**     | _Botijão de gás_ + _Tatu-bola_      | **Rolling Bomb.** Curls when hit and rolls fast across lane. **Explodes on death, damaging nearby enemies!**                                    | High + Curl Armor (50% dmg while rolled) | Fiery orange + dented shell bits      |
| `jabutifiltro` | **Jabutifiltro**     | _Filtro de barro_ + _Jabuti_        | **Shielded Turret.** Blocks front shots inside clay shell; sprays a water jet that stretches out of its mouth over ~0.45 s. **Dash behind it!** | Very High + Front Shield                 | Soapy pink/white + terracotta shards  |
| `capiqueijo`   | **Capiqueijo**       | _Pão de queijo_ + Capybara          | **Unbothered Splitter.** Strolls forward; pops into 2 tiny 1-HP bouncy cheese-puffs on death.                                                   | High, zero knockback                     | Melted orange cheese + dough puffs    |

### B. Stage-Exclusive Pool (9 Mutants — 1 Per Stage)

| Stage | Name               | Hybrid _(Object + Animal)_               | Role / Behavior                                                                                                                                                                                                                                  | HP / Defense                      | Goo Color & Gibs                        |
| :---: | :----------------- | :--------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- | :-------------------------------------- |
| **1** | **Motomelo**       | _Moto_ (motorbike) + _Cachorro caramelo_ | **Fast Lunge Rusher.** Revs low and pops a wheelie across the screen (dash through).                                                                                                                                                             | Med (no knockback mid-lunge)      | Amber/caramel + red bike, flying wheels |
| **2** | **Ventilobo**      | _Ventilador de coluna_ + _Lobo-guará_    | **Gust Pusher.** Pauses and blasts a visible wind wave pushing the player backward.                                                                                                                                                              | Med                               | Pale teal + spinning fan blades, fur    |
| **3** | **Pneu-Anta**      | _Pneu velho_ + _Anta_                    | **Rebound Charger.** Charges straight across and bounces once off the screen edge.                                                                                                                                                               | High                              | Dark tar-purple + rubber treads         |
| **4** | **Desentupiranha** | _Desentupidor_ + _Piranha_               | **Sludge Ambush.** Pops up from bubbling foreground puddles with a fast bite.                                                                                                                                                                    | Low–Med                           | Toxic neon green + suction cups, teeth  |
| **5** | **Cervejego**      | Brown _garrafa de cerveja_ + _Morcego_   | **Ceiling Dripper.** Swoops across top, dropping foamy pools of beer/goo.                                                                                                                                                                        | Low–Med                           | Amber beer brown + shattered glass      |
| **6** | **Samambacuri**    | Potted _samambaia_ + _Sucuri_            | **Hanging Whip.** Rustles above, drops to floor, and whips sideways.                                                                                                                                                                             | Med–High (50% armor in pot)       | Deep emerald + spinning fern leaves     |
| **7** | **Fogão-Onça**     | _Fogão velho_ + _Onça-pintada_           | **Burner Leaper.** Leaps in and leaves a brief burning ring on the floor (`2.5s`).                                                                                                                                                               | High                              | Bright magenta-orange + stove grates    |
| **8** | **Jacaré-Caixa**   | Blue _caixa d'água_ + _Jacaré_           | **Siege Elite.** Fires a sweeping low flood wave across the lane (must dash through) that hits twice as hard as its bite (1½ hearts). Its tank drains as it's shot: it shrinks to half size (hitbox and sprite) by 0 HP (`TANKGATOR_MIN_SCALE`). | Massive (2× dmg when mouth opens) | Electric cyan + blue plastic chunks     |
| **9** | **Antena-Gavião**  | _Antena parabólica_ + _Gavião-real_      | **Laser Diver.** Locks a red telegraph line on player, then dives fast diagonally.                                                                                                                                                               | Med                               | Violet-pink + bent metal dish, feathers |

---

## 7. The 9-Stage Campaign, Rescues & Bosses

> Superseded by the 12-stage campaign in `expansion_spec.md` §5 (the Megamix stages slot in as Stages 4, 8 and 11; the tower is Stage 12). The boss stages below keep their order, story and mini-bosses.

### The 90–120 Second Stage Blueprint (Stages 1–8)

Every stage uses the same tight **5-beat pacing** (zero dead air):

1. **`0:00–0:25` Opening Push:** Walk right through warm-up popcorn waves; introduce the stage's exclusive mutant.
2. **`0:25–0:45` Ambush Lock #1:** Camera locks. Thick horde from **both sides**. Drops 1 supply crate, then flashes **`VAI →`**.
3. **`0:45–1:05` Escalation Sprint:** Push right into mixed squads (elites + fliers + rolling _Tatu-Botijões_).
4. **`1:05–1:25` Climax Horde Lock #2:** Biggest, messiest swarm right outside the boss gate + 1 final supply crate.
5. **`1:25–1:55` Stage Mini-Boss + Rescue:** Snappy 25–30s boss fight. Defeat it, smash the goo-cocoon, and watch the rescued friend celebrate!

### Stage Order, Story & Mini-Bosses

|  \#   | Stage                                      | Palette                        | Story Beat                                                           | Mini-Boss _(25–30s)_                                                                                                                                                            | Rescues         |
| :---: | :----------------------------------------- | :----------------------------- | :------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------- |
| **1** | **The Street** _(A Rua)_                   | Warm daylight, terracotta      | Outbreak erupts; push toward the wrecked store.                      | **Boiteco** — Nelore bull with a tiled bar-counter torso and draft-tap horns; stampedes across the lane and shakes loose _Micadeiras_.                                          | **Maris**       |
| **2** | **Department Store** _(O Lojão)_           | Bright fluorescent, red/blue   | Household goods mutate off the shelves; push to back exit.           | **Mega-Carrinhão** — Mutant shopping-cart boar charging lane-to-lane, tossing exploding pressure cookers.                                                                       | **Didigo**      |
| **3** | **Parking Structure** _(O Estacionamento)_ | Cold concrete, amber lights    | Blast past wrecked cars until a mutant cracks open a storm drain.    | **Kombi-Gambá** — Rusty Kombi van-opossum launching bouncing hubcaps and dropping lingering stink clouds (they only hurt after you stand in one for over 0.5 s; `STINK_GRACE`). | **Bia**         |
| **4** | **Sewage** _(O Esgoto)_                    | Neon-green sludge, rusty brick | Drop underground and follow the river of mutant goo upstream.        | **Barata-Bueiro** — Manhole-cover cockroach; hovers to fire sludge arcs, charges low, lifts its lid to spill out _Desentupiranhas_.                                             | **Mariana**     |
| **5** | **Cave** _(A Caverna)_                     | Deep indigo, glowing cyan      | Enter the subterranean cavern where the goo pooled into a nest.      | **Lampião-Aranha** — Gas-lantern tarantula; slams down to drop stalactites, lunges sideways, bursts sparks when damaged.                                                        | **Marcelo**     |
| **6** | **The Wood** _(A Mata)_                    | Dark emerald, misty twilight   | Burst into the _mata_, following pulsing power cables through trees. | **Picaserra** — Chainsaw woodpecker; dives sideways and carves rolling shockwaves of splinters and sawdust.                                                                     | **Drica**       |
| **7** | **The Junkyard** _(O Ferro-Velho)_         | Fiery sunset rust, scrap       | Reach Yvolanda's harvesting ground of crushed cars and _botijões_.   | **Urubu-Churrasqueira** — Drum-grill king vulture (flier); swoops low leaving burning coal rings and lobs sizzling embers.                                                      | **AStephanie**  |
| **8** | **The Goo Factory** _(A Fábrica)_          | Pitch steel, magenta vats      | Breach the plant mixing objects & animals; ride freight elevator up. | **Siridificador** — Giant mutated industrial blender + _siri_ (crab) creating brief suction pulls + goo bursts.                                                                 | **Kavis**       |
| **9** | **Yvolanda's Tower** _(A Torre)_           | Midnight storm, lightning      | Sprint across the rooftop citadel into the final showdown.           | **YVOLANDA** _(3-phase finale, \~60–75s)_                                                                                                                                       | **City Saved!** |

### Final Boss: Yvolanda (Stage 9 — 3 Phases)

- **Phase 1 — The Showdown (100%–65% HP):** Paces the right side, firing glowing horizontal _TD Fight_-style energy waves (dash through) and tossing goo-capsules that hatch into 1-HP popcorn grunts.
- **Phase 2 — Overdrive / Horde Call (65%–30% HP):** Performs fast telegraphed cross-screen dashes, drops vertical lightning/goo pillars (stand in safe gaps), and opens grates rolling _Tatu-Botijões_ from both sides—detonate them near her for bonus damage!
- **Phase 3 — Meltdown (30%–0% HP):** Vats shatter, Yvolanda glows, and attacks accelerate into rapid alternating dash checks. At `0 HP`, trigger a slow-motion **mega cartoon goo explosion** that launches her comically into the night sky.

---

## 8. Exaggerated Goo & Game Juice Spec

| Effect                       | Standard Mode           | Exaggerated Goo Mode                                     |
| :--------------------------- | :---------------------- | :------------------------------------------------------- |
| **Splatter drops per kill**  | `4–6`                   | `16–24` (arcing fountain sprays)                         |
| **Bouncing gibs per kill**   | `2–3`                   | `8–14` (eyeballs, bones, object shards)                  |
| **Floor splats**             | Fade out after `2s`     | **Permanent** (stamped to offscreen splat canvas)        |
| **Screen-edge goo vignette** | Off                     | Brief translucent splash on 5+ multi-kill                |
| **Hit-stop (impact freeze)** | `1 frame` on elite kill | `2 frames` on elite kill, `4 frames` on boss/chain blast |
| **Screen shake**             | Subtle                  | Punchy directional shake (clamped so it stays readable)  |

---

## 9. Replaceable Sprite Pipeline (`#FF00FF`)

- **Chroma-key:** Solid `#FF00FF` background stripped automatically by `chroma.ts` (Euclidean RGB distance `< 35` when corner `(0, 0)` is magenta).
- **Minimal frames needed:** Only **4 frames** per player (`idle`, `run1`, `run2`, `dash`) and **2–3 frames** per enemy (`move1`, `move2`, `attack`). The renderer adds procedural squash-and-stretch, lunge recoil, and white hit-flash.
- **Procedural Fallbacks:** If any PNG is missing, `proceduralFallback.ts` draws a bold, color-coded silhouette with eyes, weapon silhouette, and readable telegraph outline so the full 9-stage game is 100% playable on Day 1.

---

## 10. Core TypeScript Data Models

```ts
// games/metralhadores/src/engine/types.ts

export type CharacterId =
  'flaviane' | 'maris' | 'didigo' | 'bia' | 'mariana' | 'marcelo' | 'drica' | 'astephanie' | 'kavis';

export type ScreenPhase =
  | 'title'
  | 'character_select'
  | 'stage_select'
  | 'playing'
  | 'paused'
  | 'rescue'
  | 'stage_clear'
  | 'game_over'
  | 'victory'
  | 'sprite_inspector';

export type WeaponSpec = {
  id: CharacterId;
  name: string;
  gunName: string;
  damage: number;
  fireRate: number; // shots/sec
  range: number; // px (max 480)
  projectileSpeed: number;
  pellets: number; // 3 for Didigo
  spreadDeg: number;
  burstCount?: number; // 3 for AStephanie
  splashRadius?: number; // Bia, Marcelo
  bounces?: number; // Bia
  piercing?: boolean; // Kavis, Drica
  armorPiercing?: boolean; // Mariana
  burnDps?: number; // Drica
  critEveryN?: number; // Marcelo (6 = Nat 20)
  moveSpeedMult: number;
  dashCooldown: number;
  color: string;
};

export type EnemySpec = {
  id: string;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  width: number;
  height: number;
  isFlier?: boolean;
  isBoss?: boolean;
  behavior:
    | 'grunt'
    | 'hopper'
    | 'diver'
    | 'perch'
    | 'roller_bomb'
    | 'shield_turret'
    | 'splitter'
    | 'rusher'
    | 'pusher'
    | 'rebound'
    | 'puddle'
    | 'dripper'
    | 'hanger'
    | 'burner'
    | 'flood'
    | 'laser_diver'
    | 'mini_boss'
    | 'yvolanda';
  gooColor: string;
  gibKinds: string[];
  score: number;
};

export type Particle = {
  active: boolean;
  kind: 'goo' | 'gib' | 'spark' | 'smoke' | 'flame';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
  bouncesLeft: number;
  stampOnRest: boolean;
};

export type HudSnapshot = {
  hp: number;
  maxHp: number;
  bombs: number;
  score: number;
  combo: number;
  stageIndex: number; // 0..8
  stageName: string;
  elapsedSec: number;
  locked: boolean;
  showGoArrow: boolean;
  overchargeSec: number;
  dashReadyRatio: number; // 0..1
  bossName: string | null;
  bossHpRatio: number; // 0..1
};

export type SaveData = {
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  highestUnlockedStage: number; // 0..8
  clearedStages: number[];
  bestScores: Record<number, number>;
  exaggeratedGoo: boolean;
  muted: boolean;
  endlessUnlocked: boolean;
};
```

---

## 11. Critical Edge Cases to Enforce

1. **No phantom firing:** Auto-fire MUST remain silent when zero enemies or crates are both inside the camera viewport AND within `weapon.range`.
2. **Dash fairness:** Grant `0.26s` of i-frames even though dash movement lasts `0.22s`, so dashing through a wide boss or _Tatu-Botijão_ never clips the player on the final frame.
3. **Ambush lock bounds:** Clamp both the player and all active enemies strictly inside `[cameraX + 12, cameraX + 468]` during ambush locks and boss fights so no enemy gets stuck off-screen soft-locking the wave.
4. **Chain-explosion recursion cap:** When a _Tatu-Botijão_ explodes and kills another _Tatu-Botijão_, stagger the second explosion by `0.06s` (and cap hit-stop) so it feels awesome and never freezes the loop.
5. **Rescue unlock idempotency:** Replaying an already-cleared stage should still show a quick celebration, award score, and never duplicate a character ID in `unlockedCharacters`.
6. **Touch vs. Desktop:** Only render `TouchControls.tsx` on coarse-pointer / touch devices (`window.matchMedia('(pointer: coarse)')` or first `touchstart`).

---

## 12. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Headless Engine, Pools, 9 Weapons & 16 Mutants

> Read `games/metralhadores/metralhadores_spec.md` (Sections 3, 4, 5, 6, 10, and 11). Create the headless simulation under `games/metralhadores/src/engine/` (`constants.ts`, `types.ts`, `prng.ts`, `pools.ts`, `weapons.ts`, `enemies.ts`, `bosses.ts`, `stages.ts`, `gooSystem.ts`, `gameEngine.ts`) with strict TypeScript and zero React imports. Implement fixed-size object pools (`80` enemies, `150` bullets, `400` particles/gibs). Populate all **9 characters/weapons**, all **16 regular mutants** (7 core + 9 stage-exclusive), the **8 stage mini-bosses**, and **Yvolanda**'s 3-phase boss fight. Implement flat-ground movement (no jumping), **Dodge Dash** with `0.26s` i-frames, **Auto-Fire + Smart Auto-Aim** (only firing at visible targets in range), **Emergency Bombs**, staggered _Tatu-Botijão_ chain explosions, and the 9-stage 5-beat campaign timeline (`90–120s` per stage). Write Vitest tests covering pool recycling, auto-aim range gating, dash i-frames, Nat-20 crits, armor piercing, and stage unlock progression.

#### Phase 2 — 60 FPS Canvas Renderer, Exaggerated Goo & Sprite Pipeline

> Read `games/metralhadores/metralhadores_spec.md` (Sections 3, 8, and 9). Build `src/renderer/` (`chroma.ts`, `spriteBank.ts`, `proceduralFallback.ts`, `backgroundRenderer.ts`, `gameCanvas.ts`), `scripts/generate-templates.ts`, and `src/ui/SpriteInspector.tsx`. Implement the `480x270` Canvas renderer with the **persistent offscreen splat canvas** (stamping resting goo drops and gibs permanently when `exaggeratedGoo` is enabled, and fading them in Standard mode), directional screen shake, hit-stop, white hit-flash, screen-edge goo splash on 5+ multi-kills, and mobile auto-trim if rolling FPS drops below `45`. Add distinct multi-layer parallax backgrounds for all **9 stages** (Street, Department Store, Parking Structure, Sewage, Cave, The Wood, Junkyard, Goo Factory, Yvolanda's Tower) and expressive procedural fallbacks for any missing PNG sprite.

#### Phase 3 — UI, Progressive Rescue Flow & Unified Controls

> Read `games/metralhadores/metralhadores_spec.md` (Sections 2, 4, and 7). Build `src/state/useSaveStore.ts` (persisting unlocked characters starting with Flaviane, stage progress, `exaggeratedGoo` toggle, best scores, mute) and all UI components under `src/ui/`: `TitleScreen.tsx`, `CharacterSelect.tsx` (9-slot grid with stat bars), `StageSelect.tsx` (9-stage map), `HudOverlay.tsx` (synced only on `HudSnapshot` changes, with flashing `VAI →` arrow and boss bar), `TouchControls.tsx` (auto-shown on touch devices with `←`, `→`, `DASH`, `BOMB` + optional double-tap dash), `RescueCutscene.tsx`, and `PauseMenu.tsx` (including live `Exaggerated Goo` toggle). Wire **Xbox controller** (`shared/gamepad.ts` & `shared/useGamepadMenu.ts`), **keyboard**, and **touchscreen** inputs seamlessly.

#### Phase 4 — Audio, Polish & `td-fliperama` Hub Wiring

> Add `src/audio/soundEngine.ts` (Web Audio SFX: 9 distinct gun profiles, wet cartoon squelch/pop, dash whoosh, bomb blast, overcharge pickup, boss alarm, rescue fanfare; `M` mute toggle) and `src/audio/soundtrack.ts` using `shared/music/` (street/store/underground/factory/boss/Yvolanda finale loops). Add an "Unlock All Characters & Stages (Party Mode)" toggle in settings, portrait/landscape phone layout polish, and register **Metralhadores** in `src/games.ts`, `vite.config.ts`, and `README.md`. Do not commit yet; verify lint, typecheck, tests, and production build all pass.
