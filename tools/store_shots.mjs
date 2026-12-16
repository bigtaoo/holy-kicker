// Takes the App Store screenshots of one app in one language (docs/store.md "Screenshots").
// usage: node tools/store_shots.mjs <monk|corgi> <lang> [--only horde,cards] [--seed 7] [--out dir] [--landscape]
// (--landscape: a 1920x1080 desktop page instead, for web portals such as Poki; --header: App Store
// Connect's 5244x2950 product page header, the scene without its HUD, as header_<lang>_<scene>.png;
// --snap N: the kick's N frames 100 ms apart instead of 4, to pick from; --freeze: the kick
// paused at its peak and taken once.)
// Needs the theme's dev server: `npm run dev` (port 5174) for monk, `npm run dev:new` (5184) for
// corgi. It opens the system Chrome in a window of its own (a hidden page stops drawing) at
// 393x852 and 3x, so every shot is the 6.1"/6.3" iPhone's 1179x2556. The balance bot plays each
// scene (?direct&autoplay&from=N&chapter=C) until its moment comes, the dev fps readout is hidden
// and the page is captured; the lobby seeds a save two chapters in. A bot that falls on the way
// never reaches its moment, so that take fails: run it again with another --seed.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { STORE_SAVE } from './storeSave.mjs';

const args = process.argv.slice(2);
const [theme, lang] = args;
// the game's languages (client/src/i18n/index.ts)
const LANGS = ['en', 'zh', 'de', 'fr', 'es', 'it', 'pt', 'pl', 'ru', 'ja', 'ko', 'vi', 'tr', 'th', 'id'];
if (!['monk', 'corgi'].includes(theme) || !LANGS.includes(lang)) {
  console.error(`usage: node tools/store_shots.mjs <monk|corgi> <${LANGS.join('|')}> [--only horde,cards] [--seed N] [--out dir]`);
  process.exit(1);
}
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const seed = opt('seed', '7');
const out = opt('out', theme === 'monk' ? 'art/store/ios' : 'art/reskin/corgi/ios/store');
const origin = theme === 'monk' ? 'http://localhost:5174' : 'http://localhost:5184';
// the corgi's browser keys sit under its prefix (client/src/theme.ts)
const key = (k) => (theme === 'monk' ? k : `${theme}:${k}`);

// a save two chapters in, for the lobby and every run
const SAVE = STORE_SAVE;

// Each scene: the url's switches, and when the bot has reached the moment to capture.
const SCENES = {
  // a chapter 1 horde at wave 30
  // (a crowd, and the wave's banner gone: the rushed bot can clear the field, so wait for one;
  // `still` is checked after the settle)
  horde: { q: 'chapter=1&from=30', ready: (s) => s.wave >= 30 && s.mobs.length >= 150 && s.waveT >= 120, still: (s) => s.wave >= 30, settle: 600 },
  // the Holy Kick in flight: a chain of kicked bodies bowling through a chapter 1 horde (`snap`:
  // the flight lasts under a second, so `snap` frames 100 ms apart are saved, -b, -c, … after the
  // first, to pick from; with --freeze the run is paused at its `peak` instead and taken once)
  kick: {
    q: 'chapter=1&from=12',
    ready: (s) => s.wave >= 12 && s.waveT >= 120 && s.flyers.length >= 6 && s.mobs.length >= 60 && s.players[0].offer.length === 0,
    settle: 0,
    snap: 4,
    // with --freeze: the moment five of its bodies have flown a quarter of the way and are still on
    // the screen (world units are 1000ths: 1300 units of flight, the frame 1080x1920 around the monk)
    peak: (s) =>
      s.flyers.filter((f) =>
        f.travel * 4 <= f.range * 3 && Math.abs(f.x - s.players[0].x) < 500 * 1000 && Math.abs(f.y - s.players[0].y) < 850 * 1000
      ).length >= 5,
  },
  // the level-up cards, early in chapter 2 (held up while they fade in: the bot would pick at 1.3 s)
  cards: { q: 'chapter=2&from=8', ready: (s) => s.wave >= 8 && s.players[0].offer.length > 0, settle: 1500, hold: true },
  // the wave 20 mid-boss of chapter 1
  boss: { q: 'chapter=1&from=20', ready: (s) => s.wave >= 20 && s.elites.length > 0 && s.waveT >= 150, still: (s) => s.elites.length > 0, settle: 600 },
  // chapter 3 at wave 12
  ch3: { q: 'chapter=3&from=12', ready: (s) => s.wave >= 12 && s.mobs.length >= 80 && s.waveT >= 120, still: (s) => s.wave >= 12, settle: 2000 },
  // the other day maps at wave 12, to judge their grounds (taken only when asked for with --only)
  ch2: { q: 'chapter=2&from=12', ready: (s) => s.wave >= 12, settle: 6000 },
  ch4: { q: 'chapter=4&from=12', ready: (s) => s.wave >= 12, settle: 6000 },
  ch5: { q: 'chapter=5&from=12', ready: (s) => s.wave >= 12, settle: 6000 },
  ch7: { q: 'chapter=7&from=12', ready: (s) => s.wave >= 12, settle: 6000 },
  lobby: { q: '', ready: null, settle: 4000 },
  // App Review's screenshot of the ad-free purchase: the Shop tab of a new player's lobby, with
  // the fake store's card (not one of the listing's six; taken only when asked for with --only)
  iap: { q: 'store=fake', ready: null, settle: 3000, save: { firstRunDone: true, runs: 1 }, tap: [39, 822] },
};
const header = args.includes('--header');
const landscape = header || args.includes('--landscape');
// the listing's six, in the store's order (their file names' numbers)
const LISTING = ['horde', 'kick', 'cards', 'boss', 'ch3', 'lobby'];
const only = opt('only', LISTING.join(',')).split(',');

