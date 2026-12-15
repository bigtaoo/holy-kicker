// Records a store gameplay video with the dev server's ?autoplay&record switches (client/src/dev/recorder.ts).
// usage: node tools/record_video.mjs <landscape|portrait|phone|iphone> [--from 25] [--seconds 30] [--seed 7]
//        [--chapter 1] [--extra "&relic=staff"] [--theme monk|corgi] [--lang en|zh] [--out art/store/video/raw] [--seasoned]
// (--seasoned: plays with the store's save two chapters in, tools/storeSave.mjs, so the run is a full 50-wave
// chapter; without it a fresh save plays its 20-wave first run.)
// Needs the theme's dev server: `npm run dev` (port 5174) for monk, `npm run dev:new` (5184) for corgi.
// A landscape take plays a real landscape run (RunConfig.wide), as a desktop player sees it. It opens the system Chrome in a window of its own (a hidden
// or throttled page stops drawing, so not the in-app browser and not a background tab), lets
// the bot rush to the --from wave, records --seconds of play at the shape's exact size and saves
// the file. tools/store_video.py cuts the store's files from the recordings.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { STORE_SAVE } from './storeSave.mjs';

const args = process.argv.slice(2);
const shape = args[0];
if (!['landscape', 'portrait', 'phone', 'iphone'].includes(shape)) {
  console.error('usage: node tools/record_video.mjs <landscape|portrait|phone|iphone> [--from N] [--seconds S] [--seed N] [--chapter N] [--extra "&k=v"] [--theme monk|corgi] [--lang en|zh] [--out dir]');
  process.exit(1);
}
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const from = Number(opt('from', '25'));
const seconds = Number(opt('seconds', '30'));
const seed = opt('seed', '7');
const chapter = opt('chapter', '1');
const theme = opt('theme', 'monk');
// the browser's language picks the game's (a fresh save follows navigator.languages)
const lang = opt('lang', 'en');
const out = opt('out', theme === 'monk' ? 'art/store/video/raw' : `art/reskin/${theme}/store/video/raw`);
const origin = theme === 'monk' ? 'http://localhost:5174' : 'http://localhost:5184';
const url =
  `${origin}/?direct&autoplay&record=${seconds}&shape=${shape}&from=${from}` +
  `&chapter=${chapter}&seed=${seed}&quality=high${opt('extra', '')}`;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: [
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion',
    '--window-size=1000,800',
  ],
});
let kicks;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 700 }, acceptDownloads: true, locale: lang === 'zh' ? 'zh-CN' : 'en-US' });
  // the Holy Kicks' times in the recording, so the cut can open on one (bodies in flight)
  let t0 = 0;
  page.on('console', (m) => {
    if (!m.text().startsWith('record:')) return;
    console.log(m.text());
    if (m.text().startsWith('record: recording')) t0 = Date.now();
  });
  let flying = false;
  kicks = setInterval(() => {
    page
      .evaluate(() => globalThis.__shell?.run?.engine.state.flyers.length ?? 0)
      .then((n) => {
        if (t0 && n >= 3 && !flying) console.log(`kick at ${((Date.now() - t0) / 1000).toFixed(1)} s (${n} bodies)`);
        flying = n >= 3;
      })
      .catch(() => {});
  }, 100);
  page.on('pageerror', (e) => console.error('page error:', e.message));
  if (args.includes('--seasoned')) {
    const key = (k) => (theme === 'monk' ? k : `${theme}:${k}`);
    await page.addInitScript(
      ([sk, sv, gk, gv]) => {
        localStorage.setItem(sk, sv);
        localStorage.setItem(gk, gv);
      },
      [key('hk.save'), JSON.stringify(STORE_SAVE), key('hk.settings'), JSON.stringify({ locale: lang, dataSharing: 'no', noticeSeen: true })],
    );
  }
  console.log(`opening ${url}`);
  await page.goto(url);
  // the rush runs at 6x, about 2.5 s a wave; then the recording itself. A bot that falls on the
  // way would hold the death panel, so that fails the take instead of recording it.
  const download = await Promise.race([
    page.waitForEvent('download', { timeout: (from * 5 + seconds + 60) * 1000 }),
    page
      .waitForFunction(() => globalThis.__shell?.run?.rushing && __shell.run.engine.state.outcome !== 'playing', null, { polling: 500, timeout: 0 })
      .then(async () => {
        throw new Error(`the bot fell on wave ${await page.evaluate(() => __shell.run.engine.state.wave)}; try another --seed`);
      }),
  ]);
  mkdirSync(out, { recursive: true });
  const file = join(out, `${shape}${lang === 'en' ? '' : `-${lang}`}-ch${chapter}-w${from}-s${seed}${args.includes('--seasoned') ? '-seasoned' : ''}.${download.suggestedFilename().split('.').pop()}`);
  await download.saveAs(file);
  console.log(`saved ${file}`);
} finally {
  clearInterval(kicks);
  await browser.close();
}
