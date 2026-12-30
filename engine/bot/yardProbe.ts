import { ARENA } from '../arena';
import { DEFAULT_RUN, type RunConfig } from '../config';
import type { SutraId } from '../content';
import type { SignId } from '../doors';
import { endlessConfig } from '../endless';
import { Engine } from '../Engine';
import type { HurtSource } from '../events';
import { TICK_RATE, toFp } from '../math/fixed';
import { PLANS } from '../plans';
import { stageConfig } from '../stage';
import type { Mob, SimState } from '../state';
import { YARD, yardGates, yardHalf, type YardMode } from '../yard';
import { Bot, type BotStyle } from './bot';
import { onScreen } from './yardSense';

// One bot run of a stage (stage.ts), of the empty yards (yard.ts) or of the open field, and
// the numbers the yards are judged by (build/yard.mjs and build/yardLines.mjs print them side by side).

/**
 * 'stage': four yards with doors and a hall; 'five' and 'single': the empty yards; 'open':
 * today's field; 'dense': that field with DENSE percent of the horde, which only the tool's own bundle
 * of the engine knows how to play (build/yardPool.mjs). Without end, each on chapter 1's horde with the gear of the
 * setup: 'endless' the endless yard (endless.ts), 'arena' the old one (arena.ts), 'plain' the open field.
 */
export type YardField = 'open' | 'dense' | 'stage' | 'arena' | 'plain' | YardMode;

/** What the hero of a probe run brings. Left out: the prototype's run, a new player's first in chapter 1. */
export interface ProbeSetup {
  chapter: number;
  /** The chapter's stage, 1 to 5 (field 'stage'). */
  stage?: number;
  /** A new player's first run. */
  first?: boolean;
  /** The chapter's hard mode. */
  hard?: boolean;
  /** The season trial's mutator (RunConfig.mutator). */
  mutator?: RunConfig['mutator'];
  /** The stats of his gear and training, and the sutras he has earned (build/yardGear.json). */
  bonus?: RunConfig['bonus'];
  sutras?: SutraId[];
  relic?: RunConfig['relic'];
  monk?: RunConfig['monk'];
  /** The plan every yard stands on (RunConfig.plan), 'none' for open yards. */
  plan?: string;
  /** The stage's row of STAGE_ROWS with other numbers, in the tool's own bundle alone (build/yardPool.mjs). */
  row?: { hurt?: number; hpShare?: number; hallHp?: number };
  /** The sign the bot walks to wherever a door shows it (Bot.want). */
  sign?: SignId;
}

/** What one yard's fight came to, its doors' time left out. Sums, so runs can be pooled: `screen` and `near` over `samples`. */
interface RoomStats {
  seconds: number;
  kills: number;
  screen: number;
  near: number;
  samples: number;
  /** The levels the hero gained in it, its doors' gifts included. */
  levels: number;
}

export interface YardRunStats {
  won: boolean;
  /** It neither won nor lost within MAX_MINUTES (ENDLESS_MINUTES without end, PLAIN_MINUTES on the open field). */
  timeout: boolean;
  wave: number;
  level: number;
  seconds: number;
  /** Mobs the hero felled; those the opening doors blow up are left out. */
  kills: number;
  hurt: number;
  /** Mobs on the player's screen and within NEAR of the hero, on average. */
  screen: number;
  near: number;
  /** Percent of the run he was walking. */
  moving: number;
  /** Percent of the run, and of the hurt, within WALL_ZONE of a wall. */
  wallTime: number;
  wallHurt: number;
  /** The seconds each yard took ('five'), and of the waves the share that ended on their time, not their kills. */
  yards: number[];
  late: number;
  /** The yard he was in as the run ended, 0 on the open field. */
  yard: number;
  /** Each yard's fight; the whole run as one on the open field. */
  rooms: RoomStats[];
  /** The most mobs alive at once. */
  most: number;
  /** The mobs that came, and those of them that LATE_MOB seconds had not brought near the hero, nor felled. */
  mobs: number;
  slow: number;
  /** Seconds from a stage's doors opening until he walked through one, and the signs he took. */
  doors: number[];
  signs: string[];
  /** Whether he was alive ALIVE_AT seconds in. */
  alive: boolean;
  /** Percent of the run he was in one of the gates the horde was coming through. */
  gateTime: number;
  /** The hurt by its source. */
  hurtBy: Partial<Record<HurtSource, number>>;
  /** His lowest health over the run, in percent (a clear's stars). */
  lowest: number;
  /** His kills by each of the MARKS he lived to: runs that last differently compare by them. */
  marks: number[];
  /** The elites and the bosses he felled. */
  elites: number;
  bosses: number;
  /** Waves of copper a stage's doors paid him, less what the Merchant took. */
  wayside: number;
}

