import type { Localized } from '@shared/i18n';
import type {
  BossMoveId,
  EnemyMovement,
  EnemyRole,
  EnemyTier,
  EnemyTrait,
  HordeDensity,
  HordeFiring,
  HordeHearts,
  HordeHero,
} from '../engine/types';

/**
 * Every player-facing string in Metralhadores' UI. Stage, gun, mutant and boss names and roles live in
 * `content.ts`; friend names are proper names and never translate.
 */
const en = {
  title: {
    tagline: 'Run · Gun · Goo',
    progress: (cleared: number, stages: number, friends: number, total: number) =>
      `Stages cleared ${cleared} / ${stages} · Friends rescued ${friends} / ${total}`,
    hello: (name: string) => `Welcome back, ${name}!`,
    party: 'Party mode: every friend and stage unlocked',
    campaign: 'Campaign',
    trophies: 'Trophy Room',
    howToPlay: 'How to play',
    sprites: 'Sprites',
    unlockAll: 'Unlock all (Party Mode)',
    reset: 'New save / reset',
    eraseProgress: 'Erase every rescue, stage and best score?',
    confirmReset: 'Yes, reset',
    cancel: 'Cancel',
  },
  who: {
    heading: 'Who are you?',
    intro:
      'Yvolanda mutated the city and kidnapped the gang. Only you got away; everyone else is caged somewhere across the city.',
  },
  character: {
    heading: 'Who do you want to play with?',
    locked: (stage: number) => `Rescue in Stage ${stage}`,
    recovering: 'Recovering',
    needsRest: (name: string) => `${name} got smashed last round and needs to recover. Pick someone else!`,
    damage: 'Damage',
    rate: 'Fire rate',
    range: 'Range',
    speed: 'Speed',
    tonic: (level: number, max: number) => `Biotonic ${level}/${max}`,
    tonicHint:
      'Win 2 ambushes and a bottle drops in the next walk: clear that stage with the same character to keep it for good (never on their first stage). Smashing mutants earns free bottles too.',
    tonicDue: (won: number, need: number) => `Next bottle: ${won}/${need} ambushes won`,
    tonicGift: (kills: number, need: number) => `Free bottle: ${kills}/${need} smashed`,
    record: (kills: number, hearts: string) => `${kills} smashed · ${hearts} ♥ lost`,
    go: 'Go!',
    fight: 'Fight!',
    back: 'Back',
  },
  map: {
    canvas: 'Campaign map',
    stage: (n: number) => `Stage ${n}`,
    best: (score: string) => `best ${score}`,
    rescue: (name: string) => `Rescue ${name}`,
    final: 'Final showdown',
    megamix: 'Megamix · Final Horde',
    megamixReward: 'First clear: a free Biotonic',
    cleared: 'Cleared',
    enter: 'Enter',
    title: 'Title',
    hint: '← → move · Enter to play',
  },
  trophies: {
    heading: 'Trophy Room',
    intro:
      'Every mutant and boss you have smashed, counting every run (hordes too). Tap one to see how it fights, add the ones you have beaten to a horde and fight only them on a quick stage (no rescues, no Biotonic). Picked mini-bosses come one after another at the end.',
    empty: 'No trophies yet. Smash some mutants in the Campaign first!',
    mutants: (n: number, total: number) => `Mutants ${n} / ${total}`,
    bosses: (n: number, total: number) => `Bosses ${n} / ${total}`,
    count: (n: number) => `×${n}`,
    unknown: 'Unknown mutant',
    tower: 'Only in her tower',
    total: (n: string) => `${n} smashed in all`,
    all: 'Pick all',
    none: 'Pick none',
    fight: (n: number) => `Fight a horde (${n})`,
    back: 'Back',
    hp: 'Health',
    speed: 'Speed',
    points: 'Points',
    splatted: 'Smashed',
    attack: 'Attack',
    attacks: 'Attacks (♥ per hit)',
    contact: 'Touch',
    minions: 'minions',
    pull: 'pulls you',
    moves: {
      stampede: 'Stampede',
      charge: 'Charge',
      summon_micadeiras: 'Calls Chairmosets',
      pressure_cookers: 'Pressure cookers',
      hubcaps: 'Hubcaps',
      stink_clouds: 'Stink clouds',
      sludge: 'Sludge',
      summon_piranhas: 'Calls Plungeranhas',
      rocks: 'Falling rocks',
      sawdust: 'Sawdust wave',
      saw: 'Saw',
      swoop: 'Swoop',
      embers: 'Embers',
      suction: 'Suction',
      goo_burst: 'Goo burst',
      energy_wave: 'Energy wave',
      capsules: 'Capsules',
      cross_dash: 'Cross dash',
      pillars: 'Pillars',
      grates: 'Calls Gasmadillos',
    } satisfies Record<BossMoveId, string>,
    badges: {
      tier: { swarmer: 'Swarmer', standard: 'Standard', elite: 'Elite' } satisfies Record<EnemyTier, string>,
      movement: {
        walker: 'Walker',
        hopper: 'Hopper',
        flier: 'Flier',
        perched: 'Perched',
        burrower: 'Burrower',
        hanger: 'Hanger',
      } satisfies Record<EnemyMovement, string>,
      role: {
        melee: 'Melee',
        charger: 'Charger',
        ranged: 'Ranged',
        controller: 'Controller',
        tank: 'Tank',
        support: 'Support',
      } satisfies Record<EnemyRole, string>,
      trait: {
        steady: 'No knockback',
        shielded: 'Shielded',
        armored: 'Armored',
        explosive: 'Explosive',
        splitter: 'Splitter',
        stealth: 'Stealth',
        weakspot: 'Weak spot',
        tall: 'Tall',
        teleporter: 'Teleporter',
      } satisfies Record<EnemyTrait, string>,
    },
    miniBoss: 'Mini-boss',
    finalBoss: 'Final boss',
    secret: 'Smash one to learn what it is.',
    add: 'Add to horde',
    remove: 'Remove from horde',
    picked: 'In the horde',
  },
  hud: {
    bossIntro: 'Boss',
    finalBoss: 'Final boss',
    skip: 'Fight!',
    score: 'Score',
    combo: (n: number) => `${n} combo`,
    bombs: 'Bombs',
    hp: (hp: string, max: string) => `Health: ${hp} of ${max} hearts`,
    go: 'VAI →',
    pause: 'Pause',
    canvas: 'Metralhadores Turbo stage',
    boss: 'Boss',
    phase: (n: number) => `Phase ${n}/3`,
    finalHorde: 'Final Horde',
    wave: (n: number, total: number) => `Wave ${n}/${total}`,
    progress: 'Stage progress',
  },
  banners: {
    stage: (n: number, name: string) => `STAGE ${n} — ${name}`,
    ambush: 'AMBUSH!',
    noEscape: 'NO ESCAPE!',
    finalHorde: 'FINAL HORDE!',
    boss: (name: string) => `${name}!`,
    phase2: 'PHASE 2 — OVERDRIVE!',
    phase3: 'PHASE 3 — MELTDOWN!',
    smash: 'BREAK THE CAGE!',
    rescued: (name: string) => `${name} RESCUED!`,
    clear: 'STAGE CLEAR!',
    horde: 'HORDE!',
    down: 'DOWN!',
  },
  canvas: {
    nat20: 'NAT 20!',
    multiKill: (n: number) => `MASSACRE ×${n}!`,
    clink: 'CLINK',
  },
  /** The splash when you grab an item: its name, then what it just did. */
  pickups: {
    health: { name: 'Heart', help: '+1 ♥' },
    overcharge: { name: 'Brigadeiro', help: 'Rampage! Invincible, double shots for 5 s' },
    bomb: { name: 'Bomb', help: '+1 bomb' },
    tonic: { name: 'Biotonic', help: 'clear the stage to keep it' },
    full: '+500 points',
  },
  /** One Biotônico upgrade, piece by piece (`n` is a percentage unless noted). */
  perks: {
    heart: (n: number) => `+${n} ♥`,
    damage: (n: number) => `+${n}% damage`,
    fireRate: (n: number) => `+${n}% fire rate`,
    range: (px: number) => `+${px} range`,
    moveSpeed: (n: number) => `+${n}% speed`,
    dashCooldown: (n: number) => `${n}% quicker dash`,
    projectileSpeed: (n: number) => `+${n}% shot speed`,
    pellets: (n: number) => `+${n} ${n === 1 ? 'pellet' : 'pellets'}`,
    pierce: (n: number) => `pierces ${n} more`,
    ricochets: (n: number) => `+${n} ricochet`,
    bounces: (n: number) => `+${n} bounce`,
    splash: (n: number) => `+${n}% blast`,
    burn: (n: number) => `+${n}% burn`,
    burnTime: (s: number) => `burns ${s}s longer`,
    homing: (n: number) => `+${n}% homing`,
    radius: (n: number) => `+${n}% wider shots`,
    critEveryN: (n: number) => `Nat 20 every ${n} shots`,
  },
  results: {
    clear: 'Stage clear!',
    joined: (name: string) => `${name} joined the gang!`,
    again: (name: string) => `${name} is safe (again).`,
    time: 'Time',
    kills: 'Mutants',
    combo: 'Best combo',
    hits: 'Hits taken',
    score: 'Score',
    newBest: 'New best!',
    tally: 'Smashed this run',
    tonicKept: (name: string) => `${name} keeps the Biotonic for good!`,
    tonicGift: (name: string) => `${name} found a Biotonic!`,
    /** A Classic Megamix's first clear. */
    megamixGift: (name: string) => `The broken horde left ${name} a Biotonic!`,
    hordeClear: 'Horde wiped out!',
    next: 'Next stage',
    replay: 'Play again',
    stages: 'Map',
    trophies: 'Trophy Room',
    title: 'Title',
  },
  gameOver: {
    heading: 'Melted down!',
    body: 'The mutants win this round. Shake it off and run it back.',
    retry: 'Try again',
    checkpoint: 'Trying again picks up right after the last NO ESCAPE! you won, one heart short.',
    stages: 'Map',
    trophies: 'Trophy Room',
  },
  victory: {
    heading: 'Yvolanda is goo!',
    body: 'The city is (sticky but) safe. All nine friends are back together, and the dogs approve.',
    continue: 'Continue',
  },
  hordeOptions: {
    heading: 'Horde options',
    intro: 'Set up the run, then pick your friend.',
    hero: 'Hero',
    heroes: { wimpy: 'Wimpy', regular: 'Regular', mighty: 'Mighty' } satisfies Record<HordeHero, string>,
    heroHints: {
      wimpy: 'Shoots half as fast',
      regular: 'Shoots as usual',
      mighty: 'Shoots twice as fast',
    } satisfies Record<HordeHero, string>,
    hearts: 'Hearts',
    heartsChoices: { one_hit: 'One hit', normal: 'Normal', cant_die: "Can't die" } satisfies Record<
      HordeHearts,
      string
    >,
    heartsHints: {
      one_hit: '¼ heart: any hit downs you',
      normal: 'Your usual hearts',
      cant_die: 'Hits hurt, but never below ¼ heart',
    } satisfies Record<HordeHearts, string>,
    shooting: 'Shooting',
    firing: { auto: 'Auto', hold: 'Hold to fire' } satisfies Record<HordeFiring, string>,
    firingHints: {
      auto: 'Fires at the nearest mutant by itself',
      hold: 'Hold J · RT · FIRE to shoot (aiming stays automatic)',
    } satisfies Record<HordeFiring, string>,
    horde: 'Horde',
    densities: { one: 'One at a time', normal: 'Normal', swarm: 'Swarm' } satisfies Record<
      HordeDensity,
      string
    >,
    densityHints: {
      one: 'A single mutant at once',
      normal: 'The usual horde',
      swarm: 'Bigger, faster waves',
    } satisfies Record<HordeDensity, string>,
    scenery: 'Scenery',
    random: 'Random',
    noKills: "Mighty and Can't die runs are just for fun: their kills don't count.",
    next: 'Pick a friend',
    back: 'Back',
  },
  howTo: {
    title: 'How to play',
    rules: [
      'You shoot automatically at the nearest mutant in range. Just move, dash and survive. (Trophy Room hordes can switch to hold-to-fire.)',
      'Dodge Dash gives a moment of invincibility: dash through lunges, rolls, waves and shields.',
      'Emergency Bombs clear the screen and hurt bosses. You start with 2.',
      'Shoot crates for Guaraná (+1 ♥), bombs and Turbo (faster fire).',
      'Filtortoises block shots from the front: dash behind them, or use armour-piercing guns.',
      'Tatu-Botijões explode in chains. Beat each stage boss, then shoot open the birdcage to rescue a friend.',
    ],
    gotIt: 'Got it',
  },
  controls: {
    action: 'Action',
    keyboard: 'Keyboard',
    xbox: 'Xbox',
    touch: 'Touch',
    move: 'Move',
    moveTouch: '← →',
    dash: 'Dodge Dash',
    bomb: 'Bomb',
    fire: 'Fire (hold-to-fire only)',
    pause: 'Pause',
    mute: 'Mute',
  },
  settings: {
    goo: 'Exaggerated goo',
    gooHint: 'Bigger splatter and permanent floor stains. Off: lighter splats that fade.',
  },
  pause: {
    gooOn: 'Goo: exaggerated',
    gooOff: 'Goo: standard',
    stage: (n: number, name: string) => `Stage ${n} · ${name}`,
    horde: (name: string) => `Trophy Room horde · ${name}`,
  },
  touch: {
    rotate: 'Rotate your phone for a bigger screen',
    left: 'Move left',
    right: 'Move right',
    dash: 'Dash',
    bomb: 'Bomb',
    fire: 'Fire',
  },
  story: {
    next: 'Next',
    skip: 'Skip',
    go: 'Go!',
    back: 'Back',
    continue: 'Continue',
    label: (n: number, total: number) => `${n} / ${total}`,
    prologue: [
      {
        title: 'A quiet Saturday',
        text: (_hero: string) =>
          "The whole gang was at Drica's for a fun afternoon: board games, cold drinks, Lola asleep under the table. Nothing could go wrong.",
      },
      {
        title: 'Then came the goo',
        text: () =>
          'A purple storm rolled in from the tower on the hill. Wherever its goo rained down, motorbikes grew tails, fans grew fangs and armadillos turned into gas canisters. Yvolanda was back, mixing objects and animals into mutants.',
      },
      {
        title: 'Locked in cages',
        text: (hero: string) =>
          `In the chaos, giant birdcages dropped from the sky and snatched the gang away, one by one. Only ${hero} grabbed a gun in time. Eight friends, eight cages, one long road to the tower.`,
      },
    ],
    stageTitle: (n: number, stage: string) => `Stage ${n} · ${stage}`,
    stage: {
      street: (boss: string, caged: string) =>
        `The outbreak spills down the street. ${caged}'s cage hangs over the old corner bar, where ${boss} is stampeding through the tables at anyone who gets close.`,
      store: (boss: string, caged: string) =>
        `Household goods are mutating right off the shelves. ${caged} is caged by the back exit, and ${boss} is doing laps of the aisles.`,
      parking: (boss: string, caged: string) =>
        `Wrecked cars, flickering amber lights and a cage swinging on the top level: ${caged} is up there, and ${boss} is not letting anyone park.`,
      sewer: (boss: string, caged: string) =>
        `Something cracked open a storm drain. Follow the river of goo upstream: ${caged}'s cage dangles over the sludge, right above the manhole where ${boss} lurks.`,
      cave: (boss: string, caged: string) =>
        `Underground, the goo has pooled into a glowing nest. ${caged} is caged among the stalactites, and ${boss} lights the way out.`,
      wood: (boss: string, caged: string) =>
        `Power cables pulse through the trees of the mata, all leading somewhere. ${caged} hangs in a cage from the canopy; ${boss} is sawing through the trunk beneath it.`,
      junkyard: (boss: string, caged: string) =>
        `Yvolanda's harvesting ground: crushed cars, stacked gas canisters and ${caged} caged above the crusher. ${boss} keeps the coals hot.`,
      factory: (boss: string, caged: string) =>
        `The goo factory itself, where objects and animals go into the vats together. ${caged} is caged by the freight elevator, and ${boss} is blending anything that moves.`,
    },
    towerBefore: [
      {
        title: 'Everyone together',
        text: 'Eight cages broken, eight friends back. The storm is circling the tower now, and the gang climbs to the rooftop together.',
      },
      {
        title: 'Yvolanda',
        text: '"You broke all my lovely cages? Then I will just have to mix you myself." Lightning, goo and one very angry villain stand between the gang and home.',
      },
    ],
    freedTitle: (name: string) => `${name} is free!`,
    freed: {
      street: (name: string, boss: string) =>
        `With ${boss} flattened, ${name} kicks out of the broken cage, picks up a pair of machine pistols and says "Took you long enough."`,
      store: (name: string, boss: string) =>
        `${boss} crashes into the cereal aisle. ${name} drops out of the cage, grabs a shotgun from sporting goods and joins the run.`,
      parking: (name: string, boss: string) =>
        `${boss} rolls over, wheels spinning. ${name} jumps down from the cage already lining up a goal kick with a grenade launcher.`,
      sewer: (name: string, boss: string) =>
        `${boss} flips onto its back, legs kicking, and the manhole cover clangs shut. ${name} climbs out of the cage, pulls a harpoon off the wall and says they never want to talk about it.`,
      cave: (name: string, boss: string) =>
        `${boss}'s lantern flickers out. ${name} rolls a natural 20, breaks out of the cage and hoists a bazooka.`,
      wood: (name: string, boss: string) =>
        `${boss}'s chainsaw sputters out in a pile of sawdust. ${name} drops from the canopy and lights up a flamethrower: the mata is about to get warmer.`,
      junkyard: (name: string, boss: string) =>
        `${boss}'s grill finally goes out. ${name} shuffles a deck of razor cards, climbs off the crusher and smirks.`,
      factory: (name: string, boss: string) =>
        `${boss} spins down for good. ${name} steps out of the cage with a sonic rifle and points at the tower: "She is up there."`,
    },
    freedAgain: (name: string) => `${name} is out of the cage again, and still a bit embarrassed about it.`,
    /** The Megamix stages: no boss, one huge final horde (a cage too on the Extended Roster). */
    megamix: {
      feira: {
        before: (caged: string | null) =>
          `Market day, and the goo got to the stalls first. Mutants from the street, the store and the parking lot have all come for the fruit.${caged ? ` ${caged}'s cage hangs from a striped awning at the far end.` : ''} No boss here: just the biggest horde yet.`,
        cleared:
          'The last mutant scurries under a banana crate and the market goes quiet. The stallholders peek out from behind the pastel stand and start clapping.',
      },
      metro: {
        before: (caged: string | null) =>
          `The subway runs from the mata straight under the junkyard, and every mutant from the sewer, the cave and the woods has moved in.${caged ? ` ${caged} is caged at the end of the last platform.` : ''} Hold the platform against the final horde.`,
        cleared:
          'The fluorescent tubes stop flickering and the tunnel falls silent. Somewhere far off, the last train of the night rattles by.',
      },
      obra: {
        before: (caged: string | null) =>
          `A half-built tower block at the foot of Yvolanda's hill: cranes, scaffolding and every mutant from the woods, the junkyard and the factory.${caged ? ` ${caged}'s cage swings from a crane hook.` : ''} Break the last horde before the tower.`,
        cleared:
          'The scaffolding stops shaking and the hazard tarps settle. Up the hill, the tower glows purple: Yvolanda knows you are coming.',
      },
    },
    hordeBroken: 'Horde broken!',
    megamixFreed: (name: string) =>
      `${name} drops out of the cage and grabs their gun: "Is that all of them?"`,
    ending: [
      {
        title: 'The sky is clear',
        text: 'Yvolanda sails off into the night in a mega cartoon goo explosion. The storm breaks up, and the mutants turn back into motorbikes, fans and very confused armadillos.',
      },
      {
        title: 'Back to the barbecue',
        text: 'Nine friends walk home through goo-stained streets. The grill is still warm, Lola is still asleep, and somebody already wants a rematch.',
      },
    ],
  },
  inspector: {
    heading: 'Sprites',
    custom: 'drop-in',
    procedural: 'procedural',
    effects: 'Attack effects',
    codeDrawn: 'code-drawn',
    close: 'Close',
  },
};

