import { playJobs } from './yardPool.mjs';
import { against, at, clock, fights, print, printFights, setupOf, summary, usualGear } from './yardStats.mjs';

// The pass lines of the yard stages (docs/yard-design.md "Proof") for `npm run yard -- lines`: which bot
// runs each needs, the runs they share played once, and one table of verdicts.

/** The chapters that stand for the later game, and the stage that stands for each. */
const CHAPTERS = [3, 8, 13];
const TUNED = [3, 8, 13, 18];
const STAGE = 3;
/** A stage's fights without its hall: the yards the empty yard is compared over. */
const YARDS = 4;

const pct = (a, b) => Math.round((a * 100) / b);
const share = (r) => pct(r.won, r.runs);

/**
 * A line: `needs` lists its groups of runs as [chapter, field, style], and `judge` reads them back with
 * `g(chapter, field, style)` for the chapters `cs`, one [ok, text] a chapter or for all together (ok null: numbers only).
 */
const LINES = {
  P1: {
    name: 'gate camper wins no more than casual',
    chapters: CHAPTERS,
    needs: (c) => [[c, 'stage', 'gate'], [c, 'stage', 'casual']],
    judge: (g, cs) => cs.map((c) => noMore(c, g(c, 'stage', 'casual'), { gate: g(c, 'stage', 'gate') })),
  },
  P2: {
    name: 'casual wins 40-60 %, skilled > 80 %',
    chapters: TUNED,
    needs: (c) => [[c, 'stage', 'casual'], [c, 'stage', 'skilled']],
    judge: (g, cs) =>
      cs.map((c) => {
        const [a, b] = [share(g(c, 'stage', 'casual')), share(g(c, 'stage', 'skilled'))];
        return [a >= 40 && a <= 60 && b > 80, `ch${c} ${a}/${b}`];
      }),
  },
  P3: {
    name: '1-1: still lives 150 s on >= 90 %, then loses; casual wins >= 90 %',
    chapters: [1],
    needs: (c) => [[c, 'stage', 'still'], [c, 'stage', 'casual']],
    judge: (g, cs) =>
      cs.map((c) => {
        const [still, casual] = [g(c, 'stage', 'still'), g(c, 'stage', 'casual')];
        const alive = pct(still.rs.filter((r) => r.alive).length, still.runs);
        return [alive >= 90 && still.won === 0 && still.timeouts === 0 && share(casual) >= 90,
          `still alive ${alive} %, wins ${still.won}/${still.runs}; casual wins ${share(casual)} %`];
      }),
  },
  P4: {
    name: 'circling wins no more than casual',
    chapters: CHAPTERS,
    needs: (c) => [[c, 'stage', 'kite'], [c, 'stage', 'kitewide'], [c, 'stage', 'casual']],
    judge: (g, cs) => cs.map((c) => noMore(c, g(c, 'stage', 'casual'), { kite: g(c, 'stage', 'kite'), wide: g(c, 'stage', 'kitewide') })),
  },
  P7: {
    name: 'open field at 250 % (numbers only)',
    chapters: [1],
    needs: (c) => [[c, 'open', 'casual'], [c, 'dense', 'casual'], [c, 'five', 'casual']],
    judge: (g, cs) =>
      cs.map((c) => {
        const of = (field) => {
          const f = fights(g(c, field, 'casual').rs);
          return `${Math.round(f.kills)}/${f.screen.toFixed(1)}/${f.near.toFixed(1)}`;
        };
        return [null, `kills a minute/on screen/near: open ${of('open')}, at 250 % ${of('dense')}, empty yard ${of('five')}`];
      }),
  },
  P8: {
    name: 'casual walks through a door in < 6 s',
    chapters: [1, ...TUNED],
    needs: (c) => [[c, 'stage', 'casual']],
    judge: (g, cs) => {
      const doors = cs.flatMap((c) => g(c, 'stage', 'casual').rs.flatMap((r) => r.doors));
      return [[at(doors, 0.5) < 6, `median ${at(doors, 0.5).toFixed(1)} s, p90 ${at(doors, 0.9).toFixed(1)} s of ${doors.length} doors`]];
    },
  },
  length: {
    name: 'won in 5:00-6:30, p90 < 8:00',
    chapters: [1, ...TUNED],
    needs: (c) => [[c, 'stage', 'casual']],
    judge: (g, cs) => {
      const won = (c) => g(c, 'stage', 'casual').rs.filter((r) => r.won).map((r) => r.seconds);
      const all = cs.flatMap(won);
      const [mid, late] = [at(all, 0.5), at(all, 0.9)];
      return [[mid >= 300 && mid <= 390 && late < 480,
        `median ${clock(mid)}, p90 ${clock(late)} (${cs.map((c) => `ch${c} ${clock(at(won(c), 0.5))}`).join(', ')})`]];
    },
  },
  mow: {
    name: 'mover: kills/mobs on screen >= 90 % of the empty yard',
    chapters: [1, ...TUNED],
    needs: (c) => [[c, 'stage', 'casual'], [c, 'five', 'casual']],
    judge: (g, cs) =>
      cs.map((c) => {
        const { kills, screen } = against(g(c, 'stage', 'casual').rs, g(c, 'five', 'casual').rs, YARDS);
        return [kills >= 90 && screen >= 90, `ch${c} ${kills}/${screen}`];
      }),
  },
  stand: {
    name: 'still/corner kill less than the mover (% of his)',
    chapters: [1, ...TUNED],
    needs: (c) => ['casual', 'still', 'corner'].map((style) => [c, 'stage', style]),
    judge: (g, cs) =>
      cs.map((c) => {
        const mover = g(c, 'stage', 'casual').rs;
        const [still, corner] = ['still', 'corner'].map((style) => against(g(c, 'stage', style).rs, mover).kills);
        return [still < 100 && corner < 100, `ch${c} ${still}/${corner}`];
      }),
  },
};
const LINE_NAMES = Object.keys(LINES);

