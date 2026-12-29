# Mutant sheets

One sheet per mutant, saved as `<id>.png` (the IDs are in `src/engine/enemies.ts`, e.g. `piacava`, `tatubotijao`, `queijinho`). Missing sheets use the procedural cartoon.

- **Size:** 512×256 px, a 4×2 grid of 128×128 cells:

  | Row | Col 1   | Col 2 | Col 3   | Col 4    |
  | :-- | :------ | :---- | :------ | :------- |
  | 1   | move1   | move2 | attack1 | attack2  |
  | 2   | attack3 | burst | remains | portrait |

- **Tall mutants** keep the same 4×2 grid with taller cells: **Ema-Semáforo**, **Tuiuiú-Cano** and **Pinguim-Geladeira** use 128×256 cells (a 512×512 sheet); **Torre-Macaco**, **Louva-Escada** and **Marimbondo-Chaminé** 128×384 cells (512×768). Draw them at their true height, feet on the floor guide. Their portrait still fills the top 128×128 square of its cell (the trophy plaque); the rest of that cell can stay empty. Torre-Macaco's and Marimbondo-Chaminé's top third is their weak spot (double damage), so make their heads read clearly.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out when the top-left pixel is magenta).
- **Facing:** left, toward the player (the portrait can face either way). The game mirrors frames as needed.
- **Placement:** the bottom of the mutant sits on the red floor guide; fliers and perched mutants use the same guide (the game lifts them). Each mutant's template shows its own dashed cyan hitbox: one cell covers 1.8× the hitbox's longer side.
- **Desentupiranha** is drawn only while it pops out of its puddle; **Samambacuri** uses the attack frames for its whip on the floor.

## The cells

- **move1 / move2:** the walk (or flight, or hop) cycle.
- **attack1:** the wind-up, shown during the 0.5 s warning flash before an attack.
- **attack2:** the strike itself (lunge, bite, spit, swipe).
- **attack3:** the recovery right after.
- **burst:** the moment of death, mid-explosion: bloated, cracking, goo bursting out. Shown for a split second where it died (in the air for fliers), before the goo and gibs fly.
- **remains:** what's left lying flat on the floor (husk, broken pieces, a puddle). Paint it flat on the floor guide. It stays a few seconds, or much longer with Exaggerated goo.
- **portrait:** a trophy for the story slides: the mutant mounted on a plaque, filling the cell (no floor).

Shorter sheets still work: any cell you leave out, empty or transparent falls back to the procedural frame.

`_template/<id>.png` are the labeled guides (`yarn templates:metralhadores`).
