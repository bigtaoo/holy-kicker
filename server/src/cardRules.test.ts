import { DEFAULT_RUN, unpackCommands, type RunConfig } from '@hk/engine';
import { describe, expect, it } from 'vitest';
import { LIMITS } from './protocol';
import { CURRENT_ENGINE, chapterConfig, rankedConfig, resimulate } from './resim';
import { CARD_RULES } from './statCaps';
import { play } from './testPlay';

// The level-up card actions (engine 59) on the boards: a run that used them re-simulates, and a
// replay may carry balance.json's rules or none, never a looser set.

describe('a run with card actions', () => {
  const config: RunConfig = { ...DEFAULT_RUN, seed: 4243, waves: LIMITS.waves, revives: 1, firstRun: false, mutator: null, chapter: 1,
    cards: { ...CARD_RULES } };
  const RUN = play(config, 3000);

  it("used some, and passes the chapter board's re-simulation", () => {
    const cmds = unpackCommands(RUN.replay.cmds);
    expect(cmds.some((c) => c.reroll || c.ban !== undefined || c.skip)).toBe(true);
    expect(resimulate(RUN.replay, RUN.run, CURRENT_ENGINE, chapterConfig).ok).toBe(true);
  });

  it("is refused rules looser than the server's", () => {
    const c = RUN.replay.config as unknown as Record<string, unknown>;
    expect(chapterConfig(c, RUN.run)).not.toBeNull();
    for (const k of Object.keys(CARD_RULES)) {
      const cards = { ...CARD_RULES, [k]: CARD_RULES[k as keyof typeof CARD_RULES] + 1 };
      expect(chapterConfig({ ...c, cards }, RUN.run), k).toBeNull();
    }
    expect(chapterConfig({ ...c, cards: { ...CARD_RULES, extra: 1 } }, RUN.run)).toBeNull();
    expect(rankedConfig({ ...c, revives: 0, cards: 'all' })).toBeNull();
  });

  it('takes a config without them as before', () => {
    const { cards: _cards, ...c } = RUN.replay.config as unknown as Record<string, unknown>;
    expect(chapterConfig(c, RUN.run)?.cards).toBeUndefined();
  });
});
