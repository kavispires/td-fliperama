# Balls & FX sheet

One sheet, saved as `balls_fx.png`. The game picks it up automatically; a missing sheet falls back to procedural art.

- **Size:** 512×640 px, a 4×5 grid of 128×128 cells. An older 512×512 sheet (rows 1–4) still works; row 5 is then drawn procedurally.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out automatically).
- **Placement:** each ball centered in its cell, about 100 px across with the LNEJ stripe.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                                   |
| --- | ----------------------------------------------------------------------- |
| 1   | `ball_bia` · `ball_drica` · `ball_flaviane` · `ball_didigo`             |
| 2   | `ball_kavis` · `ball_marcelo` · `ball_maris` · `ball_astephanie`        |
| 3   | `ball_mariana` · `ball_kafla_rainbow` · `ball_rookie` · `shadow_circle` |
| 4   | `chalk_puff` · `impact_spark` · `ref_flag` · `whistle_star`             |
| 5   | `ball_alessia` · `ball_liana` · `ball_mateus` · _(empty)_               |

`_template/balls_fx_4x5.png` is the labeled guide; draw over it. Regenerate it with `yarn templates:josistas`.
