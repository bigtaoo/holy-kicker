import { describe, expect, it } from 'vitest';
import { AFFIX, AFFIXES, DEFAULT_RUN, VARIETY, varietyOn, WARE_IDS, type Affix, type RunConfig, type Site } from '../config';
import { Engine } from '../Engine';
import type { SimEvent } from '../events';
import type { PlayerCommand } from '../input';
import { toFp } from '../math/fixed';
import { newElite } from '../state';
import { affixMoves, armMoves, frostChill } from './affixMoves';
import { curseHeal, curseHorde, curseHp, curseHurt, curseSpeed } from './curses';
import { varietySystem } from './variety';

// Run variety (docs/run-variety.md, engine 67): the sites, their hands, the stele's curses, the
// bell's trial and the three new affixes.

const VARIED: RunConfig = { ...DEFAULT_RUN, seed: 5, waves: 50, chapter: 3, variety: true };

function cmd(e: Engine, extra: Partial<PlayerCommand> = {}): PlayerCommand {
  return { owner: 0, tick: e.nextTick, moveBrad: 0, moveMag: 0, ...extra };
}

/** A quiet variety run: no horde, the hero untouchable and never levelling. */
function quiet(config: RunConfig = VARIED): Engine {
  const e = new Engine(config);
  const s = e.state;
  s.mobs.length = 0;
  s.players[0].hurtCd = 1e6;
  return e;
}

/** A site of `kind` right where the hero stands. */
function siteHere(e: Engine, kind: Site['kind'], goods: number[] = []): void {
  const p = e.state.players[0];
  e.state.variety!.site = { kind, x: p.x, y: p.y, t: 0, life: VARIETY.site.life, goods };
}

/** Steps until the hero's hand opens (at most `n` ticks), returning every event. */
function stand(e: Engine, n = VARIETY.site.need + 2): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n && e.state.players[0].offer.length === 0; i++) {
    e.state.mobs.length = 0;
    out.push(...e.step([cmd(e)]));
  }
  return out;
}

const mask = (...as: Affix[]) => as.reduce((m, a) => m | (1 << AFFIXES.indexOf(a)), 0);

