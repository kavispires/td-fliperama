# Flaviane Mugs / Xícaras Flaviane — Controls & Input Specification

> **As built (deviations from this spec):**
>
> - A mouse `pointerdown` does **not** call `setControls('keyboard')`. The shared `watchControlInput` ignores mouse on purpose so the scheme picked in the hub sticks.
> - Menu gamepad navigation, the shared `PauseMenu`, `watchControlInput` and the localized rotate banner were already in place. B in the pause menu goes through `useGamepadMenu` (`data-pad-back`). GameStage only handles Start while paused.
> - Navigation logic lives in the pure `src/ui/cursorNav.ts` (tested in `cursorNav.test.ts`).
>   - D-pad hops use a 60° forward cone.
>   - Tab order is bags → orders → tips → bays → desk. When holding a stack, matching orders come first.
>   - Hidden (lookbook) and scam orders never count as a product match, so the cursor can't leak them.
> - Bay number keycaps appear only under the keyboard scheme. On Xbox the LB/RB hint sits in the held-stack pill (bottom tray), not on each bay.
> - The touch drag preview is offset 45px upward (badge centre), not 28px.
> - With the reticle hidden, the first Enter/E/A press only reveals it. Esc/Backspace while paused resumes.
> - Controls help is one scheme-aware table (`src/ui/controlBindings.tsx`), shared by the pause menu and How to Play.

> **How to use this file:** Drop this file into your repository under `games/flaviane-mugs/flaviane_mugs_controls_spec.md`. It adds **full keyboard** and **Xbox controller** playability alongside **phone/touch polish** so _Flaviane Mugs_ matches the input parity of the other _TD Fliperama_ cabinets. Everything feeds into the existing `act(...)` dispatcher in `GameStage.tsx` with **no core rule changes** to `simulation.ts`. Feed the **Phased Copilot Prompts** in Section 7 to GitHub Copilot one phase at a time.

---

## 1. Overview & Architecture

- **Current Baseline:**
  - **Phone / Touch:** Works end-to-end via pointer events (`onPointerDown` / `Move` / `Up`, `setPointerCapture`, `touch-none`), but needs larger invisible hit targets, drag thumb-offset, notch padding, and a localized rotate banner.
  - **Keyboard:** Partial (`1`–`6`, `P`, `Esc`, `Space`, `M` only). Players cannot answer ringing orders, collect tips, catch _Air Force Mug_ bags, or navigate menus without a mouse.
  - **Xbox Controller:** None. Does not import `@shared/gamepad`, `@shared/useGamepadMenu`, or `@shared/controls`.
- **Core Approach — Unified Virtual Cursor with Magnetic Snap:**
  - Pure node-snapping feels clumsy when multiple orders, tips, and falling _Air Force Mug_ bags move simultaneously, while a raw analog cursor feels twitchy during Frenzy.
  - Combining a responsive virtual cursor ($\approx 580\text{ px/s}$ in $960 \times 510$ SVG space) with a generous magnetic snap radius ($\approx 52\text{ px}$), D-pad/Tab snapping, and instant bay hotkeys gives keyboard and Xbox players smooth, mouse-like speed across all 3 modes (_Limited Drop_, _Live Lookbook_, and _VIP Waitlist_).
- **Pure Navigation Module:** Keep all targeting, snapping, and cycling math inside a single DOM-free file (`src/ui/cursorNav.ts`) so it is fully unit-tested in Vitest.

---

## 2. Shared Control Switching, Audio Unlock & Safety

Wire the game into the existing `@shared` helpers so input hints update live and respect the hub's settings:

- **Auto-detect active input mode (`@shared/controls`):**
  - **Xbox:** Handled automatically by `connectedGamepad()` in `shared/gamepad.ts`, which calls `setControls('xbox')` on any fresh button press.
  - **Keyboard / Mouse:** Call `setControls('keyboard')` on non-modifier `keydown` (ignoring typing targets) and `pointerdown` when `pointerType === 'mouse'`.
  - **Touch:** Call `setControls('touch')` on `pointerdown` when `pointerType === 'touch'`.
- **Unlock audio on every input (`App.tsx`):** Currently `sound.unlock()` only runs on `onPointerDown`. Trigger it on the first `keydown` and first fresh gamepad button press so keyboard-only and controller-only sessions start with audio.
- **Reticle visibility:** Show the SVG virtual reticle **only** while navigating with keyboard movement keys, `Tab`, D-pad, or left stick. Hide it immediately on mouse move or touch tap so pointer players never see a stray crosshair.
- **Controller disconnect safety:** If the active mode is `'xbox'` and `connectedGamepad()` becomes `null` during `playing` or `blimp`, immediately dispatch `togglePause`.

---

## 3. Control Mappings

### A. In-Game Controls

