# Course floors

A custom floor replaces the procedurally baked one, saved as `<id>.png` or `<id>.jpg` directly in this folder: `soccer_pitch`, `marigold_hollow`, `coconut_boardwalk`, `espresso_boulevard`, `morro_sprint`, `circuit_plaza`, `rural_lands`, `thunderboard_speedway`, `frost_ring_arena`, `critical_roll_keep`, `amethyst_rift`, `cinder_grudge_circuit`, `fliperama_prism`.

- **Size:** 1024×1024 px (larger squares are scaled down), opaque, one pixel per world unit (north up).
- **Paint only the look.** Surfaces (road, offroad, boost pads, jumps, void) still come from the course
  data, so keep the road where the guide has it.
- `_template/<id>.png` is the baked floor of each course; paint over it. The Rainbow road's stripes cycle
  colours only in the baked version.
