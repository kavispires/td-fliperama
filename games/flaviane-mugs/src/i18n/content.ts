import type { Language, Localized } from '@shared/i18n';
import { EXTENDED_IDS, type RosterMode } from '@shared/rosterMode';
import type { CustomerArchetype, GameMode } from '../engine/types';

/**
 * Names and copy for Flaviane Mugs' content: modes, the 12 campaign stops, the 11 caller archetypes, the 16
 * products, the broadcast ticker and the friends' cameos. Engine ids stay the original Hotline Pizza keys.
 */

export const MODE_TEXT: Localized<Record<GameMode, { name: string; blurb: string }>> = {
  en: {
    speed: {
      name: 'Limited Drop',
      blurb: 'Phones ring nonstop. Ship every order before the caller hangs up.',
    },
    memory: { name: 'Live Lookbook', blurb: 'Memorize the call-in showcase, then ship it from memory.' },
    simon_says: {
      name: 'VIP Waitlist',
      blurb: 'Watch the VIPs call one by one, then ship in that exact order.',
    },
  },
  pt: {
    speed: {
      name: 'Drop Limitado',
      blurb: 'O telefone não para. Despache cada pedido antes do cliente desligar.',
    },
    memory: {
      name: 'Lookbook ao Vivo',
      blurb: 'Decore a vitrine das ligações e depois despache de memória.',
    },
    simon_says: {
      name: 'Fila VIP',
      blurb: 'Veja os VIPs ligarem um por um e despache exatamente nessa ordem.',
    },
  },
};

export interface StopText {
  name: string;
  /** The 1-line broadcast blurb on the stop's commercial break; less subtle every stop. */
  blurb: string;
}

/** Keyed by the engine's city id (the original layout seeds). */
export const STOP_TEXT: Localized<Record<string, StopText>> = {
  en: {
    cloverdale: {
      name: "Flaviane's Garage",
      blurb: 'Just a humble mug brand! Nothing political. Nothing at all.',
    },
    maple_heights: {
      name: 'Iowa Porch Circuit',
      blurb: 'First-in-the-nation empty mugs. Totally unrelated to any caucus.',
    },
    riverton: {
      name: 'Midtown 0800 Studio',
      blurb: 'Fake applause, real lighting. The studio audience chants “FLA-VI-A-NE!”',
    },
    neon_midtown: {
      name: 'Hype Warehouse',
      blurb: 'Sold out in four seconds. Bots, resellers and one senator in the queue.',
    },
    palmside_cove: {
      name: 'Miami TV Cove',
      blurb: 'Peak late-night neon. Flaviane waves “like a candidate would. Hypothetically.”',
    },
    coral_lagoon: {
      name: 'Malibu Sponsor Bay',
      blurb: 'Every influencer posted an empty mug. Every caption said #FlavianeForPresident. Weird!',
    },
    frostpine_camp: {
      name: 'Aspen Fur-Coat Lodge',
      blurb: 'Still hot in the snow. The mug is now officially “presidential-adjacent.”',
    },
    glacier_village: {
      name: 'New Hampshire Primary',
      blurb: "Okay, fine: it's a campaign. Vote Flaviane. Carry the mug.",
    },
    rapids_crossing: {
      name: 'Beltway Lobby Row',
      blurb: 'Super PACs buy mugs by the pallet. Policy platform: still just the mug.',
    },
    sunburst_atoll: {
      name: 'Mar-a-Caneca Resort',
      blurb: 'Black-tie fundraiser. Dress code: an empty mug and an expensive face.',
    },
    lunar_base_09: {
      name: 'Lunar Precinct 09',
      blurb: 'The Moon votes absentee. Every ballot is a tiny empty mug.',
    },
    olympus_crater: {
      name: 'Mars Electoral Crater',
      blurb: 'Inauguration live from Mars. President Flaviane. Because being hot is not an option.',
    },
  },
  pt: {
    cloverdale: {
      name: 'Garagem da Flaviane',
      blurb: 'Só uma humilde marca de xícaras! Nada político. Nada mesmo.',
    },
    maple_heights: {
      name: 'Varandas de Iowa',
      blurb: 'As primeiras xícaras vazias da nação. Nada a ver com as prévias.',
    },
    riverton: {
      name: 'Estúdio 0800',
      blurb: 'Aplausos falsos, iluminação de verdade. A plateia grita “FLA-VI-A-NE!”',
    },
    neon_midtown: {
      name: 'Galpão do Hype',
      blurb: 'Esgotou em quatro segundos. Robôs, revendedores e um senador na fila.',
    },
    palmside_cove: {
      name: 'Praia do Canal 3',
      blurb: 'Neon da madrugada no auge. Flaviane acena “como uma candidata acenaria. Hipoteticamente.”',
    },
    coral_lagoon: {
      name: 'Baía dos Publis',
      blurb: 'Todo influenciador postou uma xícara vazia. Toda legenda dizia #FlavianePresidenta. Estranho!',
    },
    frostpine_camp: {
      name: 'Chalé de Aspen',
      blurb: 'Gostosa até na neve. A xícara agora é oficialmente “quase presidencial”.',
    },
    glacier_village: {
      name: 'Primária na Neve',
      blurb: 'Tá bom, é campanha sim: vote Flaviane. Carregue a xícara.',
    },
    rapids_crossing: {
      name: 'Corredor de D.C.',
      blurb: 'Super PACs compram xícaras por palete. Plano de governo: continua sendo a xícara.',
    },
    sunburst_atoll: {
      name: 'Resort Mar-a-Caneca',
      blurb: 'Jantar de gala beneficente. Traje: xícara vazia na mão e cara de rica.',
    },
    lunar_base_09: {
      name: 'Zona Eleitoral Lunar',
      blurb: 'A Lua vota em trânsito. Cada cédula é uma xicarazinha vazia.',
    },
    olympus_crater: {
      name: 'Cratera Eleitoral de Marte',
      blurb: 'Posse ao vivo de Marte. Presidenta Flaviane. Porque ser sexy não é opção.',
    },
  },
};

