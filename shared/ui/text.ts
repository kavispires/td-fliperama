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
    },
  },
};
