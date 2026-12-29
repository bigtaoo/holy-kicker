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

/** What the casual stage journey's hero brings to his first try at a stage (`npm run journey -- stages gear`). */
function journeyKit(chapter, stage) {
  const kit = GEAR.stages[`${chapter}-${stage}`];
  if (!kit) throw new Error(`no journey gear for stage ${chapter}-${stage} in build/yardGear.json`);
  return kit;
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

/** Of the groups on `fields`, runs without end: how long they lasted and the waves they reached. */
export function printLengths(rows, fields) {
  const own = Object.entries(rows).filter(([name]) => fields.includes(name.split(' ')[0]));
  if (!own.length) return;
  console.log(`${HEAD} lasted: least   p10 median   p90  most | wave median  p90 most | still going | kills/min to minute 5, 10, 20`);
  for (const [name, { rs }] of own) {
    const [t, w] = [rs.map((r) => r.seconds), rs.map((r) => r.wave)];
    console.log(
      `${name.padEnd(NAME)}${
        [at(t, 0), at(t, 0.1), median(t), at(t, 0.9), at(t, 1)].map((s) => clock(s).padStart(6)).join('').padStart(38)
      } |${n(median(w), 12)}${n(at(w, 0.9), 5)}${n(at(w, 1), 5)} | ${`${rs.filter((r) => r.timeout).length}/${rs.length}`.padEnd(11)} | ${
        pace(rs)
      }`,
    );
  }
}

/** Kills a minute from each mark (yardProbe.ts MARKS) to the next, over the runs that lived to it. */
function pace(rs) {
  return [5, 10, 20].map((minute, i, all) => {
    const lived = rs.filter((r) => r.marks.length > i);
    const from = i ? all[i - 1] : 0;
    const kills = lived.reduce((sum, r) => sum + r.marks[i] - (i ? r.marks[i - 1] : 0), 0);
    return `${lived.length ? Math.round(kills / lived.length / (minute - from)) : '-'} (${lived.length})`.padStart(10);
  }).join('');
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
