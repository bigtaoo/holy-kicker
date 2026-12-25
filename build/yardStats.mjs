import { readFileSync } from 'node:fs';

// What `npm run yard` makes of its bot runs: the hero's gear, a group's averages, and their two tables.

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const pct = (a, b) => Math.round((a * 100) / b);
/** The share of a group's runs that were won, in percent. */
export const share = (r) => pct(r.won, r.runs);
/** The value `q` of the way up `xs`: the least one that so many of them do not pass. */
export const at = (xs, q) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(xs.length * q) - 1)] : NaN);
/** The middle of `xs`, of an even number the mean of the two in the middle. */
export const median = (xs) => {
  const own = [...xs].sort((a, b) => a - b);
  const half = own.length >> 1;
  return own.length % 2 ? own[half] : (own[half - 1] + own[half]) / 2;
};
export const clock = (s) => Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '-';
const n = (x, w, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '-').padStart(w);

const GEAR = JSON.parse(readFileSync(new URL('./yardGear.json', import.meta.url), 'utf8'));

/** The stages of a chapter, over which the hero's gear grows from one chapter's to the next one's. */
const STAGES = 5;

/**
 * The hero of a run in `chapter`, geared for its `stage`; `staged`: the run is that stage, not a run of the whole
 * chapter by the same hero (yardProbe.ts ProbeSetup). `gear`: `journey`, what the casual journey brings
 * (journeyKit); `none`; `first`, a new player's first run.
 */
export function setupOf(chapter, stage, gear, staged = true) {
  const at = staged ? { stage } : {};
  if (gear === 'first') return { chapter, first: true, ...at };
  if (gear === 'none') return { chapter, ...at };
  if (gear !== 'journey') throw new Error(`no gear ${gear}: journey, none or first`);
  return { chapter, ...journeyKit(chapter, stage), ...at };
}

/**
 * The stats and sutras of the casual journey's hero in a stage: from what he has as he first reaches the chapter to
 * what he has as he first reaches the next, a fifth of the way a stage. A stand-in until the stages have a journey of
 * their own (docs/yard-design.md "Build order", Y3); the sutras are the chapter's own.
 */
function journeyKit(chapter, stage) {
  const [now, next] = [chapter, chapter + 1].map((c) => (c === 1 ? { bonus: {}, sutras: [] } : GEAR.chapters[c]));
  if (!now || !next)
    throw new Error(`no journey gear for chapter ${chapter}: build/yardGear.json knows ${Object.keys(GEAR.chapters).join(' ')}`);
  const bonus = Object.fromEntries(
    Object.keys({ ...now.bonus, ...next.bonus }).map((k) => {
      const [a, b] = [now, next].map((kit) => kit.bonus[k] ?? 0);
      return [k, Math.round(a + ((b - a) * (stage - 1)) / STAGES)];
    }),
  );
  return { bonus, sutras: now.sutras };
}

/** A style of the tool as a job's: `casual+bell` is the casual bot who walks to the Bell wherever it shows. */
export function habit(style, setup) {
  const [bot, sign] = style.split('+');
  return { style: bot, setup: sign ? { ...setup, sign } : setup };
}

/** What a run in `chapter` and `stage` brings when the command line does not say. */
export const usualGear = (chapter, stage) => (chapter === 1 && (stage ?? 1) === 1 ? 'first' : 'journey');

/** The fights of the runs `rs` as one: kills a minute, and the mobs on screen and near on average. */
export function fights(rs) {
  const all = rs.flatMap((r) => r.rooms).filter(Boolean);
  const total = (k) => sum(all.map((x) => x[k]));
  return { kills: (total('kills') * 60) / total('seconds'), screen: total('screen') / total('samples'),
    near: total('near') / total('samples') };
}

/**
 * The fights of `rs` in percent of those of `others`, kills a minute and mobs on screen, yard against the
 * same yard: a bot who falls in yard 2 is not held against one who fought the later yards too. Each of the first
 * `rooms` yards counts by the time `rs` fought in it; a yard `others` never saw is left out.
 */
export function against(rs, others, rooms = Infinity) {
  const own = { kills: 0, screen: 0 };
  const theirs = { kills: 0, screen: 0 };
  for (let i = 0; i < Math.min(rooms, 5); i++) {
    const [a, b] = [rs, others].map((all) => all.map((r) => r.rooms[i]).filter(Boolean));
    const total = (xs, k) => sum(xs.map((x) => x[k]));
    if (!total(a, 'samples') || !total(b, 'samples')) continue;
    own.kills += total(a, 'kills');
    own.screen += total(a, 'screen');
    theirs.kills += (total(b, 'kills') / total(b, 'seconds')) * total(a, 'seconds');
    theirs.screen += (total(b, 'screen') / total(b, 'samples')) * total(a, 'samples');
  }
  return { kills: Math.round((own.kills * 100) / theirs.kills), screen: Math.round((own.screen * 100) / theirs.screen) };
}

