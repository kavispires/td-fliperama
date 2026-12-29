# Attack effects

Optional art for mutant and boss attacks on three sheets, by who uses them: `normal.png` (swarmer and standard
mutants), `elite.png` (elite mutants) and `boss.png` (bosses). The game draws any effect whose cells are empty,
or whose sheet is missing, in code, so you can fill cells one effect at a time. The Sprites screen (debug) shows
which effects have art.

- **Grid:** 4 columns of 128×128 cells (a sheet scaled up evenly works too). Each effect owns 1–3 cells in one row,
  listed below; crossed-out cells on the templates are unused.
- **Background:** transparent, or solid `#FF00FF` magenta.
- **Templates:** `_template/<sheet>.png` (`yarn templates:metralhadores`). Each effect's first cell has a white
  border and its name. Dashed cyan marks the shot's hitbox or the band of the cell the game uses; red marks the
  floor; a white arrow shows which way the art should point.
- **Shared effects** sit on their first user's sheet: the spark (Toadapter, Lanterantula) and the beer puddle
  (Brewbat, Manhole-Roach) on `normal.png`, the fire ring (Stoveguar, Grillture) on `elite.png`.

## Three layouts

- **Shots** fly through the air. Each frame is one cell, centred on the shot; 2-frame shots flicker between them.
  Keep the art inside the cell, roughly filling the dashed circle (larger art reads as a bigger hitbox than it is).
- **Patches** are floor and melee hazards drawn across the hazard's width. Only the dashed band is used, so draw
  inside it; floor patches sit on the red line. The mousetrap's two cells are open, then shut once it snaps.
