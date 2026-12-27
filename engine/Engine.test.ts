import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { Engine, ENGINE_VERSION, STEP_ORDER } from './Engine';
import { hashState } from './hash';
import { stageConfig } from './stage';
import { LocalInputSource, ReplayInputSource, quantizeMove, type PlayerCommand } from './input';

// The determinism contract: the same config and commands give the same state, bit for bit,
// however the run is driven (live, replayed, on another engine). The golden hash pins the
// rules themselves: if it changes, every recorded replay changes, so bump ENGINE_VERSION and
// record the new value on purpose.

/** A busy run: horde, elite, boss, enemy attacks and every spell. */
const BUSY: RunConfig = { ...DEFAULT_RUN, seed: 1234, mobs: 120, threats: true, spells: ['nova', 'meteor', 'field', 'chain'], spellRate: 2,
  drops: 50 };

/** The first waves of a chapter, with enemy attacks, so the hero takes real damage. */
const CHAPTER: RunConfig = { ...DEFAULT_RUN, seed: 77, waves: 50, threats: true };

/** Chapter 2: water ghosts rising next to the hero, toads spitting bullet fans, the toad king on wave 10. */
const MARSH: RunConfig = { ...DEFAULT_RUN, seed: 78, waves: 50, chapter: 2 };
const SNOW: RunConfig = { ...MARSH, chapter: 3 };
const GHOST: RunConfig = { ...MARSH, chapter: 4 };
const PEAK: RunConfig = { ...MARSH, chapter: 5 };
/** Chapter 7: the marsh again, a step up the ladder (LADDER). */
const ACT2: RunConfig = { ...MARSH, chapter: 7 };
/** Chapter 12: the marsh in act 3, its elites with an affix (acts.ts). */
const ACT3: RunConfig = { ...MARSH, chapter: 12 };
/** Chapter 16: the temple in act 4, with its incense altar and all three late mobs (maps.ts). */
const LATE: RunConfig = { ...MARSH, chapter: 16 };
/** Hard mode on chapter 5: HARD's health and hurt, and three elites on wave 10. */
const HARD_PEAK: RunConfig = { ...PEAK, hard: true };
/** The other monks: their stats and passives (systems/monks.ts). */
const FAT: RunConfig = { ...SNOW, monk: 'fat' };
const NOVICE: RunConfig = { ...SNOW, monk: 'novice' };
/** The challenge mutators (mutators.ts) on chapter 2. */
const MUTATED: RunConfig[] = (['elites', 'swift', 'glass'] as const).map((mutator) => ({ ...MARSH, mutator }));
/** Chapter 7 with run variety (engine 67): its first site, and elites with the new affixes. */
const VARIED: RunConfig = { ...ACT2, variety: true };

/** A stage in walled yards (stage.ts): chapter 8's third, its waves by kills, its doors and the next yards behind them. */
const STAGE_RUN: RunConfig = { ...MARSH, ...stageConfig(8, 3), revives: 9 };
/** Stages of maps 1, 2 and 4 with a hero strong enough to meet their own set wave on wave 7 (systems/setPiece.ts). */
const SET_RUNS: RunConfig[] = [6, 7, 9].map((c) => ({ ...STAGE_RUN, ...stageConfig(c, 3), bonus: { maxHp: 1_000_000 } }));
/** Chapter 16's third stage with that hero: all three late mobs come in its second yard, for a stick that runs LATE_PACE at a time. */
const LATE_YARDS: RunConfig = { ...STAGE_RUN, ...stageConfig(16, 3), bonus: { maxHp: 1_000_000 } };
const LATE_PACE = 90;

/** A scripted stick: circles, stops and dashes of `pace` ticks each, the same for every run; takes any level-up card. */
function stick(tick: number, owner = 0, pace = 45): PlayerCommand {
  const phase = Math.floor(tick / pace) % 4;
  const a = tick * 0.05;
  const [x, y] = phase === 0 ? [Math.cos(a), Math.sin(a)] : phase === 1 ? [0, 0] : phase === 2 ? [1, 0.2] : [-0.5, -0.8];
  return { owner, tick, ...quantizeMove(x, y), pick: tick % 3 };
}

function run(config: RunConfig, ticks: number, every = 30, pace?: number): { engine: Engine; hashes: number[] } {
  const engine = new Engine(config);
  const hashes: number[] = [];
  for (let t = 1; t <= ticks; t++) {
    for (let o = 0; o < config.players; o++) engine.submit(stick(t, o, pace));
    engine.advance();
    if (t % every === 0) hashes.push(hashState(engine.state));
  }
  return { engine, hashes };
}