export const WALL_ZONE = toFp(200);
const NEAR = toFp(300);
const MAX_MINUTES = 12;
const ENDLESS_MINUTES = 60;
/** The open field only shows the pace of its kills: no run without end is played there. */
const PLAIN_MINUTES = 20;
/** The minutes a run's kills are read at. */
export const MARKS = [5, 10, 20];
/** The seconds within which a mob should have come near the hero (docs/yard-design.md P6). */
const LATE_MOB = 6;
/** Mobs are counted this often. */
const SAMPLE = TICK_RATE / 2;
/** The seconds a new player's first run must last even for a hero who stands still (docs/yard-design.md "The first run"). */
const ALIVE_AT = 150;
/** The horde of the 'dense' field, in percent of the open one's: as thick as a yard's. */
const DENSE = YARD.hordePercent;
/** A hero this far along the wall from a gate's middle, and off the wall, stands in it: where the `gate` bot does and a little round it. */
const GATE_W = 2 * YARD.gateHalf;
const GATE_H = YARD.inset + YARD.gateDepth + toFp(40);

/** Percent of the yard within WALL_ZONE of a wall. */
export function wallShare(wide: boolean): number {
  const { w, h } = yardHalf(wide);
  return 100 - Math.round(((w - WALL_ZONE) * (h - WALL_ZONE) * 100) / (w * h));
}

function atWall(s: SimState, wide: boolean): boolean {
  const { w, h } = yardHalf(wide);
  const p = s.players[0];
  return !!s.yard && (Math.abs(p.x) > w - WALL_ZONE || Math.abs(p.y) > h - WALL_ZONE);
}

/** Whether the hero stands in one of the lit gates: the ones of the side the horde is coming from. */
function inLitGate(s: SimState, wide: boolean): boolean {
  const y = s.yard;
  if (!y || y.pause > 0) return false;
  const p = s.players[0];
  return yardGates(wide).some((g) => {
    if (g.side !== y.side) return false;
    const [dx, dy] = [Math.abs(p.x - g.x), Math.abs(p.y - g.y)];
    return g.side % 2 === 0 ? dx <= GATE_W && dy <= GATE_H : dy <= GATE_W && dx <= GATE_H;
  });
}

/** The mobs on screen and near the hero. */
function count(s: SimState): [number, number] {
  const p = s.players[0];
  const shown = onScreen(s, p);
  let screen = 0;
  let near = 0;
  for (const m of s.mobs) {
    if (m.hp <= 0) continue;
    if (shown(m)) screen++;
    if (Math.abs(m.x - p.x) <= NEAR && Math.abs(m.y - p.y) <= NEAR) near++;
  }
  return [screen, near];
}

/** The plans a stage's yards may stand on, and the first chapter of each. */
export const planList = (): { id: string; from: number }[] => PLANS.map(({ id, from }) => ({ id, from }));

/** Follows every mob from its coming until it is near the hero, down, or late; `look` is called at each sample. */
function follow(r: YardRunStats): (s: SimState) => void {
  const came = new WeakMap<Mob, number>();
  return (s) => {
    const p = s.players[0];
    for (const m of s.mobs) {
      if (m.hp <= 0) continue;
      const at = came.get(m);
      if (at === undefined) {
        came.set(m, s.tick);
        r.mobs++;
      } else if (at >= 0) {
        const near = Math.abs(m.x - p.x) <= NEAR && Math.abs(m.y - p.y) <= NEAR;
        const late = !near && s.tick - at > LATE_MOB * TICK_RATE;
        if (late) r.slow++;
        if (near || late) came.set(m, -1);
      }
    }
  };
}

/** What a field sets in its run's config. */
function fieldConfig(field: YardField, setup: ProbeSetup): Partial<RunConfig> & { probeHorde?: number; probeRow?: ProbeSetup['row'] } {
  if (field === 'stage') {
    return { ...stageConfig(setup.chapter, setup.stage ?? 1), ...(setup.plan ? { plan: setup.plan } : {}),
      ...(setup.row ? { probeRow: setup.row } : {}) };
  }
  if (field === 'dense') return { probeHorde: DENSE };
  if (field === 'endless') return { ...endlessConfig(), firstRun: false };
  if (field === 'arena' || field === 'plain')
    return { waves: ARENA.waves, chapter: ARENA.chapter, firstRun: false, ...(field === 'arena' ? { arena: true } : {}) };
  return field === 'open' ? {} : { yard: field };
}

