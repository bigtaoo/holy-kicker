import { describe, expect, it } from 'vitest';
import { Bot } from './bot/bot';
import { CURSE_IDS, DEFAULT_RUN, MIX, tempKind, VARIETY, type RunConfig } from './config';
import { SIGN_YARD, trialKills, type SignId } from './doors';
import { Engine } from './Engine';
import type { SimEvent } from './events';
import { hashState } from './hash';
import { TICK_RATE } from './math/fixed';
import { resumeEngine, takeSnapshot } from './snapshot';
import { STAGE, stageConfig, yardWave } from './stage';
import { coinGem, frail } from './systems/coinYard';
import { closeTrial, varietySystem } from './systems/variety';
import { chapterPack, fewKind, gemShare, runMobHp, startAt } from './systems/waves';
import { YARD } from './yard';

// What each sign does to the yard behind its door and what clearing that yard pays (doors.ts,
// systems/doorStep.ts, systems/coinYard.ts, systems/variety.ts).

const stage = (chapter: number, n: number, more: Partial<RunConfig> = {}): RunConfig => ({
  ...DEFAULT_RUN,
  seed: 5,
  revives: 0,
  firstRun: false,
  ...stageConfig(chapter, n),
  ...more,
});

type See = (events: SimEvent[], e: Engine) => void;

/** A run whose hero nothing kills, `play`ed until `done`; `pick` chooses the card of an open hand (else the bot). */
class Run {
  readonly e: Engine;
  private readonly bot: Bot;
  pick: ((ids: string[]) => number) | null = null;
  /** Keep the hero at full health. */
  heal = true;

  constructor(c: RunConfig, offers: SignId[][], yard = 1) {
    this.e = new Engine(c);
    this.bot = new Bot(0, 'casual', c.seed);
    startAt(this.e.state, yard * YARD.waves + 1);
    this.e.state.yard!.stage!.offers = offers;
  }

  get s() {
    return this.e.state;
  }
  get st() {
    return this.s.yard!.stage!;
  }
  get copper() {
    return this.s.variety!.copper;
  }

  until(done: (events: SimEvent[]) => boolean, see: See = () => {}): this {
    for (let i = 0; i < 400 * TICK_RATE; i++) {
      const p = this.s.players[0];
      if (this.heal) p.hp = p.maxHp;
      const c = this.bot.command(this.s);
      const hand = p.offer.map((o) => o.id);
      const own = hand.length > 0 && this.pick ? this.pick(hand) : -1;
      const events = this.e.step([own < 0 ? c : { ...c, pick: own, reroll: false, skip: false, ban: undefined }]);
      see(events, this.e);
      if (done(events)) return this;
    }
    throw new Error('never came');
  }

  /** Through the next door, until the first wave behind it has begun. */
  enter(see: See = () => {}): this {
    return this.until((events) => events.some((v) => v.type === 'wave'), see);
  }

  /** Until the yard is cleared. */
  clear(see: See = () => {}): this {
    return this.until((events) => events.some((v) => v.type === 'doorsOpen'), see);
  }
}

const wayside = (events: SimEvent[]) => events.flatMap((v) => (v.type === 'wayside' ? [`${v.kind} ${v.result}`] : []));
/** Picks card `id` whenever a hand has it. */
const take = (id: string) => (ids: string[]) => ids.indexOf(id);

