# Flaviane Mugs / Xícaras Flaviane — Transformation Specification

> **How to use this file:** Drop this file into your repository under `games/flaviane-mugs/flaviane_mugs_spec.md`. It transforms the hidden `games/hotline-pizza/` prototype into cabinet #8: a 3 AM Polishop/QVC infomercial meets hypebeast Amazon fulfillment parody, where **Flaviane** builds an empire of luxury empty mugs as a secret-then-blatant plot to become **President of the United States**. Feed the **Phased Copilot Prompts** in Section 7 to GitHub Copilot one phase at a time.

> **TD Fliperama implementation notes** (decisions that override the text below):
>
> - **Save:** fresh key `flaviane-mugs:v1`; the old `hotline-pizza:v1` save is ignored.
> - **Engine ids:** internals keep the Hotline Pizza vocabulary (`toppingId`, `kitchens`, `police`, `blimp`, original city ids), so the simulation and balance (`yarn balance:flaviane-mugs`) are unchanged. All player-visible copy comes from `src/i18n/{content,text}.ts` (EN + PT-BR).
> - **Tiers:** generic Standard / Pro / Deluxe / Platinum for every product.
> - **Poster:** none yet; the hub card works without one. Drop it at `public/flaviane-mugs/poster.jpg` and add `poster` to the entry in `src/games.ts`. The title screen then shows it as the shared `TitleBackdrop` automatically (it's preloaded and only used if it loaded).
> - **PiP cam:** procedural SVG Flaviane (`src/art/Spokesperson.tsx`) with 5 expressions. A drop-in sheet at `assets/spokesperson/flaviane.png` replaces it (see `assets/spokesperson/README.md`; template via `yarn templates:flaviane-mugs`). The cam overlays the map's top-right corner and fades when something sits under it. The ticker overlays the bottom 22 px of the map.
> - **Campaign:** one unlock per stop, so all 16 products are owned after stop 12. Day 3 goes straight to the "BUT WAIT, THERE'S MORE!" unlock screen. Hub progress = stops cleared / 12.
> - **Friends:** no roster-reset modal; Alessia, Liana and Mateus only appear in Extended Roster mode (`shared/rosterMode.ts`).
> - **Menus:** house style (shared kit `Screen`/`Logo`/`MenuButton`/`Overlay`, theme tokens with a yellow accent and warm-brown ink). Title: the three modes one per line, then How to play · Demo · Settings. Language, mute and volumes live in the shared Settings dialog.
- **Volumes:** the game has no soundtrack, so the Music slider drives the jingles (the fanfares for Frenzy, the blimp, day complete and day failed) and Effects drives everything else.
- **Pause:** shared `PauseMenu`: Resume, Restart day, Settings, Quit to map.
- **Demo:** the balance bot (`src/engine/autopilot.ts`, shared with `fm-balance.mts`) plays a random mode, open stop and day with the player's best products. It never writes the save; any key, click or pad button returns to the title.

---

## 1. Overview, Branding & Broadcast Tone

### Core Joke

**"Hot" means gorgeous, iconic, and out of your league — never temperature.** A Flaviane Mug is a pure fashion accessory and status symbol (Stanley-cup mania meets a 3 AM Polishop broadcast meets an overly dramatic perfume commercial). Flaviane does not drink coffee because pouring actual liquid into a mug would ruin the aesthetic. Her presidential campaign has zero policy platform—just an unstoppable belief that she is too cool and too hot _not_ to run the country.

### Localized Titles & Taglines

- **English (EN):** **`Flaviane Mugs`**
  - **Main Tagline:** _"Because being hot is not an option."_
  - **Rotating Variations:** _"Because being sexy is not an option."_, _"Because being gorgeous is not an option."_, _"Because being popular is not an option."_
- **Portuguese (PT-BR):** **`Xícaras Flaviane`**
  - **Main Tagline:** _**"Porque ser sexy não é opção."**_
  - **Rotating Variations:** _**"Porque ser gostosa não é opção."**_, **_"Porque ser linda não é opção."_**, _**"Porque ser popular não é opção."**_

### Infomercial Broadcast Framing

Frame the `ScaledStage` like a tacky, overly loud home-shopping telethon styled in Flaviane's signature yellow (`#facc15`) and brown (`#78350f`):

- **"Live" PiP Spokesperson Cam:** Pin a small corner broadcast box showing Flaviane gripping her empty mug, reacting with different expressions on combos, missed orders, Frenzy, and 1-star reviews—complete with a blinking red `● LIVE` badge and fake hotline number (`1-800-FLAVIANE` / `0800-XICARA`).
- **Scrolling Chyron Ticker:** Loop deadpan vanity disclaimers, tagline variations, and friend reviews along the bottom edge:
  - _"CALL IN THE NEXT 10 MINUTES! / LIGUE NOS PRÓXIMOS 10 MINUTOS!"_
  - _"WARNING: Pouring coffee inside voids the warranty and ruins your jawline."_
  - _"Strictly for holding dramatically in public. Do not actually drink from it."_
  - _"She doesn't even own a kettle. She owns the room."_
  - _"$9$ out of $10$ voters agree: carrying this mug makes you $40\%$ more attractive."_
  - _"12× SEM JUROS • PORQUE SER SEXY NÃO É OPÇÃO"_ (cycling _gostosa_, _linda_, _popular_).

### Mode & HUD Renames

- **3 Existing Game Modes:**
  - `speed` $\to$ **Limited Drop** / _Drop Limitado_ (orders racing before the timer hits zero)
  - `memory` $\to$ **Live Lookbook** / _Lookbook ao Vivo_ (memorize the call-in showcase)
  - `simon_says` $\to$ **VIP Waitlist** / _Fila VIP_ (dispatch orders in exact broadcast order)
- **HUD Terms:**
  - **Stars** $\to$ **Approval Rating** / _Aprovação_
  - **Master Chef Bonus** $\to$ **Landslide Bonus** / _Vitória Esmagadora_
  - **Blimp Phase (`blimp`)** $\to$ **Air Force Mug** / _Caneca Um_ (sweeps across the map dropping bonus campaign cash bags)
  - **Electoral Mugs Counter:** A fake campaign tracker climbing from `$0 \to 1{,}000$` across the 12 cleared stops (because 538 isn't enough).

---

## 2. 1-to-1 Engine Reskin & Customer Archetypes

Keep the existing _Pizza Frenzy_ simulation loop intact—only rename and reskin the visual concepts:

- **Kitchens (2–6 per map)** $\to$ **Packing Bays / Fulfillment Docks** (`kitchen_setup` becomes **"Stock the Broadcast"** / _"Monte a Vitrine"_). Delivery sprites become sleek cardboard boxes and yellow-and-brown hype vans.
- **Police Station** $\to$ **Loss Prevention / Fraud Desk** (route scammers here instead of shipping them free clout).

### The 11 Customer Archetypes (Same Mechanics)

| Engine Key        | EN / PT-BR Name                               | Existing Mechanic                                                                               |
| :---------------- | :-------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| `regular_a`       | **3 AM Viewer** / _Insone das 3h_             | Standard single order.                                                                          |
| `regular_b`       | **Prime Addict** / _Viciado em Prime_         | Orders double, pays double.                                                                     |
| `banker`          | **Celebrity Stylist** / _Stylist de Famosos_  | Auto-collects every tip on the map for $10\text{ s}$.                                           |
| `movie_star`      | **Influencer** / _Influenciador_              | Impatient, pays $\times 4$, drops a $\$500$ sponsor tip.                                        |
| `gossip`          | **WhatsApp Auntie** / _Tia do WhatsApp_       | Everyone waiting switches to the exact product she bought.                                      |
| `monk`            | **Unbothered Icon** / _Ícone Inabalável_      | Slows time to half speed for $8\text{ s}$ (everyone stops to stare at their aura).              |
| `clown`           | **Impulse Shopper** / _Comprador por Impulso_ | Scrambles everyone's waiting carts to other products.                                           |
| `policeman`       | **Fraud Moderator** / _Moderador de Fraude_   | Orders from the desk after busting a scammer ($\times 4$ payout).                               |
| `crank_caller`    | **Prank Caller** / _Trote_                    | Report for $\$500$; shipping breaks your combo.                                                 |
| `thief`           | **Porch Pirate** / _Ladrão de Encomenda_      | Report for $\$500$; shipping loses $\$150$ and half a star.                                     |
| `graffiti_artist` | **Jealous Hater** / _Hater Invejoso_          | Report for $\$500$; shipping slaps a giant `★☆☆☆☆ FLOP` sticker over that bay for $5\text{ s}$. |

---

## 3. The 12-Stop Presidential Campaign

Reuse the 6 existing map themes (`suburb`, `metro`, `beach`, `arctic`, `moon`, `mars`) inside `MapBackdrop.tsx` and `themes.ts` with light palette/label updates. Each stop remains 3 days; clearing a stop's Day 3 shows a 1-line broadcast blurb where Flaviane gets progressively less subtle, bumps the **Electoral Mugs** counter, and unlocks **1 of the 12 remaining products** (1-to-1 via the existing "pick 1 of 3" commercial-break screen, reaching $16/16$ on completion of Stop 12).

|   \#   | Theme    | Stop (EN / PT-BR)                                        | Bays | Vibe / Broadcast Gag                                    |
| :----: | :------- | :------------------------------------------------------- | :--: | :------------------------------------------------------ |
| **1**  | `suburb` | **Flaviane's Garage** / _Garagem da Flaviane_            |  2   | Local-access TV. _"Just a humble mug brand!"_           |
| **2**  | `suburb` | **Iowa Porch Circuit** / _Varandas de Iowa_              |  2   | Unlocks Fraud Desk. First-in-the-nation empty mugs.     |
| **3**  | `metro`  | **Midtown 0800 Studio** / _Estúdio 0800_                 |  3   | Full 3 AM infomercial lighting and fake applause.       |
| **4**  | `metro`  | **Hype Warehouse** / _Galpão do Hype_                    |  3   | Amazon-style fulfillment blitz for the latest drop.     |
| **5**  | `beach`  | **Miami TV Cove** / _Praia do Canal 3_                   |  4   | Peak late-night neon audience.                          |
| **6**  | `beach`  | **Malibu Sponsor Bay** / _Baía dos Publis_               |  4   | Influencers posing with visibly empty mugs.             |
| **7**  | `arctic` | **Aspen Fur-Coat Lodge** / _Chalé de Aspen_              |  4   | Luxury winter flexing. _"Still hot in the snow."_       |
| **8**  | `arctic` | **New Hampshire Primary** / _Primária na Neve_           |  5   | Snowy town halls. Stops pretending it's not a campaign. |
| **9**  | `metro`  | **Beltway Lobby Row** / _Corredor de D.C._               |  5   | Super PAC bulk mug orders.                              |
| **10** | `beach`  | **Mar-a-Caneca Resort** / _Resort Mar-a-Caneca_          |  5   | High-roller fundraiser gala.                            |
| **11** | `moon`   | **Lunar Precinct 09** / _Zona Eleitoral Lunar_           |  6   | Exporting the look (and annexing the absentee ballots). |
| **12** | `mars`   | **Mars Electoral Crater** / _Cratera Eleitoral de Marte_ |  6   | Inauguration live from Mars.                            |

---

## 4. The 16 Products (Pure Clout, Real Mechanics)

Trim the catalog from 26 toppings to **16 tighter products** (4 starters + 12 unlockables). Each product retains **4 upgrade tiers** (e.g., _Standard $\to$ Pro $\to$ Deluxe $\to$ Platinum_) and a localized `funFact` (glossy Flaviane quote + deadpan vanity/anti-coffee disclaimer).

Add an optional `perk` field on each product so the pre-day **"Stock the Broadcast"** screen becomes a real loadout choice. Every perk plugs directly into an existing knob in `simulation.ts`. Display a concise 1-line perk tag under each product during bay setup.

### 4 Starters (Day 1)

| ID            | Product (EN / PT-BR)                         | Mechanic                                          | Gag / Disclaimer                                               |
| :------------ | :------------------------------------------- | :------------------------------------------------ | :------------------------------------------------------------- |
| `classic_mug` | **Classic Flaviane Mug** / _Xícara Clássica_ | **Baseline** — balanced payout & stack.           | Just a mug with her face on it. Instant main-character energy. |
| `chrome_mug`  | **Mirrored Chrome Mug** / _Xícara Espelhada_ | **Express Van** — couriers move $+30\%$ faster.   | Reflects your face and blinds jealous onlookers.               |
| `clutch_mug`  | **Mini Clutch Mug** / _Mini Xícara Clutch_   | **$+1$ Stack Size** — holds $2/3/4/5$.            | Too tiny for liquid, too cute to leave at home.                |
| `velvet_mug`  | **Velvet-Grip Mug** / _Xícara de Veludo_     | **Extra Patience** — callers wait $+25\%$ longer. | People will gladly wait just to be seen holding one.           |

### 12 Unlockables (1 per City)

| ID             | Product (EN / PT-BR)                                 | Mechanic                                                                                          | Gag / Disclaimer                                             |
| :------------- | :--------------------------------------------------- | :------------------------------------------------------------------------------------------------ | :----------------------------------------------------------- |
| `xl_diva`      | **XL Diva Mug** / _Xícara Diva GG_                   | **$\times 1.4$ payout**, $-1$ max stack (min $1$).                                                | Makes your hands look delicate and your status massive.      |
| `glitter_mug`  | **Glitter-Shaker Mug** / _Xícara com Glitter_        | **Auto-Tip** — tips collect themselves automatically.                                             | No lid, no straw — just blinding sparkle.                    |
| `mug_shades`   | **Mug-Strap Shades** / _Óculos de Alça_              | **Chill Vibe** — delivery adds $+1.5\text{ s}$ patience to other callers.                         | Because eye contact is for people without a mug.             |
| `disco_mug`    | **Sequined Disco Mug** / _Xícara de Paetê_           | **Frenzy Spark** — counts $2\times$ toward filling the Frenzy bar.                                | Turns every grocery aisle into a red carpet.                 |
| `eau_de_flav`  | **Eau de Flaviane** / _Eau de Flaviane_              | **Long Tips** — tips stay on the map $2\times$ longer.                                            | Smells like pure confidence and faintly of glazed ceramic.   |
| `gold_lanyard` | **Gold-Chain Lanyard** / _Cordão de Ouro_            | **No Scramble** — buyers ignore Impulse Shopper scrambles.                                        | Wear your empty mug around your neck like a Grammy.          |
| `wind_fan`     | **Portable Wind Fan** / _Ventilador de Diva_         | **Overtime Heat** — extends active Frenzy $+1.5\text{ s}$ per delivery.                           | Blows your hair back dramatically whenever you enter a room. |
| `ring_light`   | **Selfie Ring Light** / _Ring Light de Selfie_       | **Bay Shield** — immune to Jealous Hater lockouts (`obscuredTimer`).                              | Nobody can call you a flop in flattering lighting.           |
| `silk_robe`    | **Silk & Faux-Fur Robe** / _Robe de Seda_            | **Approval Boost** — fast delivery restores $+0.5\text{ ★}$ (instead of $+0.25\text{ ★}$).        | For answering the door to receive more Flaviane Mugs.        |
| `vip_mug`      | **Rhinestone VIP Mug** / _Xícara VIP Strass_         | **Fraud Alert** — scammers ordering this flash a red warning ring right away.                     | Automatically detects people who aren't on the guest list.   |
| `mug_handbag`  | **Couture Mug Handbag** / _Bolsa Porta-Xícara_       | **PAC Fundraiser** — while stocked, Air Force Mug drops $+50\%$ cash; fraud reports pay $+\$150$. | A designer purse molded strictly to display one empty mug.   |
| `gold_mug`     | **24K Presidential Mug** / _Xícara Presidencial 24K_ | **$\times 1.75$ payout**, $-20\%$ patience.                                                       | Solid gold. Inauguration Day edition. Completely unusable.   |

> **Perk scope (as implemented):**
>
> - **Per product:** `courierSpeedMult`, `maxStackDelta` (clamped ≥ 1), `patienceMult` (applied when the order is created), `payoutMult`, `ignoreScramble`, `highlightScammers` and `fastApprovalBonus` only affect orders for that product.
> - **Day-wide:** `autoCollectTips`, `tipTtlMult`, `frenzyFillMult`, `frenzyExtendOnDeliver`, `globalPatienceOnDeliver`, `airForceCashMult` and `fraudReportBonus` apply all day while the product is stocked in any bay (`dayPerksFor` in `simulation.ts`). When several stocked products share a perk, booleans OR, multipliers multiply and additive bonuses sum.
> - **`immuneToObscure`** protects the bay stocked with `ring_light`.

### Suggested Perk Data Shape (`types.ts`)

```ts
export type ProductPerk = {
  courierSpeedMult?: number; // e.g. 1.3
  maxStackDelta?: number; // e.g. +1 or -1 (clamped >= 1)
  patienceMult?: number; // e.g. 1.25 or 0.8
  payoutMult?: number; // e.g. 1.4 or 1.75
  autoCollectTips?: boolean;
  globalPatienceOnDeliver?: number; // e.g. 1.5s
  frenzyFillMult?: number; // e.g. 2
  tipTtlMult?: number; // e.g. 2
  ignoreScramble?: boolean;
  frenzyExtendOnDeliver?: number; // e.g. 1.5s
  immuneToObscure?: boolean;
  fastApprovalBonus?: number; // e.g. 0.5
  highlightScammers?: boolean;
  airForceCashMult?: number; // e.g. 1.5
  fraudReportBonus?: number; // e.g. 150
  labelKey: string; // short 1-line i18n tag for bay setup
};
```

---

## 5. Friend Cameos & Extended Roster

- **Scrolling Chyron Reviews:** Mix 2–3 fake testimonials per friend into the bottom ticker (EN + PT-BR):
  - _"★★★★★ I just hold it empty in cafés and people offer me their seat — Kavis"_
  - _"★★★★★ Rolled a 1 on charisma, bought three, now I'm irresistible — Marcelo"_
  - _"★★★★★ She promised free circus funding if I leave 5 stars — Bia"_
  - _"★★★★★ 10/10, instantly hotter — F. (definitely not Flaviane)"_
  - Include lines for **Didigo**, **Drica**, **Mariana**, **AStephanie**, and **Maris**.
- **Extended Roster Support:** Read `tdfliperama:extended-roster` via `shared/rosterMode.ts`. When **ON**, automatically fold **Alessia**, **Liana**, and **Mateus** into the review ticker and endorsement pool (e.g., _"★★★★★ Even carrying the cardboard box got me past the velvet rope — Mateus"_, _"★★★★★ She said I'm still too young for politics, so she sold me the Mini Clutch Mug — Liana"_).
- **Skip Reset Prompt:** Because friend cameos are purely cosmetic, **skip** the `RosterResetModal` just like _Girls Pop!_.
- **City-Clear Endorsements:** Each city victory card picks a random active friend for a fake headline (_"Endorsed by Maris!"_ / _"Aprovado pela Maris!"_).

---

## 6. Repo Rename, Cuts & i18n Scope

1. **Directory & Route Rename:**
   - Move `games/hotline-pizza/` $\to$ `games/flaviane-mugs/`.
   - Add `public/flaviane-mugs/poster.jpg` (placeholder or final poster).
   - Switch `localStorage` save key to `flaviane-mugs:v1`.
2. **Hub & Build Config:**
   - In `src/games.ts`, widen `GameEntry.title` from `string` to `string | Localized<string>` so the hub renders **`Flaviane Mugs`** in EN and **`Xícaras Flaviane`** in PT-BR without touching the other 7 entries. Unhide the game (`hidden: false`) and set accent to `#facc15`.
   - Update the Vitest project entry in `vite.config.ts` (builds auto-discover `games/*`), rename `balance:hotline-pizza` $\to$ `balance:flaviane-mugs` in `package.json`, and update references in `src/Hub.test.tsx`, `README.md`, and `.github/copilot-instructions.md`.
3. **Remove Decorating Code Completely:**
   - Delete `BonusDecorate.tsx`, `bonusEngine.ts`, `bonusPresets.ts`, `PizzaDesigner.tsx`, and `Crust.tsx`.
   - Remove `customPizzas` from `useSaveStore.ts`, and remove `DESIGNER_UNLOCK_TOPPINGS` / `BONUS_*` from `constants.ts`.
   - Remove any designer buttons from `TitleScreen` and `CityMap`.
   - Route Day 3 completion straight to `UnlockScreen`, framed with a loud **"BUT WAIT, THERE'S MORE!"** / **"MAS ESPERE, TEM MAIS!"** commercial-break header.
4. **Wire Up `@shared/i18n`:**
   - Create `games/flaviane-mugs/src/i18n/` (EN + PT-BR) covering all UI strings, modes, taglines, ticker disclaimers, 16 products, 12 stops, 11 archetypes, and friend cameos.

---

## 7. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Rename, Cuts & Hub Localization

> Read `games/flaviane-mugs/flaviane_mugs_spec.md` (Section 6).
>
> 1. Move `games/hotline-pizza/` to `games/flaviane-mugs/` and update references in `vite.config.ts` (Vitest project), `package.json` (`balance:flaviane-mugs`), `src/Hub.test.tsx`, `README.md`, and `.github/copilot-instructions.md`.
> 2. In `src/games.ts`, widen `GameEntry.title` to `string | Localized<string>`, unhide the game (`hidden: false`), set accent to `#facc15`, and set the title to `Flaviane Mugs` (EN) / `Xícaras Flaviane` (PT-BR). Update the save key in `useSaveStore.ts` to `flaviane-mugs:v1`.
> 3. Delete `BonusDecorate.tsx`, `bonusEngine.ts`, `bonusPresets.ts`, `PizzaDesigner.tsx`, and `Crust.tsx`. Remove `customPizzas`, `DESIGNER_UNLOCK_TOPPINGS`, `BONUS_*`, and all designer buttons. Route Day 3 completion straight to `UnlockScreen`.
> 4. Scaffold `games/flaviane-mugs/src/i18n/` using `@shared/i18n` for EN and PT-BR.

#### Phase 2 — 16 Products, Perks & 12 Campaign Stops

> Read `games/flaviane-mugs/flaviane_mugs_spec.md` (Sections 3 and 4).
>
> 1. Replace the 26 toppings in `toppings.ts` with the **16 products** (4 starters + 12 unlockables, 4 upgrade tiers each) and their `ProductPerk` definitions. Keep all copy focused on vanity, clout, and _never_ drinking coffee.
> 2. Wire every `ProductPerk` hook into `simulation.ts` (`courierSpeedMult`, `maxStackDelta`, `patienceMult`, `payoutMult`, `autoCollectTips`, `globalPatienceOnDeliver`, `frenzyFillMult`, `tipTtlMult`, `ignoreScramble`, `frenzyExtendOnDeliver`, `immuneToObscure`, `fastApprovalBonus`, `highlightScammers`, `airForceCashMult`, `fraudReportBonus`).
> 3. Update the 12 cities to the **12-Stop Presidential Campaign** table (reusing the 6 existing themes `suburb`, `metro`, `beach`, `arctic`, `moon`, `mars`), with 1-to-1 product unlocks (16/16 complete on Stop 12) and the fake **Electoral Mugs** counter (`0 -> 1,000`).
> 4. Display each product's concise 1-line perk tag on the `kitchen_setup` (**Stock the Broadcast**) screen.

#### Phase 3 — Broadcast UI, PiP Cam, Ticker & Archetypes

> Read `games/flaviane-mugs/flaviane_mugs_spec.md` (Sections 1, 2, and 5).
>
> 1. Apply the Flaviane infomercial palette (`#facc15` / `#78350f`), rename the 3 modes (_Limited Drop_, _Live Lookbook_, _VIP Waitlist_), HUD labels (_Approval Rating_, _Landslide Bonus_, _Air Force Mug_), and the 11 customer archetypes in EN and PT-BR.
> 2. Add the main tagline (**"Because being hot is not an option."** / **"Porque ser sexy não é opção."**) and rotating variations (_sexy/gorgeous/popular_ in EN; _gostosa/linda/popular_ in PT-BR).
> 3. Add the corner **`● LIVE` PiP spokesperson cam** (Flaviane holding her empty mug, switching expressions on combos/misses/Frenzy/1-star reviews) and the bottom **scrolling chyron ticker** mixing disclaimers, taglines, and friend reviews.
> 4. Wrap `UnlockScreen` in a loud **"BUT WAIT, THERE'S MORE!"** / **"MAS ESPERE, TEM MAIS!"** commercial-break header, and show a random active friend endorsement on each city-clear card.
> 5. Hook into `shared/rosterMode.ts` so **Alessia**, **Liana**, and **Mateus** appear in the ticker and endorsements when Extended Roster is ON. Skip the `RosterResetModal`.

#### Phase 4 — SVG Icons & Verification

> 1. Replace the SVG icons in `ToppingIcon.tsx` with distinct, stylized SVG icons for all **16 luxury mug/clout products** (reusing crisp mug silhouettes, chrome/glitter/gold accents, and Flaviane's face where appropriate), plus updated packing-bay, cardboard box, yellow-and-brown van, and `Air Force Mug` visuals.
> 2. Add/update Vitest tests covering `ProductPerk` modifiers in `simulation.ts`, 16-product unlock progression across 12 stops, Day 3 routing straight to `UnlockScreen`, and localized hub title rendering.
> 3. Verify `balance:flaviane-mugs`, lint, typecheck, tests, and production build pass across the repo without committing yet.
