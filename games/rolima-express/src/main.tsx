import { watchControlInput } from '@shared/controls';
import { applyDocumentLanguage } from '@shared/i18n';
import { GamePreloader } from '@shared/ui/GamePreloader';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { CAR_SPRITE_URLS } from './renderer/cars';
import { EFFECT_SPRITE_URLS } from './renderer/effects';
import { ENEMY_SPRITE_URLS } from './renderer/enemies';
import { OBJECT_SPRITE_URLS } from './renderer/objects';
import { RIDER_SPRITE_URLS } from './renderer/riders';
import { POSTER_URL } from './ui/Menus';

/** The title poster plus every drop-in sprite sheet (anything missing falls back to procedural art). */
const ASSET_URLS: readonly string[] = [
  ...CAR_SPRITE_URLS,
  ...RIDER_SPRITE_URLS,
  ...ENEMY_SPRITE_URLS,
  ...OBJECT_SPRITE_URLS,
  ...EFFECT_SPRITE_URLS,
  POSTER_URL,
];

applyDocumentLanguage();
watchControlInput();
const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(
  <StrictMode>
    <GamePreloader title="Rolimã Express" urls={ASSET_URLS}>
      <App />
    </GamePreloader>
  </StrictMode>,
);