export const ARCHETYPE_TEXT: Localized<Record<CustomerArchetype, { name: string; description: string }>> = {
  en: {
    regular_a: { name: '3 AM Viewer', description: 'Could not sleep, saw the ad. Standard order.' },
    regular_b: { name: 'Prime Addict', description: 'Orders double, pays double.' },
    banker: { name: 'Celebrity Stylist', description: 'Ship to auto-collect every tip on the map for 10 s.' },
    movie_star: { name: 'Influencer', description: 'Impatient, pays ×4 and drops a $500 sponsor tip.' },
    gossip: {
      name: 'WhatsApp Auntie',
      description: 'Ship and everyone waiting switches to the product she bought.',
    },
    monk: {
      name: 'Unbothered Icon',
      description:
        'Ship to slow time to half speed for 8 s (everyone stops to stare at the aura). In the wave modes, the next showcase lasts 50% longer.',
    },
    clown: {
      name: 'Impulse Shopper',
      description: "Ship and everyone's waiting cart scrambles to other products.",
    },
    policeman: {
      name: 'Fraud Moderator',
      description: 'Orders from the Fraud Desk after you report a scammer. Pays ×4.',
    },
    crank_caller: {
      name: 'Prank Caller',
      description: 'Scammer. Report for $500; shipping breaks your combo.',
    },
    thief: {
      name: 'Porch Pirate',
      description: 'Scammer. Report for $500; shipping loses $150 and half a point of approval.',
    },
    graffiti_artist: {
      name: 'Jealous Hater',
      description: 'Scammer. Report for $500; shipping slaps a ★☆☆☆☆ FLOP sticker over that bay for 5 s.',
    },
  },
  pt: {
    regular_a: { name: 'Insone das 3h', description: 'Não dormiu, viu o comercial. Pedido simples.' },
    regular_b: { name: 'Viciado em Prime', description: 'Pede em dobro, paga em dobro.' },
    banker: {
      name: 'Stylist de Famosos',
      description: 'Despache e todas as gorjetas do mapa são coletadas sozinhas por 10 s.',
    },
    movie_star: { name: 'Influenciador', description: 'Impaciente, paga ×4 e deixa uma publi de $500.' },
    gossip: {
      name: 'Tia do WhatsApp',
      description: 'Despache e todo mundo esperando passa a querer o produto que ela comprou.',
    },
    monk: {
      name: 'Ícone Inabalável',
      description:
        'Despache e o tempo anda pela metade por 8 s (todo mundo para pra admirar a aura). Nos modos em ondas, a próxima vitrine dura 50% mais.',
    },
    clown: {
      name: 'Comprador por Impulso',
      description: 'Despache e os carrinhos de quem espera trocam para outros produtos.',
    },
    policeman: {
      name: 'Moderador de Fraude',
      description: 'Pede da Mesa Antifraude depois que você denuncia um golpista. Paga ×4.',
    },
    crank_caller: {
      name: 'Trote',
      description: 'Golpista. Denuncie por $500; despachar quebra o seu combo.',
    },
    thief: {
      name: 'Ladrão de Encomenda',
      description: 'Golpista. Denuncie por $500; despachar custa $150 e meio ponto de aprovação.',
    },
    graffiti_artist: {
      name: 'Hater Invejoso',
      description: 'Golpista. Denuncie por $500; despachar cola um adesivo ★☆☆☆☆ FLOP na doca por 5 s.',
    },
  },
};

