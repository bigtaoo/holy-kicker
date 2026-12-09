import { describe, expect, it } from 'vitest';
import type { PlayerCommand } from './input';
import { packCommands, unpackCommands } from './replay';

describe('card actions in a replay', () => {
  it('packs a reroll, an ad reroll, a ban and a skip next to a pick', () => {
    const cmds: PlayerCommand[] = [
      { owner: 0, tick: 1, moveBrad: 10, moveMag: 200 },
      { owner: 0, tick: 2, moveBrad: 10, moveMag: 200, reroll: true },
      { owner: 0, tick: 3, moveBrad: 10, moveMag: 200, reroll: true, ad: true },
      { owner: 0, tick: 4, moveBrad: 10, moveMag: 200, ban: 2 },
      { owner: 0, tick: 5, moveBrad: 10, moveMag: 200, ban: 0 },
      { owner: 0, tick: 6, moveBrad: 10, moveMag: 200, skip: true },
      { owner: 0, tick: 7, moveBrad: 10, moveMag: 200, pick: 2 },
    ];
    expect(unpackCommands(packCommands(cmds))).toEqual(cmds);
  });

  it('keeps a Holy Kick, which is the only thing a held move then changes', () => {
    // every run kicks since engine 62: a replay that dropped them ended somewhere else
    const cmds: PlayerCommand[] = [
      { owner: 0, tick: 1, moveBrad: 10, moveMag: 200 },
      { owner: 0, tick: 2, moveBrad: 10, moveMag: 200, kick: true },
      { owner: 0, tick: 3, moveBrad: 10, moveMag: 200, kick: true, pick: 1 },
    ];
    expect(unpackCommands(packCommands(cmds))).toEqual(cmds);
  });

  it('reads replays packed before the card actions as they were', () => {
    // engine 58 packed flags 1 revive and 2 + 4 * pick, nothing above
    const old = [5, 0, 100, 255, 2 + 4 * 1, 6, 0, 100, 255, 1, 7, 0, 100, 255, 2];
    expect(unpackCommands(old)).toEqual([
      { owner: 0, tick: 5, moveBrad: 100, moveMag: 255, pick: 1 },
      { owner: 0, tick: 6, moveBrad: 100, moveMag: 255, revive: true },
      { owner: 0, tick: 7, moveBrad: 100, moveMag: 255, pick: 0 },
    ]);
  });
});
