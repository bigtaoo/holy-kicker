import { describe, expect, it } from 'vitest';
import { Bot } from './bot/bot';
import { DEFAULT_RUN } from './config';
import { Engine } from './Engine';
import { STAGE, stageConfig } from './stage';
import { STAGE_ROWS } from './stageRows';
import { startAt } from './systems/waves';
import { YARD } from './yard';

// A stage's hall (systems/hallStep.ts): the foe of each stage, and what its fall ends.

/** A stage as its hall's foe comes in, played from the end of yard 4. */
function atFoe(chapter: number, n: number, firstRun = false): Engine {
  const e = new Engine({ ...DEFAULT_RUN, seed: 9, revives: 0, ...stageConfig(chapter, n), firstRun });
  const bot = new Bot(0, 'casual', 9);
  startAt(e.state, STAGE.waves + 1);
  for (let i = 0; i < 1200; i++) {
    for (const p of e.state.players) p.hp = p.maxHp;
    if (e.step([bot.command(e.state)]).some((v) => v.type === 'hallFoe')) return e;
  }
  throw new Error('no foe came');
}

const foe = (chapter: number, n: number, firstRun = false) => {
  const s = atFoe(chapter, n, firstRun).state;
  return `${s.elites.length} ${s.boss?.kind ?? '-'} ${s.boss?.empowered ?? '-'}`;
};

describe("a stage's hall", () => {
  it('brings each stage its own foe', () => {
    expect(foe(1, 1, true)).toBe('1 - -');
    expect(foe(1, 1)).toBe('1 - -');
    expect(foe(1, 2)).toBe('2 - -');
    expect(foe(1, 5)).toBe('0 abbot false');
    expect(foe(3, 3)).toBe('2 - -');
    expect(foe(3, 4)).toMatch(/^0 \w+ true$/);
  });

  it("gives the first run's foe a health of its own, less than the same stage's later", () => {
    // a newcomer brings no gear: the same foe would keep them in the hall for longer than a yard
    const hp = (firstRun: boolean) => atFoe(1, 1, firstRun).state.elites[0].maxHp;
    const [first, later] = [hp(true), hp(false)];
    expect(first).toBeLessThan(later);
    expect(first / later).toBeCloseTo(STAGE.hall.firstHp / STAGE_ROWS.hallHp[0][0], 2);
  });

  it('is won as the foe falls, and not before', () => {
    const e = atFoe(1, 1);
    const s = e.state;
    expect(s.yard!.n).toBe(YARD.yards);
    const bot = new Bot(0, 'casual', 9);
    e.step([bot.command(s)]);
    expect(s.outcome).toBe('playing');
    s.elites.length = 0;
    const events = e.step([bot.command(s)]);
    expect(s.outcome).toBe('won');
    expect(events.some((v) => v.type === 'cleared')).toBe(true);
  });
});
