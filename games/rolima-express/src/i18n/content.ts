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
  jungle: 'Selva das Copas',
  midway: 'Feira Sombria',
  canyon: 'Cânion Rolimã',
  alpine: 'Pico Gelado',
  volcano: 'Vulcão em Chamas',
  neon_park: 'Mega-Parque Neon',
};

const RIDE_PT: Record<LevelId, string> = {
  tutorial: 'Tutorial',
  timber_drop: 'Queda de Madeira',
  twin_rails: 'Trilho Duplo',
  gate_crasher: 'Portões do Terror',
  canopy_bounce: 'Quique na Selva',
  blast_off_vines: 'Canhões da Mata',
  jungle_derby: 'Corrida na Selva',
  blackout_express: 'Expresso no Escuro',
  clocktower_swing: 'Pêndulo Maluco',
  ghost_train: 'Trem Fantasma',
  crumble_bridge: 'Ponte Caindo',
  dynamite_run: 'Trilho Dinamite',
  rush_hour: 'Hora do Rush',
  glacier_glide: 'Vento Forte',
  avalanche_drop: 'Descida Avalanche',
  frostbite_derby: 'Corrida no Gelo',
  sky_hangar: 'Trilho Invertido',
  eruption_line: 'Linha de Lava',
  piston_works: 'Trilhos Móveis',
  flaviane_express: 'Expresso Flaviane',
  disco_flip: 'Trilho no Ritmo',
  boss_bombardment: 'Chuva de Caixas',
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
      best: 'First clears, 50 coins',
    },
  },
  pt: {
    acrobat: { name: 'Acrobata', perk: '+7% pulo, +14% quique', best: 'Letras no alto, trilhos invertidos' },
    turbo: { name: 'Turbo', perk: '+10% no embalo, arrancada de 0,70 s', best: 'Corridas e perseguições' },
    heavy: { name: 'Pesado', perk: 'Quebra barris rolando, arrancada de 0,85 s', best: 'Trilhos lotados' },
    glamour: {
      name: 'Glamour',
      perk: 'Ímã de itens maior, pulo atrasado mais longo',
      best: 'Primeiras vitórias, 50 moedas',
    },
  },
};

