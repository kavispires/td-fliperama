import type { RosterMode } from '@shared/rosterMode';
import type { CharacterId } from './types';

export type CharacterSpec = {
  id: CharacterId;
  name: string;
  /** Shirt colour (matches the other TD Fliperama games). */
  color: string;
  skin: string;
  hair: string;
  /** Procedural-art touch: a curly ponytail puff, a hair bow, or a bald head with a beard. */
  style?: 'ponytail' | 'bow' | 'bald';
};

/** The nine Classic friends in unlock order (spec §5): Flaviane starts, Stages 1–8 rescue the rest. */
export const CHARACTER_IDS: readonly CharacterId[] = [
  'flaviane',
  'maris',
  'didigo',
  'bia',
  'mariana',
  'marcelo',
  'drica',
  'astephanie',
  'kavis',
];

/** The Extended Roster's three friends (only with the hub's switch on). */
export const EXTENDED_CHARACTER_IDS: readonly CharacterId[] = ['alessia', 'liana', 'mateus'];

export const ALL_CHARACTER_IDS: readonly CharacterId[] = [...CHARACTER_IDS, ...EXTENDED_CHARACTER_IDS];

/** The friends in play under the hub's roster mode. */
export function charactersFor(mode: RosterMode): readonly CharacterId[] {
  return mode === 'extended' ? ALL_CHARACTER_IDS : CHARACTER_IDS;
}

export const STARTER: CharacterId = 'flaviane';

export const CHARACTERS: Record<CharacterId, CharacterSpec> = {
  flaviane: { id: 'flaviane', name: 'Flaviane', color: '#EAB308', skin: '#e8b08a', hair: '#3b2416' },
  maris: { id: 'maris', name: 'Maris', color: '#EF4444', skin: '#f1c29b', hair: '#6b3a1f' },
  didigo: { id: 'didigo', name: 'Didigo', color: '#1E3A8A', skin: '#c98e62', hair: '#1c1410' },
  bia: { id: 'bia', name: 'Bia', color: '#2563EB', skin: '#e0a57c', hair: '#4a2a17' },
  mariana: { id: 'mariana', name: 'Mariana', color: '#1E293B', skin: '#d9a07a', hair: '#151018' },
  marcelo: { id: 'marcelo', name: 'Marcelo', color: '#0D9488', skin: '#e3b089', hair: '#2a1d14' },
  drica: { id: 'drica', name: 'Drica', color: '#F97316', skin: '#c48660', hair: '#2b1b12' },
  astephanie: { id: 'astephanie', name: 'AStephanie', color: '#9333EA', skin: '#e9b896', hair: '#1a1210' },
  kavis: { id: 'kavis', name: 'Kavis', color: '#10B981', skin: '#d29a70', hair: '#1d1612' },
  alessia: {
    id: 'alessia',
    name: 'Alessia',
    color: '#EC4899',
    skin: '#9a6440',
    hair: '#1f140d',
    style: 'ponytail',
  },
  liana: { id: 'liana', name: 'Liana', color: '#F9A8D4', skin: '#a26a45', hair: '#24170f', style: 'bow' },
  mateus: { id: 'mateus', name: 'Mateus', color: '#F8FAFC', skin: '#c08a62', hair: '#2b1d14', style: 'bald' },
};

/** Alphabetical, case- and accent-insensitive (every name list). */
export function byName(a: CharacterId, b: CharacterId): number {
  return CHARACTERS[a].name.localeCompare(CHARACTERS[b].name, undefined, { sensitivity: 'base' });
}
