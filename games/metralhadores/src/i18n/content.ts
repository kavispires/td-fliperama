import type { Language } from '@shared/i18n';
import { BOSS_NAMES } from '../engine/bosses';
import { ENEMY_NAMES } from '../engine/enemies';
import type { Foe } from '../engine/progress';
import type { BossId, CharacterId, StageId } from '../engine/types';

/**
 * Stage, gun and quirk names in both languages (spec §5 and §7), keyed by ID so a missing translation fails
 * typecheck. Friend, mutant and boss names are proper names and never translate.
 */
const STAGE_NAMES: Record<Language, Record<StageId, string>> = {
  en: {
    street: 'The Street',
    store: 'Department Store',
    parking: 'Parking Structure',
    feira: 'The Street Market',
    sewer: 'Sewage',
    cave: 'Cave',
    wood: 'The Wood',
    metro: 'The Subway',
    junkyard: 'The Junkyard',
    factory: 'The Goo Factory',
    obra: 'The Construction Site',
    tower: "Yvolanda's Tower",
  },
  pt: {
    street: 'A Rua',
    store: 'O Lojão',
    parking: 'O Estacionamento',
    feira: 'A Feira',
    sewer: 'O Esgoto',
    cave: 'A Caverna',
    wood: 'A Mata',
    metro: 'O Metrô',
    junkyard: 'O Ferro-Velho',
    factory: 'A Fábrica',
    obra: 'A Obra',
    tower: 'A Torre',
  },
};

const GUNS: Record<Language, Record<CharacterId, { name: string; quirk: string }>> = {
  en: {
    flaviane: { name: 'Assault Rifle', quirk: 'Thermos carbine firing hot bean tracers.' },
    maris: { name: 'Dual SMGs', quirk: 'Twin machine pistols. +20% speed, quicker dash.' },
    didigo: { name: 'Tri-Shotgun', quirk: 'Three-prong benjamin muzzle: a tight 3-pellet blast.' },
    bia: { name: 'Confetti Star Cannon', quirk: 'A circus burst of five popping confetti stars.' },
    mariana: { name: 'Harpoon Sniper', quirk: 'Full-screen steel spikes that ignore shields and armour.' },
    marcelo: { name: 'Bazooka', quirk: 'Chunky D20 rockets. Every 6th shot: NAT 20 double damage.' },
    drica: { name: 'Flamethrower', quirk: 'Short-range orange-purple fire that keeps burning.' },
    astephanie: { name: 'Burst Rifle', quirk: 'Three-round bursts of razor card flechettes.' },
    kavis: { name: 'Piercing Rifle', quirk: 'Sonic beams that pass through every mutant in line.' },
    alessia: { name: 'Grenade Launcher', quirk: 'Bouncing soccer rounds that explode on the second hop.' },
    liana: {
      name: 'Gumball Pop-Blaster',
      quirk: 'Rapid gumballs that ricochet on to two more mutants. +15% speed, quicker dash.',
    },
    mateus: { name: 'Heavy Minigun', quirk: 'A bullet hose with big knockback. -15% speed, slower dash.' },
  },
  pt: {
    flaviane: { name: 'Fuzil de Assalto', quirk: 'Carabina-garrafa térmica atirando grãos de café quentes.' },
    maris: {
      name: 'Submetralhadoras Duplas',
      quirk: 'Duas pistolas automáticas. +20% de corrida e esquiva rápida.',
    },
    didigo: {
      name: 'Tri-Escopeta',
      quirk: 'Cano de benjamim com três pinos: rajada concentrada de 3 balas.',
    },
    bia: { name: 'Canhão de Confete', quirk: 'Rajada circense de cinco estrelas de confete que estouram.' },
    mariana: {
      name: 'Arpão de Precisão',
      quirk: 'Espetos de aço de tela inteira que ignoram escudos e armadura.',
    },
    marcelo: { name: 'Bazuca', quirk: 'Foguetes de D20. A cada 6º tiro: NAT 20, dano dobrado.' },
    drica: { name: 'Lança-Chamas', quirk: 'Fogo laranja e roxo de curto alcance que continua queimando.' },
    astephanie: { name: 'Fuzil de Rajada', quirk: 'Rajadas de três cartas afiadas.' },
    kavis: { name: 'Fuzil Perfurante', quirk: 'Feixes sônicos que atravessam todos os mutantes da fila.' },
    alessia: { name: 'Lança-Granadas', quirk: 'Bolas de futebol que explodem no segundo quique.' },
    liana: {
      name: 'Lança-Chiclete',
      quirk: 'Chicletes rápidos que ricocheteiam em mais dois mutantes. +15% de corrida, esquiva rápida.',
    },
    mateus: {
      name: 'Metralhadora Giratória',
      quirk: 'Mangueira de balas com muito empurrão. -15% de corrida, esquiva lenta.',
    },
  },
};

