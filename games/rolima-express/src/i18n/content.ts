import type { Language } from '@shared/i18n';
import { CHARACTERS, VILLAIN_NAMES } from '../engine/characters';
import { getLevel } from '../engine/levels';
import { THEMES } from '../engine/themes';
import type { FriendId, GimmickId, LevelId, RoleId, ThemeId, VillainId } from '../engine/types';

/**
 * Portuguese names for the parks and rides (English lives in the engine's data modules), plus the role and
 * gimmick blurbs in both languages. Keyed by content id, so new content without a translation fails typecheck.
 */
const PARK_PT: Record<ThemeId, string> = {
  boardwalk: 'Calçadão do Parque',
  midway: 'Feira Sombria',
  alpine: 'Pico Gelado',
  neon_park: 'Mega-Parque Neon',
};

const RIDE_PT: Record<LevelId, string> = {
  timber_drop: 'Queda de Madeira',
  gate_crasher: 'Portões do Terror',
  trestle_derby: 'Corrida dos Trilhos',
  sky_hangar: 'Trilho Invertido',
  ghost_train: 'Trem Fantasma',
  neon_tunnel: 'Túnel no Escuro',
  alpine_rush: 'Montanha Gelada',
  canyon_split: 'Desfiladeiro Rolimã',
  volcano_plunge: 'Vulcão em Chamas',
  flaviane_express: 'Expresso Flaviane',
  phantom_grand_prix: 'GP Fantasma',
  starlight_colossus: 'Colosso Estelar',
};

type RoleText = { name: string; perk: string; best: string };

const ROLE_TEXT: Record<Language, Record<RoleId, RoleText>> = {
  en: {
    acrobat: { name: 'Acrobat', perk: '+7% jump, +14% bounce', best: 'High letter arcs, ceiling flips' },
    turbo: { name: 'Turbo', perk: '+10% lean boost, 0.70 s stomp burst', best: 'Derbies and chases' },
    heavy: { name: 'Heavy', perk: 'Smashes rolling barrels, 0.85 s stomp burst', best: 'Crowded tracks' },
    glamour: {
      name: 'Glamour',
      perk: 'Wider pickup magnet, extra coyote time',
      best: 'First clears, 100 coins',
    },
  },
  pt: {
    acrobat: { name: 'Acrobata', perk: '+7% pulo, +14% quique', best: 'Letras no alto, trilhos invertidos' },
    turbo: { name: 'Turbo', perk: '+10% no embalo, arrancada de 0,70 s', best: 'Corridas e perseguições' },
    heavy: { name: 'Pesado', perk: 'Quebra barris rolando, arrancada de 0,85 s', best: 'Trilhos lotados' },
    glamour: {
      name: 'Glamour',
      perk: 'Ímã de itens maior, pulo atrasado mais longo',
      best: 'Primeiras vitórias, 100 moedas',
    },
  },
};

const GIMMICK_TEXT: Record<Language, Record<GimmickId, { name: string; summary: string }>> = {
  en: {
    gates: { name: 'Gates', summary: 'Hit ✔ barrels to open gates; dodge ✖ barrels that slam them shut.' },
    race: {
      name: 'Derby',
      summary: 'Race three rival pairs. Top 3 clears, 1st wins a Gold Trophy. Bounce on their roofs!',
    },
    ceiling: {
      name: 'Ceiling rails',
      summary: 'Jump into an overhead rail to ride it upside down; Drop to let go.',
    },
    chase: { name: 'Chase', summary: 'Stay ahead of the villain: grab + barrels for time, dodge − barrels.' },
    dark: { name: 'Dark tunnel', summary: 'Only your headlight and the glowing signs light the way.' },
    flames: {
      name: 'Flame vents',
      summary: 'Vents flicker, then erupt. Wait for the flicker to pass, or ride over on a rail.',
    },
    boosts: { name: 'Boost strips', summary: 'Glowing strips launch the car to top speed.' },
    splits: { name: 'Splits', summary: 'High and low lines: the upper rail is riskier and richer.' },
  },
  pt: {
    gates: { name: 'Portões', summary: 'Acerte barris ✔ para abrir portões; desvie dos ✖ que os fecham.' },
    race: {
      name: 'Corrida',
      summary: 'Corra contra três duplas rivais. Top 3 passa, 1º leva Troféu de Ouro. Pule no teto delas!',
    },
    ceiling: {
      name: 'Trilhos invertidos',
      summary: 'Pule num trilho do teto para andar de cabeça para baixo; Soltar para descer.',
    },
    chase: {
      name: 'Perseguição',
      summary: 'Fuja do vilão: pegue barris + para ganhar tempo e desvie dos −.',
    },
    dark: { name: 'Túnel escuro', summary: 'Só o farol e as placas brilhantes iluminam o caminho.' },
    flames: {
      name: 'Chamas',
      summary: 'As saídas piscam e depois explodem. Espere passar ou vá por cima num trilho.',
    },
    boosts: { name: 'Faixas turbo', summary: 'Faixas brilhantes lançam o carrinho na velocidade máxima.' },
    splits: {
      name: 'Bifurcações',
      summary: 'Caminho alto e baixo: o trilho de cima é mais arriscado e rende mais.',
    },
  },
};

export function parkName(id: ThemeId, language: Language): string {
  return language === 'pt' ? PARK_PT[id] : THEMES[id].name;
}

export function rideName(id: LevelId, language: Language): string {
  return language === 'pt' ? RIDE_PT[id] : getLevel(id).name;
}

export function roleText(id: RoleId, language: Language): RoleText {
  return ROLE_TEXT[language][id];
}

export function gimmickText(id: GimmickId, language: Language): { name: string; summary: string } {
  return GIMMICK_TEXT[language][id];
}

export function friendName(id: FriendId): string {
  return CHARACTERS[id].name;
}

export function villainName(id: VillainId): string {
  return VILLAIN_NAMES[id];
}