export interface ProductText {
  name: string;
  /** The 1-line perk tag shown while stocking the broadcast. */
  perk: string;
  /** Glossy Flaviane quote plus a deadpan disclaimer. */
  funFact: string;
}

export const TIER_NAMES: Localized<readonly [string, string, string, string]> = {
  en: ['Standard', 'Pro', 'Deluxe', 'Platinum'],
  pt: ['Padrão', 'Pro', 'Luxo', 'Platina'],
};

export const PRODUCT_TEXT: Localized<Record<string, ProductText>> = {
  en: {
    classic_mug: {
      name: 'Classic Flaviane Mug',
      perk: 'Baseline · balanced payout and stack',
      funFact: 'Just a mug with her face on it. Instant main-character energy. Do not add coffee.',
    },
    chrome_mug: {
      name: 'Mirrored Chrome Mug',
      perk: 'Express Van · its vans drive 30% faster',
      funFact: 'Reflects your face and blinds jealous onlookers. Liquids fog the mirror finish.',
    },
    clutch_mug: {
      name: 'Mini Clutch Mug',
      perk: '+1 stack · carry 2/3/4/5 per trip',
      funFact: 'Too tiny for liquid, too cute to leave at home.',
    },
    velvet_mug: {
      name: 'Velvet-Grip Mug',
      perk: 'Extra Patience · its callers wait 25% longer',
      funFact: 'People gladly wait just to be seen holding one. Velvet is dry-clean only. So is the mug.',
    },
    xl_diva: {
      name: 'XL Diva Mug',
      perk: '×1.4 payout · −1 stack',
      funFact: 'Makes your hands look delicate and your status massive. Holds zero ounces of anything.',
    },
    glitter_mug: {
      name: 'Glitter-Shaker Mug',
      perk: 'Auto-Tip · all tips collect themselves today',
      funFact: 'No lid, no straw — just blinding sparkle. Glitter is not a beverage.',
    },
    mug_shades: {
      name: 'Mug-Strap Shades',
      perk: 'Chill Vibe · every delivery gives other callers +1.5 s',
      funFact: 'Because eye contact is for people without a mug.',
    },
    disco_mug: {
      name: 'Sequined Disco Mug',
      perk: 'Frenzy Spark · deliveries fill Frenzy 2× today',
      funFact: 'Turns every grocery aisle into a red carpet. Sequins void the dishwasher warranty.',
    },
    eau_de_flav: {
      name: 'Eau de Flaviane',
      perk: 'Long Tips · tips stay 2× longer today',
      funFact: 'Smells like pure confidence and faintly of glazed ceramic. Do not drink the perfume either.',
    },
    gold_lanyard: {
      name: 'Gold-Chain Lanyard',
      perk: 'No Scramble · its buyers ignore Impulse Shoppers',
      funFact: 'Wear your empty mug around your neck like a Grammy.',
    },
    wind_fan: {
      name: 'Portable Wind Fan',
      perk: 'Overtime Heat · +1.5 s of Frenzy per delivery today',
      funFact:
        'Blows your hair back dramatically whenever you enter a room. Does not cool coffee. There is no coffee.',
    },
    ring_light: {
      name: 'Selfie Ring Light',
      perk: 'Bay Shield · its bay ignores FLOP stickers',
      funFact: 'Nobody can call you a flop in flattering lighting.',
    },
    silk_robe: {
      name: 'Silk & Faux-Fur Robe',
      perk: 'Approval Boost · fast deliveries +0.5 ★',
      funFact: 'For answering the door to receive more Flaviane Mugs.',
    },
    vip_mug: {
      name: 'Rhinestone VIP Mug',
      perk: 'Fraud Alert · scammers ordering it flash red',
      funFact: "Automatically detects people who aren't on the guest list.",
    },
    mug_handbag: {
      name: 'Couture Mug Handbag',
      perk: 'PAC Fundraiser · Air Force Mug +50% · reports +$150',
      funFact: 'A designer purse molded strictly to display one empty mug.',
    },
    gold_mug: {
      name: '24K Presidential Mug',
      perk: '×1.75 payout · −20% patience',
      funFact: 'Solid gold. Inauguration Day edition. Completely unusable.',
    },
  },
  pt: {
    classic_mug: {
      name: 'Xícara Clássica',
      perk: 'Básica · pagamento e pilha equilibrados',
      funFact: 'Só uma xícara com o rosto dela. Energia de protagonista na hora. Não coloque café.',
    },
    chrome_mug: {
      name: 'Xícara Espelhada',
      perk: 'Van Expressa · as vans dela andam 30% mais rápido',
      funFact: 'Reflete o seu rosto e ofusca os invejosos. Líquidos embaçam o espelhado.',
    },
    clutch_mug: {
      name: 'Mini Xícara Clutch',
      perk: '+1 na pilha · leve 2/3/4/5 por viagem',
      funFact: 'Pequena demais para líquidos, fofa demais para ficar em casa.',
    },
    velvet_mug: {
      name: 'Xícara de Veludo',
      perk: 'Paciência Extra · os clientes dela esperam 25% mais',
      funFact:
        'As pessoas esperam felizes só para serem vistas com uma. Veludo é só lavagem a seco. A xícara também.',
    },
    xl_diva: {
      name: 'Xícara Diva GG',
      perk: 'Pagamento ×1,4 · −1 na pilha',
      funFact: 'Deixa as suas mãos delicadas e o seu status gigante. Cabe zero ml de qualquer coisa.',
    },
    glitter_mug: {
      name: 'Xícara com Glitter',
      perk: 'Gorjeta Automática · gorjetas se coletam sozinhas hoje',
      funFact: 'Sem tampa, sem canudo — só brilho que cega. Glitter não é bebida.',
    },
    mug_shades: {
      name: 'Óculos de Alça',
      perk: 'Vibe Tranquila · cada entrega dá +1,5 s aos outros clientes',
      funFact: 'Porque contato visual é para quem não tem xícara.',
    },
    disco_mug: {
      name: 'Xícara de Paetê',
      perk: 'Faísca de Frenesi · entregas enchem o Frenesi 2× hoje',
      funFact:
        'Transforma qualquer corredor de mercado em tapete vermelho. Paetê anula a garantia da lava-louças.',
    },
    eau_de_flav: {
      name: 'Eau de Flaviane',
      perk: 'Gorjetas Duradouras · ficam 2× mais tempo hoje',
      funFact: 'Cheiro de pura confiança e um leve toque de cerâmica esmaltada. Também não beba o perfume.',
    },
    gold_lanyard: {
      name: 'Cordão de Ouro',
      perk: 'Sem Bagunça · quem pede ignora o Comprador por Impulso',
      funFact: 'Use a sua xícara vazia no pescoço como um Grammy.',
    },
    wind_fan: {
      name: 'Ventilador de Diva',
      perk: 'Calor Extra · +1,5 s de Frenesi por entrega hoje',
      funFact: 'Joga o seu cabelo para trás sempre que você entra num lugar. Não esfria café. Não tem café.',
    },
    ring_light: {
      name: 'Ring Light de Selfie',
      perk: 'Escudo de Doca · a doca dela ignora adesivos de FLOP',
      funFact: 'Ninguém consegue te chamar de flop com essa iluminação.',
    },
    silk_robe: {
      name: 'Robe de Seda',
      perk: 'Aprovação Turbo · entregas rápidas +0,5 ★',
      funFact: 'Para atender a porta e receber mais Xícaras Flaviane.',
    },
    vip_mug: {
      name: 'Xícara VIP Strass',
      perk: 'Alerta de Fraude · golpistas que pedem ela piscam em vermelho',
      funFact: 'Detecta automaticamente quem não está na lista de convidados.',
    },
    mug_handbag: {
      name: 'Bolsa Porta-Xícara',
      perk: 'Arrecadação · Caneca Um +50% · denúncias +$150',
      funFact: 'Uma bolsa de grife moldada só para exibir uma xícara vazia.',
    },
    gold_mug: {
      name: 'Xícara Presidencial 24K',
      perk: 'Pagamento ×1,75 · −20% de paciência',
      funFact: 'Ouro maciço. Edição Dia da Posse. Totalmente inutilizável.',
    },
  },
};

