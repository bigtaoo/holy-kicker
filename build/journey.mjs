import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDefine } from './buildId.mjs';
import { stagesJourney } from './stageJourney.mjs';

// Prints a whole player journey through the meta game (client/src/meta/journey.ts): bots play
// every run with the stats their save gives them, and the lobby is used between runs.
// Usage: npm run journey [-- style] [runs=N] [days=N] [stars=N] [ads|noads] [nolobby] [novariety] [seed=N] [monk=kicker|fat|novice]
//   e.g. npm run journey -- casual runs=3 noads
// stars=N: runs a session replays a cleared chapter short of three stars (default 1).
// `stages` plays the hundred stages instead, with options of its own (build/stageJourney.mjs):
//   e.g. npm run journey -- stages seeds=6
const args = process.argv.slice(2);
if (args.includes('stages')) {
  await stagesJourney(args);
  process.exit();
}
const num = (key, fallback) => Number(args.find((a) => a.startsWith(`${key}=`))?.slice(key.length + 1) ?? fallback);
const plan = {
  style: args.find((a) => !a.includes('=') && !['ads', 'noads', 'nolobby', 'novariety'].includes(a)) ?? 'casual',
  runsPerSession: num('runs', 2),
  ads: !args.includes('noads'),
  days: num('days', 30),
  seed: num('seed', 1),
  lobby: !args.includes('nolobby'),
  stars: num('stars', 1),
  monk: args.find((a) => a.startsWith('monk='))?.slice(5) ?? 'kicker',
  variety: !args.includes('novariety'),
};

const BALANCE = JSON.parse(readFileSync(new URL('../client/src/meta/balance.json', import.meta.url), 'utf8'));
const BALANCE_PRICES = () => BALANCE.dyes.prices;
const LAMP_DAYS = 14;
const engine = fileURLToPath(new URL('../engine', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'hk-journey-'));
const out = join(dir, 'journey.mjs');
try {
  await build({
    entryPoints: ['client/src/meta/journey.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: out,
    logLevel: 'error',
    alias: { '@hk/engine': engine },
    // the monk's economy and build constants (a corgi save gets no event dyes: meta/events.ts)
    define: buildDefine(),
  });
  const { journey } = await import(pathToFileURL(out).href);
  console.log(JSON.stringify(plan));
  const { clears, threeStars, days } = journey(plan, (line) => console.log(line));
  // the economy's check (docs/economy.md "Economy"): jade never piles up past the dearest dye and a
  // week's income (full gear closes the jade chest in the shop itself: chestBlock, shopFull.test.ts)
  const dearest = Math.max(...Object.values(BALANCE_PRICES()).map((p) => p.jade ?? 0));
  let worst = { day: 0, over: -Infinity, jade: 0, week: 0 };
  for (const d of days) {
    const week = days.filter((e) => e.day > d.day - 7 && e.day <= d.day).reduce((n, e) => n + e.jadeIn, 0);
    const over = d.jade - (dearest + week);
    if (over > worst.over) worst = { day: d.day, over, jade: d.jade, week };
  }
  const full = days.find((d) => d.gearFull)?.day ?? '-';
  console.log(
    `jade check: highest stock against ${dearest} + a week's income on day ${worst.day} (jade ${worst.jade}, week +${worst.week}): ${
      worst.over <= 0 ? 'ok' : `over by ${worst.over}`
    }`,
  );
  console.log(`gear full from day ${full}; dyes owned at the end: ${days.at(-1)?.dyes ?? 0}`);
  // the lamps' check: two weeks with the lamps open and the gear full must light one (the bot's
  // lamp rule waits on training, so a longer training line could starve the late game's copper sink)
  const opened = clears.find((c) => !c.hard && c.chapter >= BALANCE.lamps.opens)?.day ?? Infinity;
  const from = Math.max(opened, days.find((d) => d.gearFull)?.day ?? Infinity);
  const lit = days.at(-1)?.lamps ?? 0;
  if (from + LAMP_DAYS <= (days.at(-1)?.day ?? 0)) {
    console.log(`lamp check: ${lit} lit from day ${from}: ${lit > 0 ? 'ok' : `none in ${LAMP_DAYS} days or more`}`);
    if (lit === 0) process.exitCode = 1;
  }
  for (const c of clears) {
    console.log(`== ch${c.chapter}: day ${c.day}, run ${c.runs}, ${c.stars} stars, trained ${c.trained}\n   ${c.bonus}\n   ${c.gear}`);
  }
  // one line a chapter: tries to the first clear and its stars, then replays and the day to three stars
  console.log('chapter | tries | stars | 3 stars: replays, day');
  for (const c of clears) {
    const three = c.stars >= 3 ? { tries: [], day: c.day } : threeStars.find((t) => t.chapter === c.chapter);
    const at = three ? `${three.tries.length}, day ${three.day}` : '-';
    console.log(`ch${String(c.chapter).padStart(2)} | ${String(c.tries.length).padStart(5)} | ${String(c.stars).padStart(5)} | ${at}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
