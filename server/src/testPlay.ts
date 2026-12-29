import { DEFAULT_RUN, Engine, STATS, endlessConfig, stageConfig, takeReplay, type LocalInputSource, type MonkId, type MutatorId,
  type RelicId, type RunConfig, type SutraId } from '@hk/engine';
import { Bot, type BotStyle } from '@hk/engine/bot/bot';
import { LIMITS, type Challenge, type ReplayWire, type RunEntry } from './protocol';
import { chapterCaps } from './statCaps';

// For the tests: a real run of a challenge, played by the balance bot.

export const INSTALL = 'abcdefgh1234';

/**
 * A real run of `c`: the bot plays on the challenge's seed with what a client would set up (a
 * weekly's loadout, else chapter 1 as the starting monk, the challenge's stage if it has one, and its mutator), and gives
 * up after `ticks` (or falls first). Returns the run and its replay as sent.
 */
export function playRun(c: Challenge, ticks = 2400, install = INSTALL, style?: BotStyle): { run: RunEntry; replay: ReplayWire } {
  const l = c.loadout;
  const loadout: Partial<RunConfig> = l
    ? { relic: l.relic as RelicId, monk: l.monk as MonkId, sutras: l.sutras as SutraId[], chapter: l.chapter, bonus: {} }
    : {};
  const config: RunConfig = { ...DEFAULT_RUN, seed: c.seed, waves: c.waves, revives: 0, firstRun: false,
    mutator: c.mutator as MutatorId | null, ...loadout,
    ...(c.stage !== undefined ? stageConfig(l?.chapter ?? DEFAULT_RUN.chapter, c.stage) : {}) };
  return play(config, ticks, install, style);
}

/** A real chapter-1 run as a client sends it to the chapter boards: all the waves, one revive; the bot gives up after `ticks`. */
export function playChapter(ticks = 2400, install = INSTALL, seed = 99): { run: RunEntry; replay: ReplayWire } {
  // with the run variety, as the client plays every chapter run but a first one (client runSetup.ts)
  return play({ ...DEFAULT_RUN, seed, waves: LIMITS.waves, revives: 1, firstRun: false, mutator: null, chapter: 1, variety: true }, ticks,
    install);
}

/** A real arena run as a client sends it: chapter 1's horde inside walls, endless, no revive; the bot gives up after `ticks`. */
export function playArena(ticks = 2400, install = INSTALL, seed = 77): { run: RunEntry; replay: ReplayWire } {
  const played = play({ ...DEFAULT_RUN, seed, waves: LIMITS.arenaWaves, revives: 0, firstRun: false, mutator: null, chapter: 1,
    arena: true }, ticks, install);
  return { ...played, run: { ...played.run, arena: true } };
}

/** A real run in the endless yard as a client sends it: the arena's loadout on the engine's own yard for it. */
export function playEndless(ticks = 2400, install = INSTALL, seed = 78): { run: RunEntry; replay: ReplayWire } {
  const played = play({ ...DEFAULT_RUN, seed, revives: 0, firstRun: false, mutator: null, ...endlessConfig() }, ticks, install);
  return { ...played, run: { ...played.run, endless: true } };
}

/** The most every engine stat can carry in a run of `chapter` (the caps name copper too, which is none). */
export function mostStats(chapter: number, hard: boolean): RunConfig['bonus'] {
  return Object.fromEntries(Object.entries(chapterCaps(chapter, hard)).filter(([stat]) => (STATS as readonly string[]).includes(stat)));
}

/** A stage lasts five to six minutes: ticks enough for a slow one. */
export const STAGE_TICKS = 30 * 60 * 15;

/**
 * A real stage run as a client sends it (docs/yard-design.md), its stage, yards and doors filled in from
 * the state it ended in. `strong` plays with stats a save can have (every one within statCaps.ts) and the
 * skilled bot, to clear it; which seed wins moves with the stages' numbers, so ask `wonStage` for a win.
 */
export function playStage(chapter: number, stage: number, o: { ticks?: number; seed?: number; hard?: boolean; strong?: boolean } = {}) {
  const { ticks = STAGE_TICKS, seed = 7, hard = false, strong = false } = o;
  return play({ ...DEFAULT_RUN, ...stageConfig(chapter, stage), seed, revives: strong ? 3 : 1, firstRun: false, mutator: null, hard,
    variety: true, ...(strong ? { bonus: mostStats(chapter, hard) } : {}) }, ticks, INSTALL, strong ? 'skilled' : 'casual');
}

/** A real, won run of a stage: the first of a few seeds the strong bot clears, so no number of the stages is pinned here. */
export function wonStage(chapter: number, stage: number) {
  for (let seed = 1; seed <= 8; seed++) {
    const played = playStage(chapter, stage, { seed, strong: true });
    if (played.run.won) return played;
  }
  throw new Error(`the strong bot won no run of ${chapter}-${stage}: are its numbers playable?`);
}

/** A real run of `config` as a client sends it; the bot gives up after `ticks` (or falls first). */
export function play(config: RunConfig, ticks = 2400, install = INSTALL,
  style: BotStyle = 'casual'): { run: RunEntry; replay: ReplayWire } {
  const engine = new Engine(config);
  const s = engine.state;
  const bot = new Bot(0, style, config.seed);
  while (s.outcome === 'playing' && s.tick < ticks) {
    engine.submit(bot.command(s));
    engine.advance();
  }
  const r = takeReplay(engine, (engine.input as LocalInputSource).history);
  const p = s.players[0];
  const st = s.yard?.stage;
  const run: RunEntry = {
    install,
    host: 'web',
    build: '0.0.1',
    chapter: config.chapter,
    hard: config.hard,
    won: s.outcome === 'won',
    wave: Math.max(1, s.wave),
    tenths: Math.round((s.tick * 10) / 30),
    level: p.level,
    kills: 0,
    monk: p.monk,
    relic: p.relicId,
    ...(st ? { stage: config.stage, yards: st.cleared, doors: [...st.taken] } : {}),
  };
  return { run, replay: JSON.parse(JSON.stringify(r)) as ReplayWire };
}
