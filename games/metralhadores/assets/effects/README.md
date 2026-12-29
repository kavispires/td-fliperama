# Attack effects

Optional art for mutant and boss attacks, one PNG per effect (`<id>.png`). The game draws any effect without a
file in code, so you can add them one at a time. The Sprites screen (debug) shows which effects have art.

- **Cells:** a row of square cells, 128×128 on the templates. Larger square cells work too (the image height
  sets the cell size).
- **Background:** transparent, or solid `#FF00FF` magenta.
- **Templates:** `_template/<id>.png` (`yarn templates:metralhadores`). Dashed cyan marks the shot's hitbox or the
  band of the cell the game uses; red marks the floor; a white arrow shows which way the art should point.

## Three layouts

- **Shots** fly through the air. Each frame is one cell, centred on the shot; 2-frame shots flicker between them.
  Keep the art inside the cell, roughly filling the dashed circle (larger art reads as a bigger hitbox than it is).
- **Patches** are floor and melee hazards drawn across the hazard's width. Only the dashed band is used, so draw
  inside it; floor patches sit on the red line. The mousetrap's two cells are open, then shut once it snaps.
- **Strips** are long hazards of three cells: **start**, **middle** (repeated to the hazard's length) and
  **end**. Floor strips (`jet`, `whip`, `saw`, `soap`, `chop`) run left to right, and the game flips the
  one-sided ones (`jet`, `chop`) to the way the mutant faces. Sky strips (`pillar`, `lightning`) run top to
  bottom. Make the middle cell tile seamlessly with itself and with both caps.

## Shots

| File                  | Size and cells            | How the game draws it              | Used by                 | What to draw                                                                                                      |
| :-------------------- | :------------------------ | :--------------------------------- | :---------------------- | :---------------------------------------------------------------------------------------------------------------- |
| `spark.png`           | 256×128: frame 1, frame 2 | points right; turned to its flight | Toadapter, Lanterantula | A crackling electric spark: a white-yellow core trailing jagged blue-white tendrils, pointing right.              |
| `arc_spark.png`       | 256×128: frame 1, frame 2 | points right; turned to its flight | Showercan               | A sputtering ball of blue electric arcs with a white-hot centre, trailing a short spark tail to the left.         |
| `gust.png`            | 256×128: frame 1, frame 2 | faces right; flipped to its flight | Fanwolf                 | A burst of wind: three curved pale-blue air streaks with a few specks of dust, blowing right.                     |
| `beer.png`            | 128×128: beer             | points right; turned to its flight | Brewbat                 | A falling drop of golden beer with a white foam cap, pointing right.                                              |
| `flood.png`           | 256×128: frame 1, frame 2 | faces right; flipped to its flight | Tankgator               | A rolling wave of blue water, taller than wide, with a curling white foam crest, rushing right.                   |
| `sludge.png`          | 128×128: sludge           | upright                            | Manhole-Roach           | A dripping blob of dark green sewer sludge with a few bubbles.                                                    |
| `hubcap.png`          | 128×128: hubcap           | spins                              | Vanpossum               | A chrome car hubcap seen face-on, with spokes and a rusty rim.                                                    |
| `pressure_cooker.png` | 128×128: pressure_cooker  | spins                              | Mega-Carthog            | A steel pressure cooker seen from the side: a black handle, a locked lid and a red whistling valve puffing steam. |
| `ember.png`           | 256×128: frame 1, frame 2 | upright                            | Grillture               | A glowing barbecue coal, orange-hot with yellow cracks and a few flying sparks.                                   |
| `sawdust.png`         | 256×128: frame 1, frame 2 | faces right; flipped to its flight | Sawpecker               | A rolling wave of tan sawdust and brown wood chips, taller than wide, rushing right.                              |
| `goo.png`             | 128×128: goo              | upright                            | Crablender              | A wobbly glob of glowing purple goo.                                                                              |
| `energy_wave.png`     | 256×128: frame 1, frame 2 | faces right; flipped to its flight | Yvolanda                | A tall crescent of magenta energy with a white-hot core line, rushing right.                                      |
| `capsule.png`         | 128×128: capsule          | spins                              | Yvolanda                | A yellow pill-shaped mutation capsule with a small glowing green window and a dark seam.                          |
| `bottlecap.png`       | 128×128: bottlecap        | spins                              | Chairmoset              | A gold crown bottle cap with a red top, seen face-on.                                                             |
| `token.png`           | 128×128: token            | spins                              | Payphigeon              | A brass payphone token with a groove across its face, seen face-on.                                               |
| `zap.png`             | 256×128: frame 1, frame 2 | points right; turned to its flight | Zapsquito               | A short zig-zag bolt of pale green lightning, pointing right.                                                     |
| `snap_trap.png`       | 128×128: snap_trap        | spins                              | Snaprat                 | A small wooden mousetrap with its steel bar sprung open.                                                          |
| `quill.png`           | 128×128: quill            | points right; turned to its flight | Crystalpine             | A sharp violet amethyst crystal shard, its point to the right, with a light glint.                                |
| `spool.png`           | 128×128: spool            | spins                              | Kitecaw                 | A wooden kite-string spool wound with yellow string, seen face-on.                                                |
| `stinger.png`         | 128×128: stinger          | points right; turned to its flight | Plierpion               | A grey steel stinger tip on an amber segmented tail, the point to the right.                                      |
| `paint.png`           | 128×128: paint            | upright                            | Paintant                | A glossy blob of hot-pink paint with a dripping tail.                                                             |
| `static.png`          | 256×128: frame 1, frame 2 | upright                            | Owlevision              | A round burst of TV static: grey and lavender snow noise inside soft concentric rings.                            |
| `foam.png`            | 128×128: foam             | upright                            | Pipestork               | A ball of teal pipe foam with a darker rim and small white bubbles.                                               |
| `nut.png`             | 128×128: nut              | spins                              | Pylonkey                | A steel hex nut seen face-on, with a round hole in the middle.                                                    |
| `splinter.png`        | 128×128: splinter         | points right; turned to its flight | Pegshopper              | A jagged brown wooden splinter, its point to the right.                                                           |
| `ice.png`             | 128×128: ice              | spins                              | Fridguin                | A frosty pale-blue ice cube with a bright highlight.                                                              |
| `frost.png`           | 256×128: frame 1, frame 2 | faces right; flipped to its flight | Fridguin                | A low, wide drifting cloud of white-blue frosty mist with tiny snowflakes, drifting right.                        |
| `wasp.png`            | 256×128: frame 1, frame 2 | faces right; flipped to its flight | Chimnwasp               | A glowing ember-wasp: an amber and black striped body, blurred wings and a faint orange glow, facing right.       |

## Hazards

| File                | Size and cells                        | How the game draws it                | Used by                | What to draw                                                                                                                            |
| :------------------ | :------------------------------------ | :----------------------------------- | :--------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `fire_ring.png`     | 256×128: frame 1, frame 2             | on the floor, band 2.5:1             | Stoveguar, Grillture   | A low patch of flames licking up from glowing coals on the ground.                                                                      |
| `beer_puddle.png`   | 128×128: beer_puddle                  | on the floor, band 5:1               | Brewbat, Manhole-Roach | A flat amber puddle seen from a low angle, with a foamy white rim.                                                                      |
| `stink.png`         | 256×128: frame 1, frame 2             | on the floor, band 1:1               | Vanpossum              | A puffy, lumpy cloud of sickly green stink gas with a few flies.                                                                        |
| `rock.png`          | 128×128: rock                         | on the floor, band 0.6:1             | Lanterantula           | A grey stone stalactite, point down, crashing into the floor with a few chips flying.                                                   |
| `pillar.png`        | 384×128: start, middle (repeats), end | top to bottom, as wide as the hazard | Yvolanda               | A column of purple energy. Start: its glowing top; middle: the beam (repeats); end: its flare on the floor.                             |
| `whip.png`          | 384×128: start, middle (repeats), end | across the hazard, 18 px tall        | Fernaconda             | A lashing green vine. Start and end: leafy curled tips; middle: the vine (repeats).                                                     |
| `saw.png`           | 384×128: start, middle (repeats), end | across the hazard, 24 px tall        | Sawpecker              | A horizontal chainsaw slash. Start and end: fading spark trails; middle: a blurred blade streak (repeats).                              |
| `bite.png`          | 128×128: bite                         | centred, band 1.33:1                 | Plungeranha            | A pair of snapping jaws full of sharp teeth, mid-chomp.                                                                                 |
| `jet.png`           | 384×128: start, middle (repeats), end | across the hazard, 16 px tall        | Filtortoise            | A high-pressure water jet. Start: a splash at the nozzle; middle: the stream (repeats); end: the spray tip.                             |
| `swipe.png`         | 128×128: swipe                        | centred, band 1.1:1                  | Broomeater             | A curved yellow slash arc, like a broom swept fast.                                                                                     |
| `snap_trap_set.png` | 256×128: open, shut                   | on the floor, band 2:1               | Snaprat                | A wooden mousetrap lying on the floor. Frame 1: set and open; frame 2: snapped shut.                                                    |
| `soap.png`          | 384×128: start, middle (repeats), end | along the floor, 8 px tall           | Squeegoati             | A thin streak of soapy water on the floor. Start and end: rounded ends; middle: suds and bubbles (repeats).                             |
| `paint_puddle.png`  | 128×128: paint_puddle                 | on the floor, band 4:1               | Paintant               | A flat, glossy puddle of hot-pink paint seen from a low angle.                                                                          |
| `shock_ring.png`    | 128×128: shock_ring                   | centred, band 5:1                    | Stoplight Rhea         | A flat ring of red electricity on the ground, seen from a low angle, crackling.                                                         |
| `lightning.png`     | 384×128: start, middle (repeats), end | top to bottom, as wide as the hazard | Pylonkey               | A lightning bolt from the sky. Start: a crackle at the top; middle: the zig-zag bolt (repeats); end: the flash where it hits the floor. |
| `chop.png`          | 384×128: start, middle (repeats), end | along the floor, 14 px tall          | Laddertis              | A telescoping metal ladder slammed along the floor. Start: its base; middle: rungs (repeats); end: a hooked claw, pointing right.       |