/** The main tagline first, then the rotating variations. */
export const TAGLINES: Localized<readonly string[]> = {
  en: [
    'Because being hot is not an option.',
    'Because being sexy is not an option.',
    'Because being gorgeous is not an option.',
    'Because being popular is not an option.',
  ],
  pt: [
    'Porque ser sexy não é opção.',
    'Porque ser gostosa não é opção.',
    'Porque ser linda não é opção.',
    'Porque ser popular não é opção.',
  ],
};

export const DISCLAIMERS: Localized<readonly string[]> = {
  en: [
    'CALL IN THE NEXT 10 MINUTES!',
    'WARNING: Pouring coffee inside voids the warranty and ruins your jawline.',
    'Strictly for holding dramatically in public. Do not actually drink from it.',
    "She doesn't even own a kettle. She owns the room.",
    '9 out of 10 voters agree: carrying this mug makes you 40% more attractive.',
  ],
  pt: [
    'LIGUE NOS PRÓXIMOS 10 MINUTOS!',
    'AVISO: colocar café dentro anula a garantia e estraga o seu maxilar.',
    'Só para segurar de forma dramática em público. Não beba nela de verdade.',
    'Ela nem tem chaleira. Ela tem é presença.',
    '9 em cada 10 eleitores concordam: carregar esta xícara te deixa 40% mais atraente.',
  ],
};

