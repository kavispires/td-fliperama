import { watchControlInput } from '@shared/controls';
import { applyDocumentLanguage, getLanguage } from '@shared/i18n';
import { GamePreloader } from '@shared/ui/GamePreloader';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { SPOKESPERSON_SHEET_URL } from './art/Spokesperson';
import { gameTitle, POSTER_URL } from './ui/Menus';
import './index.css';

/** Every image the game draws (the poster is optional: a missing file doesn't hold the loader). */
const ASSET_URLS = [SPOKESPERSON_SHEET_URL, POSTER_URL].filter((url): url is string => Boolean(url));

applyDocumentLanguage();
watchControlInput();
const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(
  <StrictMode>
    <GamePreloader title={gameTitle(getLanguage())} urls={ASSET_URLS}>
      <App />
    </GamePreloader>
  </StrictMode>,
);