- **Strips** are long hazards of three cells: **start**, **middle** (repeated to the hazard's length) and
  **end**. Floor strips (`jet`, `whip`, `saw`, `soap`, `chop`) run left to right, and the game flips the
  one-sided ones (`jet`, `chop`) to the way the mutant faces. Sky strips (`pillar`, `lightning`) run top to
  bottom. Make the middle cell tile seamlessly with itself and with both caps.

## Normal mutants: `normal.png` (512×1024)

| Cells (row, columns) | Effect                                | How the game draws it              | Used by                 | What to draw                                                                                                |
| :------------------- | :------------------------------------ | :--------------------------------- | :---------------------- | :---------------------------------------------------------------------------------------------------------- |
| row 1, 1–3           | `whip` (start, middle (repeats), end) | across the hazard, 18 px tall      | Fernaconda              | A lashing green vine. Start and end: leafy curled tips; middle: the vine (repeats).                         |
| row 1, 4             | `beer`                                | points right; turned to its flight | Brewbat                 | A falling drop of golden beer with a white foam cap, pointing right.                                        |
| row 2, 1–3           | `soap` (start, middle (repeats), end) | along the floor, 8 px tall         | Squeegoati              | A thin streak of soapy water on the floor. Start and end: rounded ends; middle: suds and bubbles (repeats). |
| row 2, 4             | `bottlecap`                           | spins                              | Chairmoset              | A gold crown bottle cap with a red top, seen face-on.                                                       |
| row 3, 1–2           | `snap_trap_set` (open, shut)          | on the floor, band 2:1             | Snaprat                 | A wooden mousetrap lying on the floor. Frame 1: set and open; frame 2: snapped shut.                        |
| row 3, 3–4           | `spark` (frame 1, frame 2)            | points right; turned to its flight | Toadapter, Lanterantula | A crackling electric spark: a white-yellow core trailing jagged blue-white tendrils, pointing right.        |
| row 4, 1–2           | `arc_spark` (frame 1, frame 2)        | points right; turned to its flight | Showercan               | A sputtering ball of blue electric arcs with a white-hot centre, trailing a short spark tail to the left.   |
| row 4, 3–4           | `gust` (frame 1, frame 2)             | faces right; flipped to its flight | Fanwolf                 | A burst of wind: three curved pale-blue air streaks with a few specks of dust, blowing right.               |
| row 5, 1–2           | `zap` (frame 1, frame 2)              | points right; turned to its flight | Zapsquito               | A short zig-zag bolt of pale green lightning, pointing right.                                               |
| row 5, 3             | `token`                               | spins                              | Payphigeon              | A brass payphone token with a groove across its face, seen face-on.                                         |
| row 5, 4             | `snap_trap`                           | spins                              | Snaprat                 | A small wooden mousetrap with its steel bar sprung open.                                                    |
| row 6, 1             | `quill`                               | points right; turned to its flight | Crystalpine             | A sharp violet amethyst crystal shard, its point to the right, with a light glint.                          |
| row 6, 2             | `spool`                               | spins                              | Kitecaw                 | A wooden kite-string spool wound with yellow string, seen face-on.                                          |
| row 6, 3             | `stinger`                             | points right; turned to its flight | Plierpion               | A grey steel stinger tip on an amber segmented tail, the point to the right.                                |
| row 6, 4             | `paint`                               | upright                            | Paintant                | A glossy blob of hot-pink paint with a dripping tail.                                                       |
| row 7, 1             | `splinter`                            | points right; turned to its flight | Pegshopper              | A jagged brown wooden splinter, its point to the right.                                                     |
| row 7, 2             | `beer_puddle`                         | on the floor, band 5:1             | Brewbat, Manhole-Roach  | A flat amber puddle seen from a low angle, with a foamy white rim.                                          |
| row 7, 3             | `bite`                                | centred, band 1.33:1               | Plungeranha             | A pair of snapping jaws full of sharp teeth, mid-chomp.                                                     |
| row 7, 4             | `swipe`                               | centred, band 1.1:1                | Broomeater              | A curved yellow slash arc, like a broom swept fast.                                                         |
| row 8, 1             | `paint_puddle`                        | on the floor, band 4:1             | Paintant                | A flat, glossy puddle of hot-pink paint seen from a low angle.                                              |

## Elite mutants: `elite.png` (512×768)

| Cells (row, columns) | Effect                                     | How the game draws it                | Used by              | What to draw                                                                                                                            |
| :------------------- | :----------------------------------------- | :----------------------------------- | :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| row 1, 1–3           | `jet` (start, middle (repeats), end)       | across the hazard, 16 px tall        | Filtortoise          | A high-pressure water jet. Start: a splash at the nozzle; middle: the stream (repeats); end: the spray tip.                             |
| row 1, 4             | `shock_ring`                               | centred, band 5:1                    | Stoplight Rhea       | A flat ring of red electricity on the ground, seen from a low angle, crackling.                                                         |
| row 2, 1–3           | `lightning` (start, middle (repeats), end) | top to bottom, as wide as the hazard | Pylonkey             | A lightning bolt from the sky. Start: a crackle at the top; middle: the zig-zag bolt (repeats); end: the flash where it hits the floor. |
| row 2, 4             | `foam`                                     | upright                              | Pipestork            | A ball of teal pipe foam with a darker rim and small white bubbles.                                                                     |
| row 3, 1–3           | `chop` (start, middle (repeats), end)      | along the floor, 14 px tall          | Laddertis            | A telescoping metal ladder slammed along the floor. Start: its base; middle: rungs (repeats); end: a hooked claw, pointing right.       |
| row 3, 4             | `nut`                                      | spins                                | Pylonkey             | A steel hex nut seen face-on, with a round hole in the middle.                                                                          |
| row 4, 1–2           | `fire_ring` (frame 1, frame 2)             | on the floor, band 2.5:1             | Stoveguar, Grillture | A low patch of flames licking up from glowing coals on the ground.                                                                      |
| row 4, 3–4           | `flood` (frame 1, frame 2)                 | faces right; flipped to its flight   | Tankgator            | A rolling wave of blue water, taller than wide, with a curling white foam crest, rushing right.                                         |
| row 5, 1–2           | `static` (frame 1, frame 2)                | upright                              | Owlevision           | A round burst of TV static: grey and lavender snow noise inside soft concentric rings.                                                  |
| row 5, 3–4           | `frost` (frame 1, frame 2)                 | faces right; flipped to its flight   | Fridguin             | A low, wide drifting cloud of white-blue frosty mist with tiny snowflakes, drifting right.                                              |
| row 6, 1–2           | `wasp` (frame 1, frame 2)                  | faces right; flipped to its flight   | Chimnwasp            | A glowing ember-wasp: an amber and black striped body, blurred wings and a faint orange glow, facing right.                             |
| row 6, 3             | `ice`                                      | spins                                | Fridguin             | A frosty pale-blue ice cube with a bright highlight.                                                                                    |

## Bosses: `boss.png` (512×640)

| Cells (row, columns) | Effect                                  | How the game draws it                | Used by       | What to draw                                                                                                      |
| :------------------- | :-------------------------------------- | :----------------------------------- | :------------ | :---------------------------------------------------------------------------------------------------------------- |
| row 1, 1–3           | `saw` (start, middle (repeats), end)    | across the hazard, 24 px tall        | Sawpecker     | A horizontal chainsaw slash. Start and end: fading spark trails; middle: a blurred blade streak (repeats).        |
| row 1, 4             | `sludge`                                | upright                              | Manhole-Roach | A dripping blob of dark green sewer sludge with a few bubbles.                                                    |
| row 2, 1–3           | `pillar` (start, middle (repeats), end) | top to bottom, as wide as the hazard | Yvolanda      | A column of purple energy. Start: its glowing top; middle: the beam (repeats); end: its flare on the floor.       |
| row 2, 4             | `hubcap`                                | spins                                | Vanpossum     | A chrome car hubcap seen face-on, with spokes and a rusty rim.                                                    |
| row 3, 1–2           | `stink` (frame 1, frame 2)              | on the floor, band 1:1               | Vanpossum     | A puffy, lumpy cloud of sickly green stink gas with a few flies.                                                  |
| row 3, 3–4           | `ember` (frame 1, frame 2)              | upright                              | Grillture     | A glowing barbecue coal, orange-hot with yellow cracks and a few flying sparks.                                   |
| row 4, 1–2           | `sawdust` (frame 1, frame 2)            | faces right; flipped to its flight   | Sawpecker     | A rolling wave of tan sawdust and brown wood chips, taller than wide, rushing right.                              |
| row 4, 3–4           | `energy_wave` (frame 1, frame 2)        | faces right; flipped to its flight   | Yvolanda      | A tall crescent of magenta energy with a white-hot core line, rushing right.                                      |
| row 5, 1             | `pressure_cooker`                       | spins                                | Mega-Carthog  | A steel pressure cooker seen from the side: a black handle, a locked lid and a red whistling valve puffing steam. |
| row 5, 2             | `goo`                                   | upright                              | Crablender    | A wobbly glob of glowing purple goo.                                                                              |
| row 5, 3             | `capsule`                               | spins                                | Yvolanda      | A yellow pill-shaped mutation capsule with a small glowing green window and a dark seam.                          |
| row 5, 4             | `rock`                                  | on the floor, band 0.6:1             | Lanterantula  | A grey stone stalactite, point down, crashing into the floor with a few chips flying.                             |
