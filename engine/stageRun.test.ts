import { describe, expect, it } from 'vitest';
import { Bot } from './bot/bot';
import { CHAPTERS, LADDER } from './chapters';
import { DEFAULT_RUN, type RunConfig } from './config';
import { drawOffers } from './doors';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { hashState } from './hash';
import { MAG_FULL, type PlayerCommand } from './input';
import { TICK_RATE } from './math/fixed';
import { BRAD_FULL } from './math/trig';
import { blowShare, gemShare, hordeSize, openingShare, runMobHp, startAt } from './systems/waves';
import type { SimState } from './state';
import { hurtPlayer } from './systems/players';
import { chargePercent, curveWave, hallWave, runHp, runHurt, runLadder, STAGE, stageConfig } from './stage';
import { HARD_HURT, ofRow, STAGE_ROWS } from './stageRows';
import { waveQuota } from './systems/yardStep';
import { YARD, yardHalf } from './yard';

// A stage from its first yard to the end of its hall (stage.ts, systems/yardStep.ts, doorStep.ts, hallStep.ts).

const stage = (chapter: number, n: number, more: Partial<RunConfig> = {}): RunConfig => ({
  ...DEFAULT_RUN,
  seed: 5,
  revives: 0,
  firstRun: false,
  ...stageConfig(chapter, n),
  ...more,
});

/** The health of a hero no blow fells, not even an ungeared one's in hard mode. */
const HARDY = 1_000_000;

/** The time a test of two whole stages may take: minutes on a machine with other work, with the coverage on. */
const LONG = 400_000;

