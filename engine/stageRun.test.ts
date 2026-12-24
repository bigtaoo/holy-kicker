import { describe, expect, it } from 'vitest';
import { Bot } from './bot/bot';
import { LADDER } from './chapters';
import { DEFAULT_RUN, type RunConfig } from './config';
import { drawOffers } from './doors';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { TICK_RATE } from './math/fixed';
import { startAt } from './systems/waves';
import { chargePercent, curveWave, hallWave, runHp, runHurt, runLadder, STAGE, stageConfig } from './stage';
import { YARD } from './yard';

// A stage from its first yard to the end of its hall (stage.ts, systems/yardStep.ts, doorStep.ts, hallStep.ts).

const stage = (chapter: number, n: number, more: Partial<RunConfig> = {}): RunConfig => ({
  ...DEFAULT_RUN,
  seed: 5,
  revives: 0,
  firstRun: false,
  ...stageConfig(chapter, n),
  ...more,
});

/** Plays a hero whom nothing kills to the end of the stage; every event goes to `see`. */
function play(c: RunConfig, see: (e: Engine, events: SimEvent[]) => void = () => {}): Engine {
  const e = new Engine(c);
  const bot = new Bot(0, 'casual', c.seed);
  while (e.state.outcome === 'playing' && e.state.tick < 20 * 60 * TICK_RATE) {
    for (const p of e.state.players) p.hp = p.maxHp;
    see(e, e.step([bot.command(e.state)]));
  }
  return e;
}

describe('a stage', () => {
  it('goes through four yards and three pairs of doors into the hall, and is won as its foe falls', () => {
    const seen: string[] = [];
    let most = 0;
    let entered = false;
    const e = play(stage(1, 2), (en, events) => {
      const s = en.state;
      most = Math.max(most, s.mobs.filter((m) => m.hp > 0).length);
      for (const v of events) {
        if (v.type === 'doorsOpen') seen.push(`${v.yard}:${s.yard!.stage!.doors.length}`);
        if (v.type === 'doorTaken') seen.push(v.sign === 'hall' ? 'hall' : 'door');
        if (v.type === 'hallFoe') entered = s.elites.length === 2;
      }
    });
    expect(seen).toEqual(['1:2', 'door', '2:2', 'door', '3:2', 'door', '4:1', 'hall']);
    expect(entered).toBe(true);
    expect(e.state.outcome).toBe('won');
    expect(e.state.yard!.n).toBe(YARD.yards);
    expect(most).toBeLessThanOrEqual(YARD.fieldMax + 40);
  });

  it('opens no gate in the wall the hero came in by', () => {
    const e = new Engine(stage(1, 1));
    const bot = new Bot(0, 'casual', 5);
    startAt(e.state, 5);
    while (e.state.wave < 9 && e.state.tick < 200 * TICK_RATE) {
      for (const p of e.state.players) p.hp = p.maxHp;
      const taken = e.step([bot.command(e.state)]).some((v) => v.type === 'doorTaken');
      const y = e.state.yard!;
      if (y.n > 1) expect([y.side, y.next]).not.toContain(2);
      if (taken) { for (const m of e.state.mobs) if (m.hp > 0) expect(m.y).toBeLessThan(YARD.half.h - YARD.gateDepth); }
    }
    expect(e.state.yard!.n).toBeGreaterThan(1);
  });

  it('is one door at a time on the first run', () => {
    expect(drawOffers(stage(1, 1, { firstRun: true }))).toEqual([['sutra'], ['medicine'], ['sutra']]);
  });

  it('presses the chapter into its waves', () => {
    const c = stage(8, 1);
    expect([curveWave(c, 1), curveWave(c, STAGE.waves + 1)]).toEqual([1, STAGE.reach[0]]);
    expect(hallWave(c, STAGE.waves + 1)).toBe(true);
    expect(runHurt(stage(8, 5), 17)).toBeGreaterThan(runHurt(c, 17));
    expect(runHp(stage(8, 5), 17)).toBeGreaterThan(runHp(c, 17));
  });

  it("takes its own share of the chapter's extra, less of it for health", () => {
    const extra = (n: number, shares: readonly number[]) => runLadder(stage(8, n), LADDER.hurt, shares, 100) - 100;
    const whole = LADDER.hurt[7] - 100;
    for (let n = 1; n <= STAGE.count; n++) {
      expect(extra(n, STAGE.share)).toBe(Math.trunc((whole * STAGE.share[n - 1]) / 100));
      expect(extra(n, STAGE.hpShare)).toBeLessThan(extra(n, STAGE.share));
    }
    // off a stage the chapter's own percent stands
    expect(runLadder({ ...DEFAULT_RUN, chapter: 8 }, LADDER.hurt, STAGE.share, 100)).toBe(LADDER.hurt[7]);
  });

  it('hurts a little less in landscape, and its first foe charges harder only in the first hall', () => {
    const c = stage(8, 3);
    expect(runHurt({ ...c, wide: true }, 17)).toBe(Math.trunc((runHurt(c, 17) * STAGE.hurtWide) / 100));
    const first = { ...stage(1, 1), firstRun: true };
    expect([chargePercent(first, STAGE.waves), chargePercent(first, STAGE.waves + 1)]).toEqual([100, STAGE.hall.firstCharge]);
    expect(chargePercent(stage(1, 1), STAGE.waves + 1)).toBe(100);
    expect(chargePercent({ ...DEFAULT_RUN, firstRun: true }, STAGE.waves + 1)).toBe(100);
  });
});
