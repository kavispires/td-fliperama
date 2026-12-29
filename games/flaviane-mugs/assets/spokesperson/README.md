# Spokesperson cam sprite sheet

The LIVE cam in the corner of the map draws Flaviane procedurally (`src/art/Spokesperson.tsx`).
To use hand-made art instead, drop a sprite sheet at `assets/spokesperson/flaviane.png`. The game picks it up automatically.

- Size: 1000×200 px, one row of five 200×200 cells.
- Cell order: `idle`, `combo`, `miss`, `frenzy`, `one_star`.
- The cam crops each cell to a head-and-shoulders shot, so keep her face centered.

Run `yarn templates:flaviane-mugs` to regenerate the labeled guide at `_template/flaviane.png`.
