// A stage's last room (docs/yard-design.md "The stage"): no waves. Its foe comes in through the far
// gate a moment after the hero, the gates feed a lighter horde until it falls, and that wins the stage.
import { ACTS, ELITE, WAVES } from '../config';
import type { SimEvent } from '../events';
import { ofStage, STAGE, type StageRun } from '../stage';
import { body, newElite, teleport, type Body, type SimState } from '../state';
import { YARD, yardGates } from '../yard';
import { arm } from './affixes';
import { newBoss } from './boss';
import { retire, rushBoss, rushNext } from './rush';
import { bossOf, bossUp, eliteKinds, midBossOf, newEliteOf, runFoeHp, rushOf } from './waves';

/** The wave of a chapter's own 50 the elites' table ends on (eliteKinds: the last elite wave brings the map before's too). */
const CHAPTER_WAVES = 50;

/** Puts foe `n` of `of` in the far wall's middle gate, side by side. */
function farGate(s: SimState, b: Body, n = 0, of = 1): void {
  const g = yardGates(s.config.wide === true)[1];
  teleport(b, g.x + (2 * n + 1 - of) * YARD.gateHalf, g.y + YARD.gateDepth);
}

/** The hall's foe comes in: by the stage an elite or two, a mid-boss, or the chapter's boss. */
function foeIn(s: SimState): void {
  const c = s.config;
  const wave = ofStage(c, STAGE.hall.wave);
  const pct = c.firstRun ? STAGE.hall.firstHp : ofStage(c, STAGE.hall.hp);
  if (c.stage === 5) {
    const [first, ...rest] = rushOf(c.chapter);
    s.rush = rest;
    rushBoss(s, first, rest.length > 0, pct);
    farGate(s, s.boss!);
  } else if (c.stage === 1 || c.stage === 3) {
    const kinds = eliteKinds(c.chapter, wave, CHAPTER_WAVES, c.hard, c.mutator ?? null);
    const come = c.firstRun ? kinds.slice(0, 1) : kinds;
    come.forEach((kind, n) => {
      const e = newEliteOf(s, kind, wave, pct);
      farGate(s, e, n, come.length);
      arm(s, e, false);
      s.elites.push(e);
    });
  } else if (c.chapter >= 2) {
    const kind = midBossOf(c.chapter, wave);
    const at = body(0, 0);
    farGate(s, at);
    retire(s);
    s.boss = newBoss(at.x, at.y, Math.trunc((runFoeHp(c, bossOf(kind, true).hp, wave) * pct) / 100), true, kind);
    arm(s, s.boss, true);
  } else {
    const hp = Math.trunc((runFoeHp(c, WAVES.twinHp, wave) * pct) / 100);
    for (const n of [0, 1]) {
      const e = newElite(0, 0, s.nextId++, hp, n === 0 ? undefined : ELITE.cooldown + WAVES.twinDelay);
      farGate(s, e, n, 2);
      s.elites.push(e);
    }
  }
}

/** The hall's tick; true once its foe has fallen and the stage is won. */
export function hallTick(s: SimState, st: StageRun, events: SimEvent[]): boolean {
  if (st.foeT > 0) {
    if (--st.foeT > 0) return false;
    foeIn(s);
    events.push({ type: 'hallFoe' });
    return false;
  }
  if (s.elites.length > 0 || (s.boss && s.boss.phase !== 'down')) return false;
  if (s.rush.length > 0) {
    if (!s.boss || s.boss.t >= ACTS.rushAfter) rushNext(s, events, ofStage(s.config, STAGE.hall.hp));
    return false;
  }
  return !bossUp(s);
}
