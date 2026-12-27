# Course props

Each cup's exclusive roadside props, one sheet per cup. Props shared between cups are on `../objects/`.

- **Cell:** 128×128 px, transparent or `#FF00FF` background; props stand on the line at y = 116, centred on x = 64.
- **Wide frames** (`flaviane_banner`, `sponsor_barrier`) span two cells (256×128): paint across both, standing on the same line, centred on x = 128 of the pair. The cell they spill into is left blank.
- Cells marked _(spare)_ are unused.

| File          | Size    | Frames, left to right, top to bottom                                                                                                                                                        |
| ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cup_1.png`   | 512×384 | `tire_stack` · `soccer_goal` · `marigold_cluster` · `terracotta_planter` / `garden_arch` · `beach_umbrella` · `coconut_palm` · `surfboard` / `beach_ball` · _(spare)_ × 3                   |
| `cup_2.png`   | 512×384 | `flaviane_banner` (2 cells) · `chalkboard_menu` · `caixa_dagua` / `laundry_facade` · `samambaia` · `checkered_pylon` · `racing_light` / `sponsor_barrier` (2 cells) · _(spare)_ · _(spare)_ |
| `cup_3.png`   | 512×384 | `mandacaru` · `wagon_fence` · `hay_bale` · `storm_tree` / `tesla_coil` · `stage_truss` · `snowy_pine` · `gift_boxes` / `snowman` · _(spare)_ × 3                                            |
| `cup_4.png`   | 512×384 | `d6_pillar` · `d6_tree` · `crystal_cluster` · `crystal_tree` / `tarot_card` · `magma_spire` · `flaming_barrel` · `dead_tree` / _(spare row)_                                                |
| `rainbow.png` | 512×128 | `arcade_cabinet` · `neon_totem` · `crt_stack` · _(spare)_                                                                                                                                   |

Which course uses what:

- **Cup 1:** Soccer Pitch (tire stack, soccer goal), Marigold Hollow (marigolds, terracotta planter, garden arch), Coconut Boardwalk (beach umbrella, coconut palm, surfboard; the beach ball is its rolling hazard).
- **Cup 2:** Espresso Boulevard (Flaviane banner, chalkboard menu), Morro Sprint (caixa d'água, laundry façade, samambaia), Circuit Plaza (checkered pylon, racing light, sponsor barrier).
- **Cup 3:** Rural Lands (mandacaru, wagon-wheel fence, hay bale; hay bales are also road obstacles), Thunderboard Speedway (storm tree, tesla coil, stage truss), Frost Ring Arena (snowy pine, gift boxes, snowman).
- **Cup 4:** Critical Roll Keep (d6 pillar, d6 tree), Amethyst Rift (crystal cluster, crystal tree, tarot card), Cinder Grudge Circuit (magma spire, flaming barrel, dead tree).
- **Rainbow:** Fliperama Prism (arcade cabinet, neon totem, CRT stack).

`_template/<cup>_<cols>x<rows>.png` are the labeled guides.

A named frame left blank in a sheet (e.g. `beach_ball` on a `cup_1.png` drawn before it existed) is drawn procedurally until you paint it.