/** Whether `b` stands inside the walls. */
function inYard(s: SimState, b: { x: number; y: number }): boolean {
  const h = yardHalf(s.config.wide === true);
  return Math.abs(b.x) <= h.w && Math.abs(b.y) <= h.h;
}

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

  it.each([['hard mode', { hard: true }], ['two heroes', { players: 2 }]] as [string, Partial<RunConfig>][])(
    'is played to its end in %s, and again the same from its commands',
    (_, more) => {
      const c = stage(6, 3, more);
      const e = new Engine(c);
      const bots = Array.from({ length: c.players }, (_n, o) => new Bot(o, 'casual', c.seed + o));
      const log: PlayerCommand[][] = [];
      const yards = new Set<number>();
      while (e.state.outcome === 'playing' && e.state.tick < 20 * 60 * TICK_RATE) {
        for (const p of e.state.players) p.hp = p.maxHp = HARDY;
        const commands = bots.map((b) => b.command(e.state));
        log.push(commands);
        e.step(commands);
        yards.add(e.state.yard!.n);
        // both go through the door together: nobody is left outside the walls
        if (e.state.tick % 90 === 0) { for (const p of e.state.players) expect(inYard(e.state, p)).toBe(true); }
      }
      expect(e.state.outcome).toBe('won');
      expect([...yards]).toEqual([1, 2, 3, 4, 5]);
      const again = new Engine(c);
      for (const commands of log) {
        for (const p of again.state.players) p.hp = p.maxHp = HARDY;
        again.step(commands);
      }
      expect(hashState(again.state)).toBe(hashState(e.state));
    },
    LONG,
  );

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

  it('is as full from its first wave as in its last, in every chapter alike', () => {
    for (const chapter of [1, 8, 18]) {
      const s = new Engine(stage(chapter, 2)).state;
      expect(s.mobs).toHaveLength(STAGE.horde.field[0]);
      const { kills, late } = STAGE.horde;
      expect(s.yard!.quota).toBe(Math.trunc((kills[0] * (chapter >= late.from ? late.percent[0] : 100)) / 100));
      // the open field's shares of a crowded opening are not a stage's: its mobs are whole, its gems and blows its own
      expect(runMobHp(s.config, 1)).toBeGreaterThanOrEqual(runMobHp({ ...s.config, chapter: 1 }, 1));
      expect(gemShare(s.config, 1)).toBe(STAGE.horde.gems[0]);
      expect(blowShare(s.config, 1)).toBe(STAGE.horde.blow);
    }
    const c = stage(8, 2);
    expect([4, 5, 12, 16].map((w) => gemShare(c, w))).toEqual([0, 1, 2, 3].map((i) => STAGE.horde.gems[i]));
    expect(gemShare(c, 17)).toBe(STAGE.hall.gems);
    expect(new Engine(stage(8, 2, { wide: true })).state.yard!.quota)
      .toBe(Math.trunc((STAGE.horde.kills[0] * STAGE.horde.killsWide * STAGE.horde.late.percent[0]) / 10000));
    for (const n of STAGE.horde.field) expect(n).toBeLessThanOrEqual(YARD.fieldMax);
  });

  it('asks fewer kills of the later yards from the chapter on whose mobs hold out longer', () => {
    const { late, kills } = STAGE.horde;
    const quotas = (chapter: number) =>
      kills.map((_, yard) => {
        const s = new Engine(stage(chapter, 3)).state;
        return waveQuota(s, yard * YARD.waves + 1, 0);
      });
    expect(quotas(late.from - 1)).toEqual(kills);
    expect(quotas(late.from)).toEqual(kills.map((n, i) => Math.trunc((n * late.percent[i]) / 100)));
    for (let i = 1; i < late.percent.length; i++) expect(late.percent[i]).toBeLessThanOrEqual(late.percent[i - 1]);
  });

  it("leaves a first run the chapter's own waves", () => {
    const c = stage(1, 1, { firstRun: true });
    expect(new Engine(c).state.mobs).toHaveLength(Math.trunc((hordeSize(1, 1) * YARD.hordePercent) / 100));
    expect(gemShare(c, 1)).toBe(openingShare(1, 1));
    expect(blowShare(c, 1)).toBe(openingShare(1, 1));
  });

  it("takes a share of the chapter's extra, and a hurt and mobs' health of its own", () => {
    expect(runLadder(stage(8, 2), LADDER.hurt, STAGE.share, 100) - 100).toBe(Math.trunc(((LADDER.hurt[7] - 100) * STAGE.share) / 100));
    // off a stage the chapter's own percent stands
    expect(runLadder({ ...DEFAULT_RUN, chapter: 8 }, LADDER.hurt, STAGE.share, 100)).toBe(LADDER.hurt[7]);
    for (const rows of Object.values(STAGE_ROWS)) {
      expect(rows).toHaveLength(CHAPTERS);
      for (const row of rows) expect(row).toHaveLength(STAGE.count);
      expect(ofRow(stage(8, 4), rows)).toBe(rows[7][3]);
      expect(ofRow({ ...DEFAULT_RUN, chapter: 99 }, rows)).toBe(rows[CHAPTERS - 1][0]);
    }
    expect(runHurt(stage(8, 3), 1)).toBe(Math.trunc((100 * STAGE_ROWS.hurt[7][2]) / 100));
  });

  it("hardens a hard stage by its own percents, not the open field's", () => {
    expect(HARD_HURT).toHaveLength(CHAPTERS);
    for (const p of HARD_HURT) expect(p).toBeGreaterThanOrEqual(100);
    const hard = stage(4, 3, { hard: true });
    expect(runLadder(hard, LADDER.hp, 18, 160)).toBe(Math.trunc((runLadder(stage(4, 3), LADDER.hp, 18, 160) * 160) / 100));
    // ramped in over the waves like the chapter's own: nothing on the first, more than the percent at the end
    expect([runHp(hard, 1), runHurt(hard, 1)]).toEqual([runHp(stage(4, 3), 1), runHurt(stage(4, 3), 1)]);
    expect(runHp(hard, 17) * 100).toBeGreaterThan(runHp(stage(4, 3), 17) * STAGE.hardHp);
    expect(runHurt(hard, 17) * 100).toBeGreaterThan(runHurt(stage(4, 3), 17) * HARD_HURT[3]);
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

describe("a stage's blows on a hero who keeps running", () => {
  /** What one blow takes from a hero who has kept running for `t` ticks. */
  const blow = (c: RunConfig, t: number) => {
    const s = new Engine(c).state;
    const p = s.players[0];
    p.maxHp = p.hp = 1_000_000;
    p.hurtCd = 0;
    s.yard!.stage!.runs[0].t = t;
    hurtPlayer(s, [], 0, 1000);
    return p.maxHp - p.hp;
  };

  it('grow with every spell of it from chapter 3 on', () => {
    const { from, every, hurt, most } = STAGE.chase;
    const c = stage(from, 3);
    const calm = blow(c, every - 1);
    const at = (n: number) => Math.trunc((calm * (100 + n * hurt)) / 100);
    expect(blow(c, every)).toBe(at(1));
    expect(blow(c, 3 * every)).toBe(at(3));
    expect(blow(c, most * every)).toBe(at(most));
    const early = stage(from - 1, 3);
    expect(blow(early, most * every)).toBe(blow(early, 0));
  });

  it('count him running round a wide loop up to a most, through a stumble, and fade once he stands', () => {
    const { every, fade, most } = STAGE.chase;
    const e = new Engine(stage(3, 3));
    const p = e.state.players[0];
    const run = e.state.yard!.stage!.runs[0];
    const go = (moveMag: number, i: number): void => {
      p.hp = p.maxHp;
      e.step([{ owner: 0, tick: e.state.tick, moveBrad: (i * 240) % BRAD_FULL, moveMag, pick: 0 }]);
    };
    for (let i = 0; i < 4 * TICK_RATE; i++) go(MAG_FULL, i);
    expect(run.t).toBeGreaterThan(TICK_RATE);
    expect(run.t).toBeLessThanOrEqual(4 * TICK_RATE);
    run.t = every * most - 1;
    for (let i = 0; i < 3; i++) go(MAG_FULL, i);
    expect(run.t).toBe(every * most);
    for (let i = 0; i < TICK_RATE; i++) go(0, i);
    expect(run.t).toBeGreaterThanOrEqual(every * most - fade * TICK_RATE);
    expect(run.t).toBeLessThan(every * most);
    for (let i = 0; i < Math.trunc((every * most) / fade); i++) go(0, i);
    expect(run.t).toBe(0);
  });
});