export function stageName(language: Language, id: StageId): string {
  return STAGE_NAMES[language][id];
}

export function gunInfo(language: Language, id: CharacterId): { name: string; quirk: string } {
  return GUNS[language][id];
}

type FoeInfo = { combo: string; role: string };

/** What each mutant and boss is made of and how it fights, for the Trophy Room. */
const FOES: Record<Language, Record<Foe, FoeInfo>> = {
  en: {
    piacava: {
      combo: 'Piaçava broom + anteater',
      role: 'Popcorn grunt. Marches in and swipes a dust puff up close.',
    },
    benjasapo: {
      combo: 'Benjamin plug + cane toad',
      role: 'Hopping zapper. Hops in, plants its prongs and fires a slow 3-way spark.',
    },
    chineloquero: {
      combo: 'Flip-flop + southern lapwing',
      role: 'Dive-bomber. Flies high, then swoops at you diagonally. One hit drops it.',
    },
    tucachuveiro: {
      combo: 'Electric shower head + toucan',
      role: 'Perch sniper. Sits up high and lobs arcing sparks.',
    },
    tatubotijao: {
      combo: 'Gas cylinder + armadillo',
      role: 'Rolling bomb. Curls up and rolls at you; explodes on death, hurting nearby mutants.',
    },
    jabutifiltro: {
      combo: 'Clay water filter + tortoise',
      role: 'Shielded turret. Its shell blocks shots from the front while it sprays water. Dash behind it!',
    },
    capiqueijo: {
      combo: 'Cheese bread + capybara',
      role: 'Unbothered splitter. Strolls forward and pops into two bouncy Cheese Puffs.',
    },
    queijinho: { combo: 'A crumb of Cheesybara', role: 'One-hit cheese puff that bounces straight at you.' },
    motomelo: {
      combo: 'Motorbike + caramelo street dog',
      role: 'Lunge rusher. Revs, then wheelies across the screen. Dash through it.',
    },
    micadeira: {
      combo: 'Plastic bar chair + marmoset',
      role: "The Pub-Bull's backup. Scuttles to mid range and flings bottle caps where you stand.",
    },
    ventilobo: {
      combo: 'Standing fan + maned wolf',
      role: 'Gust pusher. Blasts a wind wave that shoves you back; dash to cut through.',
    },
    pneuanta: {
      combo: 'Old tyre + tapir',
      role: 'Rebound charger. Charges across and bounces once off the screen edge.',
    },
    desentupiranha: {
      combo: 'Plunger + piranha',
      role: 'Sludge ambusher. Lurks in puddles and pops up with a fast bite.',
    },
    cervejego: {
      combo: 'Brown beer bottle + bat',
      role: 'Ceiling dripper. Swoops along the top, dropping foamy beer puddles.',
    },
    samambacuri: {
      combo: 'Potted fern + anaconda',
      role: 'Hanging whip. Rustles above, drops down and whips sideways.',
    },
    fogaoonca: {
      combo: 'Old stove + jaguar',
      role: 'Burner leaper. Pounces and leaves a burning ring on the floor.',
    },
    jacarecaixa: {
      combo: 'Water tank + caiman',
      role: 'Siege elite. Sweeps a low flood wave across the lane; its open mouth takes double damage.',
    },
    antenagaviao: {
      combo: 'Satellite dish + harpy eagle',
      role: 'Laser diver. Locks a red line on you, then dives along it.',
    },
    pomborelhao: {
      combo: 'Payphone + pigeon',
      role: 'Sidewalk sniper. Rises on a low post, rings and spits a slow bouncing phone token.',
    },
    raquetilongo: {
      combo: 'Bug-zapper racket + mosquito',
      role: 'Buzzing swarm. Hovers at head height, sparks, then snaps a short zap straight down.',
    },
    conelango: {
      combo: 'Traffic cone + lizard',
      role: 'Scurrying tank. Darts in and hides under its cone (half damage), then pops out spitting hot goo and sits dazed: shoot it then.',
    },
    ratoeirao: {
      combo: 'Mousetrap + sewer rat',
      role: 'Trap layer. Pops out of a grate, lobs a snap-trap that slows and stings, and ducks back under.',
    },
    ouricoametista: {
      combo: 'Amethyst geode + porcupine',
      role: 'Ceiling ambush. Hangs as a crystal, drops curled up (half damage while tucked) and bursts quills when it dies.',
    },
    ararapipa: {
      combo: 'Kite + hyacinth macaw',
      role: 'Glider. Sways high in a sine wave and throws a kite spool that dips down and whips back up.',
    },
    escorpiaoalicate: {
      combo: 'Pliers + yellow scorpion',
      role: 'Ambusher. Bursts out of the scrap and snaps a spring stinger that yanks you toward it.',
    },
    tintajura: {
      combo: 'Paint can + queen ant',
      role: 'Medic. Hangs back and splashes a paint puddle that heals every mutant standing in it.',
    },
    corujatv: {
      combo: 'CRT TV + owl',
      role: 'Elite sniper. Flashes static, blinks between high perches and fires a slow static wave that slows you.',
    },
    emasemaforo: {
      combo: 'Traffic light + rhea',
      role: 'Tall elite. Green light hastes nearby mutants, yellow chimes a warning, red blasts a shock ring at its feet.',
    },
    tuiuiucano: {
      combo: 'PVC pipes + jabiru stork',
      role: 'Tall elite. Pumps its pipe neck and lobs foam bombs that bounce once, then burst.',
    },
    torremacaco: {
      combo: 'Power pylon + capuchin troop',
      role: 'Tall elite. Calls lightning onto the floor (mind the gaps) while monkeys toss nuts; its sparking top takes double damage.',
    },
    quatirodo: {
      combo: 'Squeegee + coati',
      role: 'Swarm. Shuffles in, then slides forward on its squeegee leaving a slippery soap streak.',
    },
    beijapeteca: {
      combo: 'Shuttlecock + hummingbird',
      role: 'Swarm. Hovers to lock on, then spikes straight down and bounces back up if it misses.',
    },
    pregafanhoto: {
      combo: 'Clothespin + grasshopper',
      role: 'Swarm. Takes a high hop and pinches two splinters down at you from the top.',
    },
    pinguimgeladeira: {
      combo: 'Retro fridge + Magellanic penguin',
      role: 'Tall elite. Leaps in and creeps forward with its door shut (half damage from the front), then flings it open to spit bouncing ice cubes and a chilly gust that slows you.',
    },
    louvaescada: {
      combo: 'Extension ladder + praying mantis',
      role: 'Tall elite. Rattles its rungs, then chops its ladder-claw down across a long reach; the claw sticks in the floor for a beat, so dash through and punish it.',
    },
    marimbondochamine: {
      combo: 'Factory chimney + paper wasp',
      role: 'Tall elite. Rooted where it lands, lobbing slow weaving wasp-embers. Its glowing hive takes double damage, and it bursts in a soot blast when it falls.',
    },
    boi_boteco: {
      combo: 'Bar counter + Nelore bull',
      role: 'Tiled counter torso with draft-tap horns. Stampedes across the lane and shakes loose Chairmosets as backup.',
    },
    mega_carrinhao: {
      combo: 'Shopping cart + boar',
      role: 'Charges wall to wall and throws exploding pressure cookers.',
    },
    kombi_gamba: {
      combo: 'Rusty Kombi van + opossum',
      role: 'Launches bouncing hubcaps and drops lingering stink clouds that hurt if you stay in them over a second.',
    },
    barata_bueiro: {
      combo: 'Cast-iron manhole cover + cockroach',
      role: 'Hovers to fire sludge arcs, charges low and lifts its manhole shell to spill out Plungeranhas.',
    },
    lampiao_aranha: {
      combo: 'Gas lantern + tarantula',
      role: 'Slams down to drop stalactites, lunges sideways and bursts sparks as it takes damage.',
    },
    picaserra: {
      combo: 'Chainsaw + woodpecker',
      role: 'Dives sideways and carves rolling shockwaves of splinters and sawdust across the lane.',
    },
    urubu_churrasqueira: {
      combo: 'Drum charcoal grill + king vulture',
      role: 'Swoops low leaving rings of burning coals, then lobs sizzling embers.',
    },
    siridificador: {
      combo: 'Industrial blender + siri crab',
      role: 'Sucks you in with brief pulls and sprays goo bursts.',
    },
    yvolanda: {
      combo: 'The mastermind',
      role: 'Energy waves, hatching capsules, cross-screen dashes and goo pillars over three phases.',
    },
  },
  pt: {
    piacava: {
      combo: 'Vassoura de piaçava + tamanduá',
      role: 'Bucha de canhão. Marcha e dá um tapa de poeira de perto.',
    },
    benjasapo: {
      combo: 'Benjamim + sapo-cururu',
      role: 'Sapo elétrico. Pula, finca os pinos e solta uma faísca lenta em leque.',
    },
    chineloquero: {
      combo: 'Chinelo + quero-quero',
      role: 'Mergulhador. Voa alto e dá rasantes na diagonal. Cai com um tiro.',
    },
    tucachuveiro: {
      combo: 'Chuveiro elétrico + tucano',
      role: 'Atirador empoleirado. Fica no alto jogando faíscas em arco.',
    },
    tatubotijao: {
      combo: 'Botijão de gás + tatu-bola',
      role: 'Bomba rolante. Se enrola e rola até você; explode ao morrer e fere os vizinhos.',
    },
    jabutifiltro: {
      combo: 'Filtro de barro + jabuti',
      role: 'Torreta blindada. O casco bloqueia tiros de frente enquanto esguicha água. Passe por trás!',
    },
    capiqueijo: {
      combo: 'Pão de queijo + capivara',
      role: 'Tranquilão que se divide. Vem andando e estoura em dois Queijinhos saltitantes.',
    },
    queijinho: {
      combo: 'Um farelo de Capiqueijo',
      role: 'Bolinha de queijo de um tiro que pula direto em você.',
    },
    motomelo: {
      combo: 'Moto + cachorro caramelo',
      role: 'Investida. Acelera e empina a moto pela tela. Esquive através dele.',
    },
    micadeira: {
      combo: 'Cadeira de boteco + mico',
      role: 'O reforço do Boiteco. Para a meia distância e arremessa tampinhas onde você está.',
    },
    ventilobo: {
      combo: 'Ventilador de coluna + lobo-guará',
      role: 'Empurrador. Sopra uma onda de vento que te joga para trás; esquive para atravessar.',
    },
    pneuanta: {
      combo: 'Pneu velho + anta',
      role: 'Investida ricochete. Atravessa a tela e quica uma vez na borda.',
    },
    desentupiranha: {
      combo: 'Desentupidor + piranha',
      role: 'Emboscada no esgoto. Espreita nas poças e salta com uma mordida rápida.',
    },
    cervejego: {
      combo: 'Garrafa de cerveja + morcego',
      role: 'Goteira do teto. Voa lá em cima soltando poças de cerveja espumante.',
    },
    samambacuri: {
      combo: 'Samambaia no vaso + sucuri',
      role: 'Chicote suspenso. Balança lá em cima, desce e chicoteia de lado.',
    },
    fogaoonca: {
      combo: 'Fogão velho + onça-pintada',
      role: 'Salto em chamas. Dá o bote e deixa um anel de fogo no chão.',
    },
    jacarecaixa: {
      combo: "Caixa d'água + jacaré",
      role: 'Elite de cerco. Solta uma onda baixa de enchente; a boca aberta leva dano dobrado.',
    },
    antenagaviao: {
      combo: 'Antena parabólica + gavião-real',
      role: 'Mergulho laser. Mira uma linha vermelha em você e mergulha nela.',
    },
    pomborelhao: {
      combo: 'Orelhão + pombo',
      role: 'Atirador de calçada. Sobe num poste baixo, toca e cospe uma ficha lenta que quica.',
    },
    raquetilongo: {
      combo: 'Raquete elétrica + pernilongo',
      role: 'Enxame zumbidor. Paira na altura da cabeça, solta faísca e dá um choque curto para baixo.',
    },
    conelango: {
      combo: 'Cone de trânsito + calango',
      role: 'Tanque ligeiro. Corre na frente e se esconde no cone (metade do dano), depois sai cuspindo gosma quente e fica tonto: atire nessa hora.',
    },
    ratoeirao: {
      combo: 'Ratoeira + ratazana',
      role: 'Armadilheiro. Sai do bueiro, joga uma ratoeira armada que prende e machuca, e volta para baixo.',
    },
    ouricoametista: {
      combo: 'Drusa de ametista + ouriço-cacheiro',
      role: 'Emboscada no teto. Fica pendurado como cristal, cai enrolado (meio dano assim) e solta espinhos ao morrer.',
    },
    ararapipa: {
      combo: 'Pipa + arara-azul',
      role: 'Planador. Ondula lá no alto e joga uma carretilha que desce e volta como bumerangue.',
    },
    escorpiaoalicate: {
      combo: 'Alicate + escorpião-amarelo',
      role: 'Emboscador. Sai da sucata e dispara um ferrão de mola que puxa você para perto.',
    },
    tintajura: {
      combo: 'Lata de tinta + tanajura',
      role: 'Curandeira. Fica atrás e joga uma poça de tinta que cura os mutantes em cima dela.',
    },
    corujatv: {
      combo: 'TV de tubo + coruja',
      role: 'Elite atiradora. Chia estática, pisca entre poleiros altos e solta uma onda de estática que deixa você lento.',
    },
    emasemaforo: {
      combo: 'Semáforo + ema',
      role: 'Elite alta. Verde acelera os mutantes por perto, amarelo avisa com um sino, vermelho solta um anel de choque.',
    },
    tuiuiucano: {
      combo: 'Cano de PVC + tuiuiú',
      role: 'Elite alta. Bombeia o pescoço de cano e joga bombas de espuma que quicam uma vez e estouram.',
    },
    torremacaco: {
      combo: 'Torre de transmissão + macacos-prego',
      role: 'Elite alta. Chama raios no chão (fique nas brechas) enquanto os macacos jogam porcas; o topo faiscante leva dano dobrado.',
    },
    quatirodo: {
      combo: 'Rodo + quati',
      role: 'Enxame. Se arrasta e desliza no rodo deixando um rastro de sabão que escorrega.',
    },
    beijapeteca: {
      combo: 'Peteca + beija-flor',
      role: 'Enxame. Paira para mirar e cai reto como uma peteca, quicando de volta se errar.',
    },
    pregafanhoto: {
      combo: 'Pregador de roupa + gafanhoto',
      role: 'Enxame. Dá um pulo alto e belisca duas lascas para baixo lá do topo.',
    },
    pinguimgeladeira: {
      combo: 'Geladeira antiga + pinguim',
      role: 'Elite alta. Chega pulando e avança com a porta fechada (metade do dano pela frente), depois escancara a porta e cospe cubos de gelo que quicam e um vento gelado que te deixa lento.',
    },
    louvaescada: {
      combo: 'Escada de alumínio + louva-a-deus',
      role: 'Elite alta. Chacoalha os degraus e desce a garra-escada num golpe de longo alcance; a garra fica presa no chão um instante, então passe no dash e castigue.',
    },
    marimbondochamine: {
      combo: 'Chaminé de fábrica + marimbondo',
      role: 'Elite alta. Fica plantada onde cai, jogando brasas-vespa lentas que serpenteiam. A colmeia acesa leva dano dobrado, e ela explode em fuligem quando cai.',
    },
    boi_boteco: {
      combo: 'Balcão de boteco + boi nelore',
      role: 'Tronco de balcão azulejado e chopeiras no lugar dos chifres. Dispara pela pista e solta Micadeiras de reforço.',
    },
    mega_carrinhao: {
      combo: 'Carrinho de mercado + javali',
      role: 'Atravessa de parede a parede e joga panelas de pressão explosivas.',
    },
    kombi_gamba: {
      combo: 'Kombi enferrujada + gambá',
      role: 'Dispara calotas quicando e solta nuvens de fedor que ficam no chão e machucam se você ficar nelas mais de um segundo.',
    },
    barata_bueiro: {
      combo: 'Tampa de bueiro + barata',
      role: 'Flutua para cuspir lama em arco, investe rente ao chão e ergue a tampa para soltar Desentupiranhas.',
    },
    lampiao_aranha: {
      combo: 'Lampião a gás + caranguejeira',
      role: 'Bate no chão para derrubar estalactites, avança de lado e solta faíscas quando apanha.',
    },
    picaserra: {
      combo: 'Motosserra + pica-pau',
      role: 'Mergulha de lado e corta ondas de lascas e serragem pelo chão.',
    },
    urubu_churrasqueira: {
      combo: 'Churrasqueira de tambor + urubu-rei',
      role: 'Dá rasantes deixando anéis de brasa e joga brasas chiando.',
    },
    siridificador: {
      combo: 'Liquidificador industrial + siri',
      role: 'Puxa você com sucções rápidas e espirra jatos de gosma.',
    },
    yvolanda: {
      combo: 'A mente por trás de tudo',
      role: 'Ondas de energia, cápsulas que chocam, investidas e pilares de gosma em três fases.',
    },
  },
};

