import { isExtendedCharacter, type RosterMode } from '@shared/rosterMode';

/** Who plays Girls Pop!: Bia always, Alessia and Liana with the Extended Roster. All play the same. */
export const GIRLS = ['bia', 'alessia', 'liana'] as const;
export type GirlId = (typeof GIRLS)[number];

/** Each girl's outfits; each has its own sheet, `assets/<girl>/sheet-<outfit>.png`. */
export const GIRL_OUTFITS = {
  bia: ['dress', 'shorts'],
  alessia: ['jersey', 'dress'],
  liana: ['dress', 'shorts'],
} as const satisfies Record<GirlId, readonly string[]>;

export type GirlOutfit<G extends GirlId = GirlId> = (typeof GIRL_OUTFITS)[G][number];
export type Look = { girl: GirlId; outfit: GirlOutfit };

export function isGirl(value: unknown): value is GirlId {
  return (GIRLS as readonly unknown[]).includes(value);
}

export function isOutfitOf(girl: GirlId, outfit: unknown): outfit is GirlOutfit {
  return (GIRL_OUTFITS[girl] as readonly unknown[]).includes(outfit);
}

/** The girls on the title screen in this roster mode. */
export function availableGirls(mode: RosterMode): GirlId[] {
  return GIRLS.filter((girl) => mode === 'extended' || !isExtendedCharacter(girl));
}

/** The look a run uses: an Extended girl picked earlier quietly becomes Bia (in her outfit) in Classic. */
export function activeLook(
  save: {
    girl: GirlId;
    skin: GirlOutfit<'bia'>;
    outfits: { alessia: GirlOutfit<'alessia'>; liana: GirlOutfit<'liana'> };
  },
  mode: RosterMode,
): Look {
  const girl = availableGirls(mode).includes(save.girl) ? save.girl : 'bia';
  return { girl, outfit: girl === 'bia' ? save.skin : save.outfits[girl] };
}
