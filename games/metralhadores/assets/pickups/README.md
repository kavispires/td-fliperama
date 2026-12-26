# Pickups sheet

One sheet for every pickup, saved as `pickups.png`. Missing cells use the procedural art.

- **Size:** 512×128 px, a 4×1 row of 128×128 cells:

  | Cell 1 | Cell 2 | Cell 3     | Cell 4    |
  | :----- | :----- | :--------- | :-------- |
  | heart  | bomb   | brigadeiro | biotonico |

- **Background:** transparent, or solid `#FF00FF` magenta.
- **Placement:** the item stands on the red line at the bottom of its cell and is drawn about 26 game px wide (a friend is 34 px tall), so keep shapes bold and readable. The game bobs it, blinks it before it fades and adds a pulsing glow behind the Biotônico.

## The cells

- **heart:** health, +2 HP (+500 points at full health).
- **bomb:** +1 bomb, up to 3 (+500 points when full).
- **brigadeiro:** TURBO, 10 s of faster fire and bigger bullets.
- **biotonico:** a Biotônico Fontoura bottle. A permanent boost for the friend who drinks it (one more heart, +10% damage, +5% run speed), up to 3 times per friend, one bottle per stage per friend, at most once per run. The boost is kept only if that friend clears the stage. It never fades.

`_template/pickups.png` is the labeled guide (`yarn templates:metralhadores`).
