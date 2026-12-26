# Boss sheets

One sheet per boss, saved as `<id>.png`: `boi_boteco`, `mega_carrinhao`, `kombi_gamba`, `barata_bueiro`, `lampiao_aranha`, `picaserra`, `urubu_churrasqueira`, `siridificador` and `yvolanda`.

- **Size:** 512×256 px, the same 4×2 layout as the mutants (see `../enemies/README.md` for what each cell is):

  | Row | Col 1   | Col 2 | Col 3   | Col 4    |
  | :-- | :------ | :---- | :------ | :------- |
  | 1   | move1   | move2 | attack1 | attack2  |
  | 2   | attack3 | burst | remains | portrait |

- **Background:** transparent, or solid `#FF00FF` magenta.
- **Facing:** left, like the mutants; feet on the red floor guide; one cell covers 1.5× the hitbox's longer side (see each `_template/<id>.png`).
- **portrait** is the boss's trophy on the stage's story slide (a gold plaque in the placeholder art).

## Yvolanda

Same layout as the others. She floats (her hitbox's bottom hovers above the floor), so draw her airborne: the floor guide marks where her shadow falls. Her **portrait** shows on the prologue and tower slides, and her **burst** on the ending slide where she's blasted into the sky. She never leaves **remains** (the finale launches her away), but fill the cell anyway for consistency.