export function summary(rs) {
  const mean = (k) => sum(rs.map((r) => r[k])) / rs.length;
  const minutes = sum(rs.map((r) => r.seconds)) / 60;
  const won = rs.filter((r) => r.won);
  return { rs, runs: rs.length, won: won.length, timeouts: rs.filter((r) => r.timeout).length, kills: sum(rs.map((r) => r.kills)) / minutes,
    hurt: sum(rs.map((r) => r.hurt)) / minutes, screen: mean('screen'), near: mean('near'), moving: mean('moving'), level: mean('level'),
    wave: median(rs.map((r) => r.wave)), median: median(won.map((r) => r.seconds)), p90: at(won.map((r) => r.seconds), 0.9),
    wallTime: mean('wallTime'), wallHurt: (sum(rs.map((r) => r.wallHurt)) * 100) / Math.max(1, sum(rs.map((r) => r.hurt))),
    late: mean('late') };
}

/** The width of a group's name before its numbers. */
const NAME = 24;
const HEAD = 'runs'.padEnd(NAME);

/** The averages of each group of runs. */
export function print(title, rows, share) {
  console.log(`\n== ${title} (the wall zone is ${share} % of the yard; times are of the runs won) ==`);
  console.log(`${HEAD} kills/m screen  near move% hurt/m   won wave level median   p90 wall% hurt@wall% late%`);
  for (const [name, r] of Object.entries(rows)) {
    console.log(
      `${name.padEnd(NAME)}${n(r.kills, 8)} ${n(r.screen, 6, 1)} ${n(r.near, 5, 1)} ${n(r.moving, 5)} ${n(r.hurt, 6)} ${
        `${r.won}/${r.runs}`.padStart(5)
      } ${n(r.wave, 4)} ${n(r.level, 5, 1)} ${clock(r.median).padStart(6)} ${clock(r.p90).padStart(5)} ${n(r.wallTime, 5)} ${
        n(r.wallHurt, 10)
      } ${n(r.late, 5)}${r.timeouts ? `  (${r.timeouts} timeouts)` : ''}`,
    );
  }
}

/** Of each group: the fights alone (the doors' time left out), its most mobs at once, its doors, its deaths and what hurt it. */
export function printFights(rows) {
  console.log(`${HEAD} fight: kills/m screen  near  most  door s alive150 gate%  lost in (yard.wave)            hurt by, %`);
  for (const [name, { rs }] of Object.entries(rows)) {
    const f = fights(rs);
    const hurt = {};
    for (const r of rs) for (const [src, v] of Object.entries(r.hurtBy)) hurt[src] = (hurt[src] ?? 0) + v;
    const all = Math.max(1, sum(Object.values(hurt)));
    const by = Object.entries(hurt).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([src, v]) => `${src} ${Math.round((v * 100) / all)}`);
    const lost = {};
    for (const r of rs.filter((x) => !x.won && !x.timeout)) lost[`${r.yard}.${r.wave}`] = (lost[`${r.yard}.${r.wave}`] ?? 0) + 1;
    const where = Object.entries(lost).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, k]) => (k > 1 ? `${w}x${k}` : w));
    console.log(
      `${name.padEnd(NAME)}${n(f.kills, 15)} ${n(f.screen, 6, 1)} ${n(f.near, 5, 1)} ${n(Math.max(...rs.map((r) => r.most)), 5)} ${
        n(median(rs.flatMap((r) => r.doors)), 7, 1)
      } ${n((rs.filter((r) => r.alive).length * 100) / rs.length, 7)}% ${n(sum(rs.map((r) => r.gateTime)) / rs.length, 5)}  ${
        where.join(' ').padEnd(30)
      } ${by.join(', ')}`,
    );
  }
}

/** Of each group in yards: every yard's median time and mobs on screen, kills a minute and levels, over the runs that got through it. */
export function printRooms(rows) {
  console.log(`${HEAD} yard by yard, the hall last: seconds              | on screen                | kills/m            | levels`);
  for (const [name, { rs }] of Object.entries(rows)) {
    if (!rs.some((r) => r.rooms.length > 1)) continue;
    const through = [0, 1, 2, 3, 4].map((i) => rs.filter((r) => r.rooms.length > i + 1 || (r.won && r.rooms[i])).map((r) => r.rooms[i]));
    const row = (w, d, of) => through.map((own) => n(own.length ? of(own) : NaN, w, d)).join('');
    const over = (own, k, by) => sum(own.map((x) => x[k])) / sum(own.map((x) => x[by]));
    console.log(
      `${name.padEnd(NAME)}${' '.repeat(26)}${row(5, 0, (own) => median(own.map((x) => x.seconds)))} |${
        row(5, 1, (own) => over(own, 'screen', 'samples'))
      } |${row(5, 0, (own) => over(own, 'kills', 'seconds') * 60)} |${row(5, 1, (own) => sum(own.map((x) => x.levels)) / own.length)}`,
    );
  }
}

/** Every run on a line of its own. */
export function printRuns(name, done) {
  for (const { seed, r } of done) {
    const signs = r.signs.map((s, i) => `${s} ${r.doors[i].toFixed(1)}s`).join(', ');
    console.log(
      `  ${name} seed ${seed}: ${r.won ? 'won' : r.timeout ? 'timeout' : `lost in yard ${r.yard}, wave ${r.wave}`} at ${
        clock(r.seconds)
      }, level ${r.level}, ${r.kills} kills, hurt ${r.hurt}${signs ? `, doors: ${signs}` : ''}`,
    );
  }
}
