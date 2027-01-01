import type { Localized } from '../i18n';

const en = {
  settings: {
    title: 'Settings',
    audio: 'Audio',
    mute: 'Mute sound (M)',
    music: 'Music',
    effects: 'Effects',
    volume: (channel: string) => `${channel} volume`,
    language: 'Language',
    done: 'Done',
  },
  pause: {
    title: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    quit: 'Quit',
  },
  title: {
    howToPlay: 'How to play',
    sprites: 'Sprites',
    stats: 'Stats',
  },
  stats: {
    heading: 'Stats',
    friend: 'Friend',
    total: 'Totals',
    sortBy: (label: string) => `Sort by ${label}`,
    empty: 'Play to start counting!',
    stillToFind: (n: number) => (n === 1 ? '1 friend still to find' : `${n} friends still to find`),
    back: 'Back',
  },
};

export const kitText: Localized<typeof en> = {
  en,
  pt: {
    settings: {
      // "Configurações" overflows the menu buttons.
      title: 'Opções',
      audio: 'Áudio',
      mute: 'Silenciar (M)',
      music: 'Música',
      effects: 'Efeitos',
      volume: (channel) => `Volume: ${channel.toLowerCase()}`,
      language: 'Idioma',
      done: 'Pronto',
    },
    pause: {
      title: 'Pausado',
      resume: 'Continuar',
      restart: 'Recomeçar',
      quit: 'Sair',
    },
    title: {
      howToPlay: 'Como jogar',
      sprites: 'Sprites',
      stats: 'Estatísticas',
    },
    stats: {
      heading: 'Estatísticas',
      friend: 'Amigo',
      total: 'Total',
      sortBy: (label) => `Ordenar por ${label}`,
      empty: 'Jogue para começar a contar!',
      stillToFind: (n) => (n === 1 ? 'Falta encontrar 1 amigo' : `Faltam encontrar ${n} amigos`),
      back: 'Voltar',
    },
  },
};
