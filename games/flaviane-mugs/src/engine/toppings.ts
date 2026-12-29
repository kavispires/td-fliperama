import { LEVEL_CURVE } from './constants';
import type { ProductPerk, ToppingDefinition, ToppingLevel, ToppingTier } from './types';

function tiers(): ToppingDefinition['tiers'] {
  const make = (index: number): ToppingTier => ({
    level: (index + 1) as ToppingLevel,
    baseValue: LEVEL_CURVE[index].baseValue,
    maxStack: LEVEL_CURVE[index].maxStack,
  });
  return [make(0), make(1), make(2), make(3)];
}

function product(id: string, color: string, perk?: Omit<ProductPerk, 'labelKey'>): ToppingDefinition {
  return { id, color, perk: perk && { ...perk, labelKey: id }, tiers: tiers() };
}

/** All 16 products: 4 starters followed by the 12 unlockables in campaign order (one per stop). */
export const TOPPINGS: readonly ToppingDefinition[] = [
  product('classic_mug', '#FACC15'),
  product('chrome_mug', '#A8B5C4', { courierSpeedMult: 1.3 }),
  product('clutch_mug', '#F472B6', { maxStackDelta: 1 }),
  product('velvet_mug', '#7C3AED', { patienceMult: 1.25 }),
  product('xl_diva', '#DC2626', { payoutMult: 1.4, maxStackDelta: -1 }),
  product('glitter_mug', '#E879F9', { autoCollectTips: true }),
  product('mug_shades', '#1F2937', { globalPatienceOnDeliver: 1.5 }),
  product('disco_mug', '#38BDF8', { frenzyFillMult: 2 }),
  product('eau_de_flav', '#FDA4AF', { tipTtlMult: 2 }),
  product('gold_lanyard', '#CA8A04', { ignoreScramble: true }),
  product('wind_fan', '#5EEAD4', { frenzyExtendOnDeliver: 1.5 }),
  product('ring_light', '#F8FAFC', { immuneToObscure: true }),
  product('silk_robe', '#BE185D', { fastApprovalBonus: 0.5 }),
  product('vip_mug', '#9333EA', { highlightScammers: true }),
  product('mug_handbag', '#92400E', { airForceCashMult: 1.5, fraudReportBonus: 150 }),
  product('gold_mug', '#EAB308', { payoutMult: 1.75, patienceMult: 0.8 }),
];

export const TOPPINGS_BY_ID: Readonly<Record<string, ToppingDefinition>> = Object.fromEntries(
  TOPPINGS.map((topping) => [topping.id, topping]),
);

export function perkOf(id: string | null | undefined): ProductPerk | undefined {
  return id ? TOPPINGS_BY_ID[id]?.perk : undefined;
}

export function clampLevel(level: number | undefined): ToppingLevel {
  return Math.max(1, Math.min(4, Math.round(level ?? 1))) as ToppingLevel;
}

export function levelStats(level: number | undefined): { baseValue: number; maxStack: number } {
  return LEVEL_CURVE[clampLevel(level) - 1];
}

/** Pickup capacity of a product at a level, including its `maxStackDelta` perk (never below 1). */
export function productMaxStack(id: string, level: number | undefined): number {
  return Math.max(1, levelStats(level).maxStack + (perkOf(id)?.maxStackDelta ?? 0));
}