describe('behind the doors', () => {
  it('Sutra pays a free pick, Medicine heals at its door and as it is cleared, neither any copper', () => {
    const r = new Run(stage(1, 2), [['sutra'], ['medicine']]).enter();
    expect(r.st.picks).toEqual([0]);
    r.clear();
    expect(r.st.picks).toEqual([SIGN_YARD.picks.sutra]);
    r.heal = false;
    const hero = r.s.players[0];
    hero.hp = Math.trunc(hero.maxHp / 4);
    r.enter();
    expect(hero.hp).toBeGreaterThan(Math.trunc(hero.maxHp * 0.6));
    let before = 0;
    r.until((events) => {
      const p = r.s.players[0];
      if (events.some((v) => v.type === 'doorsOpen')) return true;
      // hurt, but not a single blow from death: he brought no gear
      p.hp = Math.trunc(p.maxHp / 2);
      before = p.hp;
      return false;
    });
    const p = r.s.players[0];
    expect(p.hp).toBeGreaterThan(before + Math.trunc(p.maxHp * 0.4));
    expect(r.st.picks).toEqual([0]);
    expect(r.copper).toBe(0);
  });

  it.each([1, 3])('Coin is a swarm yard, frail and with richer gems, and pays a yard of copper (chapter %i)', (chapter) => {
    const r = new Run(stage(chapter, 2), [['coin'], ['sutra']]).enter();
    const { kind } = chapterPack(chapter);
    const crowd = (x: Run) => x.s.mobs.filter((m) => m.hp > 0 && !tempKind(m.kind));
    expect(new Set(crowd(r).map((m) => m.kind))).toEqual(new Set([kind]));
    // as full as a plain yard
    expect(crowd(r)).toHaveLength(STAGE.horde.field[0]);
    let kills = 0;
    r.until((events) => r.s.wave === 6 || events.some((v) => v.type === 'doorsOpen'), (events) => {
      kills += events.filter((v) => v.type === 'mobDown').length;
      for (const m of crowd(r)) expect(m.hp).toBeLessThanOrEqual(frail(runMobHp(r.s.config, r.s.wave, kind)));
      expect(crowd(r).length).toBeLessThanOrEqual(YARD.fieldMax);
    });
    // its mobs count as the wave's kills, the swarm too, or the wave would run its full time out
    expect(kills).toBeGreaterThan(100);
    expect(r.copper).toBe(0);
    r.clear();
    expect(r.copper).toBe(YARD.waves);
    // and the swarm stays behind
    r.enter();
    expect(r.s.mobs.filter((m) => m.hp > 0 && m.kind === kind).length).toBeLessThan(60);
    expect(crowd(r).length).toBeLessThanOrEqual(YARD.fieldMax + 40);
  });

  it.each([1, 3])('a swarm yard’s mob leaves more than a horde mob’s gem (chapter %i)', (chapter) => {
    const s = new Run(stage(chapter, 2), [['coin']]).enter().s;
    s.gems.length = 0;
    const m = s.mobs.find((q) => q.hp > 0 && q.kind === chapterPack(chapter).kind)!;
    const share = gemShare(s.config, s.wave);
    const n = 2000;
    for (let i = 0; i < n; i++) coinGem(s, m, 0, 0);
    const own = fewKind(m.kind) ? MIX.swarmGemPercent : share;
    const got = s.gems.reduce((sum, g) => sum + g.value, 0);
    expect(Math.abs((got * 100) / n + own - (SIGN_YARD.coin.gems * share) / 100)).toBeLessThan(5);
  });

  it('Elite brings one more on wave 2 of any yard', () => {
    for (const yard of [1, 2, 3]) {
      // the elites that have come by the yard's second wave
      const run = (sign: SignId) => {
        const offers: SignId[][] = [['sutra'], ['sutra'], ['sutra']];
        offers[yard - 1] = [sign];
        const r = new Run(stage(1, 2), offers, yard).enter();
        const ids = new Set<number>();
        r.until(() => {
          for (const e of r.s.elites) ids.add(e.id);
          return yardWave(r.s.wave) === SIGN_YARD.eliteWave;
        });
        return { r, came: ids.size };
      };
      const more = run('elite');
      expect(more.came).toBe(run('medicine').came + 1);
      expect(more.r.s.elites.map((e) => e.id)).toContain(more.r.st.hunt);
    }
  });

  describe('the Elite door’s two picks', () => {
    /** Behind an Elite door that leads out of yard `yard`, its elite there; `keep` holds it up, `fall` fells it. */
    const hunt = (yard: number) => {
      const r = new Run(stage(1, 2), [['elite'], ['elite'], ['elite']], yard).enter();
      r.st.offers = [['medicine'], ['medicine'], ['medicine']];
      const prey = () => r.s.elites.find((e) => e.id === r.st.hunt);
      const keep = () => {
        const e = prey();
        if (e) e.hp = 1e7;
      };
      r.until(() => prey() !== undefined);
      keep();
      return { r, prey, keep, fall: () => r.s.elites.splice(r.s.elites.indexOf(prey()!), 1) };
    };
    /** Picks owed after the next tick, the one it has just dealt among them. */
    const owed = (r: Run) => {
      const p = r.s.players[0];
      p.offer = [];
      r.until(() => true);
      return r.st.picks[0] + (p.offer.length > 0 ? 1 : 0);
    };

    it('come as it falls, not as the yard is cleared', () => {
      const { r, prey, keep, fall } = hunt(1);
      r.clear(keep);
      expect(prey()).toBeDefined();
      expect(owed(r)).toBe(0);
      fall();
      expect(owed(r)).toBe(SIGN_YARD.picks.elite);
      expect(r.st.hunt).toBeNull();
    });

    it('come in the next yard too, where it follows him', () => {
      const { r, prey, keep, fall } = hunt(1);
      r.clear(keep).enter(keep);
      expect(r.s.yard!.n).toBe(3);
      expect(prey()).toBeDefined();
      fall();
      expect(owed(r)).toBe(SIGN_YARD.picks.elite);
    });

    it('are gone once he enters the hall with it still up', () => {
      const { r, prey, keep } = hunt(3);
      r.clear(keep);
      expect(prey()).toBeDefined();
      r.until(() => r.s.yard!.n === YARD.yards, keep);
      expect(r.st.hunt).toBeNull();
      expect(r.s.elites).toHaveLength(0);
      expect(owed(r)).toBe(0);
    });
  });

  it('Merchant sells one of two wares for the run’s copper, on credit too', () => {
    const r = new Run(stage(1, 2), [['merchant'], ['sutra']]).enter().clear();
    const seen: string[] = [];
    let wares: string[] = [];
    r.pick = (ids) => {
      if (!ids.includes('walk')) return -1;
      wares = ids;
      return 0;
    };
    r.enter((events) => seen.push(...wayside(events)));
    expect(wares).toHaveLength(VARIETY.merchant.wares + 1);
    expect(seen).toEqual(['merchant open', 'merchant bought']);
    expect(r.copper).toBe(-VARIETY.merchant.price[wares[0] as keyof typeof VARIETY.merchant.price]);
  });

  it('Merchant pays a free pick for its yard as well, dealt after his wares, bought or not', () => {
    for (const buys of [true, false]) {
      const r = new Run(stage(1, 2), [['merchant'], ['sutra']]).enter();
      expect(r.st.picks).toEqual([0]);
      r.clear();
      expect(r.st.picks).toEqual([SIGN_YARD.picks.merchant]);
      const hands: string[][] = [];
      r.pick = (ids) => {
        hands.push(ids);
        return buys || !ids.includes('walk') ? 0 : ids.indexOf('walk');
      };
      r.until(() => hands.length === 2);
      expect(hands[0]).toContain('walk');
      expect(hands[1]).not.toContain('walk');
      expect(r.st.picks).toEqual([0]);
      if (!buys) expect(r.copper).toBe(0);
    }
  });

  it('Blood altar trades half the health for its picks, or nothing', () => {
    for (const id of ['blood', 'walk']) {
      const r = new Run(stage(2, 1), [['blood'], ['medicine']]).enter().clear();
      const seen: string[] = [];
      r.pick = take(id);
      r.until((events) => {
        seen.push(...wayside(events));
        return seen.length === 2;
      });
      const p = r.s.players[0];
      expect(seen).toEqual(['blood open', `blood ${id}`]);
      expect(p.hp).toBe(id === 'blood' ? p.maxHp - Math.trunc(p.maxHp / 2) : p.maxHp);
      if (id === 'blood') expect(p.offer.length).toBeGreaterThan(0);
      expect(r.st.picks).toEqual([id === 'blood' ? SIGN_YARD.picks.blood - 1 : 0]);
      expect(r.copper).toBe(0);
    }
  });

  it('Bell asks a stage for more kills than the open field is asked for', () => {
    expect(trialKills(stage(2, 1))).toBe(SIGN_YARD.bellKills);
    expect(trialKills({ ...stage(2, 1), stage: undefined })).toBe(VARIETY.trial.kills);
    expect(SIGN_YARD.bellKills).toBeGreaterThan(VARIETY.trial.kills);
  });

  it('Bell sets its trial from wave 2 on, and pays a yard of copper only if it is won', () => {
    for (let seed = 1; seed <= 2; seed++) {
      const r = new Run(stage(2, 1, { seed }), [['bell'], ['medicine']]).enter();
      const seen: string[] = [];
      r.clear((events) => {
        for (const w of wayside(events)) {
          seen.push(w);
          if (w === 'bell trial') expect(yardWave(r.s.wave)).toBe(SIGN_YARD.bellWave);
        }
      });
      expect(seen).toHaveLength(2);
      expect(seen[0]).toBe('bell trial');
      expect(r.s.variety!.trial).toBeNull();
      expect(r.copper).toBe(seen[1] === 'bell won' ? YARD.waves : 0);
    }
  });

  it('Bell closes with the yard: a hero still unhit has won, one still short of his kills has not', () => {
    for (const kind of ['unhit', 'fell'] as const) {
      const s = new Run(stage(2, 1), [['bell']]).enter().s;
      s.variety!.trial = { kind, left: 100, felled: 3, hp: s.players[0].hp };
      const events: SimEvent[] = [];
      closeTrial(s, events);
      expect(wayside(events)).toEqual([kind === 'unhit' ? 'bell won' : 'bell lost']);
      expect(s.variety!.copper).toBe(kind === 'unhit' ? YARD.waves : 0);
      expect(s.variety!.trial).toBeNull();
    }
  });

  it('Stele has its curse chosen before the first wave, and pays half a yard for each yard under it', () => {
    const r = new Run(stage(2, 1), [['stele'], ['medicine'], ['sutra']]);
    let hand: string[] = [];
    r.pick = (ids) => {
      if (!CURSE_IDS.includes(ids[0] as never)) return -1;
      hand = ids;
      return 0;
    };
    const order: string[] = [];
    r.enter((events) => {
      order.push(...wayside(events));
      for (const v of events) if (v.type === 'doorTaken' || v.type === 'wave') order.push(v.type);
    });
    expect(order).toEqual(['doorTaken', 'stele open', 'stele curse', 'wave']);
    expect(hand).toHaveLength(VARIETY.curse.offer + 1);
    expect(r.s.variety!.curses.map((c) => c.id)).toEqual([hand[0]]);
    const half = (YARD.waves * SIGN_YARD.copper.stele) / 100;
    r.clear();
    expect(r.copper).toBe(half);
    r.enter().clear();
    expect(r.copper).toBe(2 * half);
  });

  it('Stele walked past curses nothing and pays nothing', () => {
    const r = new Run(stage(2, 1), [['stele'], ['medicine']]);
    r.pick = take('walk');
    r.enter().clear();
    expect(r.s.variety!.curses).toEqual([]);
    expect(r.copper).toBe(0);
  });
});

