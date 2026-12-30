import { type CampaignProgress, readPersisted } from '@shared/progress';
import { campaignProgress as bossBattles } from '../games/boss-battles/src/progress';
import { campaignProgress as flavianeMugs } from '../games/flaviane-mugs/src/progress';
import { campaignProgress as girlsPop } from '../games/girls-pop/src/progress';
import { campaignProgress as josistas } from '../games/josistas/src/progress';
import { campaignProgress as kabum } from '../games/kabum/src/progress';
import { campaignProgress as metralhadores } from '../games/metralhadores/src/progress';
import { campaignProgress as rolimaExpress } from '../games/rolima-express/src/progress';
import { campaignProgress as tdFight } from '../games/td-fight/src/progress';
import { campaignProgress as tdKart } from '../games/td-kart/src/progress';

export interface ProgressSource {
  /** The game's save key (its store's `STORAGE_KEY`; a test keeps them equal). */
  key: string;
  campaignProgress: (state: unknown) => CampaignProgress | null;
}

/** Every game on the hub reports its main-campaign progress here (a test enforces it). */
export const PROGRESS_SOURCES: Readonly<Record<string, ProgressSource>> = {
  'td-fight': { key: 'td-fight:v1', campaignProgress: tdFight },
  'girls-pop': { key: 'girls-pop:v1', campaignProgress: girlsPop },
  kabum: { key: 'kabum:v1', campaignProgress: kabum },
  josistas: { key: 'josistas:v1', campaignProgress: josistas },
  'td-kart': { key: 'td-kart:v1', campaignProgress: tdKart },
  'boss-battles': { key: 'boss-battles:v1', campaignProgress: bossBattles },
  metralhadores: { key: 'metralhadores:v1', campaignProgress: metralhadores },
  'flaviane-mugs': { key: 'flaviane-mugs:v1', campaignProgress: flavianeMugs },
  'rolima-express': { key: 'rolima-express:v1', campaignProgress: rolimaExpress },
};

/** A game's progress from its save, or null when it has none yet (or reports none). */
export function readProgress(id: string): CampaignProgress | null {
  const source = PROGRESS_SOURCES[id];
  if (!source) return null;
  try {
    return source.campaignProgress(readPersisted(source.key));
  } catch {
    return null;
  }
}
