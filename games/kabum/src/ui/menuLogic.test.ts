import { describe, expect, it } from 'vitest';
import { campaignUnlocks, stageStatus } from '../engine/campaign';
import { CHARACTER_IDS } from '../engine/characters';
import { tallyEvents } from '../engine/stats';
import { testConfig } from '../engine/testkit';
import type { GameEvent } from '../engine/types';
import {
  DEFAULT_SETUP,
  initialCampaign,
  migrateSave,
  SAVE_VERSION,
  sanitizeCampaign,
  sanitizeSetup,
  useSaveStore,
} from '../state/useSaveStore';
import { CAMEO_COOLDOWN_MS, DogCameos } from './dogCameos';
import { GameController } from './gameController';
import { buildMatchConfig, fitSetup } from './matchConfig';

const ALL = campaignUnlocks('kavis', 0, [], true);

const ko = (byId: 'p1' | 'cpu1' | null, bomberId: 'p1' | 'cpu1' = 'cpu1') =>
  ({ type: 'bomber_ko', bomberId, byId, cause: 'flame', x: 1, y: 1 }) as unknown as GameEvent;
const coin = (kind: 'bronze' | 'bag', value: number) =>
  ({ type: 'coin_collected', bomberId: 'p1', kind, value, x: 1, y: 1 }) as GameEvent;

describe('dog cameos', () => {
  it('cheer when the player blows up a rival or grabs a big coin, with a cooldown', () => {
    const cameos = new DogCameos(() => 0);
    expect(cameos.handle([ko('cpu1', 'p1')], 0)).toBeNull();
    expect(cameos.handle([ko('p1', 'p1')], 0)).toBeNull();
    expect(cameos.handle([coin('bronze', 1)], 0)).toBeNull();
    const first = cameos.handle([ko('p1')], 0);
    expect(first).not.toBeNull();
    expect(cameos.handle([coin('bag', 25)], CAMEO_COOLDOWN_MS - 1)).toBeNull();
    const second = cameos.handle([coin('bag', 25)], CAMEO_COOLDOWN_MS);
    expect(second?.dog.id).not.toBe(first?.dog.id);
  });
});

describe('buildMatchConfig', () => {
  it('keeps picked rivals and fills random slots with unused characters', () => {
    const setup = { ...DEFAULT_SETUP, cpuCount: 3 as const, cpuPicks: ['marcelo' as const, null, null] };
    const config = buildMatchConfig(setup, 'kavis', 'seed', ALL, () => 0);
    expect(config.characters).toHaveLength(4);
    expect(config.characters.slice(0, 2)).toEqual(['kavis', 'marcelo']);
    expect(new Set(config.characters).size).toBe(4);
    expect(config.characters.every((id) => (CHARACTER_IDS as readonly string[]).includes(id))).toBe(true);
  });

  it('only uses as many rivals as the setup asks for', () => {
    const config = buildMatchConfig({ ...DEFAULT_SETUP, cpuCount: 1 }, 'drica', 'seed', ALL);
    expect(config.characters).toHaveLength(2);
  });

  it('only offers what the Campaign has unlocked', () => {
    const unlocks = campaignUnlocks('kavis', 3, ['factory', 'frost']);
    const setup = {
      ...DEFAULT_SETUP,
      mode: 'coin_rush' as const,
      arena: 'temple' as const,
      layout: 'boxes' as const,
      cpuCount: 3 as const,
      cpuPicks: ['maris' as const, null, null],
      cpuDifficulty: 'hard' as const,
      equalStats: true,
    };
    const fitted = fitSetup(setup, unlocks);
    expect(fitted).toMatchObject({
      arena: 'courtyard',
      layout: 'classic',
      cpuDifficulty: 'normal',
      equalStats: false,
    });
    expect(fitted.cpuPicks[0]).toBeNull();
    const config = buildMatchConfig(setup, 'kavis', 'seed', unlocks);
    expect(config.characters.every((id) => (unlocks.characters as string[]).includes(id))).toBe(true);
    expect(config.powerUpPool).toEqual(unlocks.powerUps);
    expect(config.mode).toBe('coin_rush');
  });
});