/** Prefixed to each uppercase tagline in the ticker: “12× SEM JUROS • PORQUE SER SEXY NÃO É OPÇÃO”. */
const INSTALLMENTS: Localized<string> = { en: '12 EASY PAYMENTS', pt: '12× SEM JUROS' };

export const HOTLINE: Localized<string> = { en: '1-800-FLAVIANE', pt: '0800-XICARA' };

export interface Friend {
  id: string;
  name: string;
  /** Picks “pelo”/“pela” in Portuguese headlines. */
  gender: 'm' | 'f';
}

export const FRIENDS: readonly Friend[] = [
  { id: 'kavis', name: 'Kavis', gender: 'm' },
  { id: 'marcelo', name: 'Marcelo', gender: 'm' },
  { id: 'bia', name: 'Bia', gender: 'f' },
  { id: 'didigo', name: 'Didigo', gender: 'm' },
  { id: 'drica', name: 'Drica', gender: 'f' },
  { id: 'mariana', name: 'Mariana', gender: 'f' },
  { id: 'astephanie', name: 'AStephanie', gender: 'f' },
  { id: 'maris', name: 'Maris', gender: 'f' },
  { id: 'alessia', name: 'Alessia', gender: 'f' },
  { id: 'liana', name: 'Liana', gender: 'f' },
  { id: 'mateus', name: 'Mateus', gender: 'm' },
];

/** The friends cameoing in the ticker and endorsements: Alessia, Liana and Mateus only in the Extended Roster. */
export function activeFriends(mode: RosterMode): Friend[] {
  const extended = new Set<string>(EXTENDED_IDS);
  return FRIENDS.filter((friend) => mode === 'extended' || !extended.has(friend.id));
}