export function playYard(field: YardField, style: BotStyle, seed: number, wide: boolean, setup?: ProbeSetup): YardRunStats {
  const { chapter, first, hard, mutator, bonus, sutras, relic, monk } = setup ?? { chapter: 1, first: true };
  const config: RunConfig = { ...DEFAULT_RUN, seed, waves: 20, chapter, revives: 0, firstRun: first === true, ...(wide ? { wide } : {}),
    ...(hard ? { hard } : {}), ...(mutator ? { mutator } : {}), ...(bonus ? { bonus } : {}), ...(sutras ? { sutras } : {}),
    ...(relic ? { relic } : {}), ...(monk ? { monk } : {}), ...fieldConfig(field, { ...setup, chapter }) };
  const e = new Engine(config);
  const s = e.state;
  const bot = new Bot(0, style, seed);
  bot.want = setup?.sign;
  const r: YardRunStats = { won: false, timeout: false, wave: 1, level: 1, seconds: 0, kills: 0, hurt: 0, screen: 0, near: 0, moving: 0,
    wallTime: 0, wallHurt: 0, yards: [], late: 0, yard: 0, rooms: [], most: 0, mobs: 0, slow: 0, doors: [], signs: [], alive: false,
    gateTime: 0, hurtBy: {}, lowest: 100, marks: [], elites: 0, bosses: 0, wayside: 0 };
  let samples = 0;
  const track = follow(r);
  let opened = 0;
  let doorsAt = 0;
  const minutes = field === 'plain' ? PLAIN_MINUTES : config.waves === ARENA.waves ? ENDLESS_MINUTES : MAX_MINUTES;
  while (s.outcome === 'playing' && s.tick < minutes * 60 * TICK_RATE) {
    const command = bot.command(s);
    const wall = atWall(s, wide);
    if (command.moveMag > 0) r.moving++;
    if (wall) r.wallTime++;
    if (inLitGate(s, wide)) r.gateTime++;
    // the doors' time belongs to no fight
    const fights = !s.yard || (s.yard.pause === 0 && !s.yard.stage?.entering);
    const room = (r.rooms[(s.yard?.n ?? 1) - 1] ??= { seconds: 0, kills: 0, screen: 0, near: 0, samples: 0, levels: 0 });
    if (fights) room.seconds += 1 / TICK_RATE;
    if (s.tick % SAMPLE === 0) {
      if (fights) track(s);
      const [screen, near] = count(s);
      r.screen += screen;
      r.near += near;
      samples++;
      r.most = Math.max(r.most, s.mobs.reduce((n, m) => n + (m.hp > 0 ? 1 : 0), 0));
      if (fights) {
        room.screen += screen;
        room.near += near;
        room.samples++;
      }
    }
    const before = { kills: s.waveKills, quota: s.yard?.quota ?? 0, level: s.players[0].level };
    const events = e.step([command]);
    room.levels += s.players[0].level - before.level;
    const doors = events.some((v) => v.type === 'yardOpen');
    if (doors) {
      r.yards.push((s.tick - opened) / TICK_RATE);
      opened = s.tick;
    }
    // a step's own last kills hardly count against a quota of a hundred and more
    if (before.quota > 0 && before.kills < before.quota - 5 && (doors || (s.yard!.pause === 0 && events.some((v) => v.type === 'wave'))))
      r.late++;
    for (const v of events) {
      if (v.type === 'mobDown' && !doors) {
        r.kills++;
        room.kills++;
      } else if (v.type === 'eliteDown') r.elites++;
      else if (v.type === 'bossDown') r.bosses++;
      else if (v.type === 'doorsOpen') doorsAt = s.tick;
      else if (v.type === 'doorTaken') {
        r.doors.push((s.tick - doorsAt) / TICK_RATE);
        r.signs.push(v.sign);
      } else if (v.type === 'hurt') {
        r.hurt += v.value;
        r.hurtBy[v.src] = (r.hurtBy[v.src] ?? 0) + v.value;
        if (wall) r.wallHurt += v.value;
      }
    }
    if (s.tick === MARKS[r.marks.length] * 60 * TICK_RATE) r.marks.push(r.kills);
  }
  if (field === 'five' || field === 'stage') r.yards.push((s.tick - opened) / TICK_RATE);
  const ticks = Math.max(1, s.tick);
  r.won = s.outcome === 'won';
  r.timeout = s.outcome === 'playing';
  r.alive = s.tick >= ALIVE_AT * TICK_RATE;
  r.yard = s.yard?.n ?? 0;
  r.wave = s.wave;
  r.level = s.players[0].level;
  r.seconds = s.tick / TICK_RATE;
  r.lowest = s.players[0].lowest;
  r.wayside = s.variety?.copper ?? 0;
  r.screen /= Math.max(1, samples);
  r.near /= Math.max(1, samples);
  r.moving = (r.moving * 100) / ticks;
  r.wallTime = (r.wallTime * 100) / ticks;
  r.gateTime = (r.gateTime * 100) / ticks;
  r.late = (r.late * 100) / Math.max(1, s.wave - 1);
  return r;
}
