import { playJobs } from './yardPool.mjs';
import { against, pct, setupOf, share, sum, summary, usualGear } from './yardStats.mjs';

// P6 of the yards' proof (docs/yard-design.md "Obstacles") for `npm run yard -- plans`: every plan of stones and
// ponds (engine/plans.ts) under all four yards of a stage, beside the same stage in open yards on the same seeds.

/** The stage the plans are played in, each in the first chapter it may show in. */
const STAGE = 3;
/** The yards compared: the hall never has a plan. */
const YARDS = 4;
/** What a plan must keep of the open yards' kills and mobs on screen, in percent. */
const KEEPS = 90;
/** The points by which it may raise the share of mobs that took longer than LATE_MOB seconds to come to the hero. */
const SLOWER = 5;
/** The still and the corner bot stand far from their line: one seed in so many settles them. */
const CAMPERS = 3;
const OPEN = 'none';

/** The share of the runs' mobs that did not come near the hero in time (yardProbe.ts LATE_MOB). */
const slow = (r) => pct(sum(r.rs.map((x) => x.slow)), sum(r.rs.map((x) => x.mobs)));

/** Plays and judges the plans `names` ('' for all) on `seeds` seeds for each screen. */
export async function judgePlans({ names, seeds, from = 1, screens, gear }, probe, all) {
  const wanted = names?.split(',');
  const plans = all.filter((p) => !wanted || wanted.includes(p.id));
  const strange = (wanted ?? []).filter((id) => !all.some((p) => p.id === id));
  if (strange.length) throw new Error(`no plan ${strange.join(' ')}: ${all.map((p) => p.id).join(' ')}`);
  const chapters = [...new Set(plans.map((p) => p.from))].sort((a, b) => a - b);
  const groups = [
    ...plans.flatMap((p) => ['casual', 'still', 'corner'].map((style) => [p.from, p.id, style])),
    ...chapters.map((c) => [c, OPEN, 'casual']),
  ];
  const jobs = groups.flatMap(([chapter, plan, style]) =>
    screens.flatMap((screen) => {
      const setup = { ...setupOf(chapter, STAGE, gear ?? usualGear(chapter, STAGE)), plan };
      const runs = style === 'casual' ? seeds : Math.ceil(seeds / CAMPERS);
      return Array.from({ length: runs },
        (_, i) => ({ group: [chapter, plan, style].join(' '), screen, field: 'stage', style, setup, seed: from + i,
          wide: screen === 'landscape' }));
    })
  );
  const { done, played } = await playJobs(jobs, probe);
  for (const screen of screens) {
    const of = (chapter, plan, style) =>
      summary(done.filter((d) => d.screen === screen && d.group === [chapter, plan, style].join(' ')).map((d) => d.r));
    console.log(`\n== P6, the plans, ${screen}, ${seeds} seeds, stage ${STAGE} of the first chapter each may show in ==`);
    console.log('                       of the open yards: |  % of the mover | mobs over 6 s |  casual wins');
    console.log('     plan          ch   kills  on screen  |  still  corner  |  here   open  |  here   open');
    let failed = 0;
    for (const { id, from: chapter } of plans) {
      const [mover, still, corner, open] = [of(chapter, id, 'casual'), of(chapter, id, 'still'), of(chapter, id, 'corner'),
        of(chapter, OPEN, 'casual')];
      const { kills, screen: mobs } = against(mover.rs, open.rs, YARDS);
      const camp = [still, corner].map((r) => against(r.rs, mover.rs, YARDS).kills);
      const [late, usual] = [slow(mover), slow(open)];
      const ok = kills >= KEEPS && mobs >= KEEPS && camp.every((k) => k < 100) && late <= usual + SLOWER;
      if (!ok) failed++;
      const row = [kills, mobs, ...camp, late, usual, share(mover), share(open)].map((x, i) =>
        String(x).padStart([6, 9, 9, 7, 9, 7, 8, 6][i])
      );
      console.log(`${ok ? 'PASS' : 'FAIL'} ${id.padEnd(13)}${String(chapter).padStart(3)}${row.join(' ')}`);
    }
    console.log(
      `${failed ? 'FAIL' : 'PASS'} P6: ${
        plans.length - failed
      } of ${plans.length} plans keep ${KEEPS} % of the open yards' kills and mobs on screen, `
        + `leave the still and the corner bot behind the mover and slow at most ${SLOWER} % more of the mobs`,
    );
  }
  return { jobs: jobs.length, played };
}
