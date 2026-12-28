import { constants, setPriority } from 'node:os';
import { judgeLines } from './yardLines.mjs';
import { judgePlans } from './yardPlans.mjs';
import { openProbe, playJobs } from './yardPool.mjs';
import { SIGN_NAMES } from './yardCrowd.mjs';
import { clock, habit, print, printFights, printLengths, printRooms, printRuns, setupOf, summary, usualGear } from './yardStats.mjs';

// The yards' measurement (engine/yard.ts, engine/stage.ts, engine/bot/yardProbe.ts). Three ways to call it:
//
// npm run yard -- lines[=P1,P2:3,length:1/5,...] [seeds=N] [from=N] [ch=3,8] [stage=1,3,5] [gear=...] [portrait|landscape] [rows]
//   The pass lines of the stages (docs/yard-design.md "Proof"; build/yardLines.mjs): P1 P2 P3 P4 P7 P8 length yards hall
//   mow crowd stand signs, on stages 1, 3 and 5 of their chapters or on those named (the later game's lines on any
//   chapter), for all lines or after a line's name. 24 seeds (the default here) to try a number, 96 to settle it; `rows`
//   prints what they rest on.
//
// npm run yard -- plans[=ring,avenue,...] [seeds=N] [from=N] [gear=...] [portrait|landscape]
//   P6: every plan of stones and ponds (engine/plans.ts) beside the same stage in open yards (build/yardPlans.mjs).
//
// npm run yard [-- SEEDS] [open|five|single|stage|dense|endless|arena|plain ...] [style ...] [ch=N] [stage=N] [sign=S] [gear=...]
//                       [hard] [portrait|landscape] [runs]
//   Bots side by side on the same seeds. As it is: the prototype's run (chapter 1's first, twenty waves) on the
//   open field and in the empty yards, and the prototype's own pass lines. `stage` plays a chapter's stage, `dense` the
//   open field with a yard's horde, `runs` lists every run. gear=journey (what the casual journey's hero
//   brings to his first try at the stage: the default but in 1-1), none, or first (a new player's first run, the default
//   in 1-1). `hard` plays the chapter in its hard mode. `endless` is the endless yard (engine/endless.ts), `arena` the old
//   arena and `plain` the open field without end: a run of theirs goes on until the hero falls (an hour at most), on
//   chapter 1's horde whatever ch= says, which then only names whose gear he wears.
//   sign=bell (or sign=all, each in turn) also plays the styles taking that door wherever it shows, beside their usual choice.
//
// `killPercent=500 sidePercent=80 sideTicks=8 gateDepth=200` play with other numbers of the YARD table (in
// its own units: seconds, world units), as does `size=1700` or `size=2800x1600` (the yard's sides), so a
// number can be tried without editing the engine; `stage.reach=30` or `stage.hurt=100,110,120,130,140` do the
// same for the STAGE table (one number stands for every stage), `stage.hall.gems=20` for a number of one of its
// groups, `endless.hurt.percent=8` for the ENDLESS table's. Runs already played with the
// same engine come from a cache (build/yardPool.mjs).
const FIELDS = ['open', 'five', 'single', 'dense', 'stage', 'endless', 'arena', 'plain'];
const WITHOUT_END = ['endless', 'arena', 'plain'];
const PROTOTYPE = ['open', 'five', 'single'];
const STYLES = ['casual', 'greedy', 'skilled', 'human', 'still', 'corner', 'gate', 'kite', 'kitewide', 'circle'];
const PROTOTYPE_STYLES = ['casual', 'skilled', 'still', 'corner', 'gate'];
const SCREENS = ['portrait', 'landscape'];
const WORDS = ['lines', 'plans', 'rows', 'runs', 'hard'];
const OPTIONS = ['lines', 'plans', 'seeds', 'from', 'ch', 'stage', 'gear', 'sign'];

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
  const plans = 'plans' in options || words.includes('plans');
  const seeds = Number(options.seeds ?? args.find((a) => /^\d+$/.test(a)) ?? (lines || plans ? 24 : 12));
  const screens = pick(SCREENS);
  if ('size' in edits && screens.length > 1) throw new Error('size= needs one screen: portrait or landscape');
  const chapters = options.ch?.split(',').map(Number);
  const stages = options.stage?.split(',').map(Number);
  const signs = options.sign === 'all' ? SIGN_NAMES : options.sign?.split(',') ?? [];
  const strange = signs.filter((x) => !SIGN_NAMES.includes(x));
  if (strange.length) throw new Error(`no sign ${strange.join(' ')}: ${SIGN_NAMES.join(' ')}`);
  const started = Date.now();
  const probe = await openProbe(edits, screens[0] === 'landscape');
  try {
    const { wallShare, planList } = await import(probe.url);
    if (Object.keys(edits).length) console.log(`with ${Object.entries(edits).map(([k, v]) => `${k}=${v}`).join(' ')}`);
    const from = Number(options.from ?? 1);
    const { jobs, played } = plans
      ? await judgePlans({ names: options.plans, seeds, from, screens, gear: options.gear }, probe, planList())
      : lines
      ? await judgeLines({ names: options.lines, seeds, from, screens, chapters, stages, gear: options.gear, rows: words.includes('rows') },
        probe, wallShare)
      : await sideBySide({ seeds, screens, chapter: chapters?.[0], stage: stages?.[0], signs, gear: options.gear, pick,
        hard: words.includes('hard'), runs: words.includes('runs') }, probe, wallShare);
    console.log(`\n(${jobs} runs, ${played} played now, ${((Date.now() - started) / 1000).toFixed(0)} s)`);
  } finally {
    probe.close();
  }
}

