# Objects sheet

Drop-in art for the track's pickups and props. Without `objects.png`, the renderer draws every object
procedurally (`src/renderer/objectArt.ts`). With it, each cell that has any non-transparent pixel replaces
only its own object; leave a cell fully transparent to keep the procedural look.

## File

- `objects.png`: one sheet, a **6 × 3 grid** of square cells, in this order (left to right, top to bottom):

  | #   | Cell     | #   | Cell               | #   | Cell                |
  | --- | -------- | --- | ------------------ | --- | ------------------- |
  | 1   | coin     | 7   | golden mug         | 13  | power: Slow-Mo      |
  | 2   | letter T | 8   | buddy barrel (♥)   | 14  | power: Balloon      |
  | 3   | letter A | 9   | rolling barrel     | 15  | Kafla crate         |
  | 4   | letter R | 10  | power: Magnet      | 16  | mystery box         |
  | 5   | letter D | 11  | power: Glitter Mug | 17  | mystery box, broken |
  | 6   | letter E | 12  | power: Nitro       | 18  | (unused)            |

- Recommended 128×128 px per cell (a 768×384 sheet); any multiple of 32 px per cell works. Transparent
  background.

## Framing

- The game draws each cell at **32×32 logical pixels, centred on the object**: the coin is about 9 px across,
  letters 14×16, barrels 18 px, the crate 22 px and the mystery box 26 px.
- Draw each object in its resting pose. The game adds the motion: it squashes the coin sideways to spin it,
  rotates the rolling barrel, bobs the pickups, and adds the glows, twinkles and the mystery box's shine.
- The broken mystery box stays on the track where the box was, centred the same way (draw it sitting on the
  cell's bottom area, like the template's ghost).

## Template

Run `yarn templates:rolima-express` to regenerate the labeled #FF00FF guide in `_template/objects.png`: a faint
copy of the procedural art, the cell borders, names and centres (cyan). Paint over a copy, clear the magenta
and the guides, and save it here as `objects.png`. The game ignores `_template/`.

The file is picked up automatically (`import.meta.glob`) and preloaded behind the loading screen. Restart the
dev server after adding it.
