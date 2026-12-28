# Stage backdrops

Each stage scrolls four parallax layers. Drop an image into `stages/<stage>/` to replace one layer; any layer without an image keeps the procedural art, so you can replace them one at a time.

| File                  | Scrolls       | What goes there                                       |
| --------------------- | ------------- | ----------------------------------------------------- |
| `sky.png` / `sky.jpg` | fixed         | The sky or back wall. Opaque.                         |
| `far.png`             | 0.15× camera  | Distant skyline, cave walls, factory roof.            |
| `mid.png`             | 0.45× camera  | Buildings, pillars, trees, shelves.                   |
| `ground.png`          | with the feet | The floor band below the floor line, plus foreground. |

- **Stages:** `street`, `store`, `parking`, `feira`, `sewer`, `cave`, `wood`, `metro`, `junkyard`, `factory`, `obra`, `tower` (`feira`, `metro` and `obra` are the Megamix stages).
- **Height:** 720 px (2× the 360 px view). **Width:** 960 px, or any wider width for less repetition. Each layer repeats horizontally, so make its left and right edges meet seamlessly. The sky does not scroll; only its left 960 px show.
- **Background:** `far`, `mid` and `ground` need transparency (or solid `#FF00FF` magenta, keyed out when the top-left pixel is magenta) so the layers behind show through.
- **Floor:** feet stand on y = 660. Paint the walkable ground below it in `ground.png`.
- **Guides:** `_template/<stage>.png` shows the procedural layers together with the floor line (red, y = 660), the top of the playfield (blue, y = 180; fliers and Yvolanda reach up there) and the HUD bands (shaded: hearts and score at the top, the boss bar (or a Megamix's final-horde bar) at the bottom).

`yarn templates:metralhadores` rewrites the guides.