describe('a stage and the open field’s sites', () => {
  it('fires no shrine, site, stele or trial by wave', () => {
    // chapter 3 has them all; from wave 9, before its waves of a shrine (15) and a stele
    // (with health to outlive any one blow: he brought no gear)
    const r = new Run(stage(3, 2, { bonus: { maxHp: 1000 } }), [['sutra'], ['medicine'], ['sutra']], 2);
    r.until((events) => events.some((v) => v.type === 'hallFoe'), (events) => {
      expect(wayside(events)).toEqual([]);
      expect(r.s.variety!.site).toBeNull();
      expect(r.s.variety!.trial).toBeNull();
      expect(r.s.players[0].offer.some((o) => o.kind === 'shrine' || o.kind === 'curse' || o.kind === 'wayside')).toBe(false);
    });
    expect(r.s.wave).toBeGreaterThan(VARIETY.steleWaves[0]);
    expect(r.s.variety!.met).toBe(0);
  });

  it('leaves the open field all of them', () => {
    const wave = VARIETY.steleWaves[0];
    const open = new Engine({ ...DEFAULT_RUN, seed: 5, waves: 50, chapter: 3, variety: true }).state;
    const yard = new Engine(stage(3, 2)).state;
    for (const s of [open, yard]) {
      s.wave = wave;
      varietySystem(s, []);
    }
    expect(open.variety!.site!.kind).toBe('stele');
    expect(yard.variety!.site).toBeNull();
  });
});

describe('a snapshot', () => {
  it.each([['coin', 'stele'], ['bell', 'merchant'], ['elite', 'blood']] as [SignId, SignId][])(
    'with the doors open plays on the same (%s, %s)',
    (a, b) => {
      const r = new Run(stage(2, 1), [[a, 'sutra'], [b]]).clear();
      const other = resumeEngine(JSON.parse(JSON.stringify(takeSnapshot(r.s))))!;
      const bot = new Bot(0, 'casual', 9);
      for (let i = 0; i < 40 * TICK_RATE; i++) {
        const c = bot.command(r.s);
        r.e.step([c]);
        other.step([c]);
      }
      expect(r.s.yard!.n).toBeGreaterThan(1);
      expect(hashState(other.state)).toBe(hashState(r.s));
    },
  );
});
