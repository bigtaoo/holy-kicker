import { describe, expect, it } from 'vitest';
import { checkBatch, runBuildOk } from './rules';

const NOW = 1_800_000_000_000;
const batch = (p: Record<string, unknown>) => ({ install: 'install-1', session: 'session-1', host: 'web', build: 'b1', locale: 'en',
  events: [{ e: 'run_end', t: NOW, p }] });

describe('run_end build (RUN_BUILD)', () => {
  it('takes a build and kiting signal of the right shape, and old clients without them', () => {
    expect(
      runBuildOk({ spells: 'palm5+,bolt3,knives1,talisman5+', passives: 'eye2,rice1,calm5,focus3', relicLv: 5, awakened: true, moving: 87,
        travel: 41 }),
    ).toBe(true);
    expect(runBuildOk({ spells: '', passives: '', relicLv: 1, awakened: false, moving: 0 })).toBe(true);
    expect(runBuildOk({ chapter: 3, wave: 12 })).toBe(true);
    // the build tally and the card actions (engine 59)
    expect(runBuildOk({ dealt: 'relic41,talisman22,other0', felled: 'relic900,palm12', rerolls: 2, adRerolls: 0, bans: 1, skips: 3 })).toBe(
      true,
    );
    expect(runBuildOk({ dealt: '', felled: '' })).toBe(true);
    // four passives and the monk's own card, which takes no slot (engine 68)
    expect(runBuildOk({ passives: 'wrath5,rice5,eye2,calm1,inch1' })).toBe(true);
    // the synergy tags lit (engine 65)
    expect(runBuildOk({ tags: 'fire4,thunder2' })).toBe(true);
    expect(runBuildOk({ tags: '' })).toBe(true);
    expect(runBuildOk({ tags: 'fire4;drop' })).toBe(false);
    expect(runBuildOk({ tags: 3 })).toBe(false);
    // the kicks the run's watch saw (the kickhint experiment)
    expect(runBuildOk({ kicks: 0 })).toBe(true);
    expect(runBuildOk({ kicks: 14 })).toBe(true);
    // the run variety (engine 67)
    expect(runBuildOk({ sites: 4, opened: 3, curses: 2, affixes: 9 })).toBe(true);
    expect(runBuildOk({ sites: -1 })).toBe(false);
    expect(runBuildOk({ curses: 'two' })).toBe(false);
    expect(checkBatch(batch({ chapter: 1, spells: 'palm2', moving: 50, travel: 9 }), NOW).ok).toBe(true);
  });

  it('refuses a malformed one, and the batch with it', () => {
    for (const p of [
      { spells: 'palm6' },
      { spells: 'palm5,bolt1,bell1,halo1,roar1' },
      { spells: 'Palm1' },
      { spells: 5 },
      { passives: 'eye1+' },
      { passives: 'wrath5,rice5,eye2,calm1,inch1,focus1' },
      { relicLv: 0 },
      { relicLv: 2.5 },
      { awakened: 'yes' },
      { moving: 101 },
      { moving: -1 },
      { travel: -3 },
      { travel: 1e9 },
      { dealt: 'relic-4' },
      { dealt: 'Relic4' },
      { felled: 'relic4,' },
      { dealt: 7 },
      { rerolls: -1 },
      { bans: 100 },
      { skips: 1.5 },
      { kicks: -1 },
      { kicks: 2.5 },
      { kicks: 1e9 },
    ]) {
      expect(runBuildOk(p as unknown as Parameters<typeof runBuildOk>[0]), JSON.stringify(p)).toBe(false);
    }
    expect(checkBatch(batch({ moving: 140 }), NOW).ok).toBe(false);
    // the fields mean nothing on another event, so they are not checked there
    expect(checkBatch({ ...batch({}), events: [{ e: 'leave', t: NOW, p: { moving: 140 } }] }, NOW).ok).toBe(true);
  });
});