describe('run variety', () => {
  it('is on only for a chapter run that asks, never on a first run, the arena or the sandbox', () => {
    expect(varietyOn(VARIED)).toBe(true);
    expect(varietyOn({ ...VARIED, variety: false })).toBe(false);
    expect(varietyOn({ ...VARIED, firstRun: true })).toBe(false);
    expect(varietyOn({ ...VARIED, arena: true })).toBe(false);
    expect(varietyOn({ ...VARIED, waves: 0 })).toBe(false);
    expect(new Engine({ ...VARIED, variety: false }).state.variety).toBeUndefined();
    expect(new Engine(VARIED).state.variety).toBeDefined();
  });

  it('puts a site near the hero on a site wave, none on an elite wave, and no kind twice in a run', () => {
    const e = quiet();
    const s = e.state;
    const v = s.variety!;
    const kinds: string[] = [];
    for (const w of [...VARIETY.siteWaves, 10]) {
      s.wave = w;
      v.site = null;
      const events: SimEvent[] = [];
      varietySystem(s, events);
      if (w === 10) expect(v.site).toBeNull();
      else {
        expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', result: 'up' }));
        kinds.push(v.site!.kind);
      }
    }
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(v.met).toBe(VARIETY.siteWaves.length);
  });

  it('skips the site waves a short run never reaches', () => {
    const e = quiet({ ...VARIED, waves: 20 });
    const s = e.state;
    s.wave = VARIETY.siteWaves[VARIETY.siteWaves.length - 1];
    expect(s.wave).toBeGreaterThan(20);
    varietySystem(s, []);
    expect(s.variety!.site).toBeNull();
  });

  it('opens a merchant once the hero stands in its ring, and sells for copper', () => {
    const e = quiet();
    const p = e.state.players[0];
    siteHere(e, 'merchant', [WARE_IDS.indexOf('tea'), WARE_IDS.indexOf('wine')]);
    const opened = stand(e);
    expect(opened).toContainEqual(expect.objectContaining({ type: 'wayside', kind: 'merchant', result: 'open' }));
    expect(p.offer.map((c) => c.id)).toEqual(['tea', 'wine', 'walk']);
    expect(e.state.variety!.opened).toBe(1);
    p.hp = 10;
    e.step([cmd(e, { pick: 0 })]);
    expect(p.hp).toBeGreaterThan(10);
    expect(e.state.variety!.copper).toBe(-VARIETY.merchant.price.tea);
  });

  it('walks on for nothing', () => {
    const e = quiet();
    siteHere(e, 'blood');
    stand(e);
    const hp = e.state.players[0].hp;
    const events = e.step([cmd(e, { pick: 1 })]);
    expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', kind: 'blood', result: 'walk' }));
    expect(e.state.players[0].hp).toBe(hp);
    expect(e.state.players[0].offer).toEqual([]);
  });

  it('trades blood for a level-up hand', () => {
    const e = quiet();
    const p = e.state.players[0];
    siteHere(e, 'blood');
    stand(e);
    const hp = p.hp;
    e.step([cmd(e, { pick: 0 })]);
    expect(p.hp).toBe(hp - Math.trunc((hp * VARIETY.bloodPercent) / 100));
    expect(p.offer.length).toBeGreaterThan(0);
    expect(p.offer.every((c) => c.kind !== 'wayside')).toBe(true);
  });

  it('lays a stele curse on the run, and the curses scale their numbers', () => {
    const e = quiet();
    const s = e.state;
    siteHere(e, 'stele', [0, 1]);
    stand(e);
    expect(s.players[0].offer.map((c) => c.kind)).toEqual(['curse', 'curse', 'wayside']);
    const id = s.players[0].offer[0].id;
    e.step([cmd(e, { pick: 0 })]);
    expect(s.variety!.curses).toEqual([{ id, wave: s.wave }]);
    s.variety!.curses = (['iron', 'fangs', 'swarm', 'restless', 'wither'] as const).map((c) => ({ id: c, wave: 1 }));
    expect(curseHp(s, 100)).toBe(VARIETY.curse.ironPercent);
    expect(curseHurt(s, 100)).toBe(VARIETY.curse.fangsPercent);
    expect(curseHorde(s, 100)).toBe(VARIETY.curse.swarmPercent);
    expect(curseSpeed(s, 100)).toBe(VARIETY.curse.restlessPercent);
    expect(curseHeal(s, 100)).toBe(VARIETY.curse.witherPercent);
    const plain = new Engine({ ...VARIED, variety: false }).state;
    expect([curseHp(plain, 100), curseHurt(plain, 100), curseHeal(plain, 100)]).toEqual([100, 100, 100]);
  });

  it('rings the bell into a trial that pays copper when won', () => {
    const e = quiet();
    const s = e.state;
    siteHere(e, 'bell');
    const events = stand(e);
    expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', kind: 'bell', result: 'trial' }));
    const t = s.variety!.trial!;
    // the untouchable hero wins either trial: unhit by waiting, fell by felling
    if (t.kind === 'fell') t.felled = VARIETY.trial.kills;
    const all: SimEvent[] = [];
    for (let i = 0; i <= VARIETY.trial.unhitTicks && s.variety!.trial; i++) all.push(...e.step([cmd(e)]));
    expect(all).toContainEqual(expect.objectContaining({ type: 'wayside', kind: 'bell', result: 'won' }));
    expect(s.variety!.copper).toBe(VARIETY.trial.prize);
    expect(s.players[0].offer).toEqual([]);
  });

  it('loses the unhit trial on the first blow', () => {
    const e = quiet();
    const s = e.state;
    s.variety!.trial = { kind: 'unhit', left: VARIETY.trial.unhitTicks, felled: 0, hp: s.players[0].hp };
    s.players[0].hp -= 5;
    const events: SimEvent[] = [];
    varietySystem(s, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'wayside', result: 'lost' }));
    expect(s.variety!.trial).toBeNull();
    expect(s.variety!.copper).toBe(0);
  });

  it('holds the bell and its trial while a boss stands', () => {
    const e = quiet();
    const s = e.state;
    s.wave = 20;
    s.variety!.wave = 20;
    s.elites = [newElite(s.players[0].x + toFp(2000), 0)];
    siteHere(e, 'bell');
    for (let i = 0; i < VARIETY.site.need + 5; i++) varietySystem(s, []);
    expect(s.variety!.site!.t).toBe(0);
    s.variety!.trial = { kind: 'fell', left: 10, felled: 0, hp: 0 };
    varietySystem(s, []);
    expect(s.variety!.trial.left).toBe(10);
  });

  it('frost slows a hero near it', () => {
    const s = quiet().state;
    const p = s.players[0];
    s.elites = [newElite(p.x + AFFIX.frostRadius - toFp(10), p.y)];
    expect(frostChill(s, p)).toBe(100);
    s.elites[0].affixes = mask('frost');
    expect(frostChill(s, p)).toBe(AFFIX.frostPercent);
    s.elites[0].x = p.x + AFFIX.frostRadius + toFp(10);
    expect(frostChill(s, p)).toBe(100);
  });

  it('mending heals an elite left alone', () => {
    const s = quiet().state;
    const el = newElite(0, 0);
    el.affixes = mask('mending');
    armMoves(el);
    el.hp = el.maxHp / 2;
    s.elites = [el];
    for (let i = 0; i < AFFIX.mendAfter; i++) affixMoves(s, []);
    expect(el.hp).toBeGreaterThan(el.maxHp / 2);
  });

  it('blink marks a circle beside a far hero, then appears there after the warning', () => {
    const s = quiet().state;
    const p = s.players[0];
    const el = newElite(p.x + AFFIX.blinkFar + toFp(400), p.y);
    el.affixes = mask('blink');
    armMoves(el);
    s.elites = [el];
    const events: SimEvent[] = [];
    for (let i = 0; i < AFFIX.blinkEvery; i++) affixMoves(s, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'blinkMark', x: p.x + AFFIX.blinkBeside }));
    for (let i = 0; i < AFFIX.blinkWarn; i++) affixMoves(s, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'blink' }));
    expect(el.x).toBe(p.x + AFFIX.blinkBeside);
    expect(AFFIX.blinkWarn).toBeGreaterThanOrEqual(24);
  });
});
