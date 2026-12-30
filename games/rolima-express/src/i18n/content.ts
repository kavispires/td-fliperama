import type { Language } from '@shared/i18n';
import {
  CHARACTERS,
  NEUTRAL_PERKS,
  riderPerks,
  rolePerks,
  SECRET_RIDER,
  VILLAIN_NAMES,
} from '../engine/characters';
import { getLevel } from '../engine/levels';
import { THEMES } from '../engine/themes';
import type {
  FriendId,
  GimmickId,
  LevelId,
  RiderId,
  RoleId,
  RolePerks,
  ThemeId,
  VillainId,
} from '../engine/types';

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

type RoleText = { name: string; best: string };

const ROLE_TEXT: Record<Language, Record<RoleId, RoleText>> = {
  en: {
    acrobat: { name: 'Acrobat', best: 'High letter arcs, ceiling flips' },
    turbo: { name: 'Turbo', best: 'Derbies and chases' },
    heavy: { name: 'Heavy', best: 'Crowded tracks' },
    glamour: { name: 'Glamour', best: 'First clears, 50 coins' },
    wild: { name: 'Wild', best: 'Everything, all at once' },
  },
  pt: {
    acrobat: { name: 'Acrobata', best: 'Letras no alto, trilhos invertidos' },
    turbo: { name: 'Turbo', best: 'Corridas e perseguições' },
    heavy: { name: 'Pesado', best: 'Trilhos lotados' },
    glamour: { name: 'Glamour', best: 'Primeiras vitórias, 50 moedas' },
    wild: { name: 'Selvagem', best: 'Tudo, ao mesmo tempo' },
  },
};

/** Each friend's twist on their role, as a short label (the numbers come from `perkLines`). */
const TWIST_TEXT: Record<Language, Record<FriendId, string>> = {
  en: {
    bia: 'Highest jump',
    astephanie: 'Biggest bounces',
    alessia: 'Quick feet: extra late-jump time',
    kavis: 'Fastest lean boost',
    didigo: 'Longer stomp burst',
    drica: 'Witchy charm: a small pickup magnet',
    marcelo: 'Longest stomp burst',
    maris: 'Boxer footwork: a small lean boost',
    mateus: 'Springy stomps: a little extra bounce',
    flaviane: 'Strongest magnet',
    mariana: 'Longest late-jump time',
    liana: 'Sugar rush: a little extra jump',
  },
  pt: {
    bia: 'Pulo mais alto',
    astephanie: 'Quiques maiores',
    alessia: 'Pés ligeiros: pulo atrasado mais longo',
    kavis: 'Embalo mais rápido',
    didigo: 'Arrancada mais longa',
    drica: 'Charme de bruxa: um ímã pequeno',
    marcelo: 'A arrancada mais longa',
    maris: 'Gingado de boxe: um pouco de embalo',
    mateus: 'Pisões elásticos: um pouco mais de quique',
    flaviane: 'O ímã mais forte',
    mariana: 'O pulo atrasado mais longo',
    liana: 'Açúcar no sangue: um pouco mais de pulo',
  },
};

const pct = (mult: number) => `+${Math.round((mult - 1) * 100)}%`;
const secs = (s: number, language: Language) =>
  language === 'pt' ? s.toFixed(2).replace('.', ',') : s.toFixed(2);

/** One short line per non-neutral stat in `perks`, in a fixed order. */
export function perkLines(perks: RolePerks, language: Language): string[] {
  const pt = language === 'pt';
  const lines: string[] = [];
  if (perks.jumpPeakMult !== 1) lines.push(`${pct(perks.jumpPeakMult)} ${pt ? 'pulo' : 'jump'}`);
  if (perks.bouncePeakMult !== 1) lines.push(`${pct(perks.bouncePeakMult)} ${pt ? 'quique' : 'bounce'}`);
  if (perks.leanBoostMult !== 1) lines.push(`${pct(perks.leanBoostMult)} ${pt ? 'no embalo' : 'lean boost'}`);
  if (perks.stompBurstSec !== NEUTRAL_PERKS.stompBurstSec) {
    const s = secs(perks.stompBurstSec, language);
    lines.push(pt ? `arrancada de ${s} s` : `${s} s stomp burst`);
  }
  if (perks.smashesBarrels) lines.push(pt ? 'quebra barris rolando' : 'smashes rolling barrels');
  if (perks.magnetBonus)
    lines.push(pt ? `ímã de itens +${perks.magnetBonus} px` : `+${perks.magnetBonus} px pickup magnet`);
  if (perks.coyoteBonus) {
    const s = secs(perks.coyoteBonus, language);
    lines.push(pt ? `+${s} s de pulo atrasado` : `+${s} s late-jump time`);
  }
  return lines;
}

/** A role's base perks as one line (How to Play). */
export function rolePerkText(id: RoleId, language: Language): string {
  return perkLines(rolePerks(id), language).join(', ');
}

/** A rider's live perks as one line (their role's set plus their twist). */
export function riderPerkText(id: RiderId, language: Language): string {
  return perkLines(riderPerks(id), language).join(', ');
}

/** A friend's twist label; undefined for the secret rider (Wild has no single twist). */
export function twistText(id: RiderId, language: Language): string | undefined {
  return id === SECRET_RIDER ? undefined : TWIST_TEXT[language][id];
}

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