| Action                                             | Keyboard                                                                                    | Xbox Controller                                                         | Phone / Touch                              |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------- | :----------------------------------------- |
| **Move / Aim cursor**                              | `WASD` or Arrow keys                                                                        | Left stick _(magnetic snap)_                                            | Direct tap / drag                          |
| **Snap between nodes**                             | `Tab` / `Shift+Tab` _(cycles active targets; prefers matching orders when holding a stack)_ | D-Pad _(directional snap to nearest node)_                              | —                                          |
| **Pick up / Collect / Dispatch to hovered target** | `Enter` or `E`                                                                              | `A` _(button `0`)_                                                      | Tap node, or drag and drop onto bay / desk |
| **Dispatch to Packing Bay 1–6**                    | `1`–`6` _(instant)_                                                                         | `LB` / `RB` _(buttons `4` / `5`)_ to jump cursor between bays, then `A` | Tap or drop on bay                         |
| **Send scammer to Fraud Desk**                     | `P` _(instant)_                                                                             | `X` _(button `2`, instant)_                                             | Tap or drop on desk                        |
| **Collect nearest tip / cash bag**                 | `F`                                                                                         | `Y` _(button `3`)_                                                      | Tap tip or falling bag                     |
| **Cancel held stack**                              | `Esc` or `Backspace` _(pauses if empty-handed)_                                             | `B` _(button `1`)_                                                      | Tap empty map or Cancel button             |
| **Trigger coupon**                                 | `Shift` + `Digit1`–`Digit6` _(uses `event.code`)_                                           | `LT` _(button `6`)_ for the highlighted bay                             | Tap coupon button                          |
| **Pause / Resume**                                 | `Space` _(or `Esc` when empty-handed)_                                                      | `Start` / `Menu` _(`PAD_START = 9`)_                                    | Tap Pause button                           |
| **Mute / Unmute**                                  | `M`                                                                                         | `View` _(button `8`)_                                                   | Tap Mute button                            |

_(Note: Keeping `LB`/`RB` as bay cycling rather than an "auto-send to matching bay" button preserves the matching and memory challenge on controller.)_

### B. Menus & Pause Overlay

Wire `@shared/useGamepadMenu` (matching the sibling games) and standard keyboard focus traversal into **every** screen: `TitleScreen`, `CityMap`, `KitchenSetup` (_Stock the Broadcast_), `DayReport`, `UnlockScreen`, `HowToPlay`, and `GameStage`'s pause overlay.

- **Navigate:** Arrow keys, `WASD`, `Tab` / Left stick, D-Pad.
- **Confirm:** `Enter` or `Space` / `A`.
- **Back / Close:** `Esc` / `B`.
- _**Stock the Broadcast**_ **(`KitchenSetup`):** Use `LB` / `RB` (or `Q` / `E` on keyboard) to flip between active bay slots `1`–`6`, and directional movement + confirm to assign a product from the catalog grid.
- **Pause overlay:** Keep a lightweight input/gamepad check active while `state.phase === 'paused'` so pressing `Start` or `B` resumes and `A` activates Resume or Quit.
- **Focus visibility:** Add clear `focus-visible` outlines (`#facc15` gold ring) and move focus to the primary button whenever a screen mounts.

---

## 4. Virtual Reticle, Snap Rules & Contextual Prompts

- **Snap priority:** When the cursor sits within $52\text{ px}$ of multiple targets, select the nearest target weighted by current state:
  1. **During `blimp`:** _Air Force Mug_ cash bags first, then unclaimed tips.
  2. **Empty-handed:** Ringing orders first, then unclaimed tips, then bays / Fraud Desk.
  3. **Holding a stack:** Bays and the Fraud Desk first — or matching ringing orders if the player is below `maxStack`, so stacking stays effortless.
- **Reticle visuals:** Draw a high-contrast `#facc15` gold ring/crosshair with a dark outer stroke so it stays readable across all 6 map themes (`suburb` through `mars`). When magnetically snapped, subtly pull the ring onto the target's center and highlight that node with a soft glow.
- **Dynamic HUD badges:** Render input glyphs based on the active `@shared/controls` mode:
  - **Keyboard:** `1`–`6` on bays, `P` on Fraud Desk, `F` hint on the first tip/bag, `Esc` on cancel.
  - **Xbox:** `A` badge on the snapped node, `X` on Fraud Desk, `LB`/`RB` hint near bays when holding a stack, `B` on cancel, `Menu` on pause.
  - **Touch:** Hide all key and button glyphs to keep small screens clean.
- **`HowToPlay` modal:** Swap the displayed control table dynamically to match the active mode (localized in EN and PT-BR).

---

## 5. Phone & Touch Polish

Touch already works end-to-end, so apply four targeted upgrades for mobile parity:

1. **Larger invisible hit areas:** Give orders, tips, _Air Force Mug_ cash bags, bays, and the Fraud Desk an invisible transparent hit circle/rect of at least $52 \times 52$ in SVG units ($r \ge 26$) so rapid taps register cleanly when the $960 \times 600$ stage scales down on phones.
2. **Finger-offset on drag:** When `pointerType === 'touch'`, offset the dragged stack preview badge $\approx 28\text{ px}$ upward so the player's thumb never covers the mug icon or bay beneath it.
3. **Mobile gesture & notch hygiene:** Add `touch-manipulation`, `select-none`, and `-webkit-touch-callout: none` to HUD and menu buttons, and wrap the stage container with `env(safe-area-inset-*)` padding (pairing with the existing `viewport-fit=cover` in `index.html`).
4. **Localize the rotate banner:** Move _"Rotate your phone for a bigger view."_ into the game's EN/PT-BR i18n strings and ensure the dismiss button is touch-sized ($\ge 44 \times 44$ CSS px).

---

## 6. File-by-File Implementation Plan

### Shared Navigation Types (`src/ui/cursorNav.ts`)

```ts
/** Interactive map node reachable by the virtual cursor or directional snap. */
export type NavTargetKind = 'order' | 'tip' | 'bag' | 'kitchen' | 'police';

/** Single snapped or cycleable point in SVG map coordinates. */
export type NavTarget = {
  id: string;
  kind: NavTargetKind;
  x: number;
  y: number;
  /** Underlying entity id or bay index used to build the `act(...)` payload. */
  refId: number;
  /** Product id for orders and bays, used to prioritize stack matches. */
  productId?: string;
};
```

### Files to Add / Update

1. **`src/ui/cursorNav.ts` _(new)_:**
   - `collectTargets(state)` — gathers active orders, tips, blimp bags, bays, and the Fraud Desk in SVG coordinates.
   - `findSnapTarget(cursor, targets, options)` — returns the best target inside the $52\text{ px}$ snap radius using the priority rules in Section 4.
   - `findDirectionalTarget(origin, dir, targets)` — picks the nearest node inside a forward cone for D-pad snapping.
   - `findNextCycleTarget(currentId, targets, productId, reverse)` — handles `Tab` / `Shift+Tab` cycling (wrapping cleanly and prioritizing matching `productId` when holding a stack).
   - `findNearestCollectible(origin, state)` — finds the closest unclaimed tip or falling cash bag for `F` / `Y`.
2. **`src/ui/cursorNav.test.ts` _(new)_:** Unit tests for snap priority (empty vs. holding vs. `blimp`), directional cone filtering, cycle wrap-around/reverse, and nearest-collectible lookup.
3. **`src/ui/GameStage.tsx`:**
   - Subscribe to `@shared/controls` and track `cursorVisible` + `snappedTarget` (derived from `cursorNav.ts`).
   - Track held movement keys (`WASD` / Arrows) in a `Set` cleared on `blur` and `visibilitychange` so keys never stick.
   - Extend `keydown` with `Tab`, `Enter`/`E`, `F`, `Backspace`, and `Shift` + `Digit1`–`Digit6` (via `event.code`), while keeping `1`–`6`, `P`, `Esc`, `Space`, and `M`.
   - Inside the existing `requestAnimationFrame` loop, step the virtual cursor from held keys or `connectedGamepad()` left-stick axes (applying radial deadzone from `STICK_DEADZONE`), poll `padPressed` with a `prevButtons` ref for edge-triggered `A`/`B`/`X`/`Y`/`LB`/`RB`/`LT`/`View`/`Start`, and use `padDirections` with a short repeat timer ($\approx 0.18\text{ s}$) for D-pad snapping.
   - Auto-pause on `xbox` disconnect during `playing` or `blimp`.
   - Keep the pause overlay responsive to `Start`, `B`, and menu navigation.
4. **`src/ui/MapLayer.tsx`:**
   - Render the virtual reticle SVG layer above entities when visible, plus a highlight ring on the snapped target.
   - Add invisible $\ge 52 \times 52$ ($r \ge 26$) hit areas to small interactive nodes.
   - Offset dragged stack preview upward by $\approx 28\text{ px}$ for `pointerType === 'touch'`.
5. **`src/ui/GameHud.tsx`:**
   - Display contextual keyboard/Xbox badges and hide them on touch.
   - Add `touch-manipulation` and comfortable button hit sizing.
6. **`src/ui/Menus.tsx` & `src/App.tsx`:**
   - Wire `@shared/useGamepadMenu` and `#facc15` `focus-visible` rings across all screens (plus `LB`/`RB` and `Q`/`E` slot switching in `KitchenSetup`).
   - Unlock `sound` on first `keydown` or fresh gamepad press.
   - Apply `env(safe-area-inset-*)` and swap `HowToPlay` copy dynamically based on the active control mode (EN + PT-BR).

