import { describe, expect, it } from 'vitest';
import { DEFAULT_RUN, type RunConfig } from './config';
import { Engine, ENGINE_VERSION, STEP_ORDER } from './Engine';
import { hashState } from './hash';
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

/** A scripted stick: circles, stops and dashes, the same for every run; takes any level-up card. */
function stick(tick: number, owner = 0): PlayerCommand {
  const phase = Math.floor(tick / 45) % 4;
  const a = tick * 0.05;
  const [x, y] = phase === 0 ? [Math.cos(a), Math.sin(a)] : phase === 1 ? [0, 0] : phase === 2 ? [1, 0.2] : [-0.5, -0.8];
  return { owner, tick, ...quantizeMove(x, y), pick: tick % 3 };
}

function run(config: RunConfig, ticks: number, every = 30): { engine: Engine; hashes: number[] } {
  const engine = new Engine(config);
  const hashes: number[] = [];
  for (let t = 1; t <= ticks; t++) {
    for (let o = 0; o < config.players; o++) engine.submit(stick(t, o));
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
    // Recorded 2026-12-09 for ENGINE_VERSION 62 (62: the Holy Kick for every run, every player's charge, chain, stride and flyers hashed, and each monk's own kick, kick.ts MONK_KICK: the kicker's crit kills fill twice, the fat monk's near kills fill twice and he bumps a ring, the novice fills by running and flies himself, in place of Belly Bounce and Light Feet; every run hashes the new fields; and LADDER's mob health from chapter 2 x1.07 rising to x1.30 from chapter 5, which every run past chapter 1 meets; 61: the night bosses, night.ts: the bell, the softshell, the snow ogre and the shadow puppeteer on the mid-boss waves of chapters 6 to 20, and the puppets and their bullets, which no golden run meets; 60: the late ground from act 2, maps.ts: each map's mechanic, hazards and props, and the mask dancers, trail serpents and fuse ghosts that come for a hero who keeps running from act 3, which the act 2, act 3 and late runs meet, and the map's row in the build tally, which every run hashes (with that row dropped, every other run keeps its engine 59 hash); 59: every player's build tally, damage and kills per source, and the level-up hand's reroll, ban and skip counts and banned cards, which every run hashes, and RunConfig.cards, which no golden run plays; 58: RunConfig.technique, a spell the hero starts the run with, RunConfig.form, the relics' forms, and RunConfig.inscriptions, which no golden run plays; 57: the ghost market's Wuchang pairs, paper umbrellas and ghost peddler and the Demon Peak's drum demons, eye pillars and soul hooks, which the ghost and peak runs meet; 56: aimed attacks, the alms bowl's swallow and the kick pass a shut clam over, a snowball bursts only on a hero it can hit, a mosquito ring the cap cuts short closes all round, which the marsh, snow, act 2 and mutated runs meet; 55: the marsh's clams, leeches and mosquito rings and the snow pass's snowballs, frost children and ice tombs, and the marsh's and the snow pass's fallen mobs coming back as the wave's newcomers, which the marsh, snow, act 2 and 3, monk and mutated runs meet; 54: chapter 1's temple mobs, ghost jars, rat tides, hungry ghosts, night crows and tomb beasts, and the temple map's fallen mobs coming back as the wave's newcomers, which the chapter run meets, and every mob's vx, vy and ate, which every run hashes; 53: a first run's opening packs, its talismans as the first hand-picked card, of two, with a blast, which no golden run plays, and the player's `hand` flag for it, which every run hashes; 52: every wave's end sweeps the gems left on the field to the nearest standing hero, which every chapter run meets; 51: a charging elite has super armor, no knockback or stun from its aim to its dash's end, which the sandbox, snow, peak, hard and monk runs meet; 50: a first run deals FIRST_RUN_DEALS, steering to the healing incense, which no golden run plays; 49: run_end's movement counters on the player and fairer evolution pairs (fish to Alms Rice, beads to Calm Mind, halo to Focus), Wrath crit 7, Karma xp 12 / magnet 20; 48: cymbals thrown one after another at the nearest foes and ricochet, the halo's beams shoot needles, a lotus bloom scatters petals that can set off the next seed; 47: the acts' rules, acts.ts: the next map's newcomers and paired elites from act 2, elite and boss affixes from act 3, the boss rush from act 4; every foe holds its affixes and shield; 46: twenty chapters on the five maps in turn, health and hurt by LADDER, hard mode HARD percent more, the hero's lowest health kept for the stars; 45: the talisman, cluster bomb and Blade Circle spells join the pool and the opening deal, with their evolutions; 44: half a second untouchable after a pick, HERO.pickGuard, which the golden runs do; 42: from chapter 3 waves wait for kills and outrun mobs come back ahead, PACE.gate*, PACE.lag*; 43: chapter 4 hurts 150 %, which no golden run reaches).
    // A change here is a rules change: bump the version.
    expect(ENGINE_VERSION).toBe(62);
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
    // Some 70 000 ticks: a few seconds plain, far more under coverage instrumentation.
  }, 120_000);

  it('plays a chapter the same way twice', () => {
    const a = run(CHAPTER, 1200);
    expect(run(CHAPTER, 1200).hashes).toEqual(a.hashes);
    expect(a.engine.state.wave).toBeGreaterThan(1);
    expect(a.engine.state.players[0].level).toBeGreaterThan(1);
  });

  it('steps the systems in the documented order', () => {
    expect(STEP_ORDER).toEqual(['input', 'movePlayers', 'horde', 'emerge', 'elite', 'boss', 'affixes', 'shots', 'kicks', 'balls', 'flyers',
      'rings', 'beads', 'bowls', 'spells', 'threats', 'maps', 'contact', 'drops', 'build', 'waves', 'spawns', 'arena']);
  });
});

const GOLDEN = 980397724;
const GOLDEN_CHAPTER = 4282005762;
const GOLDEN_MARSH = 2129373271;
const GOLDEN_SNOW = 2980876675;
const GOLDEN_GHOST = 1882087198;
const GOLDEN_PEAK = 1263399057;
const GOLDEN_ACT2 = 2894369444;
const GOLDEN_ACT3 = 232881619;
const GOLDEN_LATE = 1311426336;
const GOLDEN_HARD = 953909198;
const GOLDEN_FAT = 1207032971;
const GOLDEN_NOVICE = 1695808885;
const GOLDEN_MUTATED = [1008541240, 886966488, 1667172899];
