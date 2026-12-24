import { describe, expect, it } from 'vitest';
import { Bot, type BotStyle } from './bot/bot';
import { DEFAULT_RUN, type RunConfig } from './config';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { hashState } from './hash';
import { TICK_RATE } from './math/fixed';
import type { Body } from './state';
import { varietyOn } from './variety';
import { wallLimit, wallPoint } from './walls';
import { curseHorde } from './systems/curses';
import { hordeSize, startAt } from './systems/waves';
import { YARD, yardGates } from './yard';

// The yard prototype's rules (systems/yardStep.ts, walls.ts): the walls, the gates and their side,
// a wave's end on its kills, and the doors that open after every fourth wave.

const FIVE: RunConfig = { ...DEFAULT_RUN, seed: 11, waves: 20, chapter: 1, revives: 0, firstRun: true, yard: 'five' };
const SINGLE: RunConfig = { ...FIVE, yard: 'single' };
const idle = (e: Engine) => e.step([{ owner: 0, tick: e.state.tick + 1, moveBrad: 0, moveMag: 0, pick: 0 }]);
const inside = (c: RunConfig, b: Body) => Math.abs(b.x) <= wallLimit(c).w && Math.abs(b.y) <= wallLimit(c).h;
/** The gate `b` has just come in through, or undefined. */
const gateAt = (c: RunConfig, b: Body) =>
  yardGates(c.wide === true).find((g) => {
    const along = g.side % 2 === 0 ? b.x - g.x : b.y - g.y;
    const depth = g.side % 2 === 0 ? Math.abs(g.y - b.y) : Math.abs(g.x - b.x);
    return Math.abs(along) <= YARD.gateHalf && depth >= YARD.inset && depth <= YARD.inset + YARD.gateDepth;
  });

/** The hero stands safe in the yard at `wave`, its quota one kill away. */
function almostDone(c: RunConfig, wave: number): Engine {
  const e = new Engine(c);
  startAt(e.state, wave);
  // a yard's first wave starts once the doors of the one before have shut (a level-up card on the way holds the pause)
  for (let i = 0; i <= YARD.pauseTicks * 2 && e.state.wave < wave; i++) idle(e);
  expect(e.state.wave).toBe(wave);
  e.state.waveKills = e.state.yard!.quota;
  return e;
}

describe('yard walls and gates', () => {
  for (const wide of [false, true]) {
    it(`keeps everyone inside and never lets a fight touch the old field (${wide ? 'landscape' : 'portrait'})`, () => {
      const c = { ...FIVE, wide };
      const e = new Engine(c);
      const s = e.state;
      for (const m of s.mobs) expect(gateAt(c, m)).toBeDefined();
      const bot = new Bot(0, 'casual', 3);
      let yards = 1;
      while (s.outcome === 'playing' && s.tick < 200 * TICK_RATE) {
        e.step([bot.command(s)]);
        if (!s.players.every((p) => inside(c, p)) || !s.mobs.every((m) => inside(c, m)) || !s.elites.every((b) => inside(c, b)))
          throw new Error(`outside the walls at tick ${s.tick}`);
        yards = Math.max(yards, s.yard!.n);
      }
      expect(yards).toBeGreaterThan(1);
    });
  }

  it('sends most of the horde through the current side', () => {
    const s = new Engine(FIVE).state;
    s.yard!.side = 1;
    let through = 0;
    for (let i = 0; i < 2000; i++) {
      const b = { x: 0, y: 0, px: 0, py: 0 };
      wallPoint(s, b);
      const g = gateAt(FIVE, b);
      expect(g).toBeDefined();
      if (g!.side === 1) through++;
    }
    // the side's own share and a quarter of the rest
    const share = YARD.sidePercent + (100 - YARD.sidePercent) / 4;
    expect(Math.abs((through * 100) / 2000 - share)).toBeLessThan(4);
  });

  it('turns to the announced side on time', () => {
    const e = new Engine(FIVE);
    const s = e.state;
    const next = s.yard!.next;
    s.players[0].hp = s.players[0].maxHp = 1_000_000;
    const seen: SimEvent[] = [];
    let t = 0;
    while (!seen.length && t++ < YARD.sideTicks * 3) seen.push(...idle(e).filter((v) => v.type === 'yardSide'));
    expect(seen).toEqual([{ type: 'yardSide', side: next }]);
    expect(s.yard!.side).toBe(next);
    expect(s.yard!.next).not.toBe(next);
  });
});

