# Metralhadores — Weapon Balance & Biotônico Scaling Plan

> **How to use this file:** Drop this file into your repository (e.g., `games/metralhadores/balance_plan.md`). It translates the `yarn bench:metralhadores` (v2.0.12) findings into a **buff-only** balance pass: fix the multi-pellet `spreadDeg` bug first, give struggling base guns small feel tweaks so nobody drags at 0 bottles, and replace the flat Biotônico multipliers with **per-character upgrades** so all 12 friends stay distinct while landing at roughly the same all-around capacity at 3 Biotônicos ($100\%$).

## What shipped

Implemented with these changes from the plan below:

- **Simplified perks:** the trickiest tier-3 mechanics became plain stat boosts:
  - Drica's lingering fire trail → stronger, longer burn + range.
  - Mateus's every-4th-bullet pierce → damage + fire rate.
  - Mariana's kill splash → damage + another pierce.
  - Bia's star bounce → damage + blast.
- **Mariana's pierce-on-kill** is a plain "passes through 1 mutant" (`pierce: 1`).
- **Bia's splash was never broken:** stars explode on any hit and splash ignores the Jabutifiltro shell. Her misses came from the fan, which the spread fix solved.
- **Bigger base buffs than proposed.** The plan's numbers alone left Kavis at ×1.38 and Didigo at ×0.74 at 0 bottles, so the weak guns got more until the bands held. Kavis, Liana, AStephanie, Mateus and Flaviane are still untouched. Current values live in `src/engine/weapons.ts` (`WEAPONS`, `TONIC_UPGRADES`).
- **The benchmark grew `--tonic N`** and an **Overall** score. Overall averages Swarm smashed, Light smashed and Light kills/s against the field, leaving out the 9 mutants nobody survives without dashing. The result:
  - 0 bottles: ×0.85–×1.26 (target 0.8–1.3); see `benchmark.md`.
  - 3 bottles: ×0.91–×1.09 (target ±15%); see `benchmark-tonic3.md`.

---

## 1. Philosophy & Core Goals

- **No nerfs to top performers:** Leave **Kavis**, **Liana**, **AStephanie**, **Mateus**, and **Flaviane** untouched at base (0 Biotônicos). Their Biotônico upgrades remain fun and noticeable, but lean toward mobility, dash cooldown, utility, and modest damage rather than compounding runaway DPS.
- **Fix the math before buffing:** Almost every gun already sits around $56\text{--}68$ raw DPS on paper. The extreme benchmark gap comes from range, pierce/AoE, overkill on tiny enemies, and a `spreadDeg` bug hurting multi-pellet guns.
- **Preserve distinct identities:** At 3 Biotônicos, every friend should reach a comparable overall tier ($\pm 15\%$), while still peaking in different matchups (e.g., Drica/Kavis/Bia owning swarms, Mariana/Marcelo owning _Jabutifiltro_ and bosses, Liana/AStephanie owning flyers).

---

## 2. Step 1 — Fix the `spreadDeg` Bug First

In `games/metralhadores/src/engine/simulation.ts` (around line 336—verify the exact line in v2.0.12), multi-pellet guns currently multiply `spreadDeg` as the **spacing between each pellet** instead of the **total cone width**:

```ts
// Current: spreadDeg is multiplied per pellet
const fan = w.pellets > 1 ? (i - (w.pellets - 1) / 2) * w.spreadDeg : 0;

// Fix: treat spreadDeg as the total fan angle
const fan = w.pellets > 1 ? (i / (w.pellets - 1) - 0.5) * w.spreadDeg : 0;
```

### Why This Fixes the Biggest Outliers

- **Bia (`pellets: 4`, `spreadDeg: 26`):** Currently fires at $-39^\circ, -13^\circ, +13^\circ, +39^\circ$—a massive $78^\circ$ fan with a $26^\circ$ dead zone straight ahead. At $150\text{ px}$ away, the inner shots pass roughly $35\text{ px}$ above and below the target, missing short enemies completely (causing her to fall to _Tamanduá-Piaçava_, score $0\%$ on _Micadeira_, and stalemate _Jabutifiltro_).
- **Didigo (`pellets: 3`, `spreadDeg: 14`):** Currently fires at $-14^\circ, 0^\circ, +14^\circ$ (a $28^\circ$ fan), turning him into a slow $11\text{ dmg} \times 2/\text{s}$ pistol past point-blank ($0\%$ Swarm survival, $13\%$ smashed).

> **Splash check for Bia:** Confirm that Bia's `splashRadius` actually triggers when a star impacts a target or the floor. Right now she stalemates _Jabutifiltro_ at $0\%$, whereas Alessia and Marcelo both clear it via splash damage.

---

## 3. Accounting for Stationary Benchmark Bias

Keep these standing-still artifacts in mind when reading re-test numbers:

- **9 dash-check mutants kill everyone:** _Jacaré-Caixa_, _Samambacuri_, _Antena-Gavião_, _Pneu-Anta_, _Motomelo_, _Tatu-Botijão_, _Capiqueijo_, _Fogão-Onça_, and _Desentupiranha_ all have $0\%$ Light-pressure survival across all 12 friends. That is expected when dashing is disabled.
- **Short range looks worse than it plays:** _Drica_ ($145$), _Didigo_ ($185$), and _Maris_ ($220$) stalemate _Cervejego_ at $0\%\text{--}74\%$ purely because they cannot step underneath it. In Swarm, Drica is already **#3 overall** ($44\%$ smashed).
- **Shields require flanking:** _Jabutifiltro_ stalemates 9 of 12 friends ($0\%$) because only splash (Alessia, Marcelo) and armor-pierce (Mariana) bypass it from the front without dashing.

---

## 4. Step 2 — Small Base-Gun Tweaks (0 Biotônicos)

Update `games/metralhadores/src/engine/weapons.ts` with these targeted tweaks so struggling characters feel crisp immediately on Stage 1:

- **Untouched at base:** **Kavis**, **Liana**, **AStephanie**, **Mateus**, **Flaviane**.
- **Bia:**
  - Apply the `spreadDeg` fix and tighten total cone to `~20`.
  - Bump `pellets` to `5` (or keep `4` with a slightly higher `damage` / guaranteed center star so narrow targets always get clipped).
  - Confirm splash triggers on _Jabutifiltro_.
- **Didigo:**
  - Apply the `spreadDeg` fix and tighten total cone to `~16`.
  - Bump `range`: `185 -> 225`.
  - Bump `fireRate`: `2.0 -> 2.4`.
- **Drica:**
  - Bump `range`: `145 -> 185`.
  - Slightly increase `burnDps` so she stops stalling on single targets and mid-height flyers.
- **Mariana:**
  - Keep her punchy `52` damage sniper feel, but let shots **pierce through on kill** (carrying leftover damage—or piercing 1 enemy—into the target behind it) to eliminate massive overkill on _Queijinhos_ and _Tamanduás_.
  - Bump `fireRate`: `1.2 -> 1.4`.
- **Alessia:**
  - Bump `damage`: `30 -> 36` (or `fireRate`: `1.4 -> 1.6`) to raise her $42$ single-target DPS under Light pressure.
- **Marcelo:**
  - Bump `fireRate`: `0.9 -> 1.05`.
  - Slightly increase `projectileSpeed` on rockets to help against fast flyers and _Queijinhos_.
- **Maris:**
  - Bump `range`: `220 -> 250` so she can reach _Cervejego_ without stalemating (her $\times 1.2$ walk speed already carries her in real play).

---

## 5. Step 3 — Per-Character Biotônico Scaling (1–3 Bottles)

Currently, a flat `+1 ♥ / +10% damage / +5% speed` per Biotônico multiplies everyone by the same factor, keeping the power gap identical at 3 bottles.

Instead, **keep `+1 ♥` as the shared baseline** on every bottle, and replace the flat `+10% / +5%` with a per-character `TONIC_UPGRADES` table:

| Friend         | Role                  | Biotônico 1                                         | Biotônico 2                                 | Biotônico 3 (100% Cap)                                                       |
| :------------- | :-------------------- | :-------------------------------------------------- | :------------------------------------------ | :--------------------------------------------------------------------------- |
| **Kavis**      | Pierce specialist     | $+5\%$ speed, shorter dash CD                       | $+8\%$ damage                               | Slightly wider sonic beam (hits flyers easier), $+5\%$ speed                 |
| **Liana**      | Bouncy skirmisher     | $+5\%$ speed, shorter dash CD                       | $+8\%$ damage                               | $+1$ extra bounce ($2 \to 3$), slightly faster projectile                    |
| **AStephanie** | Homing burst          | $+8\%$ damage                                       | Shorter dash CD, $+10\%$ projectile speed   | $+10\%$ damage, stronger homing on burst                                     |
| **Mateus**     | Heavy bullet hose     | $+10\%$ speed (eases $\times 0.85$), $+10\%$ damage | $+15\%$ fire rate                           | Every 4th bullet **pierces 1 enemy** (fixes Swarm)                           |
| **Flaviane**   | Balanced all-rounder  | $+15\%$ fire rate                                   | $+15\%$ damage                              | $+10\%$ range, bullets **pierce 1 enemy**                                    |
| **Maris**      | High-speed SMG        | $+15\%$ fire rate, $+25$ range                      | $+15\%$ damage, shorter dash CD             | **Ricochet rounds** (`bounces: 1`) for swarm coverage                        |
| **Alessia**    | Bouncing grenadier    | $+15\%$ fire rate, $+1$ bounce                      | $+20\%$ splash radius                       | $+25\%$ damage, faster grenade arc                                           |
| **Marcelo**    | Heavy bazooka         | $+20\%$ fire rate, $+20\%$ rocket speed             | $+25\%$ splash radius                       | **Nat-20 crit every 4th shot** (was 6th), $+15\%$ damage                     |
| **Drica**      | Short-range pyro      | $+35$ range, $+15\%$ damage                         | $+20\%$ fire rate, stronger burn            | **Lingering fire trail** (briefly damages enemies behind the first)          |
| **Didigo**     | Spread shotgun        | **`+1` pellet** ($3 \to 4$), $+25$ range            | $+20\%$ fire rate, $+10\%$ speed            | **`+1` pellet** ($4 \to 5$, stays tight), $+15\%$ damage                     |
| **Mariana**    | Armor-pierce sniper   | $+20\%$ fire rate                                   | **`+1` extra pierce** on every shot         | $+30\%$ damage, kills trigger a **small burst splash** (clears _Queijinhos_) |
| **Bia**        | Confetti burst cannon | $+20\%$ fire rate, $+25$ range                      | **`+1` star pellet**, $+30\%$ splash radius | $+25\%$ damage, stars **bounce once** into a second mini-pop                 |