export type MetralhadoresText = typeof en;

const pt: MetralhadoresText = {
  title: {
    tagline: 'Corre · Atira · Gosma',
    progress: (cleared, stages, friends, total) =>
      `Fases concluídas ${cleared} / ${stages} · Amigos resgatados ${friends} / ${total}`,
    hello: (name) => `Que bom te ver de novo, ${name}!`,
    party: 'Modo festa: todos os amigos e fases liberados',
    campaign: 'Campanha',
    trophies: 'Sala de Troféus',
    howToPlay: 'Como jogar',
    sprites: 'Sprites',
    unlockAll: 'Liberar tudo (Modo Festa)',
    reset: 'Novo jogo / reiniciar',
    eraseProgress: 'Apagar todos os resgates, fases e recordes?',
    confirmReset: 'Sim, reiniciar',
    cancel: 'Cancelar',
  },
  who: {
    heading: 'Quem é você?',
    intro:
      'A Yvolanda mutou a cidade e sequestrou a turma. Só você escapou; o resto está preso em gaiolas pela cidade.',
  },
  character: {
    heading: 'Com quem você quer jogar?',
    locked: (stage) => `Resgate na Fase ${stage}`,
    recovering: 'Recuperando',
    needsRest: (name) =>
      `${name} levou uma surra na última rodada e precisa se recuperar. Escolha outra pessoa!`,
    damage: 'Dano',
    rate: 'Velocidade',
    range: 'Alcance',
    speed: 'Corrida',
    tonic: (level, max) => `Biotônico ${level}/${max}`,
    tonicHint:
      'A cada 2 emboscadas vencidas cai um frasco na caminhada seguinte: conclua a fase com o mesmo personagem para ficar com ele de vez (nunca na primeira fase dele). Detonar mutantes também dá frascos de graça.',
    tonicDue: (won, need) => `Próximo frasco: ${won}/${need} emboscadas vencidas`,
    tonicGift: (kills, need) => `Frasco grátis: ${kills}/${need} detonados`,
    record: (kills, hearts) => `${kills} detonados · ${hearts} ♥ perdidos`,
    go: 'Vai!',
    fight: 'Pra cima!',
    back: 'Voltar',
  },
  map: {
    canvas: 'Mapa da campanha',
    stage: (n) => `Fase ${n}`,
    best: (score) => `recorde ${score}`,
    rescue: (name) => `Resgatar ${name}`,
    final: 'Confronto final',
    megamix: 'Megamix · Bando Final',
    megamixReward: 'Primeira vitória: um Biotônico grátis',
    cleared: 'Concluída',
    enter: 'Entrar',
    title: 'Início',
    hint: '← → andar · Enter para jogar',
  },
  trophies: {
    heading: 'Sala de Troféus',
    intro:
      'Todo mutante e chefe que você já detonou, somando todas as partidas (bandos também). Toque em um para ver como ele luta, adicione os que já venceu a um bando e enfrente só eles numa fase rápida (sem resgates, sem Biotônico). Os chefes escolhidos vêm um atrás do outro no final.',
    empty: 'Nenhum troféu ainda. Detone uns mutantes na Campanha primeiro!',
    mutants: (n, total) => `Mutantes ${n} / ${total}`,
    bosses: (n, total) => `Chefes ${n} / ${total}`,
    count: (n) => `×${n}`,
    unknown: 'Mutante desconhecido',
    tower: 'Só na torre dela',
    total: (n) => `${n} detonados no total`,
    all: 'Todos',
    none: 'Nenhum',
    fight: (n) => `Enfrentar bando (${n})`,
    back: 'Voltar',
    hp: 'Vida',
    speed: 'Velocidade',
    points: 'Pontos',
    splatted: 'Detonados',
    attack: 'Ataque',
    attacks: 'Ataques (♥ por golpe)',
    contact: 'Encostar',
    minions: 'capangas',
    pull: 'puxa você',
    moves: {
      stampede: 'Estouro da boiada',
      charge: 'Investida',
      summon_micadeiras: 'Chama Micadeiras',
      pressure_cookers: 'Panelas de pressão',
      hubcaps: 'Calotas',
      stink_clouds: 'Nuvens fedidas',
      sludge: 'Lodo',
      summon_piranhas: 'Chama Desentupiranhas',
      rocks: 'Pedras caindo',
      sawdust: 'Onda de serragem',
      saw: 'Serra',
      swoop: 'Rasante',
      embers: 'Brasas',
      suction: 'Sucção',
      goo_burst: 'Jato de gosma',
      energy_wave: 'Onda de energia',
      capsules: 'Cápsulas',
      cross_dash: 'Investida em cruz',
      pillars: 'Pilares',
      grates: 'Chama Tatu-Botijões',
    },
    badges: {
      tier: { swarmer: 'Enxame', standard: 'Comum', elite: 'Elite' },
      movement: {
        walker: 'Andarilho',
        hopper: 'Saltador',
        flier: 'Voador',
        perched: 'Empoleirado',
        burrower: 'Escavador',
        hanger: 'Pendurado',
      },
      role: {
        melee: 'Corpo a corpo',
        charger: 'Investida',
        ranged: 'À distância',
        controller: 'Controle',
        tank: 'Tanque',
        support: 'Suporte',
      },
      trait: {
        steady: 'Não recua',
        shielded: 'Escudo',
        armored: 'Blindado',
        explosive: 'Explosivo',
        splitter: 'Divide-se',
        stealth: 'Furtivo',
        weakspot: 'Ponto fraco',
        tall: 'Gigante',
        teleporter: 'Teletransporte',
      },
    },
    miniBoss: 'Chefe',
    finalBoss: 'Chefe final',
    secret: 'Detone um para descobrir o que é.',
    add: 'Pôr no bando',
    remove: 'Tirar do bando',
    picked: 'No bando',
  },
  hud: {
    bossIntro: 'Chefão',
    finalBoss: 'Chefão final',
    skip: 'Lutar!',
    score: 'Pontos',
    combo: (n) => `combo ${n}`,
    bombs: 'Bombas',
    hp: (hp, max) => `Vida: ${hp} de ${max} corações`,
    go: 'VAI →',
    pause: 'Pausar',
    canvas: 'Fase de Metralhadores Turbo',
    boss: 'Chefe',
    phase: (n) => `Fase ${n}/3`,
    finalHorde: 'Bando Final',
    wave: (n, total) => `Onda ${n}/${total}`,
    progress: 'Progresso da fase',
  },
  banners: {
    stage: (n, name) => `FASE ${n} — ${name}`,
    ambush: 'EMBOSCADA!',
    noEscape: 'SEM SAÍDA!',
    finalHorde: 'BANDO FINAL!',
    boss: (name) => `${name}!`,
    phase2: 'FASE 2 — SOBRECARGA!',
    phase3: 'FASE 3 — DERRETIMENTO!',
    smash: 'QUEBRA A GAIOLA!',
    rescued: (name) => `${name} ESTÁ LIVRE!`,
    clear: 'FASE CONCLUÍDA!',
    horde: 'BANDO!',
    down: 'ABATIDO!',
  },
  canvas: {
    nat20: 'NAT 20!',
    multiKill: (n) => `MASSACRE ×${n}!`,
    clink: 'TLINC',
  },
  pickups: {
    health: { name: 'Coração', help: '+1 ♥' },
    overcharge: { name: 'Brigadeiro', help: 'Fúria! Invencível, tiros em dobro por 5 s' },
    bomb: { name: 'Bomba', help: '+1 bomba' },
    tonic: { name: 'Biotônico', help: 'conclua a fase pra manter' },
    full: '+500 pontos',
  },
  perks: {
    heart: (n) => `+${n} ♥`,
    damage: (n) => `+${n}% dano`,
    fireRate: (n) => `+${n}% velocidade`,
    range: (px) => `+${px} alcance`,
    moveSpeed: (n) => `+${n}% corrida`,
    dashCooldown: (n) => `esquiva ${n}% mais rápida`,
    projectileSpeed: (n) => `tiro ${n}% mais rápido`,
    pellets: (n) => `+${n} ${n === 1 ? 'bala' : 'balas'}`,
    pierce: (n) => `atravessa +${n}`,
    ricochets: (n) => `+${n} ricochete`,
    bounces: (n) => `+${n} quique`,
    splash: (n) => `+${n}% explosão`,
    burn: (n) => `+${n}% queimadura`,
    burnTime: (s) => `queima ${s}s a mais`,
    homing: (n) => `+${n}% teleguiado`,
    radius: (n) => `tiros ${n}% mais largos`,
    critEveryN: (n) => `Nat 20 a cada ${n} tiros`,
  },
  results: {
    clear: 'Fase concluída!',
    joined: (name) => `${name} entrou pra turma!`,
    again: (name) => `${name} está a salvo (de novo).`,
    time: 'Tempo',
    kills: 'Mutantes',
    combo: 'Maior combo',
    hits: 'Dano sofrido',
    score: 'Pontos',
    newBest: 'Novo recorde!',
    tally: 'Detonados nesta partida',
    tonicKept: (name) => `${name} fica com o Biotônico pra sempre!`,
    tonicGift: (name) => `${name} achou um Biotônico!`,
    megamixGift: (name) => `O bando derrotado deixou um Biotônico pra ${name}!`,
    hordeClear: 'Bando aniquilado!',
    next: 'Próxima fase',
    replay: 'Jogar de novo',
    stages: 'Mapa',
    trophies: 'Sala de Troféus',
    title: 'Início',
  },
  gameOver: {
    heading: 'Derreteu!',
    body: 'Os mutantes levaram essa. Sacode a poeira e vai de novo.',
    retry: 'Tentar de novo',
    checkpoint: 'Tentar de novo volta logo depois do último SEM SAÍDA! vencido, com um coração a menos.',
    stages: 'Mapa',
    trophies: 'Sala de Troféus',
  },
  victory: {
    heading: 'A Yvolanda virou gosma!',
    body: 'A cidade está (grudenta, mas) a salvo. Os nove amigos estão juntos de novo, e os cachorros aprovam.',
    continue: 'Continuar',
  },
  hordeOptions: {
    heading: 'Opções do bando',
    intro: 'Ajuste a partida e depois escolha o amigo.',
    hero: 'Herói',
    heroes: { wimpy: 'Fracote', regular: 'Normal', mighty: 'Poderoso' },
    heroHints: {
      wimpy: 'Atira na metade da velocidade',
      regular: 'Atira como sempre',
      mighty: 'Atira duas vezes mais rápido',
    },
    hearts: 'Corações',
    heartsChoices: { one_hit: 'Um golpe', normal: 'Normal', cant_die: 'Imortal' },
    heartsHints: {
      one_hit: '¼ de coração: qualquer golpe derruba',
      normal: 'Seus corações de sempre',
      cant_die: 'Os golpes doem, mas nunca abaixo de ¼ de coração',
    },
    shooting: 'Tiro',
    firing: { auto: 'Automático', hold: 'Segurar para atirar' },
    firingHints: {
      auto: 'Atira sozinho no mutante mais perto',
      hold: 'Segure J · RT · FIRE para atirar (a mira continua automática)',
    },
    horde: 'Bando',
    densities: { one: 'Um por vez', normal: 'Normal', swarm: 'Enxame' },
    densityHints: {
      one: 'Um mutante de cada vez',
      normal: 'O bando de sempre',
      swarm: 'Ondas maiores e mais rápidas',
    },
    scenery: 'Cenário',
    random: 'Aleatório',
    noKills: 'Partidas com Poderoso ou Imortal são só diversão: os mutantes esmagados não contam.',
    next: 'Escolher amigo',
    back: 'Voltar',
  },
  howTo: {
    title: 'Como jogar',
    rules: [
      'Você atira sozinho no mutante mais perto dentro do alcance. É só andar, esquivar e sobreviver. (Nos bandos da Sala de Troféus dá para segurar para atirar.)',
      'A Esquiva deixa você invencível por um instante: atravesse botes, rolamentos, ondas e escudos.',
      'Bombas de emergência limpam a tela e machucam chefes. Você começa com 2.',
      'Atire nas caixas para ganhar Guaraná (+1 ♥), bombas e Turbo (tiro mais rápido).',
      'Jabutifiltros bloqueiam tiros pela frente: esquive para trás deles ou use armas perfurantes.',
      'Tatu-Botijões explodem em cadeia. Vença o chefe e atire na gaiola para resgatar um amigo.',
    ],
    gotIt: 'Entendi',
  },
  controls: {
    action: 'Ação',
    keyboard: 'Teclado',
    xbox: 'Xbox',
    touch: 'Toque',
    move: 'Andar',
    moveTouch: '← →',
    dash: 'Esquiva',
    bomb: 'Bomba',
    fire: 'Atirar (só segurando)',
    pause: 'Pausar',
    mute: 'Mudo',
  },
  settings: {
    goo: 'Gosma exagerada',
    gooHint: 'Mais respingos e manchas permanentes no chão. Desligado: respingos leves que somem.',
  },
  pause: {
    gooOn: 'Gosma: exagerada',
    gooOff: 'Gosma: normal',
    stage: (n, name) => `Fase ${n} · ${name}`,
    horde: (name) => `Bando da Sala de Troféus · ${name}`,
  },
  touch: {
    rotate: 'Gire o celular para ver a tela maior',
    left: 'Andar para a esquerda',
    right: 'Andar para a direita',
    dash: 'Esquiva',
    bomb: 'Bomba',
    fire: 'Atirar',
  },
  story: {
    next: 'Próximo',
    skip: 'Pular',
    go: 'Vai!',
    back: 'Voltar',
    continue: 'Continuar',
    label: (n, total) => `${n} / ${total}`,
    prologue: [
      {
        title: 'Um sábado tranquilo',
        text: (_hero) =>
          'A turma toda estava na casa de Drica para uma tarde divertida: jogos de tabuleiro, bebida gelada, a Lola dormindo debaixo da mesa. Nada podia dar errado.',
      },
      {
        title: 'Aí veio a gosma',
        text: () =>
          'Uma tempestade roxa desceu da torre no alto do morro. Onde a gosma caía, motos criavam rabo, ventiladores criavam presas e tatus viravam botijões. Yvolanda tinha voltado, misturando objetos e bichos em mutantes.',
      },
      {
        title: 'Presos em gaiolas',
        text: (hero) =>
          `No meio do caos, gaiolas gigantes caíram do céu e levaram a turma, um por um. Só ${hero} pegou uma arma a tempo. Oito amigos, oito gaiolas, um longo caminho até a torre.`,
      },
    ],
    stageTitle: (n, stage) => `Fase ${n} · ${stage}`,
    stage: {
      street: (boss, caged) =>
        `O surto se espalha pela rua. A gaiola de ${caged} está pendurada sobre o boteco da esquina, onde ${boss} atropela as mesas de quem chegar perto.`,
      store: (boss, caged) =>
        `As utilidades domésticas estão mutando direto das prateleiras. ${caged} está numa gaiola na saída dos fundos, e ${boss} dá voltas pelos corredores.`,
      parking: (boss, caged) =>
        `Carros destruídos, luzes âmbar piscando e uma gaiola balançando no último andar: ${caged} está lá em cima, e ${boss} não deixa ninguém estacionar.`,
      sewer: (boss, caged) =>
        `Alguma coisa arrombou um bueiro. Siga o rio de gosma correnteza acima: a gaiola de ${caged} balança sobre a lama, bem acima do bueiro onde ${boss} se esconde.`,
      cave: (boss, caged) =>
        `No subsolo, a gosma se acumulou num ninho brilhante. ${caged} está numa gaiola entre as estalactites, e ${boss} ilumina a saída.`,
      wood: (boss, caged) =>
        `Cabos de energia pulsam entre as árvores da mata, todos levando a algum lugar. ${caged} está numa gaiola na copa; ${boss} está serrando o tronco logo embaixo.`,
      junkyard: (boss, caged) =>
        `O campo de colheita de Yvolanda: carros prensados, botijões empilhados e ${caged} numa gaiola sobre a prensa. ${boss} mantém as brasas acesas.`,
      factory: (boss, caged) =>
        `A própria fábrica de gosma, onde objetos e bichos entram juntos nos tonéis. ${caged} está numa gaiola perto do elevador de carga, e ${boss} bate tudo o que se mexe.`,
    },
    towerBefore: [
      {
        title: 'Todo mundo junto',
        text: 'Oito gaiolas quebradas, oito amigos de volta. A tempestade agora gira em volta da torre, e a turma sobe junta até o terraço.',
      },
      {
        title: 'Yvolanda',
        text: '"Quebraram todas as minhas gaiolas lindas? Então eu mesma vou misturar vocês." Raios, gosma e uma vilã muito brava separam a turma de casa.',
      },
    ],
    freedTitle: (name) => `${name} está livre!`,
    freed: {
      street: (name, boss) =>
        `Com ${boss} achatado, ${name} chuta a gaiola quebrada, pega duas pistolas automáticas e diz "Demorou, hein."`,
      store: (name, boss) =>
        `${boss} se espatifa no corredor de cereais. ${name} cai da gaiola, pega uma escopeta na seção de esportes e entra na corrida.`,
      parking: (name, boss) =>
        `${boss} capota, rodas girando. ${name} pula da gaiola já ajeitando um tiro de meta com o lança-granadas.`,
      sewer: (name, boss) =>
        `${boss} cai de costas, perninhas pro alto, e a tampa do bueiro fecha com um estrondo. ${name} sai da gaiola, arranca um arpão da parede e avisa que nunca mais quer falar disso.`,
      cave: (name, boss) =>
        `O lampião de ${boss} apaga de vez. ${name} tira um 20 natural, escapa da gaiola e ergue uma bazuca.`,
      wood: (name, boss) =>
        `A motosserra de ${boss} engasga e morre num monte de serragem. ${name} desce da copa e acende um lança-chamas: a mata vai esquentar.`,
      junkyard: (name, boss) =>
        `A churrasqueira de ${boss} finalmente apaga. ${name} embaralha as cartas afiadas, desce da prensa e dá um sorrisinho.`,
      factory: (name, boss) =>
        `${boss} para de girar de vez. ${name} sai da gaiola com um fuzil sônico e aponta para a torre: "Ela está lá em cima."`,
    },
    freedAgain: (name) => `${name} saiu da gaiola de novo, e ainda está meio sem graça.`,
    megamix: {
      feira: {
        before: (caged) =>
          `Dia de feira, e a gosma chegou nas barracas primeiro. Mutantes da rua, do lojão e do estacionamento vieram todos atrás das frutas.${caged ? ` A gaiola de ${caged} está pendurada num toldo listrado lá no fim.` : ''} Aqui não tem chefão: só o maior bando até agora.`,
        cleared:
          'O último mutante foge pra baixo de um caixote de banana e a feira fica em silêncio. Os feirantes espiam de trás da barraca de pastel e começam a aplaudir.',
      },
      metro: {
        before: (caged) =>
          `O metrô vai da mata direto por baixo do ferro-velho, e todo mutante do esgoto, da caverna e da mata se mudou pra lá.${caged ? ` ${caged} está engaiolado no fim da última plataforma.` : ''} Segure a plataforma contra o bando final.`,
        cleared:
          'As lâmpadas fluorescentes param de piscar e o túnel fica em silêncio. Lá longe, passa chacoalhando o último trem da noite.',
      },
      obra: {
        before: (caged) =>
          `Um prédio pela metade no pé do morro de Yvolanda: guindastes, andaimes e todo mutante da mata, do ferro-velho e da fábrica.${caged ? ` A gaiola de ${caged} balança no gancho de um guindaste.` : ''} Acabe com o último bando antes da torre.`,
        cleared:
          'Os andaimes param de tremer e as lonas assentam. No alto do morro, a torre brilha roxa: Yvolanda sabe que vocês estão chegando.',
      },
    },
    hordeBroken: 'Bando derrotado!',
    megamixFreed: (name) => `${name} pula da gaiola e pega a arma: "Acabou o bando?"`,
    ending: [
      {
        title: 'O céu limpou',
        text: 'Yvolanda voa noite adentro numa mega explosão de gosma. A tempestade se desfaz, e os mutantes voltam a ser motos, ventiladores e tatus muito confusos.',
      },
      {
        title: 'De volta ao churrasco',
        text: 'Nove amigos voltam para casa pelas ruas manchadas de gosma. A churrasqueira ainda está quente, a Lola ainda dorme, e alguém já quer revanche.',
      },
    ],
  },
  inspector: {
    heading: 'Sprites',
    custom: 'arquivo',
    procedural: 'procedural',
    effects: 'Efeitos de ataque',
    codeDrawn: 'desenhado em código',
    close: 'Fechar',
  },
};

export const metralhadoresText: Localized<MetralhadoresText> = { en, pt };
