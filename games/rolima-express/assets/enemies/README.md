# Enemy sprites

Drop-in art for the enemy carts and critters. Without a sprite, the renderer draws a placeholder design
(`src/renderer/enemies.ts`), so every file here is optional.

## File

- One PNG per enemy kind: `assets/enemies/<kind>.png`, where `<kind>` is one of
  - `cruiser` – a round-topped cart that rolls ahead of you (stomp it);
  - `spring_cruiser` – a cruiser with a springboard on its roof (stomp it for an extra-high bounce);
  - `drifter` – a floating critter hovering above the track (stomp it mid-air, or ride under it);
  - `tosser` – a cart that tosses barrels back down the track (stomp it);
  - `spiky` – a spike-topped cart that **cannot** be stomped (jump over it). Make the spikes obvious.
- **One frame**, square (1:1). Recommended 128×128 px; any multiple of 32×32 works. Transparent background.

## Framing

- The enemy faces **right** (it cruises the same way as the player).
- The game draws the sprite at 32×32 logical pixels, centred horizontally on the enemy, with the sprite's
  **bottom edge on the rail** (the bottom ~6 % of the image is where the wheels touch). Its hitbox is about
  26×20 logical pixels around the centre of the lower two thirds, so keep the stompable top round and inside
  that box.
- Defeated enemies are drawn flipped upside down and spun by the game; no extra frames are needed.

## Templates

Run `yarn templates:rolima-express` to regenerate the labeled #FF00FF guides in `_template/<kind>.png`: a faint
copy of the procedural art, the cell borders, the rail line (red) and the guides (cyan; the spiky hitbox is red).
Paint over a copy, clear the magenta and the guides, and save it here as `<kind>.png`. The game ignores
`_template/`.

New files are picked up automatically (`import.meta.glob`) and preloaded behind the loading screen. Restart
the dev server after adding the first file to the folder.
