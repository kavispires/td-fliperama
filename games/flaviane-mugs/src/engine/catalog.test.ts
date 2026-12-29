import { describe, expect, it } from 'vitest';
import { CITIES, REQUIRED_KITCHEN_COUNTS, REQUIRED_SLOT_COUNTS } from './cities';
import {
  MIN_KITCHEN_SPACING,
  MIN_SLOT_SPACING,
  MIN_SLOT_TO_KITCHEN,
  SAFE_MARGIN,
  STARTING_TOPPINGS,
} from './constants';
import { generateDayDefinition } from './days';
import { productMaxStack, TOPPINGS, TOPPINGS_BY_ID } from './toppings';
import type { Point } from './types';

const inside = (p: Point) =>
  p.x >= SAFE_MARGIN.minX && p.x <= SAFE_MARGIN.maxX && p.y >= SAFE_MARGIN.minY && p.y <= SAFE_MARGIN.maxY;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

describe('products', () => {
  it('has 16 unique products with 4 tiers and the 4 starters first', () => {
    expect(TOPPINGS).toHaveLength(16);
    expect(new Set(TOPPINGS.map((t) => t.id)).size).toBe(16);
    expect(TOPPINGS.slice(0, 4).map((t) => t.id)).toEqual([...STARTING_TOPPINGS]);
    for (const topping of TOPPINGS) {
      expect(topping.tiers.map((t) => t.level)).toEqual([1, 2, 3, 4]);
      expect(topping.tiers.map((t) => [t.baseValue, t.maxStack])).toEqual([
        [10, 1],
        [20, 2],
        [35, 3],
        [50, 4],
      ]);
    }
  });

  it('shifts the carry stack by the product perk, never below 1', () => {
    expect([1, 2, 3, 4].map((level) => productMaxStack('classic_mug', level))).toEqual([1, 2, 3, 4]);
    expect([1, 2, 3, 4].map((level) => productMaxStack('clutch_mug', level))).toEqual([2, 3, 4, 5]);
    expect([1, 2, 3, 4].map((level) => productMaxStack('xl_diva', level))).toEqual([1, 1, 2, 3]);
  });
});

describe('cities', () => {
  it('has 12 cities with valid unlock pools and archetype introductions', () => {
    expect(CITIES).toHaveLength(12);
    for (const city of CITIES) {
      for (const id of city.unlockPool) expect(TOPPINGS_BY_ID[id]).toBeDefined();
    }
    expect(CITIES[0].policeSlot).toBeNull();
    expect(CITIES.slice(1).every((c) => c.policeSlot !== null)).toBe(true);
  });

  it.each(CITIES.map((c) => [c.id, c] as const))('%s fits the layout contract', (_, city) => {
    expect(city.kitchenSlots).toHaveLength(REQUIRED_KITCHEN_COUNTS[city.index]);
    expect(city.customerSlots).toHaveLength(REQUIRED_SLOT_COUNTS[city.index]);
    const buildings = [...city.kitchenSlots, ...(city.policeSlot ? [city.policeSlot] : [])];
    for (const p of [...buildings, ...city.customerSlots]) expect(inside(p)).toBe(true);
    city.customerSlots.forEach((a, i) => {
      for (const b of city.customerSlots.slice(i + 1))
        expect(dist(a, b)).toBeGreaterThanOrEqual(MIN_SLOT_SPACING);
      for (const b of buildings) expect(dist(a, b)).toBeGreaterThanOrEqual(MIN_SLOT_TO_KITCHEN);
    });
    buildings.forEach((a, i) => {
      for (const b of buildings.slice(i + 1)) expect(dist(a, b)).toBeGreaterThanOrEqual(MIN_KITCHEN_SPACING);
    });
  });
});

describe('days', () => {
  it('generates 36 days whose waves sum to the order count', () => {
    const days = CITIES.flatMap((city) => ([1, 2, 3] as const).map((d) => generateDayDefinition(city, d)));
    expect(days).toHaveLength(36);
    expect(days.map((d) => d.globalDay)).toEqual(Array.from({ length: 36 }, (_, i) => i + 1));
    for (const day of days) {
      expect(day.waveSizes.reduce((a, b) => a + b, 0)).toBe(day.totalOrders);
      expect(Math.max(...day.waveSizes)).toBeLessThanOrEqual(9);
      expect(day.spawnIntervalSec.max).toBeGreaterThan(day.spawnIntervalSec.min);
      const city = CITIES.find((c) => c.id === day.cityId);
      expect(day.maxConcurrentOrders).toBeLessThan(city?.customerSlots.length ?? 0);
    }
  });

  it('uses the Day 1 tutorial override', () => {
    const day = generateDayDefinition(CITIES[0], 1);
    expect(day).toMatchObject({ totalOrders: 8, cashGoal: 200, criminalChance: 0, maxConcurrentOrders: 3 });
  });

  it('sets lower cash goals for the wave modes than for Speed', () => {
    for (const city of CITIES) {
      const speed = generateDayDefinition(city, 2, 'speed');
      for (const mode of ['memory', 'simon_says'] as const) {
        const wave = generateDayDefinition(city, 2, mode);
        expect(wave.totalOrders).toBe(speed.totalOrders);
        expect(wave.cashGoal).toBeLessThan(speed.cashGoal);
      }
    }
  });
});
