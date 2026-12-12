import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Prints the balance report: bots play whole chapters over many seeds (engine/bot/balance.ts).
// Usage: npm run balance [-- runs [style ...] [relic] [sutras] [ch=N] [bonus=stat:n,...]]   e.g. npm run balance -- 20 casual staff ch=2
// `monk=fat` (or novice) plays as that monk; `wide` plays on a landscape screen (RunConfig.wide).
// `form=1` (or 2) plays the relic's form A (or B), docs/mastery.md Part 2.
// `bonus=attack:20,maxHp:30` plays with stats from gear and training (RunConfig.bonus).
// `sutras` puts every sutra's spells and passive in the pool, `sutras=roar,focus` only those.
// `tech=bomb` starts every run with that technique; `tech=fav` with the spell the bot raised highest on the same seed without one.
// `form=1` plays the relic's first form; `ins=bolt,palm` plays with those inscriptions (RunConfig.inscriptions), the bot playing to them.
// `from=35` plays the duel instead: each run up to the boss of wave 35 and its fight alone (engine/bot/duel.ts).
// `variety` plays with run variety on (RunConfig.variety: sites, curses, more affixes; docs/run-variety.md), as a chapter
// run does from engine 67.
// The level-up card actions (reroll, ban, skip) follow balance.json "cards" as a real run does; `nocards` plays without them.
const RELICS = ['ball', 'staff', 'fish', 'beads', 'bowl'];
const [runs = '10', ...rest] = process.argv.slice(2);
const relic = rest.find((a) => RELICS.includes(a)) ?? 'ball';
const sutraArg = rest.find((a) => a.startsWith('sutras'));
const sutras = !sutraArg ? [] : sutraArg === 'sutras' ? ['lotus', 'halo', 'roar', 'focus'] : sutraArg.slice('sutras='.length).split(',');
const chArg = rest.find((a) => a.startsWith('ch='));
const chapter = chArg ? Number(chArg.slice(3)) : 1;
const bonusArg = rest.find((a) => a.startsWith('bonus='));
const bonus = bonusArg
  ? Object.fromEntries(bonusArg.slice('bonus='.length).split(',').map((kv) => kv.split(':')).map(([k, v]) => [k, Number(v)]))
  : {};
const monkArg = rest.find((a) => a.startsWith('monk='));
const monk = monkArg ? monkArg.slice('monk='.length) : 'kicker';
const wide = rest.includes('wide');
const techArg = rest.find((a) => a.startsWith('tech='));
const technique = techArg ? techArg.slice('tech='.length) : null;
const formArg = rest.find((a) => a.startsWith('form='));
const form = formArg ? Number(formArg.slice('form='.length)) : undefined;
const insArg = rest.find((a) => a.startsWith('ins='));
const inscriptions = insArg ? insArg.slice('ins='.length).split(',') : [];
const noCards = rest.includes('nocards');
const variety = rest.includes('variety');
const fromArg = rest.find((a) => a.startsWith('from='));
const from = fromArg ? Number(fromArg.slice('from='.length)) : 0;
const rules = JSON.parse(readFileSync('client/src/meta/balance.json', 'utf8')).cards;
const cards = noCards || !rules
  ? undefined
  : { rerolls: rules.rerolls, adRerolls: rules.adRerolls, bans: rules.bans, skips: rules.skips, skipHeal: rules.skipHealPercent };
const styles = rest.filter((a) =>
  a !== 'nocards' && a !== 'variety' && !RELICS.includes(a) && a !== sutraArg && a !== chArg && a !== bonusArg && a !== monkArg &&
  a !== 'wide' &&
  a !== techArg && a !== formArg && a !== insArg && a !== fromArg
);

const dir = mkdtempSync(join(tmpdir(), 'hk-balance-'));
const out = join(dir, 'balance.mjs');
try {
  await build({ entryPoints: ['engine/bot/balance.ts', 'engine/bot/duel.ts'], outdir: dir, outExtension: { '.js': '.mjs' }, bundle: true,
    platform: 'node', format: 'esm', logLevel: 'error' });
  const { balanceReport } = await import(pathToFileURL(out).href);
  const { duelReport } = await import(pathToFileURL(join(dir, 'duel.mjs')).href);
  const started = Date.now();
  const lines = from
    ? duelReport(Number(runs), styles.length ? styles : ['casual', 'skilled'], chapter, from, bonus, cards)
    : balanceReport(Number(runs), styles.length ? styles : undefined, 50, relic, sutras, chapter, bonus, monk, wide, technique, form,
      inscriptions, cards, variety);
  for (const line of lines) console.log(line);
  console.log(`(${((Date.now() - started) / 1000).toFixed(1)}s)`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
