import type { Language, Localized } from '@shared/i18n';

export interface GameEntry {
  id: string;
  /** A plain name, or one per language when the game is translated (see `gameTitle`). */
  title: string | Localized<string>;
  inspiredBy: string;
  tagline: Localized<string>;
  tags: Localized<string[]>;
  accent: string;
  /** Square key art under `public/`, relative to the site base. */
  poster?: string;
  /** Kept off the hub's selection page; the game still builds and plays at its own URL. */
  hidden?: boolean;
}

/**
 * Every folder in `games/` needs an entry here; it shows up on the hub unless `hidden`.
 * Keep entries in release order (append new games); the hub shuffles them on every visit.
 */
export const games: GameEntry[] = [
  {
    id: 'td-fight',
    title: 'TD Fight',
    inspiredBy: 'Street Fighter II',
    tagline: {
      en: 'A single-player fighting ladder: recruit your friends one KO at a time, then kick a giant floating head into next week.',
      pt: 'Uma escalada de luta para um jogador: recrute seus amigos um nocaute por vez e depois chute uma cabeça gigante flutuante pra bem longe.',
    },
    tags: {
      en: ['Fighting', 'Single player', 'Arcade ladder'],
      pt: ['Luta', 'Um jogador', 'Modo arcade'],
    },
    accent: '#ec4899',
    poster: 'td-fight/poster.jpg',
  },
  {
    id: 'girls-pop',
    title: 'Girls Pop!',
    inspiredBy: 'Super Pang',
    tagline: {
      en: 'Help Bia and the girls harpoon bouncing balloons into ever-smaller pieces across ten stages or an endless panic.',
      pt: 'Ajude a Bia e as meninas a arpoar balões quicantes em pedaços cada vez menores ao longo de dez fases ou num pânico sem fim.',
    },
    tags: {
      en: ['Arcade', 'Action', 'Endless mode'],
      pt: ['Arcade', 'Ação', 'Modo infinito'],
    },
    accent: '#38bdf8',
    poster: 'girls-pop/poster.jpg',
  },
  {
    id: 'kabum',
    title: 'Kabum!',
    inspiredBy: 'Super Bomberman',
    tagline: {
      en: 'Drop bombs, chain blasts and grab power-ups to be the last friend standing, or rush for the most coins.',
      pt: 'Solte bombas, encadeie explosões e pegue itens para ser o último amigo de pé, ou corra atrás das moedas.',
    },
    tags: {
      en: ['Arcade', 'Battle', 'Single player'],
      pt: ['Arcade', 'Batalha', 'Um jogador'],
    },
    accent: '#f97316',
    poster: 'kabum/poster.jpg',
  },
  {
    id: 'josistas',
    title: 'Escravos de Jó National League',
    inspiredBy: 'the Brazilian circle game Escravos de Jó & Rhythm Heaven',
    tagline: {
      en: 'Pass, lift and zig-zag the balls around the table to the beat of the folk song, through ten tempo-twisting stages.',
      pt: 'Passe, tire, ponha e faça zigue-zigue-zá com as bolinhas no ritmo da cantiga, em dez fases de tempo maluco.',
    },
    tags: {
      en: ['Rhythm', 'Music', 'Single player'],
      pt: ['Ritmo', 'Música', 'Um jogador'],
    },
    accent: '#eab308',
    poster: 'josistas/poster.jpg',
  },
  {
    id: 'td-kart',
    title: 'TD Kart',
    inspiredBy: 'Super Mario Kart',
    tagline: {
      en: 'Race your friends on retro courses, drift for mini-turbos and recruit every rival on their home track.',
      pt: 'Corra contra seus amigos em pistas retrô, derrape para ganhar mini-turbos e recrute cada rival na pista dele.',
    },
    tags: {
      en: ['Racing', 'Retro', 'Single player'],
      pt: ['Corrida', 'Retrô', 'Um jogador'],
    },
    accent: '#22c55e',
    poster: 'td-kart/poster.jpg',
  },
  {
    id: 'boss-battles',
    title: 'Boss Battles',
    inspiredBy: 'Super Mario World',
    tagline: {
      en: 'Stomp, spin and shoot through three-phase boss fights against your friends, then storm the Chaos Castle.',
      pt: 'Pule, gire e atire em lutas de chefe de três fases contra seus amigos, e depois invada o Castelo do Caos.',
    },
    tags: {
      en: ['Platformer', 'Boss rush', 'Single player'],
      pt: ['Plataforma', 'Chefões', 'Um jogador'],
    },
    accent: '#8b5cf6',
    poster: 'boss-battles/poster.jpg',
  },
  {
    id: 'metralhadores',
    title: 'Metralhadores Turbo',
    inspiredBy: 'Sunset Riders',
    tagline: {
      en: 'Run, dash and auto-blast through twelve stages of goopy mutant hordes to rescue your friends from Yvolanda.',
      pt: 'Corra, esquive e metralhe hordas de mutantes gosmentos em doze fases para resgatar seus amigos da Yvolanda.',
    },
    tags: {
      en: ['Run and gun', 'Action', 'Single player'],
      pt: ['Tiro', 'Ação', 'Um jogador'],
    },
    accent: '#14b8a6',
    poster: 'metralhadores/poster.jpg',
  },
  {
    id: 'flaviane-mugs',
    title: { en: 'Flaviane Mugs', pt: 'Xícaras Flaviane' },
    inspiredBy: 'Pizza Frenzy',
    tagline: {
      en: 'Because being hot is not an option. Take the calls, stack the orders and ship luxury empty mugs across a 12-stop campaign to the White House.',
      pt: 'Porque ser sexy não é opção. Atenda as ligações, junte os pedidos e despache xícaras vazias de luxo numa campanha de 12 paradas rumo à Casa Branca.',
    },
    tags: {
      en: ['Arcade', 'Time management', 'Infomercial'],
      pt: ['Arcade', 'Gerenciamento de tempo', 'Telecompras'],
    },
    accent: '#facc15',
    hidden: true,
  },
  {
    id: 'rolima-express',
    title: 'Rolimã Express',
    inspiredBy: 'Donkey Kong Country 2 & 3',
    tagline: {
      en: 'Ride a rattling two-seat coaster through twelve unhinged park rides: jump gaps, flip onto ceiling rails, out-race rivals and swap seats mid-air.',
      pt: 'Pilote um carrinho de dois lugares por doze atrações malucas do parque: pule buracos, grude nos trilhos do teto, vença rivais e troque de lugar no meio do salto.',
    },
    tags: {
      en: ['Runner', 'Platformer', 'Endless mode'],
      pt: ['Corrida', 'Plataforma', 'Modo infinito'],
    },
    accent: '#facc15',
    poster: 'rolima-express/poster.jpg',
    hidden: true,
  },
];

export function gameUrl(id: string, base: string = import.meta.env.BASE_URL): string {
  return `${base}games/${id}/`;
}

/** A game's display name in the given language. */
export function gameTitle(game: Pick<GameEntry, 'title'>, language: Language): string {
  return typeof game.title === 'string' ? game.title : game.title[language];
}
