# Rolimã Express — 21-Ride Expansion Specification

> **As built (source of truth where it differs from the spec below):**
>
> - **Hidden for now:** registered in `src/games.ts` with `hidden: true` (no minor-version bump until it reaches the hub). Hub progress reports rides cleared / **21** (`src/progress.ts` → `PROGRESS_RIDE_IDS`, kept equal to `LEVEL_IDS` by a test).
> - **4:3 stage:** gameplay runs at a **480×360** logical resolution (not 960×540). Every distance, speed and gravity constant — including this expansion's px values (`CAMERA_LEAD_X = 150`, enemy wake-up margin `+20 px`, magnet `+70 px`, toss/tumble/hop velocities, cannon powers, updraft lift) — is scaled ×0.5 so arcs feel the same relative to the screen: `GRAVITY = 790`, `JUMP_VELOCITY = -310`, `BOUNCE_VELOCITY = -280`, `MAX_FALL_SPEED = 460`, Glamour magnet `+17 px`. Times (coyote, buffers, power durations, flames, chase, beat clock) are unchanged. See `src/engine/constants.ts`.
> - **Flow, controls, Demo, roster, art:** as in the 12-ride build (plus the Tutorial gate below): "Who are you?" → Title → Park Map → Pair select (for that ride; the solo Tutorial skips it) → ride → Results; Endless goes Title → Pair select → run; keys ←/→ lean, Space/W/↑ jump (hold = higher / high bounce / updraft glide; a press fires a rotating cannon), S/↓ drop, Shift/C/E swap, Esc/P pause, M mute (pad and touch equivalents); debug **Unlock All (Test)** on the Park Map; Demo runs never save; the Demo autopilot (`src/engine/autopilot.ts`, visible information only) clears all 21 rides; `cheatWin(state)` is the SKIP auto-win (false in Endless). Riders are procedural (optional sprite sheets in `assets/riders/`).
> - **21-ride expansion — engine pass:** `src/engine/` implements §2–§6: 7 parks (`jungle`/`canyon`/`volcano` added with `ruins`/`mesa`/`lava` motifs and `bamboo`/`iron` track styles), one `gimmick` + `powerUps` per `LevelSpec`, 21 rides in spec order (ids: `timber_drop`, `twin_rails`, `gate_crasher`, `canopy_bounce`, `blast_off_vines`, `jungle_derby`, `blackout_express`, `clocktower_swing`, `ghost_train`, `crumble_bridge`, `dynamite_run`, `rush_hour`, `glacier_glide`, `avalanche_drop`, `frostbite_derby`, `sky_hangar`, `eruption_line`, `piston_works`, `flaviane_express`, `disco_flip`, `boss_bombardment`). Each ride stocks 75 coins (the coin stamp and mid-run bonus are at 50), exactly one T-A-R-D-E set, 1 golden mug and 2 Buddy Barrels.
> - **21-ride expansion — presentation pass:** `src/renderer/backdrops.ts` draws cached jungle (canopy, sunbeams, temple ruins, vines), canyon (mesas, dusty sky, cacti, windmill/water tower) and Magma Foundry (lava falls, crucibles, smoke, molten floor) layers; bamboo/iron trestles, crumble planks (shake before dropping), beat rails (solid pink/cyan, dotted ghosts that brighten on beat 4), twin/secret/switch lanes and pistons live in `gameRenderer.ts`. `src/renderer/setPieces.ts` holds walls, cannons (with aim preview), pendulum arcs, updrafts, switches, Kafla's blimp, reticles, crates, snowball, the new pickups and the power auras (glitter sparkle, magnet field, nitro flames, slow-mo tint, balloon). `src/renderer/enemies.ts` draws placeholder critters (round stompable tops, colour per kind, spiky clearly spiked, tumble-off flip on defeat) and swaps in drop-in sprites from `assets/enemies/<kind>.png` (see its README; preloaded in `main.tsx`). Beat flash and flare respect pause and reduced motion. Every new event has an SFX (stomp pitch rises per combo step); jungle/canyon/foundry have original themes. HUD shows the power timer, a 4-dot beat indicator and the stomp combo; the Park Map is 7 rows × 3 with a park-exclusive badge and X/84 stamps; How to Play lists critters and power barrels.
> - **Tutorial, countdown and unlocks:** every ride opens with a long chain lift that starts off-screen (`liftStartX`); the camera holds the crest (`crestX`) at the usual car position while the car climbs into view, then follows smoothly (soft-plus blend, no jump). A big centred **3 · 2 · 1 · GO!** (`countdown` events, beeps; GO lands with `liftDone`) plays except on the short lift after a no-checkpoint respawn. First run: "Who are you?" → Title whose primary **Tutorial** button starts it solo, straight into the ride; Rides and Endless stay disabled ("Finish the Tutorial first") until it's done, then Rides is primary again. The Tutorial (`levelId 'tutorial'`, boardwalk, solo, replayable, no stamps) is the top card of the Park Map; Ride 1 says "Clear the Tutorial first". It shows scheme-aware prompts on `callout` events (coins, jump — placed before the first gap —, letters, lean, golden mug). Clearing it adds a seeded partner: Results → Continue → a one-time welcome ("X joins the crew!", both riders' roles and perks, only the driver's perk is active, the scheme's Swap key). The other friends hide in mystery boxes (one per assigned ride, on a pad after the checkpoint): breaking one pops their face with "!" and a callout, clearing that ride unlocks them. Pair Select shows locked friends as dark "?" silhouettes with "Found in Ride N" (solo before the Tutorial; Swap/Random use available riders only). The secret rider appears nowhere until the golden-mug stamp is on all 21 rides, then Results announces "A secret rider joins the crew!". Save v2 adds `tutorialDone`, `partnerId`, `unlocked`, `unlockSeed`. **Reset progress** erases everything (stats included) but the roster, Pure Skins, the Golden Car preference and sound, including who you are, so it lands on "Who are you?".
> - **Stats screen:** a **Stats** button on the Title opens per-friend lifetime numbers (`src/ui/Stats.tsx`, tallied in `src/engine/stats.ts` from every engine event). Each action is credited to the friend **driving** (front seat) at that moment, so swaps move the credit mid-ride; a bail-out goes to the friend who bailed. Both seats count **seat meters** (front: driving, back: co-piloting; car Δx at 16 px/m, only in the `ride` phase). Tabs: **Collecting** (coins, letters, golden mugs, power barrels, mystery boxes), **Action** (jumps, critter / crate / rival stomps, best stomp chain, barrels smashed), **Mishaps** (pit falls, crashes, caught, hits taken, bail-outs), **Progress** (rides played — both riders of the starting pair —, rides cleared and Derby wins for the driver at the finish, Endless best), **Seat meters** (driving, co-piloting). A sortable table has one row per open friend (Kafla only once unlocked) plus a Totals row (bests show the crew's best) and an "N friends still to find" note. Rides, the Tutorial and Endless count; the Demo doesn't. A run's numbers are saved once per session: at the results, or on Quit / Restart / Retry / Next mid-run (closing the tab mid-ride loses that run's numbers). Coins re-collected after a checkpoint respawn count again. Save **v3** adds `stats` (old saves start at zero); **Reset progress** clears it.
> - **Canopy Bounce R stretch eased:** its `stomp_chain` (letter R, around 190–225 m) is now intensity 0 like the first chain. A Spring Cruiser walks forward and hops the gap, so you usually stomp it late; its fixed ~9 m bounce then landed at the next gap's lip, or in the pit. A probe of every spring-bounce timing showed a ~5-frame jump window, with 4 of 11 stomps forced into the pit; now it's ~28 frames with none. Critters still move. Its second critter platform is `bridged` (a `stomp_chain` option: the trailing gap becomes solid ground, keeping the coin arc), so there's no gap at 186.6–190.8 m; the R still floats at 190.5 m.
> - **Smart spring:** a Spring Cruiser stomp never strands the car (`safeSpringVy` in `simulation.ts`). The engine predicts the bounce the player chose (high/low) along its arc, at constant air speed, catching on ground or upper rails. If it would come down in a pit, onto a critter, or with less than `SPRING_RUNWAY_SEC` (0.35 s) before the next gap, it tries the nearest launch strength in `SPRING_SAFE_SCALES` (×0.3–1.3, closest first). A critter walking into that run-up also needs room to be hopped. When no strength qualifies, it picks the one leaving the most room. A reachability search (Jump + lean) over every Canopy Bounce spring found every post-stomp landing survivable, for Alessia+Kavis and Bia+Kavis.
> - **Stomp Chain run-out:** at intensity 2 (with the closing spiky) the chunk ends with 240 px of flat (was 140), so the walking spiky can be hopped before the next chunk's first gap.
> - **`powersAt`:** a `LevelSpec` can drop extra power barrels on the floor at given meters (nudged forward off gaps). Canopy Bounce adds a Balloon at 275 m.
> - **Drifters hover lower:** `DRIFTER_HOVER` = 45 px from the ground to their center (was 56). The car can still ride under them, even at the bottom of the bob.
> - **Next ride after an unlock:** if the ride just brought someone into the crew (a mystery-box friend, or Kafla), **Next ride** opens Pair select for the next ride, titled "<Ride>: pick your pair", with a "X joins the crew!" card and the current pair kept (one tap on **Ride!** to keep it). Otherwise Next starts the next ride straight away. The Tutorial's first partner doesn't trigger it.
> - **Victory jingle:** crossing a ride's finish line fades the soundtrack out and plays a short original victory jingle (~3.3 s: square melody, triangle bass, chord stabs; `SoundEngine.victorySong`); a finish without a clear plays the old falling sting instead. The music stays off on the Results card and comes back with the next ride or menu. Endless keeps its game-over fanfare.
> - **Pause shows where you are:** under "Paused" (`PauseWhere`): "Ride N · <ride>" with the park below, "Tutorial", or "Endless Coaster" with the park you're riding through. Localized ("Brinquedo N · …").
> - **Cannon golden mug reachable:** a `cannon_vault` carrying the golden mug (Ride 5, Blast-Off Vines) gets 120 px more landing flat before its secret rail. Before, only short throws (fired early in the sweep, landing at 201–206 m) could reach the mug at ~226 m, with 130 of 113,832 probed jump timings; now every throw can (1,835).
> - **Catch ramp after the mug:** `cannon_vault` option `catchRamp` adds a one-way ramp rail across the chasm, from 56 px below the track just past the lip up to the far side's track height. Ride 5's D chunk (right after the golden mug) uses it: every mug grab used to come down in that chasm (242.9–257.6 m) and fall; now all of them, in every probed timing, ride the ramp up (or roll into the cannon). Cannon shots fly over it.
> - **Rider benchmark:** `yarn bench:rolima-express` plays every campaign ride with every rider (in both seats) using the Demo autopilot at three tiers (Pro, Skilled = presses 0–5 frames late, Casual = 0–10) and writes the best driver per ride to `docs/benchmark.md` (`--report` rebuilds it from the git-ignored `docs/benchmark-results.json`). Every rider competes, Kafla included; a "Without Kafla" column names the best pick before she unlocks. First run: Kafla (Wild) wins or shares the most rides (7.4 of 21) but averages only 4th because she falls a lot on Crumble Bridge with late timing; among regular friends Glamour drivers win most rides (the magnet earns the 100-coin stamp) and Flaviane is best overall.
> - **Disco Flip music:** Ride 20 plays its own song (`disco` in `audio/soundtrack.ts`) at the beat-flip tempo (120 BPM, one bar per rail colour): four-on-the-floor drums, a chord stab and crash on every downbeat (the swap) and a rising riser on beat 4 (the flash). `SoundEngine.tick` locks it to `beatClock(state)` via the shared `MusicPlayer.sync`, so it counts in through the lift and respawn, re-syncs after a pause, and slows with Slow-Mo. Endless neon-park beat-rail stretches keep the park song.
> - **Touch D-pad:** phones get a D-pad bottom-left for the left thumb (`TouchControls.tsx`): **◀ Brake** / **▶ Boost** (the `left`/`right` lean), **▼ Down** (the `drop` control: moves down a track, from an upper rail onto the one below or off a ceiling rail), **▲ Swap** (dimmed while riding solo). Hold anywhere else to jump with the right thumb; each button keeps its own touch, so leaning and jumping work together. The controls table shows ◀ ▶ / ▼ / ▲ for touch, and the Tutorial's lean prompt shows ▶.
> - **Driver bail-out:** the parachute starts at the front seat (`CAR_SEATS` / `frontSeatPoint`), and the renderer adds a 0.45 s hop up and forward with a flip (carried by the car's speed) before the canopy opens and drifts back; the co-pilot slides from the back seat to the front over 0.35 s. Reduced motion skips both. Engine rules are unchanged.
> - **Object and effect sheets:** optional drop-in sheets `assets/objects/objects.png` (6×3 cells of 32 px) and `assets/effects/effects.png` (4×2 cells of 32 px, white art tinted at runtime) replace procedural art cell by cell (an empty cell keeps the procedural art); see each folder's README. `yarn templates:rolima-express` writes labelled templates to their `_template/` folders.
> - **Try again pop-up:** in Rides (and the Tutorial), after the 2 s crash the engine waits in a `down` phase (`GameConfig.askOnDeath`, set for every non-Demo ride) and the UI shows "You fell! / You crashed! / Caught!" with **Try again** (from the checkpoint, or the start) and **Quit to the Park Map**; `continueRun` respawns. The Demo and engine tests keep the old auto-respawn. Endless still ends on the first crash.
> - **Saves:** same key `rolima-express:v1`. The merge keeps per-ride records only for ids that still exist (`timber_drop`, `gate_crasher`, `ghost_train`, `sky_hangar`, `flaviane_express`); records of removed rides are dropped. `bestRank` is clamped to 1–6. Golden Car at **56 / 84** stamps.
> - **Enemies are generic** (no character names): `cruiser`, `spring_cruiser`, `drifter`, `tosser` (stompable) and `spiky` (not stompable). They wait parked until they scroll within view + 20 px, then move forward slower than the car, auto-hop gaps, ride the Twin Rails top lane (dropping to the ground at a missing plank). Stomps are forgiving (falling or near the apex, top half), Jump held = ×1.15 bounce, released = ×0.85, spring cruisers ×1.3. Every stomp pops 1 coin; mid-air chains still count a combo (reset when the wheels touch a rail); every stomp starts the front role's stomp burst (Turbo 0.70 s, Heavy 0.85 s); Glamour gets +30 px reach on popped coins (they expire after 2.5 s). Defeated enemies tumble off for 1.6 s. A respawn restores every enemy parked past the checkpoint.
> - **Derby:** 6 carts — you + 5 rival pairs (rival speeds ×1.00–×1.15); Top 3 clears, 1st = Gold Trophy. Classic roster has only 7 friends left after your pair, so some rival faces repeat. Rivals can't be roof-stomped during a cannon flight.
> - **Power barrels:** `glitter_mug` 5 s (invincible; smashes enemies, crates, walls, barrels), `magnet` 5 s (+70 px coin reach), `nitro` 3 s (×1.55 speed; smashes glass and barricades), `slow_mo` 3.5 s (world ×0.65, car included; the timer runs in real time), `balloon` 4 s (gravity ×0.55, fall speed ×0.5). One at a time; a respawn clears it.
> - **Set pieces as built:** Twin Rails (Drop buffered 0.10 s, snaps down at 200 px/s; barricades, missing planks, secret third rail with the golden mug); Barrel Cannons (`auto` fires after 0.3 s; `rotate` swings until a Jump press and fires itself after 4 s so it can never trap the car); Flare barrels light dark rides for 4 s; pendulums; crumbling trestles (flat pieces drop 0.45 s after touch, restored on respawn); TNT plungers blast their boulder wall (hitting an un-blasted boulder costs a hit but breaks it, so nothing soft-locks); updrafts (hold Jump to rise, release to dive); the Rolling Snowball (ride speed ×1.0, rubber-banded ≤ 170 px behind; catching you costs a hit and shoves it back); ↗/↘ switch arrows toggle a junction onto a fast (×1.25) ice rail; pistons are bobbing rails; glass barriers break free while boosting/nitro/glitter, otherwise hit; beat-flip rails (0.5 s beats, 4-beat bars, pink solid on even bars, cyan on odd; `beat` events every beat); the Kafla air raid (reticles every 1.6 s, 0.9 s warning — crates land about 0.3 s before the car arrives —, crates stompable/dodgeable/glitter-smashable). Non-glass walls use the `barricadeSmash` event.
> - **Endless Coaster:** shuffles all 7 parks (seeded), switches park every 5 chunks (never repeating a park back-to-back), uses each park's chunk pool (all gimmicks), sprinkles power barrels after 60 m, ramps speed; one crash or pit ends the run; best distance (1 m = 16 px) and coins.
> - **Rules kept from the 12-ride build:** being caught by the chase villain, a pit, or a hit with one rider left respawn at the checkpoint (or the start) with both riders back; hitting a closed gate costs a hit and smashes it open; bounce pads re-center the car's speed; lean only changes speed on rails; mastery stamps are kept even on a run that doesn't clear.

> **How to use this file:** Drop this file into your repository under `games/rolima-express/rolima_express_spec.md`. It expands **Rolimã Express** from the initial 12-ride prototype into the full **21-ride, 7-setting park** ($7 \times 3$: Intro, Twist, Finale). Every setting owns **one exclusive mechanic**, every ride has **one unmistakable headline identity** (*"ah, this is the \__\_ level!"*), and chaotic mashups are saved strictly for **Endless Coaster** mode. Feed the **Phased Copilot Prompts** in Section 8 to GitHub Copilot one phase at a time.

---

## 1. Overview & Core Design Rules

- **Title:** **`Rolimã Express`** _(same in EN and PT-BR)_
- **Theme:** _Parque TD_ — a giant Brazilian amusement park combining wooden, steel, bamboo, icy, iron, and neon rollercoasters with DIY _rolimã_ ball-bearing wheels throwing sparks down the tracks.
- **1 Level = 1 Signature Identity:** Replace multi-gimmick soup with a single primary `gimmick: GimmickId` per ride, paced in the classic 4-beat arc: **safe intro $\to$ wrinkle $\to$ high-speed test $\to$ big finish**.
- **Whole-Cart Jumps Only:** The entire coaster car jumps with both riders seated inside (matching _DKC2_ and _DKC3_). No detached jump-out mechanics.
- **2-Seat Buddy Pairs & 12 Characters:** Mix-and-match **Driver (front)** + **Co-Pilot (back)** from the 12 friends (9 classic + **Alessia**, **Liana**, and **Mateus** via `tdfliperama:extended-roster`), grouped into **4 swappable front-seat roles** (`acrobat`, `turbo`, `heavy`, `glamour`) plus an **`equalStats` (Pure Skins)** toggle.
  > **As built (personal twists):** each friend's live perks are their role's set plus one personal twist (`RIDER_TWISTS` / `riderPerks` in `engine/characters.ts`): Bia +11% jump, AStephanie +22% bounce, Alessia +0.04 s coyote, Kavis +15% lean, Didigo 0.90 s burst, Drica +10 px magnet, Marcelo 1.05 s burst, Maris +5% lean, Mateus +8% bounce, Flaviane +26 px magnet, Mariana +0.08 s coyote, Liana +5% jump. The secret Kafla is the **Wild** role: +10% jump, +20% bounce, +12% lean, 0.90 s burst, smashes barrels, +24 px magnet, +0.06 s coyote. The pair picker shows the twist and the generated numbers.
- **4-Stamp Ride Card ($84$ Total Stamps):**
  - **Ride Clear _(Required)_:** Cross the finish arch (Top 3 on Derby races; 1st place upgrades to a Gold Trophy).
  - **100 Coins:** Collect $\ge 100$ coins out of the $140\text{--}175$ stocked on each ride. Hitting 100 mid-run restores your lost buddy (or grants a 1-hit spark shield if both riders are seated).
  - **`T-A-R-D-E`:** Collect all 5 floating letters in one run.
  - **Golden Mug:** Find the 1 hidden **Golden Flaviane Mug** on a sneaky secret branch.
  - **Golden Coaster Car Unlock:** Unlocked at **$56 / 84$ total stamps** (preserving the two-thirds milestone).
- **Fair Checkpoints:** Halfway ride-photo checkpoint arch saves a `CheckpointSnapshot` so respawning in a pit never lets you farm post-checkpoint coins, letters, or stomps.

---

## 2. The 7 Park Settings (4 Existing + 3 New)

The Park Map displays **7 horizontal rows of 3 ride cards**. Each setting owns **one exclusive mechanic** that never appears in the other 6 zones.

|  \#   | Setting (EN / PT-BR)                       | `ThemeId`                | Track Style & Motif | Palette                              | Exclusive Mechanic                                               |
| :---: | :----------------------------------------- | :----------------------- | :------------------ | :----------------------------------- | :--------------------------------------------------------------- |
| **1** | **Sunny Boardwalk** / _Calçadão do Parque_ | `boardwalk` _(existing)_ | `wood` / `ferris`   | Sky blue, warm wood, yellow glow     | **`✔`/`✖` Switch Gates**                                         |
| **2** | **Canopy Jungle** / _Selva das Copas_      | `jungle` _(new)_         | `bamboo` / `ruins`  | Emerald, sunbeam gold, temple ruins  | **Barrel Cannons** _(auto & rotating)_                           |
| **3** | **Spooky Midway** / _Feira Sombria_        | `midway` _(existing)_    | `steel` / `spooky`  | Purple dusk, orange glow, spires     | **Phantom Chase** _(`+`/`−` time barrels)_                       |
| **4** | **Sunset Canyon** / _Cânion Rolimã_        | `canyon` _(new)_         | `iron` / `mesa`     | Terracotta, dusty amber, rusted iron | **TNT Plungers** _(blast rock walls)_                            |
| **5** | **Alpine Thrill** / _Pico Gelado_          | `alpine` _(existing)_    | `ice` / `peaks`     | Navy, icy cyan, drifting snow        | **Updraft Wind Columns** _(hold Jump to glide)_                  |
| **6** | **Magma Foundry** / _Vulcão em Chamas_     | `volcano` _(new)_        | `iron` / `lava`     | Charcoal, molten crimson, heavy iron | **Inverted Ceiling Rails** _(upside-down latch)_                 |
| **7** | **Neon Mega-Park** / _Mega-Parque Neon_    | `neon_park` _(existing)_ | `neon` / `skyline`  | Black, hot pink, gold, neon skyline  | **Beat-Flip Rails** _(Pink $\leftrightarrow$ Cyan 4-beat pulse)_ |

---

Shared staples—the **4 forward-moving stompable enemies** and **5 bonus power barrels**—appear lightly across the park without stealing any zone's exclusive hook.

### Zone 1: Sunny Boardwalk _(Exclusive: `✔`/`✖` Switch Gates)_

1. **Timber Drop** / _Queda de Madeira_ — **Classic Warm-Up:** Rolling wooden hills, gentle gaps, and your first slow _Rail Cruisers_ to jump on.
2. **Twin Rails** / _Trilho Duplo_ — **Parallel Tracks:** Two continuous waving tracks stacked vertically; hop up and drop down all ride to dodge barricades, missing planks, and cruisers.
3. **Gate Crasher** / _Portões do Terror_ — **`✔`/`✖` Gates:** Full switch-gate run with green check barrels opening doors, decoy red `✖` barrels, and _Barrel Tossers_ cruising ahead.

### Zone 2: Canopy Jungle _(Exclusive: Barrel Cannons)_

4. **Canopy Bounce** / _Quique na Selva_ — **Bouncy Enemies:** Jungle gaps linked by chaining stomps across _Spring Cruisers_ and _Pacing Drifters_ for high arcs.
5. **Blast-Off Vines** / _Canhões da Mata_ — **Barrel Cannons:** Chasms connected by auto-fire and rotating tap-to-aim **Barrel Cannons** blasting through coin rings.
6. **Jungle Derby** / _Corrida na Selva_ — **First Rival Race:** 6-cart dash against friend pairs; stomp rivals for speed bursts, with optional high-line Barrel Cannon shortcuts.

### Zone 3: Spooky Midway _(Exclusive: Phantom Chase)_

7. **Blackout Express** / _Expresso no Escuro_ — **Dark + Flashbulbs:** Dim indoor ride lit by your headlight cone and **Flare Barrels** that flash the whole tunnel bright for $4\text{ s}$.
8. **Clocktower Swing** / _Pêndulo Maluco_ — **Swinging Pendulums:** Giant carnival hammers and pirate ships sweep across the rail; lean **Brake / Boost** to slip past cleanly.
9. **Ghost Train** / _Trem Fantasma_ — **Yvolanda Chase:** Outrun Yvolanda's phantom on a countdown by grabbing `+` barrels and dodging `−` barrels.

### Zone 4: Sunset Canyon _(Exclusive: TNT Plungers)_

10. **Crumble Bridge** / _Ponte Caindo_ — **Collapsing Track:** Shuddering trestles drop away right under your wheels; keep pushing forward across canyon gaps.
11. **Dynamite Run** / _Trilho Dinamite_ — **TNT Plungers:** Slam railside plungers to blow up giant boulder walls blocking the track and expose hidden `T-A-R-D-E` shortcuts.
12. **Rush Hour** / _Hora do Rush_ — **Enemy Traffic Jam:** Packed downhill line of slow _Rail Cruisers_, _Spring Cruisers_, and _Barrel Tossers_ built for huge mid-air stomp combos (with occasional spiky cruisers to leap over).

### Zone 5: Alpine Thrill _(Exclusive: Updraft Wind Columns)_

13. **Glacier Glide** / _Vento Forte_ — **Updrafts / Float:** Giant glowing vertical gusts; hold **Jump** to glide your whole cart across wide snowy valleys, release to dive.
14. **Avalanche Drop** / _Descida Avalanche_ — **Rolling Snowball:** A massive snowball chases you down steep icy drops; chain **Nitro Cans** and lean boost to stay ahead.
15. **Frostbite Derby** / _Corrida no Gelo_ — **Switch-Arrow Race:** Second 6-cart rival derby featuring **Track-Switch Arrows** (`↗`/`↘`) that flip junctions onto faster upper ice rails.

### Zone 6: Magma Foundry _(Exclusive: Inverted Ceiling Rails)_

16. **Sky Hangar** / _Trilho Invertido_ — **Upside-Down Rails:** Long magnetic ceiling-rail stretches; jump up to flip over lava pits, tap **Drop** to detach past overhead spikes.
17. **Eruption Line** / _Linha de Lava_ — **Flame Vents:** Timed lava geysers bursting from the rail on a steady glowing telegraph; hop or brake between cycles.
18. **Piston Works** / _Trilhos Móveis_ — **Moving Elevators:** Heavy iron rail platforms bobbing up and down like hydraulic pistons above magma.

### Zone 7: Neon Mega-Park _(Exclusive: Beat-Flip Rails)_

19. **Flaviane Express** / _Expresso Flaviane_ — **VIP Turbo & Glass:** Gold-and-pink sponsored coaster ripping past _Flaviane Mugs_ billboards; chain **Boost Pads** and **Glitter Mugs** to smash through glass barriers.
20. **Disco Flip** / _Trilho no Ritmo_ — **Pink/Cyan Beat Rails:** Dotted neon rails alternate solid and ghost on a steady **4-beat pulse** with crisp audio ticks.
21. **Boss Bombardment** / _Chuva de Caixas_ — **Boss Air-Raid Finale:** Kafladidristemarmaris flies ahead painting glowing target reticles on the rail and dropping crates; dodge, stomp cruisers, and smash through with **Glitter Mugs** to the fireworks finish arch.

### Endless Coaster Mode

The only mode that shuffles all 7 settings and gimmicks together, streaming seeded chunks indefinitely and cycling to a new park setting every $\sim 5$ chunks as speed steadily ramps up.

---

## 4. Spotlight: Forward-Moving Stompable Enemies

Instead of brutal head-on closing speeds, these _Metralhadores_ mutants cruise **forward in the same direction** ahead of you so you overtake and stomp them (giving $2.5\text{--}4\text{ s}$ of runway across the $720\text{ px}$ view ahead of `CAMERA_LEAD_X = 240`).

| `HazardKind`     | Name                                       | Speed ($\times$ base) | Lane            | On Stomp                                                                       |
| :--------------- | :----------------------------------------- | :-------------------: | :-------------- | :----------------------------------------------------------------------------- |
| `cruiser`        | **Rail Cruiser** _(e.g., Piaçava-Cart)_    | $\approx 0.45\times$  | Ground rail     | Flattens & tumbles off-track; standard bounce + **$2$ coins**.                 |
| `spring_cruiser` | **Spring Cruiser** _(e.g., Tatu-Botijão)_  | $\approx 0.35\times$  | Ground rail     | Launches **$1.3\times$ higher** + **$3$ coins**, then tumbles.                 |
| `drifter`        | **Pacing Drifter** _(e.g., Chinelo-Quero)_ | $\approx 0.40\times$  | Mid-air _(bob)_ | Defeated + standard bounce + **$2$ coins**.                                    |
| `tosser`         | **Barrel Tosser** _(e.g., Micadeira)_      | $\approx 0.60\times$  | Ground rail     | Stays ahead tossing slow obstacles until squashed; mini boost + **$5$ coins**. |

_(Keep spiky-topped **Ouriço-Ametista** cruisers at $\approx 0.40\times$ as **non-stompable** hazards for instant visual contrast between round tops you jump **on** and spiked tops you jump **over**.)_

### Stomp & Spawn Rules

- **Off-screen wake-up:** Keep cruisers parked and inactive until `baseX <= cameraX + VIEW_WIDTH + 40`, then start their forward speed (`level.baseSpeed * speedFactor`) so they never drift off early.
- **Slope & gap handling:** Active ground cruisers sample `groundY(x)` and `groundAngle(x)`, performing a small automatic hop across gaps (matching Derby rivals).
- **Forgiving stomp check:** Count as a stomp whenever `vy >= -40` **and** `prevY` was near or above the enemy's upper half.
- **Hold-to-high-bounce:** Scale `BOUNCE_VELOCITY` (`-560`) by input—holding **Jump** on contact gives $\approx 1.15\times$ height; releasing gives a snappy $\approx 0.85\times$ low hop.
- **Tumble-off death:** Flip stomped enemies upside down and kick them downward (`vx: -80`, `vy: -220`, gravity) with a puff of sparks.
- **Mid-air stomp combos:** Chaining stomps without touching a rail escalates coin drops ($+2 \to +3 \to +5 \to +8$) with rising synth pitches.
- **Role synergy:** **Acrobat**'s `bounceMult` springs higher; **Turbo** and **Heavy** trigger their `stompBoost` burst on enemy kills (not just Derby rivals); **Glamour**'s `magnetRadius` vacuums popped coins.
- **Checkpoint reset:** Because `Hazard` tracks `baseX`, `baseY`, `defeated`, and `afterCheckpoint`, checkpoint respawns reset all post-checkpoint enemies cleanly.

---

## 5. Signature Mechanics & Bonus Power Barrels

### A. Spotlight: Twin Rails (Stage 2)

- Two continuous, parallel-ish tracks run the full length of the ride roughly one jump-height apart, waving gently to occasionally widen (full jump) or pinch close (rapid lane-weaving).
- Tap **Jump** to hop up to the top rail; tap **Drop** (`S`/`↓`/`B`/touch button) to snap back down to the bottom rail. Add a **`dropBufferTimer` ($\approx 0.10\text{ s}$)** and a crisp downward snap velocity so switching lanes feels instant.
- Escalate from alternating wooden barricades $\to$ single-rail missing planks $\to$ slow cruisers $\to$ occasional double-lane blockers you must jump _over_ (marked with a warning sign). Hide the Golden Mug on a brief secret _third_ rail above the top track.

### B. Other Stage-Defining Entities

- **Barrel Cannons:** Jump inside; either **auto-fire** along a fixed angle through a coin ring, or **rotate** until the player taps **Jump**.
- **Flare / Flashbulb Barrels:** Smashing one floods a `dark` tunnel with bright light for $\approx 4\text{ s}$.
- **Swinging Pendulums:** Sine-wave carnival hammers/pirate ships sweeping across the track.
- **Crumbling Trestles:** Track segments that shudder and drop away shortly after the car touches them.
- **TNT Plungers:** Triggering a railside plunger detonates a linked boulder wall ahead (clearing the main line or revealing a shortcut).
- **Updraft Wind Columns:** Vertical glowing zones; holding **Jump** glides upward, releasing dives.
- **Rolling Snowball:** Physical oversized hazard rolling behind the player down steep drops.
- **Track-Switch Arrows (`↗`/`↘`):** Floating arrow sign toggling a junction ahead onto an upper or lower rail.
- **Moving Pistons:** Vertical oscillating rail platforms.
- **Smashable Glass Barriers:** Shattered safely while boosting on a **Boost Pad**, **Nitro Can**, or **Glitter Mug**.
- **Beat-Flip Rails:** Dotted Pink/Cyan rails alternating solid/ghost on a steady **4-beat pulse** with an audio tick and visual flash on beat 4.
- **Boss Reticles:** Kafladidristemarmaris flies ahead painting glowing target zones on the rail before dropping crates.

### C. 5 Reusable Bonus Power Barrels

Sprinkled lightly across rides via `LevelSpec.powerUps` for $3.5\text{--}5\text{ s}$ bursts of fun:

| ID            | Barrel                             |    Duration    | Effect                                                                                            |
| :------------ | :--------------------------------- | :------------: | :------------------------------------------------------------------------------------------------ |
| `glitter_mug` | **Glitter Mug** _(Flaviane cameo)_ | $5.0\text{ s}$ | Sparkling invincibility; smash through closed gates, barrels, glass, and enemies for bonus coins. |
| `magnet`      | **Magnet Barrel**                  | $5.0\text{ s}$ | Huge coin vacuum, placed before dense coin arcs.                                                  |
| `nitro`       | **Nitro Can**                      | $3.0\text{ s}$ | Instant speed burst that smashes wooden barricades and glass barriers.                            |
| `slow_mo`     | **Clock / Slow-Mo Barrel**         | $3.5\text{ s}$ | Slows world simulation to $\approx 65\%$ speed to thread tight jumps.                             |
| `balloon`     | **Balloon Crate**                  | $4.0\text{ s}$ | Floaty, low-gravity air-time for wide gaps and high letters.                                      |

---

## 6. Clean Engine Deltas (Upgrading the 12-Ride Codebase)

1. **`src/engine/types.ts` & `themes.ts`:**
   - Extend `ThemeId` with `'jungle' | 'canyon' | 'volcano'`.
   - Extend `ThemeMotif` with `'ruins' | 'mesa' | 'lava'`.
   - Extend `TrackStyle` with `'bamboo' | 'iron'`.
   - Update `LevelSpec`: replace `gimmicks: readonly GimmickId[]` with a single primary `gimmick: GimmickId` plus optional `powerUps?: readonly PowerUpId[]`.
   - Extend `HazardKind` with `'cruiser' | 'spring_cruiser' | 'drifter' | 'tosser'`, adding optional `speedFactor`, `activated`, `vy`, `tossTimer`, and `tumble` visual state.
2. **`src/engine/constants.ts`:**
   - Update `GOLDEN_CAR_STAMPS` from `32` to **`56`** (out of $84$).
   - Add `DROP_BUFFER_SEC = 0.10`, stomp combo coin table `[2, 3, 5, 8]`, and power-up durations.
3. **`src/engine/trackBuilder.ts` & `levels.ts`:**
   - Add continuous parallel-rail generation for **Twin Rails**.
   - Organize dedicated chunk families per primary gimmick (intro, twist, climax, secret) so campaign rides stay strictly focused.
   - Expand `LEVELS` from 12 to **21 entries** per Section 3 (each with $140\text{--}175$ coins, exact `T-A-R-D-E` set, and 1 Golden Flaviane Mug).
4. **`src/ui/Menus.tsx` & `src/state/useSaveStore.ts`:**
   - Update the Park Map grid to **7 horizontal rows of 3 ride cards** (each row titled with its setting name and exclusive mechanic badge).
   - Update total stamp display to `X / 84` and keep existing `levelRecords` save data compatible.

---

## 7. Controls (Keyboard, Xbox & Phone/Touch)

| Action                                                   | Keyboard                            | Xbox Controller                  | Phone / Touch                         |
| :------------------------------------------------------- | :---------------------------------- | :------------------------------- | :------------------------------------ |
| **Jump** _(hold for higher arc / glide / high bounce)_   | `Space`, `W`, or `ArrowUp`          | `A` _(button `0`)_               | Tap & hold right half _(or anywhere)_ |
| **Drop** _(ceiling / upper rail / Twin Rails; buffered)_ | `S` or `ArrowDown`                  | `B` _(button `1`)_ or `Down`     | Bottom-left D-pad **▼ Down** _(down a track)_ |
| **Lean Brake / Speed Boost**                             | `A`/`D` or `ArrowLeft`/`ArrowRight` | Left stick / D-Pad               | Bottom-left D-pad **◀ Brake** / **▶ Boost** |
| **Swap Front / Back Seat**                               | `Shift`, `C`, or `E`                | `X` _(button `2`)_               | Bottom-left D-pad **▲ Swap**          |
| **Pause / Resume**                                       | `Esc` or `P`                        | `Start` / `Menu` _(`PAD_START`)_ | Top-right **Pause** button            |
| **Mute / Unmute**                                        | `M`                                 | `View` _(button `8`)_            | Top-right **Mute** button             |

---

## 8. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — 7 Settings, Types & Forward-Moving Enemies

> Read `games/rolima-express/rolima_express_spec.md` (Sections 2, 4, and 6).
>
> 1. In `src/engine/types.ts`, extend `ThemeId` (`jungle`, `canyon`, `volcano`), `ThemeMotif` (`ruins`, `mesa`, `lava`), and `TrackStyle` (`bamboo`, `iron`). Replace `LevelSpec.gimmicks` with a single primary `gimmick: GimmickId` and optional `powerUps?: readonly PowerUpId[]`.
> 2. Add the 3 new park settings (`jungle`, `canyon`, `volcano`) to `src/engine/themes.ts` and update `src/renderer/gameRenderer.ts` to draw their motifs (`ruins`, `mesa`, `lava`) and track styles (`bamboo`, `iron`).
> 3. Extend `HazardKind` with `'cruiser' | 'spring_cruiser' | 'drifter' | 'tosser'`. In `src/engine/simulation.ts`, implement off-screen wake-up (`baseX <= cameraX + VIEW_WIDTH + 40`), slope/gap auto-hop, forgiving stomp detection (`vy >= -40` and `prevY` near/above upper half), hold-to-high-bounce (`1.15x` vs `0.85x`), tumble-off death visuals, escalating mid-air stomp combos (`2 -> 3 -> 5 -> 8` coins), and role synergy (`Turbo`/`Heavy` `stompBoost` on enemy kills).

#### Phase 2 — Twin Rails, Stage Mechanics & Bonus Power Barrels

> Read `games/rolima-express/rolima_express_spec.md` (Section 5).
>
> 1. Add `DROP_BUFFER_SEC = 0.10` and a crisp downward snap velocity for `Twin Rails`, plus continuous parallel-rail generation in `src/engine/trackBuilder.ts` (including double-lane blockers and the secret third rail for the Golden Mug).
> 2. Implement the 5 reusable bonus power barrels (`glitter_mug`, `magnet`, `nitro`, `slow_mo`, `balloon`) in `simulation.ts` and render their active timers/auras in `gameRenderer.ts` and `Hud.tsx`.
> 3. Implement modular handlers and procedural visuals for the zone-exclusive and spotlight mechanics: Barrel Cannons (auto & rotating), Flare Barrels ($4\text{ s}$ flash), Swinging Pendulums, Crumbling Trestles, TNT Plungers (linked boulder walls), Updraft Wind Columns, Rolling Snowball chase, Track-Switch Arrows (`↗`/`↘`), Moving Pistons, Smashable Glass Barriers, Beat-Flip Rails (4-beat Pink/Cyan pulse with audio tick), and Kafladidristemarmaris Boss Reticles.

#### Phase 3 — The 21-Ride Campaign, Endless Mode & Map UI

> Read `games/rolima-express/rolima_express_spec.md` (Sections 1, 3, and 6).
>
> 1. Update `GOLDEN_CAR_STAMPS` to `56` in `src/engine/constants.ts`.
> 2. Expand `src/engine/levels.ts` to all **21 rides** ($7$ zones $\times$ $3$ rides) per Section 3, using dedicated single-gimmick chunk families. Ensure every ride has `140–175` coins, exact `T-A-R-D-E` letters, and `1` Golden Flaviane Mug.
> 3. Update Endless Coaster mode so it shuffles all 7 settings and gimmicks together, cycling to a new setting every `~5` chunks.
> 4. Update the Park Map in `src/ui/Menus.tsx` to display **7 rows of 3 ride cards** with each zone's localized name and exclusive mechanic badge, showing `X / 84` stamps. Add EN + PT-BR strings in `src/i18n/content.ts` for all new settings, rides, enemies, and power barrels.

#### Phase 4 — Tests & Verification

> 1. Update `src/engine/engine.test.ts` to verify all 21 rides (coin count $\ge 140$, exact `T-A-R-D-E` set, 1 golden mug, valid `theme` and `gimmick`), forward-moving enemy wake-up and stomp combos, `DROP_BUFFER_SEC` behavior, and `56 / 84` Golden Car unlock.
> 2. Verify all 3 input methods (keyboard, Xbox controller, phone/touch) and ensure `yarn test`, typecheck, and `yarn build` pass without committing yet.