describe('campaign save', () => {
  it('loads old saves without campaign progress and rejects junk', () => {
    expect(sanitizeCampaign(undefined)).toEqual(initialCampaign);
    expect(
      sanitizeCampaign({
        playerId: 'kafladidristemarmaris',
        cleared: 99,
        playedArenas: ['frost', 'moon', 'courtyard'],
        unlockAll: 'yes',
        fighter: 'kafladidristemarmaris',
      }),
    ).toEqual({
      playerId: null,
      fighter: null,
      cleared: 20,
      playedArenas: ['courtyard', 'frost'],
      unlockAll: false,
      recruitSeed: '',
    });
    expect(sanitizeCampaign({ playerId: 'maris', cleared: 4 })).toMatchObject({
      playerId: 'maris',
      cleared: 4,
    });
  });

  it('a save that beat the old 16-stage boss resumes at Stage 17 of 20, no longer complete', () => {
    const save = sanitizeCampaign({ playerId: 'maris', cleared: 16, playedArenas: ['temple'] });
    expect(save.cleared).toBe(16);
    expect(stageStatus(17, save.cleared)).toBe('next');
    expect(campaignUnlocks('maris', save.cleared, save.playedArenas).complete).toBe(false);
  });

  it('keeps a saved Four Rooms layout and drops unknown ones', () => {
    expect(sanitizeSetup({ ...DEFAULT_SETUP, layout: 'four_rooms' }).layout).toBe('four_rooms');
    expect(sanitizeSetup({ ...DEFAULT_SETUP, layout: 'maze' }).layout).toBe('classic');
  });
});

describe('roster switch', () => {
  it('restarts the campaign and picks under the new roster, keeping stats and sound', () => {
    const store = useSaveStore.getState();
    store.setPlayer('maris');
    store.clearStage(1);
    store.setSetup({ ...DEFAULT_SETUP, cpuPicks: ['kavis', null, null], trophiesToWin: 5 });
    store.recordMatch({ mode: 'battle', arena: 'courtyard', won: true, coins: 0 });
    store.toggleMute();
    useSaveStore.getState().resetForRoster('extended');
    const after = useSaveStore.getState();
    expect(after.rosterMode).toBe('extended');
    expect(after.campaign).toEqual(initialCampaign);
    expect(after.setup).toMatchObject({ cpuPicks: [null, null, null], trophiesToWin: 5 });
    expect(after.stats.battleWins).toBe(1);
    expect(after.muted).toBe(true);
  });
});