/** Whether none of `rivals` wins more than the casual bot, and the wins as text. */
function noMore(c, casual, rivals) {
  const wins = Object.entries(rivals).map(([name, r]) => [name, share(r)]);
  return [wins.every(([, w]) => w <= share(casual)), `ch${c} ${wins.map(([name, w]) => `${name} ${w}`).join(' ')} : ${share(casual)}`];
}

/**
 * Plays and judges the lines `names` ('' for all) on `seeds` seeds for each screen. `chapters` (or null) keeps
 * only those chapters, `stage` stands for them (1-1 for chapter 1), `gear` overrides what the hero brings, and
 * `rows` prints the groups' own tables too.
 */
export async function judgeLines({ names, seeds, from = 1, screens, chapters, stage = STAGE, gear, rows }, probe, wallShare) {
  const wanted = names ? names.split(',') : LINE_NAMES;
  const unknown = wanted.filter((k) => !LINES[k]);
  if (unknown.length) throw new Error(`no line ${unknown.join(' ')}: ${LINE_NAMES.join(' ')}`);
  const picked = wanted.map((key) => {
    const own = LINES[key].chapters;
    return { key, ...LINES[key], chapters: chapters ? own.filter((c) => chapters.includes(c)) : own };
  }).filter((l) => l.chapters.length);
  const groups = new Map(picked.flatMap((l) => l.chapters.flatMap(l.needs)).map((g) => [g.join(' '), g]));
  const jobs = [...groups].flatMap(([group, [chapter, field, style]]) =>
    screens.flatMap((screen) => {
      const at = chapter === 1 ? 1 : stage;
      const setup = setupOf(chapter, field === 'stage' ? at : undefined, gear ?? usualGear(chapter, at));
      return Array.from({ length: seeds },
        (_, i) => ({ group, screen, field, style, seed: from + i, wide: screen === 'landscape', setup }));
    })
  );
  const { done, played } = await playJobs(jobs, probe);
  for (const screen of screens) {
    const of = {};
    for (const group of groups.keys()) of[group] = summary(done.filter((d) => d.group === group && d.screen === screen).map((d) => d.r));
    if (rows) {
      for (const c of new Set([...groups.values()].map(([chapter]) => chapter))) {
        const own = Object.fromEntries(
          Object.entries(of).filter(([group]) => group.startsWith(`${c} `)).map(([group, r]) => [group.slice(`${c} `.length), r]),
        );
        print(`${screen}, chapter ${c}, ${seeds} seeds`, own, wallShare(screen === 'landscape'));
        printFights(own);
      }
    }
    console.log(`\n== the lines, ${screen}, ${seeds} seeds, stage ${stage} of a chapter (1-1 in chapter 1) ==`);
    for (const { key, name, chapters: cs, judge } of picked) {
      const parts = judge((c, field, style) => of[`${c} ${field} ${style}`], cs);
      const verdict = parts.some(([ok]) => ok === false) ? 'FAIL' : parts.some(([ok]) => ok === null) ? ' -  ' : 'PASS';
      console.log(
        `${verdict} ${key.padEnd(6)} ${name}: ${
          parts.map(([ok, text]) => (ok === false && parts.length > 1 ? `${text} (!)` : text)).join(' | ')
        }`,
      );
    }
  }
  return { jobs: jobs.length, played };
}