describe('yard waves', () => {
  it('brings a bigger horde than the open field', () => {
    const s = new Engine(FIVE).state;
    const open = curseHorde(s, hordeSize(1, 1));
    expect(s.mobs.length).toBe(Math.trunc((open * YARD.hordePercent) / 100));
    expect(s.yard!.quota).toBe(Math.trunc((open * YARD.killPercent) / 100));
    const wide = new Engine({ ...FIVE, wide: true }).state;
    expect(wide.yard!.quota).toBe(Math.trunc((open * YARD.killPercentWide) / 100));
  });

  it('ends a wave on its kills, or when its time is up', () => {
    const e = almostDone(FIVE, 2);
    expect(idle(e)).toContainEqual({ type: 'wave', wave: 3 });
    expect(e.state.waveKills).toBe(0);
    e.state.waveT = YARD.gateTicks - 1;
    expect(idle(e)).toContainEqual({ type: 'wave', wave: 4 });
  });

  it("has none of the chapter's set pieces", () => {
    expect(varietyOn({ ...FIVE, firstRun: false, variety: true })).toBe(false);
    const e = almostDone({ ...SINGLE, firstRun: false }, 4);
    idle(e);
    const p = e.state.players[0];
    expect(e.state.wave).toBe(5);
    expect(p.offer.some((c) => c.kind === 'shrine')).toBe(false);
    expect(e.state.mobs.some((m) => m.kind === 'rat')).toBe(false);
  });
});

describe('yard doors', () => {
  it('blow the horde up, sweep the gems and lead to the next yard after a pause', () => {
    const e = almostDone(FIVE, 4);
    const s = e.state;
    const standing = s.mobs.filter((m) => m.hp > 0).length;
    const felled = s.waveKills;
    const events = idle(e);
    expect(events).toContainEqual({ type: 'yardOpen', yard: 1 });
    expect(events.filter((v) => v.type === 'mobDown').length).toBeGreaterThanOrEqual(standing - 3);
    expect(s.mobs.every((m) => m.hp === 0)).toBe(true);
    expect(s.gems.every((g) => g.flying)).toBe(true);
    expect(s.waveKills - felled).toBeLessThanOrEqual(3);
    let waited = 0;
    let wave: SimEvent | undefined;
    while (!wave && waited < 1000) {
      const before = s.yard!.pause;
      wave = idle(e).find((v) => v.type === 'wave');
      if (s.yard!.pause !== before || wave) waited++;
    }
    expect(waited).toBe(YARD.pauseTicks);
    expect(wave).toEqual({ type: 'wave', wave: 5 });
    expect(s.yard!.n).toBe(2);
    // a new yard never opens on the side he has come in by
    expect(s.yard!.side).not.toBe(2);
    expect(s.players[0].y).toBeGreaterThan(0);
    expect(s.players[0].hurtCd).toBeGreaterThan(0);
    expect(s.mobs.filter((m) => m.hp > 0).length).toBeGreaterThan(0);
  });

  it('keep the elites, who come after through a gate', () => {
    const e = almostDone(FIVE, 5);
    const s = e.state;
    const ids = s.elites.map((b) => b.id);
    expect(ids.length).toBeGreaterThan(0);
    s.wave = 8;
    s.players[0].hp = s.players[0].maxHp = 1_000_000;
    for (const b of s.elites) b.hp = b.maxHp = 1_000_000;
    let t = 0;
    while (s.wave === 8 && t++ < 1000) idle(e);
    expect(s.wave).toBe(9);
    expect(s.elites.map((b) => b.id)).toEqual(ids);
    for (const b of s.elites) expect(gateAt(FIVE, b)).toBeDefined();
  });

  it('never open in a single yard', () => {
    for (const wave of [4, 8, 12, 16]) {
      const e = almostDone(SINGLE, wave);
      const events = idle(e);
      expect(events).toContainEqual({ type: 'wave', wave: wave + 1 });
      expect(events.some((v) => v.type === 'yardOpen')).toBe(false);
      expect(e.state.yard!.n).toBe(1);
    }
  });

  it('put a late start in the yard of its wave', () => {
    for (const [wave, n] of [[1, 1], [4, 1], [6, 2], [20, 5]]) {
      const s = new Engine(FIVE).state;
      startAt(s, wave);
      expect(s.yard!.n).toBe(n);
    }
  });
});

describe('yard bots', () => {
  const at = (style: BotStyle, seconds: number) => {
    const e = new Engine(SINGLE);
    const s = e.state;
    s.players[0].hp = s.players[0].maxHp = 1_000_000;
    const bot = new Bot(0, style, 1);
    while (s.tick < seconds * TICK_RATE) e.step([bot.command(s)]);
    return s;
  };

  it('camp in a corner or in the lit gate', () => {
    const lim = wallLimit(SINGLE);
    const c = at('corner', 20).players[0];
    expect([Math.abs(c.x) > lim.w * 0.95, Math.abs(c.y) > lim.h * 0.95]).toEqual([true, true]);
    const s = at('gate', 9);
    const g = yardGates(false)[s.yard!.side * 3 + 1];
    expect(Math.abs(s.players[0].x - g.x) + Math.abs(s.players[0].y - g.y)).toBeLessThan(YARD.gateDepth * 2);
  });

  it('play the same run twice alike', () => {
    expect(hashState(at('casual', 60))).toBe(hashState(at('casual', 60)));
  });
});