describe('Engine', () => {
  it('gives the same states for the same config and commands', () => {
    const a = run(BUSY, 600);
    const b = run(BUSY, 600);
    expect(b.hashes).toEqual(a.hashes);
    // and the run really did things
    const s = a.engine.state;
    expect(s.players[0].xp).toBeGreaterThan(0);
    expect(s.tick).toBe(600);
  });

  it('replays a recorded run to the same state', () => {
    const live = run(BUSY, 450);
    const history = (live.engine.input as LocalInputSource).history;
    const replay = new Engine(BUSY, new ReplayInputSource(history));
    for (let t = 0; t < 450; t++) replay.advance();
    expect(hashState(replay.state)).toBe(hashState(live.engine.state));
  });

  it('differs with the seed', () => {
    expect(run({ ...BUSY, seed: 99 }, 90).hashes).not.toEqual(run(BUSY, 90).hashes);
  });

  it('holds the last command for a player who sent none', () => {
    const e = new Engine({ ...DEFAULT_RUN, mobs: 0, elite: false, boss: false });
    e.submit({ owner: 0, tick: 1, ...quantizeMove(1, 0) });
    for (let t = 0; t < 10; t++) e.advance();
    expect(e.state.players[0].x).toBeGreaterThan(9 * 1300);
  });

  it('does not care in which order commands of one tick arrive', () => {
    const cfg = { ...BUSY, players: 2 };
    const a = new Engine(cfg);
    const b = new Engine(cfg);
    for (let t = 1; t <= 120; t++) {
      a.step([stick(t, 0), stick(t + 7, 1)].map((c) => ({ ...c, tick: t })));
      b.step([stick(t + 7, 1), stick(t, 0)].map((c) => ({ ...c, tick: t })));
    }
    expect(hashState(b.state)).toBe(hashState(a.state));
  });

  it('keeps the state integer-only (the hash throws on a float)', () => {
    const { engine } = run(BUSY, 120);
    engine.state.players[0].x += 0.5;
    expect(() => hashState(engine.state)).toThrow(/non-integer/);
  });

  it('matches the golden hashes for this engine version', () => {
    // Recorded 2026-12-14 for ENGINE_VERSION 68: each monk's own card (engine/monkCards.ts: One-Inch Strike,
    // Heavy Stomp, Swift Wind) joins his pool and his lean, and MONK_STATS moves health from the fat monk to the
    // kicker, so every run's picks and hits moved.
    // ENGINE_VERSION 67: run variety (systems/variety.ts) is off unless RunConfig.variety
    // asks, so every run here but VARIED kept its engine 66 hash; VARIED meets its first site (a bell) and
    // elites with the new affixes.
    // ENGINE_VERSION 66: map 5's own elite, the rock yaksha (systems/yaksha.ts), in its
    // elite waves (ELITE_PAIRS) and its own night boss, the Stone Fiend (systems/golem.ts); the map bosses' act
    // moves (systems/bossMoves.ts) come later than these runs reach, so only PEAK and HARD moved.
    // Earlier versions and what each one changed:
    // docs/changelog.md and this file's git history.
    // A change here is a rules change: bump the version.
    expect(ENGINE_VERSION).toBe(68);
    expect(run(BUSY, 900, 900).hashes[0]).toBe(GOLDEN);
    expect(run(CHAPTER, 1800, 1800).hashes[0]).toBe(GOLDEN_CHAPTER);
    expect(run(MARSH, 4800, 4800).hashes[0]).toBe(GOLDEN_MARSH);
    expect(run(SNOW, 4800, 4800).hashes[0]).toBe(GOLDEN_SNOW);
    expect(run(GHOST, 4800, 4800).hashes[0]).toBe(GOLDEN_GHOST);
    expect(run(PEAK, 4800, 4800).hashes[0]).toBe(GOLDEN_PEAK);
    expect(run(ACT2, 4800, 4800).hashes[0]).toBe(GOLDEN_ACT2);
    expect(run(ACT3, 4800, 4800).hashes[0]).toBe(GOLDEN_ACT3);
    expect(run(LATE, 4800, 4800).hashes[0]).toBe(GOLDEN_LATE);
    expect(run(HARD_PEAK, 4800, 4800).hashes[0]).toBe(GOLDEN_HARD);
    expect(GOLDEN_HARD).not.toBe(GOLDEN_PEAK);
    expect(run(FAT, 4800, 4800).hashes[0]).toBe(GOLDEN_FAT);
    expect(run(NOVICE, 4800, 4800).hashes[0]).toBe(GOLDEN_NOVICE);
    expect(MUTATED.map((c) => run(c, 4800, 4800).hashes[0])).toEqual(GOLDEN_MUTATED);
    expect(run(VARIED, 4800, 4800).hashes[0]).toBe(GOLDEN_VARIED);
    expect(run(STAGE_RUN, 4800, 4800).hashes[0]).toBe(GOLDEN_STAGE);
    expect(SET_RUNS.map((c) => run(c, 4800, 4800).hashes[0])).toEqual(GOLDEN_SETS);
    expect(run(LATE_YARDS, 4800, 4800, LATE_PACE).hashes[0]).toBe(GOLDEN_LATE_YARDS);
    // Some 80 000 ticks: a few seconds plain, far more under coverage instrumentation.
  }, 120_000);

  it('plays a chapter the same way twice', () => {
    const a = run(CHAPTER, 1200);
    expect(run(CHAPTER, 1200).hashes).toEqual(a.hashes);
    expect(a.engine.state.wave).toBeGreaterThan(1);
    expect(a.engine.state.players[0].level).toBeGreaterThan(1);
  });

  it('steps the systems in the documented order', () => {
    expect(STEP_ORDER).toEqual(['input', 'movePlayers', 'horde', 'emerge', 'elite', 'boss', 'affixes', 'shots', 'kicks', 'balls', 'flyers',
      'rings', 'beads', 'bowls', 'spells', 'threats', 'maps', 'contact', 'drops', 'build', 'variety', 'waves', 'spawns', 'arena']);
  });
});

const GOLDEN = 2649436360;
const GOLDEN_CHAPTER = 1696126;
const GOLDEN_MARSH = 3017309029;
const GOLDEN_SNOW = 2862299901;
const GOLDEN_GHOST = 1643601470;
const GOLDEN_PEAK = 1136659819;
const GOLDEN_ACT2 = 3626075401;
const GOLDEN_ACT3 = 3962838860;
const GOLDEN_LATE = 1720246155;
const GOLDEN_HARD = 2572325006;
const GOLDEN_FAT = 3037384087;
const GOLDEN_NOVICE = 2123167878;
const GOLDEN_MUTATED = [1115682187, 839075704, 3386147873];
const GOLDEN_VARIED = 2191926129;
const GOLDEN_STAGE = 3079158469;
const GOLDEN_SETS = [2734450395, 696580619, 1113699633];
const GOLDEN_LATE_YARDS = 3338419698;