/** Plays the fields and styles asked for on the same seeds and prints them beside each other. */
async function sideBySide({ seeds, screens, chapter, stage, signs, gear, pick, hard, runs }, probe, wallShare) {
  const prototype = chapter === undefined && stage === undefined && gear === undefined;
  const fields = pick(FIELDS, prototype ? PROTOTYPE : ['five', 'stage']);
  const styles = pick(STYLES, signs.length ? ['casual'] : PROTOTYPE_STYLES);
  const stylesOf = (field) =>
    stylesOn(field, styles).flatMap((s) => [s, ...(field === 'stage' ? signs.map((sign) => `${s}+${sign}`) : [])]);
  const c = chapter ?? 1;
  const kit = gear ?? usualGear(c, stage);
  const setup = (field) => ({ ...setupOf(c, stage ?? 1, kit, field === 'stage'), ...(hard ? { hard } : {}) });
  const jobs = [];
  for (let seed = 1; seed <= seeds; seed++) {
    for (const screen of screens)
      for (const field of fields)
        for (const style of stylesOf(field))
          jobs.push({ group: style, screen, wide: screen === 'landscape', field, seed, ...habit(style, setup(field)) });
  }
  const { done, played } = await playJobs(jobs, probe);
  if (!prototype || fields.includes('stage'))
    console.log(`chapter ${c}, stage ${stage ?? 1}, gear ${kit}: ${JSON.stringify(setup('stage'))}`);
  for (const screen of screens) {
    const rows = {};
    const lists = {};
    for (const field of fields)
      for (const style of stylesOf(field)) {
        const own = done.filter((d) => d.screen === screen && d.field === field && d.group === style);
        lists[`${field} ${style}`] = own;
        rows[`${field} ${style}`] = summary(own.map((d) => d.r));
      }
    const share = wallShare(screen === 'landscape');
    print(`${screen}, ${seeds} seeds`, rows, share);
    printFights(rows);
    printRooms(rows);
    printLengths(rows, WITHOUT_END);
    if (runs) { for (const [name, own] of Object.entries(lists)) printRuns(name, own); }
    if (prototype) judge(rows, fields.filter((f) => PROTOTYPE.includes(f)), share);
  }
  return { jobs: jobs.length, played };
}

/** The camping styles need a yard: on the open field both stand where `still` does. */
function stylesOn(field, styles) {
  return ['open', 'dense', 'arena', 'plain'].includes(field) ? styles.filter((s) => s !== 'corner' && s !== 'gate') : styles;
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