---

## 7. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Pure Cursor Navigation Module & Unit Tests

> Read `games/flaviane-mugs/flaviane_mugs_controls_spec.md` (Sections 4 and 6).
>
> 1. Create `src/ui/cursorNav.ts` exporting `NavTargetKind`, `NavTarget`, `collectTargets`, `findSnapTarget`, `findDirectionalTarget`, `findNextCycleTarget`, and `findNearestCollectible`.
> 2. Implement the snap radius (`52 px`) and priority weighting (`blimp` bags/tips first; empty-handed orders first; holding stack bays/desk or matching orders below `maxStack` first).
> 3. Create `src/ui/cursorNav.test.ts` covering snap priority across all 3 states, directional cone snapping, `Tab` / `Shift+Tab` wrap-around and matching-product preference, and nearest-collectible lookup.

#### Phase 2 — In-Game Keyboard, Xbox Controller & Reticle

> Read `games/flaviane-mugs/flaviane_mugs_controls_spec.md` (Sections 2, 3A, 4, and 6).
>
> 1. Wire `@shared/controls` and `@shared/gamepad` into `src/ui/GameStage.tsx` so input mode switches automatically between `'keyboard'`, `'xbox'`, and `'touch'`. Hide the virtual reticle on mouse move or touch tap, and auto-pause if the Xbox controller disconnects during `playing` or `blimp`.
> 2. Add full keyboard support: held `WASD`/Arrow keys (`~580 px/s` cursor, cleared on `blur`/`visibilitychange`), `Tab`/`Shift+Tab` cycling, `Enter`/`E` interact, `F` collect nearest tip/bag, `Backspace`/`Esc` cancel (or pause when empty), and `Shift`+`Digit1`–`Digit6` coupons (via `event.code`), preserving `1`–`6`, `P`, `Space`, and `M`.
> 3. Add Xbox controller polling inside the `requestAnimationFrame` loop: left stick (`STICK_DEADZONE`), D-pad directional snap (`~0.18s` repeat), and edge-triggered `padPressed` bindings (`A` interact, `B` cancel, `X` Fraud Desk, `Y` collect nearest, `LB`/`RB` cycle bays, `LT` coupon on highlighted bay, `Start` pause, `View` mute).
> 4. Render the high-contrast `#facc15` virtual reticle and snapped-target highlight ring in `src/ui/MapLayer.tsx`.

#### Phase 3 — Menus, Touch Polish, Prompts & Verification

> Read `games/flaviane-mugs/flaviane_mugs_controls_spec.md` (Sections 2, 3B, 4, and 5).
>
> 1. Unlock `sound` on first `keydown` or fresh gamepad press in `src/App.tsx`.
> 2. Wire `@shared/useGamepadMenu`, `#facc15` `focus-visible` outlines, and initial primary-button focus across `TitleScreen`, `CityMap`, `KitchenSetup`, `DayReport`, `UnlockScreen`, `HowToPlay`, and the pause overlay (including `LB`/`RB` and `Q`/`E` bay-slot switching in `KitchenSetup`). Keep `Start`/`B` responsive while paused.
> 3. Add contextual keyboard/Xbox HUD badges in `src/ui/GameHud.tsx` (hidden on touch) and update `HowToPlay` to display the active mode's controls in EN and PT-BR.
> 4. Apply phone/touch polish: invisible `>= 52×52` (`r >= 26`) hit areas in `MapLayer.tsx`, `~28 px` upward finger-offset on touch drag, `touch-manipulation` / `select-none` / `-webkit-touch-callout: none` on buttons, `env(safe-area-inset-*)` container padding, and localize the portrait rotate banner (with a `>= 44×44` CSS px dismiss button).
> 5. Run lint, typecheck, `yarn test`, and `yarn build` without committing yet.

---

## 8. Verification Checklist

- **Automated:** `yarn test` (including `cursorNav.test.ts`), typecheck, and `yarn build` pass cleanly.
- **Keyboard-only run:** Navigate Title $\to$ City Map $\to$ Stock the Broadcast $\to$ complete Day 1, clear one _Live Lookbook_ wave, catch an _Air Force Mug_ bag with `F`, trigger a coupon with `Shift+1`, pause/resume, and return to menus without touching the mouse.
- **Xbox-only run:** Verify hints switch to Xbox glyphs on first press, audio unlocks, `A`/`B`/`X`/`Y`/`LB`/`RB`/`LT`/`Start` all fire cleanly (no double-triggers while held), D-pad snaps reliably, and disconnecting pauses gameplay.
- **Phone/touch run:** Verify portrait rotate banner (EN/PT-BR), no stray reticle or key glyphs, smooth drag-and-drop with thumb offset, and reliable taps on scaled-down tips and bags.
