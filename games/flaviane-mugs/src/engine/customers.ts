import type { CriminalArchetype, CustomerArchetype } from './types';

export interface ArchetypeDefinition {
  id: CustomerArchetype;
  weight: number;
  orderMultiplier: number;
  patienceFactor: number;
  isCriminal: boolean;
}

export const ARCHETYPES: Readonly<Record<CustomerArchetype, ArchetypeDefinition>> = {
  regular_a: {
    id: 'regular_a',
    weight: 35,
    orderMultiplier: 1,
    patienceFactor: 1,
    isCriminal: false,
  },
  regular_b: {
    id: 'regular_b',
    weight: 25,
    orderMultiplier: 2,
    patienceFactor: 1,
    isCriminal: false,
  },
  banker: {
    id: 'banker',
    weight: 10,
    orderMultiplier: 1,
    patienceFactor: 1,
    isCriminal: false,
  },
  movie_star: {
    id: 'movie_star',
    weight: 8,
    orderMultiplier: 4,
    patienceFactor: 0.65,
    isCriminal: false,
  },
  gossip: {
    id: 'gossip',
    weight: 8,
    orderMultiplier: 2,
    patienceFactor: 1,
    isCriminal: false,
  },
  monk: {
    id: 'monk',
    weight: 8,
    orderMultiplier: 1,
    patienceFactor: 1,
    isCriminal: false,
  },
  clown: {
    id: 'clown',
    weight: 6,
    orderMultiplier: 2,
    patienceFactor: 1,
    isCriminal: false,
  },
  policeman: {
    id: 'policeman',
    weight: 0,
    orderMultiplier: 4,
    patienceFactor: 1.1,
    isCriminal: false,
  },
  crank_caller: {
    id: 'crank_caller',
    weight: 0,
    orderMultiplier: 0,
    patienceFactor: 1,
    isCriminal: true,
  },
  thief: {
    id: 'thief',
    weight: 0,
    orderMultiplier: 0,
    patienceFactor: 1,
    isCriminal: true,
  },
  graffiti_artist: {
    id: 'graffiti_artist',
    weight: 0,
    orderMultiplier: 0,
    patienceFactor: 1,
    isCriminal: true,
  },
};

/** Archetypes introduced by each city, in campaign order (cities 10–12 add nothing new). */
export const ARCHETYPE_UNLOCKS: readonly (readonly CustomerArchetype[])[] = [
  ['regular_a', 'regular_b'],
  ['crank_caller', 'policeman'],
  ['banker'],
  ['movie_star'],
  ['thief'],
  ['gossip'],
  ['monk'],
  ['clown'],
  ['graffiti_artist'],
  [],
  [],
  [],
];

export function getAllowedArchetypesForCity(cityIndex: number): CustomerArchetype[] {
  return ARCHETYPE_UNLOCKS.slice(0, cityIndex + 1).flat();
}

export const CRIMINALS: readonly CriminalArchetype[] = ['crank_caller', 'thief', 'graffiti_artist'];

export function isCriminalArchetype(archetype: CustomerArchetype): archetype is CriminalArchetype {
  return ARCHETYPES[archetype].isCriminal;
}