/** Fake five-star testimonials, signed by each friend (and one by a very suspicious “F.”). */
export const REVIEWS: Localized<Record<string, readonly string[]>> = {
  en: {
    kavis: [
      'I just hold it empty in cafés and people offer me their seat',
      'Bought one for every room. I still drink water from my hands',
    ],
    marcelo: [
      "Rolled a 1 on charisma, bought three, now I'm irresistible",
      'My D&D party made me the bard just for carrying it',
    ],
    bia: [
      'She promised free circus funding if I leave 5 stars',
      'I juggle three of them at once. Empty, obviously',
    ],
    didigo: [
      'Brought it to a job interview. They hired the mug, and me',
      'Tried to put coffee in it. Security escorted me out',
    ],
    drica: [
      'Now I only take selfies with the mug. My face is optional',
      'My cat stares at it all day. Same, girl',
    ],
    mariana: [
      'I matched my whole wardrobe to the Velvet-Grip',
      'Got upgraded to first class for holding it at the gate',
    ],
    astephanie: [
      'The mug has better posture than me now, and I love it',
      'Ordered the Chrome Mug just to see myself while I talk',
    ],
    maris: [
      'Ten out of ten, would hold it empty again',
      'I voted for the mug. I mean, for Flaviane. Same thing',
    ],
    alessia: [
      'Brought it to tennis. Lost the match, won the photo',
      'My cheerleading squad now waves the mugs instead of pom-poms',
    ],
    liana: [
      "She said I'm still too young for politics, so she sold me the Mini Clutch Mug",
      'Took it to recess. Everyone wanted to be my best friend',
    ],
    mateus: [
      'Even carrying the cardboard box got me past the velvet rope',
      "I don't know what a primary is, but I'm voting for the mug",
    ],
    flaviane: ['10/10, instantly hotter'],
  },
  pt: {
    kavis: [
      'Eu só seguro ela vazia no café e as pessoas me oferecem o lugar',
      'Comprei uma pra cada cômodo. Continuo bebendo água com as mãos',
    ],
    marcelo: [
      'Tirei 1 em carisma, comprei três, agora sou irresistível',
      'O grupo de D&D me fez de bardo só por carregar ela',
    ],
    bia: [
      'Ela prometeu verba pro circo se eu der 5 estrelas',
      'Faço malabarismo com três ao mesmo tempo. Vazias, claro',
    ],
    didigo: [
      'Levei numa entrevista de emprego. Contrataram a xícara, e eu junto',
      'Tentei pôr café nela. A segurança me acompanhou até a saída',
    ],
    drica: [
      'Agora só tiro selfie com a xícara. Meu rosto é opcional',
      'Meu gato encara ela o dia inteiro. Te entendo, miga',
    ],
    mariana: [
      'Combinei o guarda-roupa inteiro com a Xícara de Veludo',
      'Fui pra primeira classe só por segurar ela no portão',
    ],
    astephanie: [
      'A xícara tem uma postura melhor que a minha, e eu amo',
      'Comprei a Espelhada só pra me ver enquanto falo',
    ],
    maris: ['Nota dez, seguraria vazia de novo', 'Votei na xícara. Quer dizer, na Flaviane. Dá no mesmo'],
    alessia: [
      'Levei pro tênis. Perdi o jogo, ganhei a foto',
      'Minha equipe de torcida agora balança xícaras em vez de pompons',
    ],
    liana: [
      'Ela disse que eu ainda sou nova demais pra política, então me vendeu a Mini Xícara Clutch',
      'Levei pro recreio. Todo mundo quis ser meu melhor amigo',
    ],
    mateus: [
      'Até carregando a caixa de papelão eu passei pela corda VIP',
      'Não sei o que é uma primária, mas vou votar na xícara',
    ],
    flaviane: ['Nota 10, fiquei gostosa na hora'],
  },
};

/** Signature for F.'s suspicious review. */
export const F_SIGNATURE: Localized<string> = {
  en: 'F. (definitely not Flaviane)',
  pt: 'F. (com certeza não é a Flaviane)',
};

/** The chyron's loop: disclaimers, taglines and every active friend's reviews, interleaved. */
export function tickerItems(language: Language, mode: RosterMode): string[] {
  const reviews = REVIEWS[language];
  const friendLines = activeFriends(mode).flatMap((friend) =>
    (reviews[friend.id] ?? []).map((line) => `★★★★★ “${line}” — ${friend.name}`),
  );
  friendLines.splice(
    3,
    0,
    ...(reviews.flaviane ?? []).map((line) => `★★★★★ “${line}” — ${F_SIGNATURE[language]}`),
  );
  const extras = [
    ...DISCLAIMERS[language],
    ...TAGLINES[language].map((tagline) => `${INSTALLMENTS[language]} • ${tagline.toUpperCase()}`),
  ];
  const items: string[] = [];
  const longest = Math.max(friendLines.length, extras.length);
  for (let i = 0; i < longest; i++) {
    if (i < extras.length) items.push(extras[i]);
    if (i < friendLines.length) items.push(friendLines[i]);
  }
  return items;
}

export function productName(id: string, language: Language): string {
  return PRODUCT_TEXT[language][id]?.name ?? id;
}

export function tierName(level: number, language: Language): string {
  return TIER_NAMES[language][Math.max(1, Math.min(4, level)) - 1];
}

export function stopName(cityId: string, language: Language): string {
  return STOP_TEXT[language][cityId]?.name ?? cityId;
}
