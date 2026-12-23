import { DEFAULT_RUN, VIEW, VIEW_WIDE, type RunConfig } from '../config';
import { Engine } from '../Engine';
import { TICK_RATE, toFp } from '../math/fixed';
import type { SimState } from '../state';
import { within } from '../walls';
import { yardHalf, type YardMode } from '../yard';
import { Bot, type BotStyle } from './bot';

// One bot run of the yard prototype (yard.ts), or of today's first run on the open field, and the
// numbers that tell whether the yard still mows (build/yard.mjs prints them side by side).

export type YardField = 'open' | YardMode;

export interface YardRunStats {
  won: boolean;
  /** It neither won nor lost within MAX_MINUTES. */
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
}

export const WALL_ZONE = toFp(200);
const NEAR = toFp(300);
const MAX_MINUTES = 12;
/** Mobs are counted this often. */
const SAMPLE = TICK_RATE / 2;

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

/** The mobs on screen and near the hero. In a yard the camera stops at the walls, like the client's. */
function count(s: SimState, wide: boolean): [number, number] {
  const p = s.players[0];
  const v = wide ? VIEW_WIDE : VIEW;
  const half = yardHalf(wide);
  const cx = s.yard ? within(p.x, Math.max(0, half.w - v.halfW)) : p.x;
  const cy = s.yard ? within(p.y, Math.max(0, half.h - v.halfH)) : p.y;
  let screen = 0;
  let near = 0;
  for (const m of s.mobs) {
    if (m.hp <= 0) continue;
    if (Math.abs(m.x - cx) <= v.halfW && Math.abs(m.y - cy) <= v.halfH) screen++;
    if (Math.abs(m.x - p.x) <= NEAR && Math.abs(m.y - p.y) <= NEAR) near++;
  }
  return [screen, near];
}

export function playYard(field: YardField, style: BotStyle, seed: number, wide: boolean): YardRunStats {
  const config: RunConfig = { ...DEFAULT_RUN, seed, waves: 20, chapter: 1, revives: 0, firstRun: true, ...(wide ? { wide } : {}),
    ...(field === 'open' ? {} : { yard: field }) };
  const e = new Engine(config);
  const s = e.state;
  const bot = new Bot(0, style, seed);
  const r: YardRunStats = { won: false, timeout: false, wave: 1, level: 1, seconds: 0, kills: 0, hurt: 0, screen: 0, near: 0, moving: 0,
    wallTime: 0, wallHurt: 0, yards: [], late: 0 };
  let samples = 0;
  let opened = 0;
  while (s.outcome === 'playing' && s.tick < MAX_MINUTES * 60 * TICK_RATE) {
    const command = bot.command(s);
    const wall = atWall(s, wide);
    if (command.moveMag > 0) r.moving++;
    if (wall) r.wallTime++;
    if (s.tick % SAMPLE === 0) {
      const [screen, near] = count(s, wide);
      r.screen += screen;
      r.near += near;
      samples++;
    }
    const before = { kills: s.waveKills, quota: s.yard?.quota ?? 0 };
    const events = e.step([command]);
    const doors = events.some((v) => v.type === 'yardOpen');
    if (doors) {
      r.yards.push((s.tick - opened) / TICK_RATE);
      opened = s.tick;
    }
    // a step's own last kills hardly count against a quota of a hundred and more
    if (before.quota > 0 && before.kills < before.quota - 5 && (doors || (s.yard!.pause === 0 && events.some((v) => v.type === 'wave'))))
      r.late++;
    for (const v of events) {
      if (v.type === 'mobDown' && !doors) r.kills++;
      else if (v.type === 'hurt') {
        r.hurt += v.value;
        if (wall) r.wallHurt += v.value;
      }
    }
  }
  if (field === 'five') r.yards.push((s.tick - opened) / TICK_RATE);
  const ticks = Math.max(1, s.tick);
  r.won = s.outcome === 'won';
  r.timeout = s.outcome === 'playing';
  r.wave = s.wave;
  r.level = s.players[0].level;
  r.seconds = s.tick / TICK_RATE;
  r.screen /= Math.max(1, samples);
  r.near /= Math.max(1, samples);
  r.moving = (r.moving * 100) / ticks;
  r.wallTime = (r.wallTime * 100) / ticks;
  r.late = (r.late * 100) / Math.max(1, s.wave - 1);
  return r;
}
