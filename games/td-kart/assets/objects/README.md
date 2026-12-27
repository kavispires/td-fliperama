# Objects

Save as `objects.png`.

- **Size:** 512×640 px, a 4×5 grid of 128×128 cells, transparent or `#FF00FF` background.
- **Placement:** objects stand on the line at y = 116, centred on x = 64.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                          |
| --- | -------------------------------------------------------------- |
| 1   | `item_box_1` · `item_box_2` · `coin_spin_1` · `coin_spin_2`    |
| 2   | `soccer_ball` · `d20_pillar` · `coffee_cup` · `utility_pole`   |
| 3   | `botijao_gas` · `araucaria` · `churrasqueira` · `void_crystal` |
| 4   | `traffic_cone` · `lamp_post` · `plastic_chair` · `broad_tree`  |
| 5   | `giant_speaker` · _(spare)_ · _(spare)_ · _(spare)_            |

- Rows 2–5 are the props several courses share; `soccer_ball` is also the rolling ball hazard on Soccer Pitch.
- Each course's own props live on its cup's sheet in `../props/`; particles and item effects in `../effects/`.
- An older 512×384 file (rows 1–3) still works: rows 4–5 stay procedural until you add them.

`_template/objects_4x5.png` is the labeled guide.
