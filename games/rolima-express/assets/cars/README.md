# Coaster-car sheets

Drop-in art for the coaster car. Without a sheet, the renderer draws the car procedurally
(`src/renderer/carArt.ts`), so every file here is optional, and each one replaces only its own car.

## Files

- `player.png`: your car.
- `golden.png`: your car once the Golden Car is unlocked and switched on.
- `rival_1.png` … `rival_5.png`: the derby rivals' carts (red, green, purple, blue, amber).

## Sheet

- **3 cells side by side**, equal width, in this order:
  1. **seat backs**: drawn _behind_ the riders;
  2. **body**: tub, lap bar, decals and chassis, drawn _over_ the riders' laps (leave the wheel hubs empty);
  3. **wheel**: one wheel, centred in the cell. The game draws it at both hubs and spins it.
- Each cell is **3:2** (width:height). Recommended 192×128 px per cell (a 576×128 sheet); any multiple of 48×32
  works. Transparent background.

## Framing

- The car faces **right** (the direction of travel). Under ceiling rails the game flips it upside down.
- The game draws each cell at 48×32 logical pixels. In cells 1 and 2 the **car's centre** sits **50 % across
  and 56.25 % down** (pixel 96, 72 in a 192×128 cell).
- Rider hips sit at (−9, −2) and (5, −2) logical pixels from that centre; the wheel hubs sit at (±12, 9.5), with a
  3.2 px radius. The rail touches the bottom of the wheels.

## Templates

Run `yarn templates:rolima-express` to regenerate the labeled #FF00FF guides in `_template/<id>.png`: a faint
copy of the procedural art, the cell borders, the rail line (red), and the rider hips and wheel hubs (cyan).
Paint over a copy, clear the magenta and the guides, and save it here as `<id>.png`. The game ignores
`_template/`.

New files are picked up automatically (`import.meta.glob`) and preloaded behind the loading screen. Restart
the dev server after adding the first file to the folder.