const GIMMICK_TEXT: Record<Language, Record<GimmickId, { name: string; summary: string }>> = {
  en: {
    classic: { name: 'Classic', summary: 'Hills, drops and gaps. Jump, lean and stomp a few critters.' },
    twin_rails: {
      name: 'Twin Rails',
      summary: 'Two lanes, one above the other. Jump up, Drop down, and dodge the barricades.',
    },
    gates: {
      name: 'Gates',
      summary: 'Grab ✔ barrels to open the gates. Dodge ✖ barrels: they slam them shut.',
    },
    bouncy: {
      name: 'Bounce Pads',
      summary: 'Springy pads and spring critters fling you up to the high coins.',
    },
    cannons: {
      name: 'Barrel Cannons',
      summary: 'Roll into a cannon to get launched. Rotating ones fire when you press Jump.',
    },
    race: {
      name: 'Derby',
      summary:
        'Race five rival pairs. Finish top 3 to clear, 1st for the Gold Trophy. Bounce off their roofs!',
    },
    dark: {
      name: 'Blackout',
      summary: 'Only your headlight shows the way. Flare Barrels light up the whole tunnel for 4 s.',
    },
    pendulums: {
      name: 'Pendulums',
      summary: 'Giant hammers and pirate ships swing across the rail. Brake or boost to time your pass.',
    },
    chase: {
      name: 'Chase',
      summary: 'Stay ahead of the villain. Grab + barrels for time and dodge − barrels.',
    },
    crumble: {
      name: 'Crumbling Trestles',
      summary: 'Planks shake, then drop right after you touch them. Keep rolling!',
    },
    tnt: {
      name: 'TNT Plungers',
      summary: 'Hit a plunger to blow up the boulder wall ahead and open a shortcut.',
    },
    traffic: {
      name: 'Critter Traffic',
      summary: 'Rails packed with critters. Chain stomps in one jump to bounce across them.',
    },
    updrafts: { name: 'Updrafts', summary: 'Hold Jump inside a gust to glide and rise. Let go to dive.' },
    snowball: {
      name: 'Snowball',
      summary: 'A giant snowball is rolling after you. Whatever you do, keep moving!',
    },
    switch_race: {
      name: 'Switch Derby',
      summary: 'Race on ice. Hit ↗ arrows to switch onto the fast upper rail; skip the ↘ ones.',
    },
    ceiling: {
      name: 'Ceiling Rails',
      summary: 'Jump into an overhead rail to ride it upside down. Drop to let go.',
    },
    flames: {
      name: 'Flame Vents',
      summary: 'Vents flicker, then erupt. Wait out the flicker, or sail over them on a rail.',
    },
    pistons: { name: 'Pistons', summary: 'Rail pieces rise and fall on pistons. Time your jumps.' },
    glass: {
      name: 'Glass Barriers',
      summary: 'Smash glass while boosting or with a power. Hit it slowly and it hurts.',
    },
    beat_flip: {
      name: 'Beat Rails',
      summary: 'Pink and cyan rails swap between solid and ghost every bar. Listen for the tick!',
    },
    air_raid: {
      name: 'Air Raid',
      summary: 'Kafladidristemarmaris drops crates where the red reticles glow. Dodge them or stomp them.',
    },
  },
  pt: {
    classic: {
      name: 'Clássico',
      summary: 'Subidas, descidas e buracos. Pule, incline e pise nos bichinhos.',
    },
    twin_rails: {
      name: 'Trilho Duplo',
      summary: 'Duas pistas, uma em cima da outra. Pule para subir, Solte para descer e fuja das barricadas.',
    },
    gates: {
      name: 'Portões',
      summary: 'Pegue barris ✔ para abrir os portões. Fuja dos ✖: eles fecham tudo.',
    },
    bouncy: { name: 'Molas', summary: 'Molas e bichinhos-mola jogam você lá no alto, onde estão as moedas.' },
    cannons: {
      name: 'Canhões',
      summary: 'Entre num canhão e seja lançado. Os giratórios disparam quando você aperta Pular.',
    },
    race: {
      name: 'Corrida',
      summary: 'Corra contra cinco duplas rivais. Chegue no top 3 para passar e em 1º pelo Troféu de Ouro!',
    },
    dark: {
      name: 'Apagão',
      summary: 'Só o farol mostra o caminho. Barris Sinalizadores iluminam o túnel inteiro por 4 s.',
    },
    pendulums: {
      name: 'Pêndulos',
      summary: 'Martelos e barcos piratas gigantes balançam sobre o trilho. Freie ou acelere na hora certa.',
    },
    chase: {
      name: 'Perseguição',
      summary: 'Fique à frente do vilão. Pegue barris + para ganhar tempo e fuja dos −.',
    },
    crumble: {
      name: 'Ponte Caindo',
      summary: 'As tábuas tremem e caem logo depois que você passa. Não pare!',
    },
    tnt: {
      name: 'Dinamite',
      summary: 'Acerte o detonador para explodir a parede de pedras e abrir um atalho.',
    },
    traffic: {
      name: 'Trânsito',
      summary: 'Trilhos lotados de bichinhos. Pise em vários num pulo só para quicar por cima deles.',
    },
    updrafts: {
      name: 'Correntes de Ar',
      summary: 'Segure Pular dentro do vento para planar e subir. Solte para mergulhar.',
    },
    snowball: {
      name: 'Bola de Neve',
      summary: 'Uma bola de neve gigante vem rolando atrás de você. Não pare!',
    },
    switch_race: {
      name: 'Corrida dos Desvios',
      summary: 'Corrida no gelo. Acerte as setas ↗ para ir ao trilho rápido de cima; evite as ↘.',
    },
    ceiling: {
      name: 'Trilhos Invertidos',
      summary: 'Pule num trilho do teto para andar de cabeça para baixo. Solte para cair.',
    },
    flames: {
      name: 'Chamas',
      summary: 'As saídas piscam e depois soltam fogo. Espere passar ou vá por cima num trilho.',
    },
    pistons: { name: 'Pistões', summary: 'Pedaços de trilho sobem e descem em pistões. Calcule bem o pulo.' },
    glass: { name: 'Vidros', summary: 'Quebre o vidro embalado ou com um poder. Devagar, ele machuca.' },
    beat_flip: {
      name: 'Trilhos no Ritmo',
      summary: 'Trilhos rosa e ciano trocam entre sólido e fantasma a cada compasso. Siga o tique!',
    },
    air_raid: {
      name: 'Bombardeio',
      summary: 'Kafladidristemarmaris solta caixas onde brilham as miras vermelhas. Desvie ou pise nelas.',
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
