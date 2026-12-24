import { constants, setPriority } from 'node:os';
import { judgeLines } from './yardLines.mjs';
import { openProbe, playJobs } from './yardPool.mjs';
import { clock, print, printFights, printRuns, setupOf, summary, usualGear } from './yardStats.mjs';

// The yards' measurement (engine/yard.ts, engine/stage.ts, engine/bot/yardProbe.ts). Two ways to call it:
//
// npm run yard -- lines[=P1,P2,...] [seeds=N] [from=N] [ch=3,8] [stage=N] [gear=...] [portrait|landscape] [rows]
//   The pass lines of the stages (docs/yard-design.md "Proof"; build/yardLines.mjs): P1 P2 P3 P4 P7 P8 length
//   mow stand. 12 seeds to try a number, 24 (the default here) to settle it; `rows` prints what they rest on.
//
// npm run yard [-- SEEDS] [open|five|single|stage|dense ...] [style ...] [ch=N] [stage=N] [gear=...] [portrait|landscape] [runs]
//   Bots side by side on the same seeds. As it is: the prototype's run (chapter 1's first, twenty waves) on the
//   open field and in the empty yards, and the prototype's own pass lines. `stage` plays a chapter's stage, `dense` the
//   open field with a yard's horde, `runs` lists every run. gear=journey (a hero who first reaches the chapter,
//   the default from chapter 2), none, or first (a new player's first run, the default in 1-1).
//
// `killPercent=500 sidePercent=80 sideTicks=8 gateDepth=200` play with other numbers of the YARD table (in
// its own units: seconds, world units), as does `size=1700` or `size=2800x1600` (the yard's sides), so a
// number can be tried without editing the engine; `stage.reach=30` or `stage.hurt=100,110,120,130,140` do the
// same for the STAGE table (one number stands for every stage). Runs already played with the same engine come from a
// cache (build/yardPool.mjs).
const FIELDS = ['open', 'five', 'single', 'dense', 'stage'];
const PROTOTYPE = ['open', 'five', 'single'];
const STYLES = ['casual', 'skilled', 'still', 'corner', 'gate', 'kite', 'kitewide', 'circle'];
const PROTOTYPE_STYLES = ['casual', 'skilled', 'still', 'corner', 'gate'];
const SCREENS = ['portrait', 'landscape'];
const WORDS = ['lines', 'rows', 'runs'];
const OPTIONS = ['lines', 'seeds', 'from', 'ch', 'stage', 'gear'];

await main();

async function main() {
  // the machine stays usable meanwhile: low priority, and some cores left alone
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const args = process.argv.slice(2);
  const pairs = args.filter((a) => a.includes('=')).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]);
  const options = Object.fromEntries(pairs.filter(([k]) => OPTIONS.includes(k)));
  const edits = Object.fromEntries(pairs.filter(([k]) => !OPTIONS.includes(k)));
  const words = args.filter((a) => !a.includes('=') && !/^\d+$/.test(a));
  const unknown = words.filter((a) => ![...FIELDS, ...STYLES, ...SCREENS, ...WORDS].includes(a));
  if (unknown.length) throw new Error(`unknown argument ${unknown.join(' ')}`);
  const pick = (all, usual = all) => (all.some((x) => words.includes(x)) ? all.filter((x) => words.includes(x)) : usual);
  const lines = 'lines' in options || words.includes('lines');
  const seeds = Number(options.seeds ?? args.find((a) => /^\d+$/.test(a)) ?? (lines ? 24 : 12));
  const screens = pick(SCREENS);
  if ('size' in edits && screens.length > 1) throw new Error('size= needs one screen: portrait or landscape');
  const chapters = options.ch?.split(',').map(Number);
  const stage = options.stage ? Number(options.stage) : undefined;
  const started = Date.now();
  const probe = await openProbe(edits, screens[0] === 'landscape');
  try {
    const { wallShare } = await import(probe.url);
    if (Object.keys(edits).length) console.log(`with ${Object.entries(edits).map(([k, v]) => `${k}=${v}`).join(' ')}`);
    const { jobs, played } = lines
      ? await judgeLines({ names: options.lines, seeds, from: Number(options.from ?? 1), screens, chapters, stage, gear: options.gear,
        rows: words.includes('rows') }, probe, wallShare)
      : await sideBySide({ seeds, screens, chapter: chapters?.[0], stage, gear: options.gear, pick, runs: words.includes('runs') }, probe,
        wallShare);
    console.log(`\n(${jobs} runs, ${played} played now, ${((Date.now() - started) / 1000).toFixed(0)} s)`);
  } finally {
    probe.close();
  }
}