### Suggested Data Shape

```ts
export type TonicTierBonus = {
  damageMult?: number;
  fireRateMult?: number;
  rangeAdd?: number;
  rangeMult?: number;
  moveSpeedMult?: number;
  dashCooldownMult?: number;
  projectileSpeedMult?: number;
  pelletsAdd?: number;
  bouncesAdd?: number;
  splashRadiusMult?: number;
  pierceAdd?: number;
  beamWidthMult?: number;
  homingMult?: number;
  burnDpsMult?: number;
  critEveryN?: number; // e.g. Marcelo: 4
  pierceEveryN?: number; // e.g. Mateus: 4
  pierceOnKill?: boolean; // Mariana base / upgrade
  killSplashRadius?: number; // Mariana tier 3
  lingeringTrail?: boolean; // Drica tier 3
  labelKey: string; // short UI/i18n hint when picking up Biotônico
};

export type TonicUpgradeTable = Record<CharacterId, [TonicTierBonus, TonicTierBonus, TonicTierBonus]>;
```

Compute a friend's effective weapon stats via a single helper `getEffectiveWeapon(characterId, tonicLevel)` (stacking tiers `0..tonicLevel - 1` deterministically) so both gameplay and the benchmark share the exact same math.

---

## 6. Step 4 — Benchmark & Verification Targets

Update `yarn bench:metralhadores` with two small additions:

1. **`--tonic=0|1|2|3` flag:** Starts every friend with the requested Biotônico tier (applying `getEffectiveWeapon` and max hearts) so you can measure both the base game and the $100\%$ cap.
2. **Filtered summary line:** Add a summary line comparing **Light** and **Swarm** _excluding_ the 9 unavoidable dash-check mutants so real gun differences aren't buried under guaranteed stationary deaths.

### Target Balance Bands

- **At `--tonic=0`:** Everyone sits within roughly **$0.8\times\text{--}1.3\times$** of the average (down from $0.32\times\text{--}1.79\times$), with zero broken matchups like Bia's $0\%$ on _Micadeira_.
- **At `--tonic=3`:** Everyone lands within roughly **$\pm 15\%$** of each other overall, while keeping their distinct matchup strengths.

---

## 7. Ready-to-Paste Copilot Prompt

> Read `games/metralhadores/balance_plan.md`. Implement the weapon balance pass and per-character Biotônico scaling without nerfing any top-tier characters:
>
> 1. **Fix `spreadDeg` (`src/engine/simulation.ts`):** Update multi-pellet fan calculation so `spreadDeg` represents the total cone width (`(i / (w.pellets - 1) - 0.5) * w.spreadDeg`) instead of per-pellet spacing. Verify Bia's `splashRadius` triggers properly on impact (including against _Jabutifiltro_).
> 2. **Base-gun tweaks (`src/engine/weapons.ts`):** Apply the 0-Biotônico adjustments from Section 4 for Bia, Didigo, Drica, Mariana (including pierce-on-kill / leftover damage), Alessia, Marcelo, and Maris. Leave Kavis, Liana, AStephanie, Mateus, and Flaviane untouched.
> 3. **Per-character Biotônico scaling:** Keep `+1 ♥` per bottle as the shared baseline, and replace the flat `+10% damage / +5% speed` multiplier with `TONIC_UPGRADES` and a `getEffectiveWeapon(characterId, tonicLevel)` helper matching the 12-character table in Section 5. Implement the new upgrade hooks (`pierceEveryN`, `killSplashRadius`, `lingeringTrail`, `beamWidthMult`, `homingMult`, `critEveryN` override) cleanly in the engine, and show a short localized (EN/PT-BR) callout when picking up a Biotônico.
> 4. **Benchmark flag:** Add a `--tonic=0|1|2|3` CLI flag to `yarn bench:metralhadores`, plus a filtered summary line excluding the 9 unavoidable dash-check mutants.
> 5. Add/update Vitest tests for multi-pellet fan angles, `getEffectiveWeapon` stacking, pierce-on-kill, and `pierceEveryN`. Do not commit yet; verify lint, typecheck, tests, and build pass.