export function foeInfo(language: Language, foe: Foe): FoeInfo {
  return FOES[language][foe];
}

/**
 * English names for the mutants and bosses: the same object + animal mash-up as the Portuguese pun
 * (`ENEMY_NAMES`, `BOSS_NAMES`), which Portuguese keeps.
 */
const FOE_NAMES_EN: Record<Foe, string> = {
  piacava: 'Broomeater',
  benjasapo: 'Toadapter',
  chineloquero: 'Flip-Flopwing',
  tucachuveiro: 'Showercan',
  tatubotijao: 'Gasmadillo',
  jabutifiltro: 'Filtortoise',
  capiqueijo: 'Cheesybara',
  queijinho: 'Cheese Puff',
  motomelo: 'Motomutt',
  micadeira: 'Chairmoset',
  ventilobo: 'Fanwolf',
  pneuanta: 'Tapyre',
  desentupiranha: 'Plungeranha',
  cervejego: 'Brewbat',
  samambacuri: 'Fernaconda',
  fogaoonca: 'Stoveguar',
  jacarecaixa: 'Tankgator',
  antenagaviao: 'Dishhawk',
  pomborelhao: 'Payphigeon',
  raquetilongo: 'Zapsquito',
  conelango: 'Conezard',
  ratoeirao: 'Snaprat',
  ouricoametista: 'Crystalpine',
  ararapipa: 'Kitecaw',
  escorpiaoalicate: 'Plierpion',
  tintajura: 'Paintant',
  corujatv: 'Owlevision',
  emasemaforo: 'Stoplight Rhea',
  tuiuiucano: 'Pipestork',
  torremacaco: 'Pylonkey',
  quatirodo: 'Squeegoati',
  beijapeteca: 'Shuttlehum',
  pregafanhoto: 'Pegshopper',
  pinguimgeladeira: 'Fridguin',
  louvaescada: 'Laddertis',
  marimbondochamine: 'Chimnwasp',
  boi_boteco: 'Pub-Bull',
  mega_carrinhao: 'Mega-Carthog',
  kombi_gamba: 'Vanpossum',
  barata_bueiro: 'Manhole-Roach',
  lampiao_aranha: 'Lanterantula',
  picaserra: 'Sawpecker',
  urubu_churrasqueira: 'Grillture',
  siridificador: 'Crablender',
  yvolanda: 'Yvolanda',
};

const isBossId = (foe: Foe): foe is BossId => foe in BOSS_NAMES;

/** A mutant's or boss's name: an English mash-up, or the original Portuguese pun. */
export function foeName(language: Language, foe: Foe): string {
  if (language === 'en') return FOE_NAMES_EN[foe];
  return isBossId(foe) ? BOSS_NAMES[foe] : ENEMY_NAMES[foe];
}
