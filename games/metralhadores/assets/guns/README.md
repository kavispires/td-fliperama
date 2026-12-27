# Guns sheet

Every friend's gun on one sheet, saved as `guns.png`. Missing cells use the procedural art.

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells (an older 512×384 sheet still works; row 4 then stays procedural):

  | Row | Col 1    | Col 2   | Col 3        | Col 4        |
  | :-- | :------- | :------ | :----------- | :----------- |
  | 1   | flaviane | maris   | didigo       | bia          |
  | 2   | mariana  | marcelo | drica        | astephanie   |
  | 3   | kavis    | muzzle  | muzzle_sonic | muzzle_flame |
  | 4   | alessia  | liana   | mateus       | (empty)      |

- **Background:** transparent, or solid `#FF00FF` magenta.
- **Guns:** lying flat, pointing right. The friend's hand goes on the red cross and the barrel runs along the cyan line, ending near the right edge. One cell covers 28 game px (a friend is 34 px tall), so keep shapes chunky. The game rotates the gun to the auto-aim angle (0°, 35° or 80°) and mirrors it when the friend turns. It's drawn on idle and run; the other poses are gunless.
- **Muzzle flashes:** centred on the cross, pointing right. They flash at the barrel's tip for a split second after each shot, about 16 game px wide. `muzzle_sonic` is Kavis's, `muzzle_flame` is Drica's, and everyone else uses `muzzle`.

## The guns

- **flaviane:** Assault Rifle, a carbine built around a steel thermos, firing hot coffee-bean tracers.
- **maris:** Dual SMGs, twin machine pistols.
- **didigo:** Tri-Shotgun, with a three-prong benjamin (T-plug) muzzle.
- **bia:** Confetti Star Cannon, a royal-blue circus cannon with red stripes and a gold bell, spraying confetti stars. (The current `guns.png` still has her old soccer launcher in this cell; redraw it.)
- **mariana:** Harpoon Sniper, firing steel spikes.
- **marcelo:** Bazooka, firing D20 rockets.
- **drica:** Flamethrower, with orange-purple fire.
- **astephanie:** Burst Rifle, firing razor playing cards.
- **kavis:** Piercing Rifle, firing sonic beams.
- **alessia** (Extended Roster): Grenade Launcher, Bia's old soccer-ball launcher in hot pink.
- **liana** (Extended Roster): Gumball Pop-Blaster, a pastel gumball machine on a blaster grip.
- **mateus** (Extended Roster): Heavy Minigun, a white six-barrel minigun with a belt feed.

`_template/guns.png` is the labeled guide (`yarn templates:metralhadores`).