/** Plays the fields and styles asked for on the same seeds and prints them beside each other. */
async function sideBySide({ seeds, screens, chapter, stage, gear, pick, runs }, probe, wallShare) {
  const prototype = chapter === undefined && stage === undefined && gear === undefined;
  const fields = pick(FIELDS, prototype ? PROTOTYPE : ['five', 'stage']);
  const styles = pick(STYLES, PROTOTYPE_STYLES);
  const c = chapter ?? 1;
  const kit = gear ?? usualGear(c, stage);
  const setup = (field) => setupOf(c, field === 'stage' ? stage ?? 1 : undefined, kit);
  const jobs = [];
  for (let seed = 1; seed <= seeds; seed++) {
    for (const screen of screens)
      for (const field of fields)
        for (const style of stylesOn(field, styles))
          jobs.push({ screen, wide: screen === 'landscape', field, style, seed, setup: setup(field) });
  }
  const { done, played } = await playJobs(jobs, probe);
  if (!prototype || fields.includes('stage'))
    console.log(`chapter ${c}, stage ${stage ?? 1}, gear ${kit}: ${JSON.stringify(setup('stage'))}`);
  for (const screen of screens) {
    const rows = {};
    const lists = {};
    for (const field of fields)
      for (const style of stylesOn(field, styles)) {
        const own = done.filter((d) => d.screen === screen && d.field === field && d.style === style);
        lists[`${field} ${style}`] = own;
        rows[`${field} ${style}`] = summary(own.map((d) => d.r));
      }
    const share = wallShare(screen === 'landscape');
    print(`${screen}, ${seeds} seeds`, rows, share);
    printFights(rows);
    if (runs) { for (const [name, own] of Object.entries(lists)) printRuns(name, own); }
    if (prototype) judge(rows, fields.filter((f) => PROTOTYPE.includes(f)), share);
  }
  return { jobs: jobs.length, played };
}

/** The camping styles need a yard: on the open field both stand where `still` does. */
function stylesOn(field, styles) {
  return field === 'open' || field === 'dense' ? styles.filter((s) => s !== 'corner' && s !== 'gate') : styles;
}

/** The five pass lines of the prototype's plan, for each yard mode measured with the open field beside it. */
function judge(rows, fields, share) {
  const line = (ok, text) => console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${text}`);
  const MOVERS = ['casual', 'skilled'];
  for (const field of fields.filter((f) => f !== 'open')) {
    const movers = MOVERS.map((s) => [s, rows[`${field} ${s}`], rows[`open ${s}`]]).filter(([, y]) => y);
    if (!movers.length) continue;
    console.log(`-- ${field}`);
    for (const [s, y, o] of movers.filter(([, , open]) => open)) {
      const pct = ['kills', 'screen', 'near'].map((k) => Math.round((y[k] * 100) / o[k]));
      line(pct.every((p) => p >= 100), `1 mowing, ${s}: kills ${pct[0]} %, on screen ${pct[1]} %, near ${pct[2]} % of the open field's`);
    }
    // the weaker mover is the bar: a style that stands still must not beat either way of playing
    const kills = Math.min(...movers.map(([, y]) => y.kills));
    const hurt = Math.max(...movers.map(([, y]) => y.hurt));
    for (const s of ['still', 'corner', 'gate'].filter((c) => rows[`${field} ${c}`])) {
      const c = rows[`${field} ${s}`];
      const [k, h] = [Math.round((c.kills * 100) / kills), c.hurt / hurt];
      line(k <= 110 || h >= 2, `2 standing, ${s}: kills ${k} %, hurt x${h.toFixed(1)} of the movers'`);
    }
    for (const [s, y] of movers) {
      line(y.median >= 300 && y.median <= 360 && y.p90 <= 450, `3 length, ${s}: median ${clock(y.median)}, p90 ${clock(y.p90)}`);
    }
    const [, casual, open] = movers.find(([s]) => s === 'casual') ?? [];
    if (casual && open) {
      const [a, b] = [casual, open].map((r) => Math.round((r.won * 100) / r.runs));
      line(Math.abs(a - b) <= 10, `4 difficulty: casual wins ${a} % (open ${b} %)`);
    }
    for (const [s, y] of movers) {
      line(y.wallHurt <= share * 1.5,
        `5 walls, ${s}: ${Math.round(y.wallHurt)} % of the hurt in ${share} % of the yard (${Math.round(y.wallTime)} % of the time)`);
    }
  }
}
