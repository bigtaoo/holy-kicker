import { SCREEN_FLOOR, signLine } from './yardCrowd.mjs';
import { playJobs } from './yardPool.mjs';
import { against, at, clock, fights, habit, median, pct, print, printFights, printRooms, setupOf, share, summary,
  usualGear } from './yardStats.mjs';

// The pass lines of the yard stages (docs/yard-design.md "Proof") for `npm run yard -- lines`: which bot
// runs each needs, the runs they share played once, and one table of verdicts. A line is judged stage by
// stage, never on stages thrown together.

/** The chapters that stand for the later game, and the stages of each that are played when none are named. */
const TUNED = [3, 8, 13, 18];
const STAGES = [1, 3, 5];
/** A stage's fights without its hall: the yards the empty yard is compared over. */
const YARDS = 4;
const HALL = 4;
/** The waves of those four yards. */
const YARD_WAVES = 16;

/** Where P2 is judged; the other stages have a band the numbers are held beside (the stages' own curve is Y3's). */
const P2_STAGE = 3;
const P2_BAND = { 1: [55, 80], 3: [40, 60], 5: [35, 55] };

/** The mobs on screen on average in yard `i` of the runs that fought it. */
const roomScreen = (rs, i) => fights(rs.map((r) => ({ rooms: [r.rooms[i]] }))).screen;

const name = (c, st) => `${c}-${st}`;

/**
 * A line: `needs(c, st)` lists its groups of runs of a stage as [field, style], and `judge` reads them back
 * with `g(field, style)` as one [ok, text] a stage (ok null: numbers only). `places` keeps a line to some
 * stages, `all` judges a line on all its stages together.
 */
