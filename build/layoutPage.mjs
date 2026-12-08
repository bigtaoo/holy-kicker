// The page side of the layout sweep (build/layoutSweep.mjs): auditing what a page shows and
// driving a run to the screens the sweep stops at, through the dev hooks __shell and __app.
import { keyOf } from './layoutBaseline.mjs';

/** How long a screen gets to settle (slides, fades, counters) before it is judged. */
export const SETTLE_MS = 900;

/** Judges what the shell's UI layer shows now (the run's world is left out: it moves). */
export function audit(page) {
  return page.evaluate(async () => {
    const { auditLayout, AUDIT_DEFAULTS } = await import('/src/dev/layoutAudit.ts');
    const app = globalThis.__app;
    const shell = globalThis.__shell;
    const uiScale = shell.screen?.view?.scale?.x ?? 1;
    const cssPerPx = app.canvas.getBoundingClientRect().width / app.screen.width;
    return auditLayout(shell.screens.ui, app.screen.width, app.screen.height, { ...AUDIT_DEFAULTS, uiScale, cssPerPx });
  });
}

/** What a result says, without what moves on its own: label count, masked keys, rects to 4 px. */
const signature = (r) =>
  JSON.stringify([r.labels, r.findings.map((f) => [keyOf('', '', f), ...['x', 'y', 'w', 'h'].map((k) => Math.round(f.rectA[k] / 4))])]);

/**
 * Audits until two looks in a row agree: a results screen reveals its lines one by one and a
 * number pops in at a larger scale, so a single look can catch it half drawn.
 */
export async function steady(page, maxMs = 12_000) {
  let last = await audit(page);
  for (const end = Date.now() + maxMs; Date.now() < end;) {
    await settle(page, 600);
    const next = await audit(page);
    if (signature(next) === signature(last)) return next;
    last = next;
  }
  return last;
}

export const until = (page, fn, arg, timeout = 30_000) => page.waitForFunction(fn, arg, { polling: 100, timeout });
export const settle = (page, ms = SETTLE_MS) => page.waitForTimeout(ms);

/** Opens a run with the dev switches and waits until its HUD is up. */
export async function openRun(page, url, query) {
  await page.goto(`${url}?${query}`);
  await until(page, () => globalThis.__shell?.place() === 'run' && __shell.run?.engine.state.tick > 30, undefined, 60_000);
  // the bot moves and fights, but every level-up waits for the sweep (`pick` below)
  await page.evaluate(() => {
    __shell.run.autoplay.pick = () => undefined;
  });
}

/** Takes card 0 of every offer up, level-ups queued behind it too, until none is. */
export async function pickAny(page) {
  await until(page, () => {
    if (__shell.run.engine.state.players[0].offer.length === 0) return true;
    __shell.run.pick(0);
    return false;
  });
}

/**
 * Opens the pause panel. A pick lands on the next tick and the HUD drops its cards a frame after
 * that; pauseForHost does nothing while they still show, so it is asked again until it opens.
 */
export async function pauseRun(page) {
  await until(page, () => {
    const hud = __shell.runs.hud;
    if (__shell.run.engine.state.players[0].offer.length > 0) __shell.run.pick(0);
    else hud.pauseForHost();
    return hud.pauseShown;
  });
}

/** Downs the hero once no level-up is open (a pick lands on the next tick, and the bot keeps fighting). */
export async function downHero(page) {
  await until(page, () => {
    const s = __shell.run.engine.state;
    if (s.players[0].offer.length > 0) {
      __shell.run.pick(0);
      return false;
    }
    s.players[0].hp = 0;
    s.outcome = 'lost';
    return true;
  });
}

/** What the run was doing when a stop timed out, for its FAILED line. */
export const runState = (page) =>
  page.evaluate(() => {
    const sh = globalThis.__shell;
    const s = sh?.run?.engine?.state;
    const hud = sh?.runs?.hud;
    return JSON.stringify({
      place: sh?.place(),
      outcome: s?.outcome,
      wave: s?.wave,
      hp: s?.players[0].hp,
      offer: s?.players[0].offer.length,
      paused: sh?.run?.paused,
      pauseShown: hud?.pauseShown,
      downShown: sh?.runs?.watch?.downShown,
    });
  }).catch((e) => `state unreadable: ${e.message.split('\n')[0]}`);
