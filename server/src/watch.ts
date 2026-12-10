import type { AnomalyStats } from './perf';

// What the server watches in itself for the alert job (build/watch.mjs, .github/workflows/watch.yml):
// every answer's status by minute over the last hour, the messages of the requests that threw, and
// the judgement GET /v1/admin/watch hands the job: the hour's share of 5xx answers, and device
// errors that today brings in far more often than the week before. Kept in memory: a restart
// starts the hour again, which the deploy that restarted it makes the moment to look anyway.

/** Minutes of answers kept. */
export const WATCH_MINUTES = 60;
/** Distinct messages of thrown requests kept (the oldest seen goes first). */
export const WATCH_MESSAGES = 30;
/** A thrown request's message is cut to this many characters. */
export const MESSAGE_CHARS = 200;
/** The hour's 5xx share at which the job alerts, once it has seen FIVE_XX_FLOOR answers. */
export const FIVE_XX_SHARE = 0.05;
export const FIVE_XX_FLOOR = 20;
/** A device error is new once today has this many of it and the week before at most a quarter as many a day. */
export const NEW_ERROR_FLOOR = 5;
export const NEW_ERROR_RISE = 4;

export interface WatchMinute {
  /** The minute's start (epoch ms). */
  at: number;
  n: number;
  fiveXx: number;
}

export interface WatchMessage {
  msg: string;
  n: number;
  last: number;
}

export interface Alert {
  /** A stable key, so the job can tell a new alert from one it already raised. */
  key: string;
  text: string;
}

export interface WatchReport {
  /** When this process started watching, and now (epoch ms). */
  since: number;
  at: number;
  /** The last hour's answers, by minute, oldest first. */
  minutes: WatchMinute[];
  /** Requests that threw, most frequent first. */
  messages: WatchMessage[];
  alerts: Alert[];
}

/** A request's answers and failures, counted as they happen. */
export class Watch {
  readonly since: number;
  private readonly minutes = new Map<number, WatchMinute>();
  private readonly messages = new Map<string, WatchMessage>();

  constructor(private readonly now: () => number) {
    this.since = now();
  }

  /** A request was answered with this status. */
  answered(status: number): void {
    const at = Math.floor(this.now() / 60_000) * 60_000;
    let m = this.minutes.get(at);
    if (!m) {
      m = { at, n: 0, fiveXx: 0 };
      this.minutes.set(at, m);
      for (const k of this.minutes.keys()) if (k <= at - WATCH_MINUTES * 60_000) this.minutes.delete(k);
    }
    m.n++;
    if (status >= 500) m.fiveXx++;
  }

  /** A request threw (its answer, a 500, is counted by answered()). */
  failed(err: unknown): void {
    const msg = (err instanceof Error ? `${err.name}: ${err.message}` : String(err)).slice(0, MESSAGE_CHARS);
    const seen = this.messages.get(msg);
    if (seen) {
      seen.n++;
      seen.last = this.now();
      return;
    }
    if (this.messages.size >= WATCH_MESSAGES) {
      const oldest = [...this.messages.values()].reduce((a, b) => (b.last < a.last ? b : a));
      this.messages.delete(oldest.msg);
    }
    this.messages.set(msg, { msg, n: 1, last: this.now() });
  }

  /** The last hour's minutes and the thrown messages, judged against `today` and `week` (device errors). */
  report(today?: AnomalyStats, week?: AnomalyStats): WatchReport {
    const at = this.now();
    const from = at - WATCH_MINUTES * 60_000;
    const minutes = [...this.minutes.values()].filter((m) => m.at > from).sort((a, b) => a.at - b.at);
    const messages = [...this.messages.values()].sort((a, b) => b.n - a.n || b.last - a.last);
    return { since: this.since, at, minutes, messages, alerts: [...fiveXxAlerts(minutes), ...newErrors(today, week)] };
  }
}

/** The hour's 5xx share over FIVE_XX_SHARE, once there are FIVE_XX_FLOOR answers to judge. */
export function fiveXxAlerts(minutes: readonly WatchMinute[]): Alert[] {
  const n = minutes.reduce((s, m) => s + m.n, 0);
  const bad = minutes.reduce((s, m) => s + m.fiveXx, 0);
  if (n < FIVE_XX_FLOOR || bad / n < FIVE_XX_SHARE) return [];
  return [{ key: '5xx', text: `${bad} of ${n} answers in the last hour were 5xx (${Math.round((bad / n) * 100)}%)` }];
}

/**
 * Device errors today brings in NEW_ERROR_FLOOR times or more, at least NEW_ERROR_RISE times as
 * often as their daily average over `week` (the seven days before today): a build's new crash.
 */
export function newErrors(today?: AnomalyStats, week?: AnomalyStats): Alert[] {
  if (!today || !week) return [];
  const before = new Map(week.errors.map((e) => [`${e.msg}\n${e.src}`, e.n]));
  return today.errors
    .filter((e) => e.n >= NEW_ERROR_FLOOR && e.n >= (NEW_ERROR_RISE * (before.get(`${e.msg}\n${e.src}`) ?? 0)) / 7)
    .map((e) => ({
      key: `error:${e.msg.slice(0, 80)}@${e.src}`,
      text: `${e.n}× today, ${before.get(`${e.msg}\n${e.src}`) ?? 0}× in the week before: ${e.msg}${e.src ? ` (${e.src})` : ''}`,
    }));
}

/** What watchReport() reads device errors from (the store). */
export interface ErrorSource {
  stats(days: number, now: number, host: null, to?: string): Promise<{ anomalies: AnomalyStats }>;
}

/** The report, with today's device errors judged against the seven days before; an unread store is an alert of its own. */
export async function watchReport(watch: Watch, store: ErrorSource, now: number): Promise<WatchReport> {
  const yesterday = new Date(Math.floor(now / 86_400_000) * 86_400_000 - 86_400_000).toISOString().slice(0, 10);
  try {
    const [today, week] = await Promise.all([store.stats(1, now, null), store.stats(7, now, null, yesterday)]);
    return watch.report(today.anomalies, week.anomalies);
  } catch (err) {
    const r = watch.report();
    return { ...r, alerts: [...r.alerts, { key: 'stats', text: `device errors could not be read: ${(err as Error).message}` }] };
  }
}
