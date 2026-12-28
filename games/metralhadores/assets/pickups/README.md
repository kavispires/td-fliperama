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
- **biotonico:** a Biotônico Fontoura bottle: a permanent level for the friend who drinks it (one more heart plus that friend's own upgrade), up to 3 levels per friend. A bottle drops in the walk after every 2 ambushes the friend wins (counted across runs), at most one per stage per friend and never on the stage they debuted on. It never fades, and it's kept for good only if that friend clears the stage. Friends also earn free levels by smashing mutants (350 campaign kills, then 850 counting Trophy Room hordes) and from a Megamix's first clear on the Classic Roster.

`_template/pickups.png` is the labeled guide (`yarn templates:metralhadores`).
