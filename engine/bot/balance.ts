import { DEFAULT_RUN, type BossKind, type CardRules, type RunConfig } from '../config';
import type { MonkId, RelicId, SpellId, StatBonus, SutraId } from '../content';
import { Engine } from '../Engine';
import type { FormId } from '../forms';
import { TICK_RATE } from '../math/fixed';
import { techniqueOf } from '../systems/build';
import { isMidBoss } from '../systems/waves';
import type { InscriptionId } from '../inscriptions';
import { Bot, type BotStyle } from './bot';

// The balance report: bots play whole chapters over many seeds and the numbers that tell how
// hard it is come out per run and summed up (build/balance.mjs prints them). No revives, so a
// run ends at the first death; `diedAt` is the wave that killed the hero.

export interface RunStats {
  seed: number;
  style: BotStyle;
  outcome: 'won' | 'lost' | 'timeout';
  wave: number;
  seconds: number;
  level: number;
  /** Health at the start of every tenth wave (1, 11, 21, ...), as a percent of max. */
  hpAt: number[];
  /** Health lost in total, and the blows the bell took. */
  hurt: number;
  blocked: number;
  kills: number;
  /** Damage dealt to the horde, the elites and the boss, per second of the run. */
  dps: number;
  /** Seconds each elite, the mid-boss and the boss lived (null if it never fell). */
  elites: (number | null)[];
  bosses: (number | null)[];
  build: string;
  /** The hero's lowest health over the run, percent (a clear's stars). */
  lowest: number;
  /** The spell raised highest, the earlier one on a tie (the technique the bot favours), or null. */
  favourite: SpellId | null;
  /** On the late ground: percent of the run the hero had kept running past 2 s, and the health the late mobs and the map took. */
  running: number;
  late: Record<LateSource, number>;
  /**
   * Each boss fight (mid-bosses and the chapter's): its kind, wave, seconds (null if it never fell) and the
   * health the hero lost meanwhile.
   */
  fights: Fight[];
  /** With variety: the wayside's copper (waves of it, + won, − spent) and the waves the curses were taken on. */
  wayside: number;
  curses: number[];
}

export interface Fight {
  kind: BossKind;
  wave: number;
  seconds: number | null;
  hurt: number;
  /** The part of `hurt` that was not the horde's touch (the boss's blows, bullets, zones). */
  blows: number;
}

/** The touch of the horde, which a boss fight's `blows` leave out. */
const TOUCH = ['mob', 'crowd', 'elite'];

/** The hurt sources the late ground adds (docs/enemies.md "Late mobs", "Map mechanics"). */
export const LATE_SOURCES = ['mask', 'serpent', 'fuse', 'map'] as const;
export type LateSource = (typeof LATE_SOURCES)[number];
const isLate = (src: string): src is LateSource => (LATE_SOURCES as readonly string[]).includes(src);

/**
 * Plays one chapter with a bot; stops at the first death or after `maxMinutes`, or (with `until`)
 * once the boss of wave `until` has fallen (bot/duel.ts).
 */
