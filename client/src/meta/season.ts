import { BALANCE } from './balance';

// The season calendar of the merit path (merit.ts) and everything that turns with it (gold dyes,
// season trials): a season lasts `days` UTC days from a fixed epoch, so every device and time zone
// agrees when it turns. A leaf: it reads the balance table and nothing else.

const M = BALANCE.merit;
const DAY = 24 * 3600 * 1000;
const EPOCH_DAY = Date.UTC(Math.floor(M.epoch / 10000), Math.floor(M.epoch / 100) % 100 - 1, M.epoch % 100) / DAY;

function utcDay(now: number): number {
  return Math.floor(now / DAY);
}

/** The season `now` falls in, 0 before the epoch. */
export function seasonOf(now: number): number {
  return Math.max(0, Math.floor((utcDay(now) - EPOCH_DAY) / M.days));
}

/** The ms from `now` to the next season. */
export function untilNextSeason(now: number): number {
  return (EPOCH_DAY + (seasonOf(now) + 1) * M.days) * DAY - now;
}