const LINES = {
  P1: {
    name: 'gate camper wins no more than casual',
    chapters: TUNED,
    needs: () => [['stage', 'gate'], ['stage', 'casual']],
    judge: (g) => noMore(g('stage', 'casual'), { gate: g('stage', 'gate') }),
  },
  P2: {
    name: `stage ${P2_STAGE}: casual wins 40-60 % whichever sign he likes (the Sutra/the Coin), skilled > 80 % (human: numbers only)`,
    chapters: TUNED,
    needs: () => ['casual', 'greedy', 'skilled', 'human'].map((style) => ['stage', style]),
    judge: (g, c, st) => {
      const [a, b, k, h] = ['casual', 'greedy', 'skilled', 'human'].map((style) => share(g('stage', style)));
      const [low, high] = P2_BAND[st] ?? [0, 100];
      const inBand = [a, b].every((x) => x >= low && x <= high);
      const text = `${a}/${b} skilled ${k} human ${h}`;
      return st === P2_STAGE ? [inBand && k > 80, text] : [null, `${text}${inBand ? '' : ` (out of ${low}-${high})`}`];
    },
  },
  P3: {
    name: '1-1: still lives 150 s and to the hall on >= 90 %, no worse than as long in one yard, then loses; casual wins >= 90 %',
    chapters: [1],
    places: [1],
    needs: () => [['stage', 'still'], ['stage', 'casual'], ['single', 'still'], ['five', 'still']],
    judge: (g) => {
      const [still, casual] = [g('stage', 'still'), g('stage', 'casual')];
      const alive = pct(still.rs.filter((r) => r.alive).length, still.runs);
      // as many waves as the stage's four yards have
      const through = (field) => pct(g(field, 'still').rs.filter((r) => r.won || r.wave > YARD_WAVES).length, still.runs);
      const [hall, single] = [through('stage'), through('single')];
      return [
        alive >= 90 && hall >= 90 && hall >= single && still.won === 0 && still.timeouts === 0 && share(casual) >= 90,
        `still alive ${alive} %, in the hall ${hall} % (one yard as long ${single} %, five bare ones ${
          through('five')
        } %), wins ${still.won}; ` +
        `casual wins ${share(casual)} %`,
      ];
    },
  },
  P4: {
    name: 'circling wins no more than casual',
    chapters: TUNED,
    needs: () => [['stage', 'kite'], ['stage', 'kitewide'], ['stage', 'casual']],
    judge: (g) => noMore(g('stage', 'casual'), { kite: g('stage', 'kite'), wide: g('stage', 'kitewide') }),
  },
  P7: {
    name: 'open field at 250 % (numbers only)',
    chapters: [1],
    places: [1],
    needs: () => [['open', 'casual'], ['dense', 'casual'], ['five', 'casual']],
    judge: (g) => {
      const of = (field) => {
        const f = fights(g(field, 'casual').rs);
        return `${Math.round(f.kills)}/${f.screen.toFixed(1)}/${f.near.toFixed(1)}`;
      };
      return [null, `kills a minute/on screen/near: open ${of('open')}, at 250 % ${of('dense')}, empty yard ${of('five')}`];
    },
  },
  P8: {
    name: 'casual walks through a door in < 6 s',
    chapters: [1, ...TUNED],
    needs: () => [['stage', 'casual']],
    all: (gs) => {
      const doors = gs.flatMap((g) => g('stage', 'casual').rs.flatMap((r) => r.doors));
      return [median(doors) < 6, `median ${median(doors).toFixed(1)} s, p90 ${at(doors, 0.9).toFixed(1)} s of ${doors.length} doors`];
    },
  },
  length: {
    name: 'runs won: median 5:00-6:30, p90 < 8:00 (the median of the runs lost beside it)',
    chapters: [1, ...TUNED],
    needs: () => [['stage', 'casual']],
    judge: (g) => {
      const { rs } = g('stage', 'casual');
      const [won, lost] = [true, false].map((w) => rs.filter((r) => r.won === w && !r.timeout).map((r) => r.seconds));
      const [mid, late] = [median(won), at(won, 0.9)];
      return [won.length ? mid >= 300 && mid <= 390 && late < 480 : null, `${clock(mid)}, ${clock(late)} (lost ${clock(median(lost))})`];
    },
  },
  yards: {
    name: 'runs won: each yard 45-75 s in the median',
    chapters: [1, ...TUNED],
    needs: () => [['stage', 'casual']],
    judge: (g) => {
      const won = g('stage', 'casual').rs.filter((r) => r.won);
      const mids = Array.from({ length: YARDS }, (_, i) => median(won.map((r) => r.rooms[i].seconds)));
      return [won.length ? mids.every((m) => m >= 45 && m <= 75) : null, mids.map((m) => Math.round(m)).join(' ')];
    },
  },
  hall: {
    name: "runs won: the hall <= 22 % of the time; mobs on screen in it >= 50 % of yard 4's",
    chapters: [1, ...TUNED],
    needs: () => [['stage', 'casual']],
    judge: (g) => {
      const { rs } = g('stage', 'casual');
      const time = median(rs.filter((r) => r.won).map((r) => (r.rooms[HALL].seconds * 100) / r.seconds));
      const there = rs.filter((r) => r.rooms[HALL]);
      const mobs = pct(roomScreen(there, HALL), roomScreen(there, HALL - 1));
      return [there.length ? time <= 22 && mobs >= 50 : null, `${Math.round(time)} %, ${mobs} %`];
    },
  },
  mow: {
    name: 'mover: kills/mobs on screen >= 90 % of the empty yard',
    chapters: [1, ...TUNED],
    needs: () => [['stage', 'casual'], ['five', 'casual']],
    judge: (g) => {
      const { kills, screen } = against(g('stage', 'casual').rs, g('five', 'casual').rs, YARDS);
      return [kills >= 90 && screen >= 90, `${kills}/${screen}`];
    },
  },
  crowd: {
    name:
      `mover: mobs on screen (portrait >= ${SCREEN_FLOOR}) and kills a minute >= 150 % of the open field, and the first yard >= 80 % of the stage`,
    chapters: TUNED,
    needs: () => [['stage', 'casual'], ['open', 'casual']],
    judge: (g, c, st, screen) => {
      const [own, open] = [fights(g('stage', 'casual').rs), fights(g('open', 'casual').rs)];
      const first = pct(roomScreen(g('stage', 'casual').rs, 0), own.screen);
      const [mobs, kills] = [pct(own.screen, open.screen), pct(own.kills, open.kills)];
      return [mobs >= 150 && kills >= 150 && first >= 80 && (screen !== 'portrait' || own.screen >= SCREEN_FLOOR),
        `${own.screen.toFixed(1)} (${mobs} %) kills ${kills} % first ${first} %`];
    },
  },
  stand: {
    name: 'still/corner kill less than the mover (% of his)',
    chapters: [1, ...TUNED],
    needs: () => ['casual', 'still', 'corner'].map((style) => ['stage', style]),
    judge: (g) => {
      const mover = g('stage', 'casual').rs;
      const [still, corner] = ['still', 'corner'].map((style) => against(g('stage', style).rs, mover).kills);
      return [still < 100 && corner < 100, `${still}/${corner}`];
    },
  },
  signs: { chapters: TUNED, places: [P2_STAGE], ...signLine },
};
const LINE_NAMES = Object.keys(LINES);

