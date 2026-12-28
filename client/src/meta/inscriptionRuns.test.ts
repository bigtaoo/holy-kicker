import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '@hk/engine';
import type { Challenge } from '@hk/protocol';
import { runConfig, setupOf } from '../game/runSetup';
import { DEFAULT_SCENE } from '../game/scene';
import { arenaSetup } from './arenaRun';
import { BALANCE } from './balance';
import { challengeSetup } from './challenge';
import { emptyInventory } from './gear';
import { inscribe, SOCKET_SLOTS } from './inscriptions';
import { loadout } from './loadout';
import { newSave, type SaveData } from './save';

// Inscriptions on their way into a run (docs/mastery.md Part 3): chapter, daily and arena runs
// carry the sockets' set; a weekly never does; a run without any keeps its config as it was.

const DAY = 86_400_000;
const daily: Challenge = {
  id: 'd20261018',
  kind: 'daily',
  start: 20_379 * DAY,
  end: 20_380 * DAY,
  seed: 123456,
  chapter: 'furthest',
  waves: 50,
  mutator: null,
  loadout: null,
  engine: ENGINE_VERSION,
};
const weekly: Challenge = { ...daily, id: 'w20261019', kind: 'weekly',
  loadout: { relic: 'bowl', monk: 'novice', sutras: ['lotus'], chapter: 2 } };

/** A save past chapter 3 on three stars, every socket slot's item Fine, palm and bolt set. */
function inscribed(): SaveData {
  const s = newSave();
  const gear = emptyInventory();
  for (const k of Object.keys(s.gear) as (keyof typeof gear)[]) gear[k] = [...s.gear[k]];
  for (const slot of SOCKET_SLOTS) gear[slot][BALANCE.inscriptions.socketTier] = 1;
  const stars = new Array<number>(BALANCE.chapters).fill(0);
  stars[0] = stars[1] = stars[2] = 3;
  const base: SaveData = { ...s, cleared: 3, level: 5, firstRunDone: true, stars, gear };
  return inscribe(inscribe(base, 0, 'palm'), 2, 'bolt');
}

describe('inscriptions in a run', () => {
  it('go with chapter, daily and arena runs, never a weekly', () => {
    const s = inscribed();
    expect(loadout(s).inscriptions).toEqual(['palm', 'bolt']);
    expect(challengeSetup(s, daily).inscriptions).toEqual(['palm', 'bolt']);
    expect(arenaSetup(s).inscriptions).toEqual(['palm', 'bolt']);
    expect(challengeSetup(s, weekly).inscriptions ?? []).toEqual([]);
    expect(loadout(newSave()).inscriptions).toEqual([]);
  });

  it('reach the engine config only when there are some, and come back from it', () => {
    const setup = { chapter: 1, waves: 50, revives: 1, relic: 'ball' as const, sutras: [] };
    expect(runConfig(DEFAULT_SCENE, 7, { ...setup, inscriptions: [] })).not.toHaveProperty('inscriptions');
    const c = runConfig(DEFAULT_SCENE, 7, { ...setup, inscriptions: ['palm', 'bolt'] });
    expect(c.inscriptions).toEqual(['palm', 'bolt']);
    expect(setupOf(c).inscriptions).toEqual(['palm', 'bolt']);
  });
});
