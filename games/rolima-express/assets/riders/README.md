# Rider sprite sheets

Drop-in art for the friends riding the coaster car. Without a sheet, the renderer draws the friend
procedurally (`src/renderer/riders.ts`, looks in `src/renderer/looks.ts`), so every file here is optional.

## File

- One PNG per friend: `assets/riders/<id>.png`, where `<id>` is a friend id from `src/engine/characters.ts`
  (`bia`, `astephanie`, `alessia`, `kavis`, `didigo`, `drica`, `marcelo`, `maris`, `mateus`, `flaviane`,
  `mariana`, `liana`) or a chase villain (`yvolanda`, `kafladidristemarmaris`).
- **3 frames side by side**, equal width, in this order:
  1. **riding** – hands on the lap bar, looking ahead;
  2. **hands up** – airtime, both arms raised, big smile;
  3. **scared** – hit or falling, wide eyes, open mouth.
- Each frame is **3:4** (width:height). Recommended 96×128 px per frame (a 288×128 sheet); any multiple of
  24×32 works. Transparent background.

## Framing

- Upper body only: the car's tub covers everything below the hip.
- The rider faces **right** (the direction of travel).
- The **hip point** (where the body meets the seat) sits **50 % across and 87.5 % down** each frame
  (pixel 48, 112 in a 96×128 frame). The game draws each frame at 24×32 logical pixels with that point on the
  seat.

## Templates

Run `yarn templates:rolima-express` to regenerate the labeled #FF00FF guides in `_template/<id>.png`: a faint
copy of the procedural art, the cell borders, the rail line (red) and the guides (cyan; the spiky hitbox is red).
Paint over a copy, clear the magenta and the guides, and save it here as `<id>.png`. The game ignores
`_template/`.

New files are picked up automatically (`import.meta.glob`) and preloaded behind the loading screen. Restart
the dev server after adding the first file to the folder.
