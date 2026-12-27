# Friend sheets

One sheet per friend, saved as `<id>.png`: `flaviane`, `maris`, `didigo`, `bia`, `mariana`, `marcelo`, `drica`, `astephanie`, `kavis`, plus the Extended Roster's `alessia`, `liana` and `mateus`. Missing sheets use the procedural figure.

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells:

  | Row | Col 1     | Col 2     | Col 3     | Col 4        |
  | :-- | :-------- | :-------- | :-------- | :----------- |
  | 1   | idle      | run1      | run2      | dash         |
  | 2   | jump_rise | jump_peak | jump_fall | jump_land    |
  | 3   | bomb      | hurt      | down      | cheer        |
  | 4   | caged1    | caged2    | portrait  | portrait_sad |

- **Background:** transparent, or solid `#FF00FF` magenta (keyed out when the top-left pixel is magenta).
- **Facing:** right. The game mirrors the sheet when the friend turns.
- **Placement:** feet on the red floor guide (4 px above the bottom); the body roughly fills the dashed cyan hitbox (16×34 game px; one cell covers 52 game px).
- **No gun:** the game draws each friend's weapon (from `assets/guns/guns.png`) on top of idle and run, rotated to the auto-aim angle (0°, 35° or 80°). The other poses are gunless.

## The cells

- **jump_rise / jump_peak / jump_fall / jump_land:** a four-frame jump. Take-off with arms up, knees tucked at the top, legs reaching down on the way down, then a short squat on landing. Keep the feet on the floor guide in every cell; the game lifts the sprite into the air. A freed friend already plays them when they hop out of the broken cage; the player can't jump (yet).
- **bomb:** mid-throw, arm over the head (shown for a moment after each bomb).
- **hurt:** recoiling from a hit. **down:** lying on the floor (out of lives).
- **caged1 / caged2:** crying, alternated while the friend waits at the end of a stage. Draw the friend only: the game draws the birdcage on top.
- **cheer:** arms up, after a rescue and when a stage is won.
- **portrait:** a front-facing head-and-shoulders bust that fills the whole cell (no floor). Used on the character select, the clear card and the story slides.
- **portrait_sad:** the same bust, crying (brows up, frown, tears). Story slides show it behind gold bars while the friend is still caged.

Shorter sheets still work (for example only row 1, 512×128): any cell you leave out, empty or transparent falls back to the procedural frame.

## Birdcage

Optional `../fx/birdcage.png` replaces the procedural cage (bars, dome and base, drawn over the crying friend). Square, any resolution (256×256 is plenty): it's drawn about 67 game px wide with its bottom edge at the cage base, so leave transparent gaps between the bars and keep the cage roughly in the middle 45% of the width (the 30×46 hit box). The chain above is still drawn by the game.

`_template/player.png` is the labeled guide (`yarn templates:metralhadores`).
