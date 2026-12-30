/**
 * How each friend looks when drawn procedurally in a coaster seat: skin, hair and the signature colour from
 * Kabum!'s chibi looks, so the crew is recognisable across games.
 */
import { CHARACTERS } from '../engine/characters';
import type { FriendId, VillainId } from '../engine/types';

export type HairStyle =
  | 'afro'
  | 'long_straight'
  | 'side_swept'
  | 'med_curly'
  | 'short'
  | 'shoulder'
  | 'strands'
  | 'tight_curly'
  | 'ponytail'
  | 'bob'
  | 'bald'
  | 'big_wild';

export type RiderLook = {
  skin: string;
  hair: string;
  /** Coloured streaks (AStephanie's purple strands). */
  hairAccent?: string;
  hairStyle: HairStyle;
  /** Shirt: the friend's signature colour. */
  outfit: string;
  trim: string;
  glasses?: boolean;
  beard?: boolean;
  bow?: string;
};

export const RIDER_LOOKS: Record<FriendId | VillainId, RiderLook> = {
  kavis: {
    skin: '#b07a52',
    hair: '#141014',
    hairStyle: 'afro',
    outfit: CHARACTERS.kavis.color,
    trim: '#16a34a',
  },
  flaviane: {
    skin: '#c08a62',
    hair: '#2a1a12',
    hairStyle: 'side_swept',
    outfit: CHARACTERS.flaviane.color,
    trim: '#facc15',
  },
  marcelo: {
    skin: '#f1c9a5',
    hair: '#4a3020',
    hairStyle: 'med_curly',
    outfit: CHARACTERS.marcelo.color,
    trim: '#115e59',
  },
  mariana: {
    skin: '#f3d0b0',
    hair: '#0f0f12',
    hairStyle: 'long_straight',
    outfit: CHARACTERS.mariana.color,
    trim: '#27272a',
  },
  didigo: {
    skin: '#f0c8a4',
    hair: '#111014',
    hairStyle: 'short',
    outfit: CHARACTERS.didigo.color,
    trim: '#e2e8f0',
    glasses: true,
  },
  drica: {
    skin: '#f3d2b3',
    hair: '#4a2c1a',
    hairStyle: 'shoulder',
    outfit: CHARACTERS.drica.color,
    trim: '#c2410c',
  },
  astephanie: {
    skin: '#f2cfae',
    hair: '#b08a4e',
    hairAccent: '#a855f7',
    hairStyle: 'strands',
    outfit: CHARACTERS.astephanie.color,
    trim: '#18181b',
  },
  maris: {
    skin: '#f4d6bb',
    hair: '#0f0e12',
    hairStyle: 'tight_curly',
    outfit: CHARACTERS.maris.color,
    trim: '#ef4444',
  },
  bia: {
    skin: '#f2c9a6',
    hair: '#4a2e1c',
    hairStyle: 'shoulder',
    outfit: CHARACTERS.bia.color,
    trim: '#dc2626',
  },
  alessia: {
    skin: '#8d5a3b',
    hair: '#1c120c',
    hairStyle: 'ponytail',
    outfit: CHARACTERS.alessia.color,
    trim: '#a3e635',
  },
  liana: {
    skin: '#9a6644',
    hair: '#24170f',
    hairStyle: 'bob',
    bow: '#d8b4fe',
    outfit: CHARACTERS.liana.color,
    trim: '#d8b4fe',
  },
  mateus: {
    skin: '#c48a62',
    hair: '#2b1d14',
    hairStyle: 'bald',
    beard: true,
    outfit: CHARACTERS.mateus.color,
    trim: '#475569',
  },
  // The mad scientist: big purple hair and a lab coat.
  yvolanda: { skin: '#f5d0b5', hair: '#7e22ce', hairStyle: 'big_wild', outfit: '#f8fafc', trim: '#7e22ce' },
  // The fusion: Kavis's afro, AStephanie's streak, Didigo's glasses.
  kafladidristemarmaris: {
    skin: '#d6a47c',
    hair: '#141014',
    hairAccent: '#a855f7',
    hairStyle: 'afro',
    outfit: '#18181b',
    trim: '#facc15',
    glasses: true,
  },
};
