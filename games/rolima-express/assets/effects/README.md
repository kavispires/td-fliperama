# Effects sheet

Drop-in art for the particles and status effects. Without `effects.png`, the renderer draws every effect
procedurally (`src/renderer/effectArt.ts`). With it, each cell that has any non-transparent pixel replaces
only its own effect; leave a cell fully transparent to keep the procedural look.

## File

- `effects.png`: one sheet, a **4 × 2 grid** of square cells, in this order (left to right, top to bottom):
  1. **spark**: a streak, pointing right (the game turns it along the spark's motion);
  2. **debris**: a chip of wreckage (the game spins it);
  3. **puff**: a dust or snow cloud;
  4. **star**: a twinkle;
  5. **ring**: a burst ring (the game grows it);
  6. **confetti**: one paper strip (the game spins it);
  7. **dizzy**: one dizzy star (three orbit a stunned rival's head);
  8. **shield**: the Spark Shield bubble (the game stretches it over the car).
- Recommended 128×128 px per cell (a 512×256 sheet); any multiple of 32 px per cell works. Transparent
  background.

## Colour

- Cells 1–6 are **tinted** with each effect's colour (gold coin sparks, brown barrel debris, the theme's wheel
  sparks…), so paint them **white and greys**: white takes the full colour, grey darkens it.
- Cells 7 and 8 are drawn in their own colours.

## Framing

- The game fits the dashed square in the middle of each cell (26 of the 32 logical pixels) to the effect's
  size, so leave a little margin around the art. Each effect is centred on the cell centre.
- The game fades every effect over its life.

## Template

Run `yarn templates:rolima-express` to regenerate the labeled #FF00FF guide in `_template/effects.png`: a faint
copy of the procedural art, the cell borders, names, centres and the dashed art span (cyan). Paint over a
copy, clear the magenta and the guides, and save it here as `effects.png`. The game ignores `_template/`.

The file is picked up automatically (`import.meta.glob`) and preloaded behind the loading screen. Restart the
dev server after adding it.
