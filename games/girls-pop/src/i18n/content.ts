import type { Language } from '@shared/i18n';
import { STAGES } from '../engine/stages';
import type { PickupType, WeaponType } from '../engine/types';

type StageText = { name: string; hint: string };
export type Prize = PickupType | 'single';

/** Portuguese stage names and hints, keyed by stage code. */
export const STAGE_TEXT_PT: Record<string, StageText> = {
  '1-01': { name: 'Céu Aberto', hint: 'Estoure o gigante e continue estourando os pedaços.' },
  '1-02': { name: 'Pilar Flutuante', hint: 'Os balões também quicam nos blocos. Passe por baixo.' },
  '1-03': { name: 'Teto de Vidro', hint: 'Arpões quebram vidro. Alguns vidros escondem prêmios.' },
  '1-04': {
    name: 'Escadas Divididas',
    hint: 'Aperte para cima numa escada para subir. Dá para atirar subindo.',
  },
  '1-05': { name: 'Paredes Escondidas', hint: 'Alguns blocos são invisíveis até algo encostar neles.' },
  '1-06': {
    name: 'Tempestade Hexagonal',
    hint: 'Hexágonos ignoram a gravidade e ricocheteiam em linha reta.',
  },
  '1-07': { name: 'Lago Congelado', hint: 'O gelo escorrega. Comece a andar cedo e deslize.' },
  '1-08': { name: 'Armadilha de Dinamite', hint: 'A dinamite estilhaça tudo em balõezinhos. Fique esperta.' },
  '1-09': { name: 'Andaimes', hint: 'Plataformas, escadas e vidro. Aproveite o alto.' },
  '1-10': { name: 'Grande Final', hint: 'Tudo de uma vez. Boa sorte!' },
  '2-01': {
    name: 'Pescaria ao Sol',
    hint: 'Estoure o balão dourado de relógio para congelar tudo por um instante.',
  },
  '2-02': { name: 'Estufa de Vidro', hint: 'Este vidro volta a crescer. Quebre antes que ele se feche.' },
  '2-03': {
    name: 'Estrela dos Desejos',
    hint: 'A estrela dourada estoura todos os balões da tela de uma vez.',
  },
  '2-04': { name: 'Dunas Inquietas', hint: 'Blocos que se movem param o seu arpão. Atire pelos vãos.' },
  '2-05': { name: 'Poço do Elevador', hint: 'Suba uma escada e pegue o elevador até perto do teto.' },
  '2-06': {
    name: 'Cofre da Miragem',
    hint: 'Blocos escondidos seguram o cofre. O vidro dele volta a crescer.',
  },
  '2-07': { name: 'Deslize Neon', hint: 'Chão escorregadio sob tetos deslizantes. Não pare de andar.' },
  '2-08': {
    name: 'Gaiola do Relógio',
    hint: 'Solte o gigante só quando estiver pronta. A gaiola volta a crescer.',
  },
  '2-09': {
    name: 'Corda Bamba',
    hint: 'Atravesse entre as plataformas pelo fio. Uma estrela espera acima do vidro.',
  },
  '2-10': {
    name: 'Grande Carnaval',
    hint: 'O final da Turnê Bis. Guarde o relógio para quando a coisa apertar!',
  },
  '3-01': { name: 'Deriva na Copa', hint: 'Esteiras carregam você. Ande contra elas para mirar.' },
  '3-02': {
    name: 'Núcleo de Ferro',
    hint: 'Balões blindados precisam de um golpe a mais para perder a casca.',
  },
  '3-03': { name: 'Queda do Céu', hint: 'Mais balões caem lá de cima. Fique de olho nas setas.' },
  '3-04': { name: 'Esteira de Magma', hint: 'O chão puxa você para a direita. As ilhas dão chão firme.' },
  '3-05': { name: 'Passo Lunar', hint: 'Gravidade baixa! Os balões flutuam mais alto e mais devagar.' },
  '3-06': { name: 'Forja Dupla', hint: 'Hexágonos blindados! Primeiro quebre a casca, depois estoure.' },
  '3-07': {
    name: 'Labirinto de Cipós',
    hint: 'Um emaranhado de blocos escondidos. Hexágonos chegam depois.',
  },
  '3-08': {
    name: 'Fábrica Orbital',
    hint: 'Esteiras, uma barreira deslizante e gravidade leve. Vem coisa pesada por aí.',
  },
  '3-09': {
    name: 'Fundição Glacial',
    hint: 'Gelo embaixo, esteiras em cima, e os azuis blindados são rápidos!',
  },
  '3-10': { name: 'Bis da Supernova', hint: 'O grande final entre as estrelas. Boa sorte!' },
};

