import { readFileSync } from 'node:fs';

// What `npm run yard` makes of its bot runs: the hero's gear, a group's averages, and their two tables.

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const at = (xs, q) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] : NaN);
export const clock = (s) => Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '-';
const n = (x, w, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '-').padStart(w);

const GEAR = JSON.parse(readFileSync(new URL('./yardGear.json', import.meta.url), 'utf8'));

/**
 * The hero of a run in `chapter`, and in its `stage` if it is one (yardProbe.ts ProbeSetup). `gear`: `journey`,
 * the stats and sutras the casual journey brings as it first reaches the chapter (build/yardGear.json); `none`;
 * `first`, a new player's first run.
 */
export function setupOf(chapter, stage, gear) {
  if (gear === 'first') return { chapter, first: true, stage };
  if (gear === 'none' || (gear === 'journey' && chapter === 1)) return { chapter, stage };
  const kit = gear === 'journey' && GEAR.chapters[chapter];
  if (!kit) throw new Error(`no gear ${gear} for chapter ${chapter}`);
  return { chapter, ...kit, stage };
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
  const yards = [0, 1, 2, 3, 4].map((i) =>
    at(rs.filter((r) => r.yards.length > i + 1 || (r.won && r.yards.length > i)).map((r) => r.yards[i]), 0.5)
  );
  return { rs, runs: rs.length, won: won.length, timeouts: rs.filter((r) => r.timeout).length, kills: sum(rs.map((r) => r.kills)) / minutes,
    hurt: sum(rs.map((r) => r.hurt)) / minutes, screen: mean('screen'), near: mean('near'), moving: mean('moving'), level: mean('level'),
    wave: at(rs.map((r) => r.wave), 0.5), median: at(won.map((r) => r.seconds), 0.5), p90: at(won.map((r) => r.seconds), 0.9),
    wallTime: mean('wallTime'), wallHurt: (sum(rs.map((r) => r.wallHurt)) * 100) / Math.max(1, sum(rs.map((r) => r.hurt))),
    late: mean('late'), yards };
}

/** The averages of each group of runs. */
export function print(title, rows, share) {
  console.log(`\n== ${title} (the wall zone is ${share} % of the yard; times are of the runs won) ==`);
  console.log('field  style    kills/m screen  near move% hurt/m   won wave level median   p90 wall% hurt@wall% late%  seconds per yard');
  for (const [name, r] of Object.entries(rows)) {
    const [field, style] = name.split(' ');
    console.log(
      `${field.padEnd(6)} ${style.padEnd(8)}${n(r.kills, 7)} ${n(r.screen, 6, 1)} ${n(r.near, 5, 1)} ${n(r.moving, 5)} ${n(r.hurt, 6)} ${
        `${r.won}/${r.runs}`.padStart(5)
      } ${n(r.wave, 4)} ${n(r.level, 5, 1)} ${clock(r.median).padStart(6)} ${clock(r.p90).padStart(5)} ${n(r.wallTime, 5)} ${
        n(r.wallHurt, 10)
      } ${n(r.late, 5)}  ${field === 'five' || field === 'stage' ? r.yards.map((y) => n(y, 1)).join(' ') : ''}${
        r.timeouts ? `  (${r.timeouts} timeouts)` : ''
      }`,
    );
  }
}

/** Of each group: the fights alone (the doors' time left out), its most mobs at once, its doors, its deaths and what hurt it. */
export function printFights(rows) {
  console.log('field  style   fight: kills/m screen  near  most  door s alive150 gate%  lost in (yard.wave)            hurt by, %');
  for (const [name, { rs }] of Object.entries(rows)) {
    const [field, style] = name.split(' ');
    const f = fights(rs);
    const hurt = {};
    for (const r of rs) for (const [src, v] of Object.entries(r.hurtBy)) hurt[src] = (hurt[src] ?? 0) + v;
    const all = Math.max(1, sum(Object.values(hurt)));
    const by = Object.entries(hurt).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([src, v]) => `${src} ${Math.round((v * 100) / all)}`);
    const lost = {};
    for (const r of rs.filter((x) => !x.won && !x.timeout)) lost[`${r.yard}.${r.wave}`] = (lost[`${r.yard}.${r.wave}`] ?? 0) + 1;
    const where = Object.entries(lost).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, k]) => (k > 1 ? `${w}x${k}` : w));
    console.log(
      `${field.padEnd(6)} ${style.padEnd(8)}${n(f.kills, 14)} ${n(f.screen, 6, 1)} ${n(f.near, 5, 1)} ${
        n(Math.max(...rs.map((r) => r.most)), 5)
      } ${n(at(rs.flatMap((r) => r.doors), 0.5), 7, 1)} ${n((rs.filter((r) => r.alive).length * 100) / rs.length, 7)}% ${
        n(sum(rs.map((r) => r.gateTime)) / rs.length, 5)
      }  ${where.join(' ').padEnd(30)} ${by.join(', ')}`,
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