export function playChapter(
  seed: number,
  style: BotStyle,
  waves = 50,
  maxMinutes = 30,
  relic: RelicId = 'ball',
  sutras: readonly SutraId[] = [],
  chapter = 1,
  bonus: StatBonus = {},
  hard = false,
  monk: MonkId = 'kicker',
  wide = false,
  technique: SpellId | null = null,
  form?: FormId,
  inscriptions: readonly InscriptionId[] = [],
  cards?: CardRules,
  until = 0,
  variety = false,
): RunStats {
  const config: RunConfig = {
    ...DEFAULT_RUN,
    seed,
    waves,
    revives: 0,
    relic,
    sutras,
    chapter,
    bonus,
    hard,
    monk,
    ...(wide ? { wide } : {}),
    ...(technique ? { technique } : {}),
    ...(form ? { form } : {}),
    ...(inscriptions.length ? { inscriptions } : {}),
    ...(cards ? { cards } : {}),
    ...(variety ? { variety } : {}),
  };
  const e = new Engine(config);
  const s = e.state;
  const bot = new Bot(0, style, seed);
  const stats: RunStats = {
    seed,
    style,
    outcome: 'timeout',
    wave: 1,
    seconds: 0,
    level: 1,
    hpAt: [100],
    hurt: 0,
    blocked: 0,
    kills: 0,
    dps: 0,
    elites: [],
    bosses: [],
    build: '',
    lowest: 100,
    favourite: null,
    wayside: 0,
    curses: [],
    running: 0,
    late: { mask: 0, serpent: 0, fuse: 0, map: 0 },
    fights: [],
  };
  let ran = 0;
  // the mid-boss twins count as one mid-boss: from the wave's start until the second falls
  let eliteFrom = -1;
  let mid = false;
  let bossFrom = -1;
  let fight: Fight | null = null;
  const limit = maxMinutes * 60 * TICK_RATE;
  let done = false;
  while (s.outcome === 'playing' && s.tick < limit && !done) {
    if (s.elites.length > 0 && eliteFrom < 0) {
      eliteFrom = s.tick;
      mid = isMidBoss(s.wave, waves);
    }
    if (s.boss && s.boss.phase !== 'down' && bossFrom < 0) {
      bossFrom = s.tick;
      fight = { kind: s.boss.kind, wave: s.wave, seconds: null, hurt: 0, blows: 0 };
      stats.fights.push(fight);
    }
    if (s.ground && s.ground.runs[0].t > RUN_TICKS) ran++;
    for (const ev of e.step([bot.command(s)])) {
      if (ev.type === 'hurt') {
        stats.hurt += ev.value;
        if (bossFrom >= 0) {
          fight!.hurt += ev.value;
          if (!TOUCH.includes(ev.src)) fight!.blows += ev.value;
        }
        if (isLate(ev.src)) stats.late[ev.src] += ev.value;
      } else if (ev.type === 'bellBreak') stats.blocked++;
      else if (ev.type === 'mobDown') stats.kills++;
      else if (ev.type === 'hit') stats.dps += ev.value;
      else if (ev.type === 'eliteDown' && s.elites.length === 0) {
        (mid ? stats.bosses : stats.elites).push(secs(s.tick - eliteFrom));
        eliteFrom = -1;
      } else if (ev.type === 'bossDown') {
        stats.bosses.push(secs(s.tick - bossFrom));
        fight!.seconds = secs(s.tick - bossFrom);
        bossFrom = -1;
        if (until > 0 && fight!.wave >= until) done = true;
      } else if (ev.type === 'wave' && ev.wave % 10 === 1) {
        const p = s.players[0];
        stats.hpAt.push(Math.trunc((p.hp * 100) / p.maxHp));
      }
    }
  }
  // an elite or boss still standing at the end counts as never felled
  if (eliteFrom >= 0) (mid ? stats.bosses : stats.elites).push(null);
  if (bossFrom >= 0) stats.bosses.push(null);
  const p = s.players[0];
  stats.outcome = s.outcome === 'playing' ? 'timeout' : s.outcome;
  stats.wave = s.wave;
  stats.seconds = secs(s.tick);
  stats.running = Math.trunc((ran * 100) / Math.max(1, s.tick));
  stats.dps = Math.trunc(stats.dps / Math.max(1, stats.seconds));
  stats.level = p.level;
  stats.lowest = p.lowest;
  stats.favourite =
    p.spells.reduce<{ id: SpellId; level: number } | null>((best, sp) => (best && best.level >= sp.level ? best : sp), null)?.id ?? null;
  stats.wayside = s.variety?.copper ?? 0;
  stats.curses = s.variety?.curses.map((c) => c.wave) ?? [];
  stats.build = [
    `${p.relicId}${p.relic}${p.awakened ? '*' : ''}`,
    ...p.spells.map((sp) => `${sp.id}${sp.level}${sp.evolved ? '*' : ''}${sp.ins ? '#' : ''}`),
    ...p.passives.map((ps) => `${ps.id}${ps.level}${ps.ins ? '#' : ''}`),
    ...(p.rerolls + p.bans + p.skips > 0 ? [`(reroll ${p.rerolls} ban ${p.bans} skip ${p.skips})`] : []),
  ].join(' ');
  return stats;
}

/** Running past this many ticks counts as running (the late mobs' own threshold). */
const RUN_TICKS = 2 * TICK_RATE;