/** Whether none of `rivals` wins more than the casual bot, and the wins as text. */
function noMore(casual, rivals) {
  const wins = Object.entries(rivals).map(([style, r]) => [style, share(r)]);
  return [wins.every(([, w]) => w <= share(casual)), `${wins.map(([style, w]) => `${style} ${w}`).join(' ')} : ${share(casual)}`];
}

/** The lines asked for, `P1,P2:3,length:1/5`, each with the stages it is judged on as [chapter, stage]. */
function pickLines(names, chapters, stages) {
  const wanted = (names ? names.split(',') : LINE_NAMES).map((w) => w.split(':'));
  const unknown = wanted.filter(([k]) => !LINES[k]).map(([k]) => k);
  if (unknown.length) throw new Error(`no line ${unknown.join(' ')}: ${LINE_NAMES.join(' ')}`);
  return wanted.map(([key, own]) => {
    const line = LINES[key];
    const asked = own?.split('/').map(Number) ?? stages;
    // a line kept to some stages is played there unless its own stages are named
    const kept = asked?.filter((st) => !line.places || line.places.includes(st));
    const at = own ? asked : line.places ? kept ?? line.places : asked ?? STAGES;
    // the lines of the later game are judged on any chapter named, chapter 1's own only there
    const ofLater = line.chapters.includes(TUNED[0]);
    const cs = !chapters ? line.chapters : ofLater ? chapters : line.chapters.filter((c) => chapters.includes(c));
    return { key, ...line, places: cs.flatMap((c) => at.map((st) => [c, st])) };
  }).filter((l) => l.places.length);
}

/**
 * Plays and judges the lines `names` ('' for all) on `seeds` seeds for each screen. `chapters` and `stages` (or
 * null) keep only those, `gear` overrides what the hero brings, and `rows` prints the groups' own tables too.
 */
export async function judgeLines({ names, seeds, from = 1, screens, chapters, stages, gear, rows }, probe, wallShare) {
  const picked = pickLines(names, chapters, stages);
  const groups = new Map(
    picked.flatMap((l) => l.places.flatMap(([c, st]) => l.needs(c, st).map(([field, style]) => [c, st, field, style]))).map((
      g,
    ) => [g.join(' '), g]),
  );
  const jobs = [...groups].flatMap(([group, [chapter, stage, field, style]]) =>
    screens.flatMap((screen) => {
      const setup = setupOf(chapter, stage, gear ?? usualGear(chapter, stage), field === 'stage');
      return Array.from({ length: seeds },
        (_, i) => ({ group, screen, field, ...habit(style, setup), seed: from + i, wide: screen === 'landscape' }));
    })
  );
  const { done, played } = await playJobs(jobs, probe);
  for (const screen of screens) {
    const of = {};
    for (const [group, [c, st, field, style]] of groups)
      of[`${name(c, st)} ${field} ${style}`] = summary(done.filter((d) => d.group === group && d.screen === screen).map((d) => d.r));
    if (rows) {
      print(`${screen}, ${seeds} seeds`, of, wallShare(screen === 'landscape'));
      printFights(of);
      printRooms(of);
    }
    console.log(`\n== the lines, ${screen}, ${seeds} seeds ==`);
    for (const { key, name: says, places, judge, all, table } of picked) {
      const read = ([c, st]) => (field, style) => of[`${name(c, st)} ${field} ${style}`];
      const parts = all
        ? [['', ...all(places.map(read), places)]]
        : places.map(([c, st]) => [`${name(c, st)} `, ...judge(read([c, st]), c, st, screen)]);
      const verdict = parts.some(([, ok]) => ok === false) ? 'FAIL' : parts.every(([, ok]) => ok === null) ? ' -  ' : 'PASS';
      console.log(`${verdict} ${key.padEnd(6)} ${says}`);
      // one row a chapter
      for (const c of all ? [0] : new Set(places.map(([ch]) => ch))) {
        const own = all ? parts : parts.filter((_, i) => places[i][0] === c);
        console.log(
          `       ${own.map(([where, ok, text]) => `${where}${text}${ok === false && parts.length > 1 ? ' (!)' : ''}`).join(' | ')}`,
        );
      }
      table?.(places.map(read), places);
    }
  }
  return { jobs: jobs.length, played };
}