describe('lifetime stats per friend', () => {
  const ev = (event: Record<string, unknown>) => event as unknown as GameEvent;
  const events = [
    ev({ type: 'bomb_placed', ownerId: 'p1' }),
    ev({ type: 'bomb_placed', ownerId: 'cpu1' }),
    ev({ type: 'bomb_exploded', creditId: 'p1', chained: true }),
    ev({ type: 'bomb_exploded', creditId: 'p1', chained: false }),
    ko('p1'),
    ko('cpu1'),
    ko('p1', 'p1'),
    ko(null, 'p1'),
    ev({ type: 'block_destroyed', byId: 'p1' }),
    ev({ type: 'block_destroyed', byId: null }),
    ev({ type: 'powerup_collected', bomberId: 'p1' }),
    ev({ type: 'curse_applied', bomberId: 'p1' }),
    ev({ type: 'curse_transferred', fromId: 'cpu1', toId: 'p1' }),
    ev({ type: 'curse_transferred', fromId: 'p1', toId: 'cpu1' }),
    ev({ type: 'bomb_kicked', bomberId: 'p1' }),
    ev({ type: 'bomb_thrown', bomberId: 'p1' }),
    ev({ type: 'bomb_punched', bomberId: 'cpu2' }),
    ev({ type: 'line_bomb', bomberId: 'p1', count: 3 }),
    ev({ type: 'remote_detonate', bomberId: 'p1' }),
    coin('bag', 25),
    ev({ type: 'coins_dropped', bomberId: 'p1', amount: 7 }),
    ev({ type: 'respawn', bomberId: 'p1' }),
    ev({ type: 'round_end', winnerId: 'p1' }),
    ev({ type: 'round_end', winnerId: 'cpu1' }),
    ev({ type: 'boss_hit', bomberId: 'cpu1', byId: 'p1' }),
    ev({ type: 'boss_hit', bomberId: 'cpu1', byId: 'cpu1' }),
    ev({ type: 'match_end', winnerId: 'p1' }),
  ];

  it("credits only P1's doings to P1's friend", () => {
    expect(tallyEvents({}, 'drica', events)).toEqual({
      drica: {
        bombsPlaced: 1,
        chains: 1,
        rivalKOs: 1,
        selfKOs: 1,
        timesKOd: 2,
        blocksDestroyed: 1,
        powerUps: 1,
        curses: 2,
        kicks: 1,
        throws: 1,
        lineBombs: 1,
        remotes: 1,
        coinsCollected: 25,
        coinsDropped: 7,
        respawns: 1,
        roundsWon: 1,
        bossHits: 1,
        matches: 1,
        wins: 1,
      },
    });
  });

  it('tallies real matches but never the Demo', () => {
    const real = new GameController(testConfig());
    const demo = new GameController(testConfig(), { demo: true });
    for (const controller of [real, demo]) {
      controller.state.events.push(...events);
      controller.drainEvents();
    }
    expect(real.runStats.kavis).toMatchObject({ bombsPlaced: 1, matches: 1, wins: 1 });
    expect(demo.runStats).toEqual({});
  });

  it('adds matches up, keeps them on a roster switch and clears them on reset', () => {
    const store = useSaveStore.getState();
    store.recordStats({ drica: { bombsPlaced: 3, rivalKOs: 1 } });
    store.recordStats({ drica: { bombsPlaced: 2, wins: 1 } });
    expect(useSaveStore.getState().friendStats.drica).toEqual({ bombsPlaced: 5, rivalKOs: 1, wins: 1 });
    useSaveStore.getState().resetForRoster('extended');
    expect(useSaveStore.getState().friendStats.drica?.bombsPlaced).toBe(5);
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().friendStats).toEqual({});
  });

  it('migrates a version 1 save: bombs and K.O.s seed the new stats, everything else stays', () => {
    const v1 = {
      rosterMode: 'classic',
      campaign: { ...initialCampaign, playerId: 'maris', cleared: 4 },
      stats: {
        matchesPlayed: 9,
        battleWins: 2,
        coinRushWins: 1,
        bestCoins: { courtyard: 30 },
        characters: { drica: { bombs: 7, kills: 3 }, kavis: { bombs: 0, kills: -2 }, nobody: { bombs: 9 } },
      },
      muted: true,
      musicVolume: 40,
    };
    const migrated = migrateSave(v1, 1) as Record<string, unknown>;
    expect(migrated.friendStats).toEqual({ drica: { bombsPlaced: 7, rivalKOs: 3 } });
    expect(migrated.stats).toEqual({
      matchesPlayed: 9,
      battleWins: 2,
      coinRushWins: 1,
      bestCoins: { courtyard: 30 },
    });
    expect(migrated).toMatchObject({
      rosterMode: 'classic',
      campaign: v1.campaign,
      muted: true,
      musicVolume: 40,
    });
    expect(migrateSave({ friendStats: { drica: { wins: 1 } } }, SAVE_VERSION)).toEqual({
      friendStats: { drica: { wins: 1 } },
    });
  });
});