const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: [
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion',
    landscape ? '--window-size=1700,1000' : '--window-size=500,1000',
  ],
});
mkdirSync(out, { recursive: true });
try {
  for (const name of Object.keys(SCENES)) {
    if (!only.includes(name)) continue;
    const scene = SCENES[name];
    const frozen = Boolean(scene.peak) && args.includes('--freeze');
    const ctx = await browser.newContext(
      landscape
        ? header ? { viewport: { width: 2622, height: 1475 }, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2 }
        : { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    );
    const settings = { locale: lang, dataSharing: 'no', noticeSeen: true };
    await ctx.addInitScript(
      ([k, v, sk, sv]) => {
        localStorage.setItem(k, v);
        if (sk) localStorage.setItem(sk, sv);
      },
      [key('hk.settings'), JSON.stringify(settings), key('hk.save'), JSON.stringify(scene.save ?? SAVE)],
    );
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    const url = scene.ready ? `${origin}/?direct&autoplay&${scene.q}&seed=${seed}&quality=high` : `${origin}/?${scene.q}`;
    console.log(`${name}: ${url}`);
    await page.goto(url);
    if (scene.ready) {
      await page.waitForFunction(
        ([src, peak]) => {
          const run = globalThis.__shell?.run;
          if (!run) return false;
          const s = run.engine.state;
          if (s.outcome !== 'playing') throw new Error('the bot fell');
          const holds = (f) => new Function('s', `return (${f})(s)`)(s);
          if (!holds(src) || (peak && !holds(peak))) return false;
          if (peak) run.paused = true;
          return true;
        },
        [scene.ready.toString(), frozen ? scene.peak.toString() : null],
        { polling: scene.snap ? 'raf' : 100, timeout: 240000 },
      );
    }
    if (scene.hold) {
      await page.evaluate(() => {
        __shell.run.autoplay.offerMs = -60000;
      });
    }
    await page.waitForTimeout(scene.settle);
    // a bot that falls while the scene settles starts a fresh run, which is no shot either
    const still = scene.snap ? null : (scene.still ?? scene.ready);
    if (still && !(await page.evaluate((src) => new Function('s', `return (${src})(s)`)(__shell.run.engine.state), still.toString()))) {
      throw new Error(`${name}: the bot fell while the scene settled; try another --seed`);
    }
    // a battle scene never catches level-up cards that came up while it settled
    if (scene.ready && !scene.hold && !scene.snap) {
      await page.waitForFunction(() => __shell.run.engine.state.players[0].offer.length === 0, null, { polling: 100, timeout: 30000 });
      await page.waitForTimeout(300);
    }
    if (scene.tap) {
      await page.mouse.click(...scene.tap);
      await page.waitForTimeout(1500);
    }
    await page.evaluate((bare) => {
      // the dev fps and tick readout (client/src/game/devReadout.ts)
      const label = globalThis.__shell?.run?.label;
      if (label) label.view.visible = false;
      // the header shows the world alone: the run's HUD (RunHud, held by the shell's run flow) goes
      if (bare) for (const v of Object.values(globalThis.__shell ?? {})) if (v?.hud?.view) v.hud.view.visible = false;
    }, header);
    const file = join(out, header ? `header_${lang}_${name}.png` : name === 'iap' ? `iap_adfree_review_${lang}.png` : `${lang}_${LISTING.indexOf(name) + 1}_${name}.png`);
    await page.screenshot({ path: file });
    console.log(`saved ${file}`);
    for (let k = 1; k < (scene.snap && !frozen ? Number(opt('snap', scene.snap)) : 1); k++) {
      await page.waitForTimeout(100);
      const more = file.replace(/\.png$/, `-${'bcdefghijklmno'[k - 1]}.png`);
      await page.screenshot({ path: more });
      console.log(`saved ${more}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