export function stageText(index: number, language: Language): StageText {
  const stage = STAGES[index];
  return language === 'pt' ? STAGE_TEXT_PT[stage.code] : { name: stage.name, hint: stage.hint };
}

const WEAPON_NAMES: Record<Language, Record<WeaponType, string>> = {
  en: { single: 'Harpoon', double: 'Double', grapple: 'Power Wire', machine_gun: 'Machine Gun' },
  pt: { single: 'Arpão', double: 'Duplo', grapple: 'Fio de Força', machine_gun: 'Metralhadora' },
};

export function weaponName(weapon: WeaponType, language: Language): string {
  return WEAPON_NAMES[language][weapon];
}

/** Callout for the golden star balloon, which pops the whole screen. */
export const STAR_NAME: Record<Language, string> = { en: 'Star', pt: 'Estrela' };

/** How to play's weapons and prizes list, in display order. */
export const PRIZE_ORDER: readonly Prize[] = [
  'single',
  'double',
  'grapple',
  'machine_gun',
  'shield',
  'hourglass',
  'clock',
  'dynamite',
  'fruit',
  'extra_life',
];

export const PRIZE_HELP: Record<Language, Record<Prize, [name: string, text: string]>> = {
  en: {
    single: ['Harpoon', 'One rope at a time. The whole rope pops balloons, not just the tip.'],
    double: ['Double harpoon', 'Two ropes on screen at once.'],
    grapple: ['Power wire', 'Sticks to the ceiling or a block for 3.5 s as a trap.'],
    machine_gun: ['Machine gun', 'Hold fire for rapid bullets. Bullets can’t break glass.'],
    shield: ['Shield', 'Absorbs one hit.'],
    hourglass: ['Hourglass', 'Balloons move at half speed for 8 s.'],
    clock: ['Clock', 'Freezes every balloon for 5 s. Frozen balloons can’t hurt you.'],
    dynamite: ['Dynamite', 'Shatters everything down to the smallest balloons.'],
    fruit: ['Fruit', 'Bonus points, worth more each time in a stage.'],
    extra_life: ['1-Up', 'An extra life.'],
  },
  pt: {
    single: ['Arpão', 'Uma corda por vez. A corda inteira estoura balões, não só a ponta.'],
    double: ['Arpão duplo', 'Duas cordas na tela ao mesmo tempo.'],
    grapple: ['Fio de força', 'Gruda no teto ou num bloco por 3,5 s, como uma armadilha.'],
    machine_gun: ['Metralhadora', 'Segure o tiro para rajadas. Balas não quebram vidro.'],
    shield: ['Escudo', 'Aguenta um golpe.'],
    hourglass: ['Ampulheta', 'Os balões andam na metade da velocidade por 8 s.'],
    clock: ['Relógio', 'Congela todos os balões por 5 s. Balões congelados não machucam você.'],
    dynamite: ['Dinamite', 'Estilhaça tudo até os menores balões.'],
    fruit: ['Fruta', 'Pontos extras, valendo mais a cada vez na mesma fase.'],
    extra_life: ['1-Up', 'Uma vida extra.'],
  },
};
