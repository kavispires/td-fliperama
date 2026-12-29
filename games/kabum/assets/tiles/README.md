# Arena tiles

One sheet per arena: `courtyard.png`, `factory.png`, `frost.png`, `temple.png`, `swamp.png`, `castle.png`, `cave.png`, `volcano.png`. The game picks them up automatically; a missing one falls back to procedural tiles.

- **Size:** 512×256 px, a 4×2 grid of 128×128 cells, drawn at 32×32 in the arena.
- **Background:** opaque. Tiles are not chroma-keyed, so magenta stays magenta.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                                                       |
| --- | ------------------------------------------------------------------------------------------- |
| 1   | `floor_a` · `floor_b` (checker alternate) · `hard_wall` (pillar) · `soft_block` (breakable) |
| 2   | `border_wall` · `sudden_death_block` · `special_tile_1` · `special_tile_2`                  |

`special_tile_1` is the arena's gimmick tile: the conveyor belt (Factory, drawn flowing right; the game rotates and scrolls it), ice (Frost), warp pad A (Temple), mud (Swamp), the catapult pad (Castle, drawn launching right; the game rotates it), a lantern (Cave) or the cold vent grate (Volcano). `special_tile_2` is warp pad B in Temple, the sprung catapult in Castle (shown just after a launch) and the glowing grate in Volcano (telegraph and eruption). Courtyard sprinkles `special_tile_1`, and Frost, Swamp (lily pads) and Cave (crystals) sprinkle `special_tile_2`, on a few floor tiles as decoration.

`_template/theme_4x2.png` is the labeled guide; regenerate it with `yarn templates:kabum`.