function secs(t: number): number {
  return Math.trunc(t / TICK_RATE);
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const v = [...xs].sort((a, b) => a - b);
  return v[v.length >> 1];
}

/**
 * Runs `runs` seeds per style and returns the report as text lines. `technique` starts every run
 * with that spell (RunConfig.technique); 'fav' with the bot's favourite, the spell it raised highest
 * playing the same seed without one.
 */
export function balanceReport(
  runs: number,
  styles: readonly BotStyle[] = ['skilled', 'casual', 'still'],
  waves = 50,
  relic: RelicId = 'ball',
  sutras: readonly SutraId[] = [],
  chapter = 1,
  bonus: StatBonus = {},
  monk: MonkId = 'kicker',
  wide = false,
  technique: SpellId | 'fav' | null = null,
  form?: FormId,
  inscriptions: readonly InscriptionId[] = [],
  cards?: CardRules,
  variety = false,
): string[] {
  // a misspelt spell, or a sutra's without its sutra, would play every run bare under a header naming it
  if (technique && technique !== 'fav' && !techniqueOf({ ...DEFAULT_RUN, sutras, technique }))
    throw new Error(`no technique ${technique} here (a spell id, its sutra with it, or fav)`);
  const out: string[] = [];
  for (const style of styles) {
    const all: RunStats[] = [];
    // with 'fav', each seed's run without a technique too, for the line comparing them
    const plain: RunStats[] = [];
    const extra = Object.entries(bonus).map(([k, v]) => `${k} +${v}`).join(' ');
    const tech = technique ? `, technique ${technique}` : '';
    out.push(
      `== ${style} (chapter ${chapter}, ${monk}, ${relic}${sutras.length ? ', sutras' : ''}${extra ? `, ${extra}` : ''}${
        wide ? ', landscape' : ''
      }${tech}${form ? `, form ${form}` : ''}${inscriptions.length ? `, inscribed ${inscriptions.join(' ')}` : ''}${
        cards ? '' : ', no card actions'
      }${variety ? ', variety' : ''}) ==`,
    );
    for (let seed = 1; seed <= runs; seed++) {
      const play = (t: SpellId | null) =>
        playChapter(seed, style, waves, 30, relic, sutras, chapter, bonus, false, monk, wide, t, form, inscriptions, cards, 0, variety);
      const before = technique === 'fav' ? play(null) : null;
      if (before) plain.push(before);
      const r = play(before ? before.favourite : (technique as SpellId | null));
      all.push(r);
      const t = (xs: (number | null)[]) => xs.map((x) => (x === null ? '-' : `${x}s`)).join('/');
      out.push(
        `seed ${String(seed).padStart(2)}  ${r.outcome.padEnd(7)} wave ${String(r.wave).padStart(2)}  ` +
          `${Math.trunc(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}  lv ${String(r.level).padStart(2)}  ` +
          `hp ${r.hpAt.join('/')}  dps ${r.dps}  hurt ${r.hurt} bell ${r.blocked}  elites ${t(r.elites)}  bosses ${
            t(r.bosses)
          }  | ${r.build}`,
      );
    }
    const won = all.filter((r) => r.outcome === 'won').length;
    if (all.some((r) => r.running > 0 || LATE_SOURCES.some((k) => r.late[k] > 0))) {
      const lateSum = (k: LateSource) => all.reduce((n, r) => n + r.late[k], 0);
      out.push(
        `-- late ground: median running ${median(all.map((r) => r.running))}%, hurt by ${
          LATE_SOURCES.map((k) => `${k} ${lateSum(k)}`).join(' ')
        } (of ${all.reduce((n, r) => n + r.hurt, 0)})`,
      );
    }
    out.push(
      `-- won ${won}/${all.length}, median wave ${median(all.map((r) => r.wave))}, ` +
        `median level ${median(all.map((r) => r.level))}, median dps ${median(all.map((r) => r.dps))}, median time ${
          median(all.map((r) => r.seconds))
        }s`,
    );
    if (plain.length) {
      out.push(
        `-- without: won ${plain.filter((r) => r.outcome === 'won').length}/${plain.length}, median wave ${
          median(plain.map((r) => r.wave))
        }, median time ${median(plain.map((r) => r.seconds))}s`,
      );
    }
  }
  return out;
}
