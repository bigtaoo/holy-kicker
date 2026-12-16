// Fails if the built WeChat bundle (client/wechat/js/game.js) throws while it loads. The bundle runs
// in a bare VM context shaped like a mini-game: `wx` (a stub that answers every call), `GameGlobal`,
// timers and requestAnimationFrame, but no window, document, navigator or performance (iOS has none). Node has a
// `navigator` of its own, so nothing else catches a module that reads a browser global the moment it
// loads: Pixi 8.23 did (a Safari sniff), and the game stayed white on every phone
// (platform/wechat/wxGlobals.ts). The boot that follows stops where it needs WebGL, which the stub
// has not; until then a missing global (a ReferenceError it logs, as `performance` did on iOS)
// fails the check too. Run after `npm run build:wechat`.
import { existsSync, readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const BUNDLE = fileURLToPath(new URL('../client/wechat/js/game.js', import.meta.url));
if (!existsSync(BUNDLE)) {
  console.error('client/wechat/js/game.js is missing; run `npm run build:wechat` first');
  process.exit(1);
}

const INFO = { windowWidth: 390, windowHeight: 844, screenWidth: 390, screenHeight: 844, pixelRatio: 3, platform: 'ios', system: 'iOS 17',
  language: 'zh_CN', SDKVersion: '3.6.0', safeArea: { top: 47, bottom: 810, left: 0, right: 390, width: 390, height: 763 } };
const INFO_CALLS = new Set(['getSystemInfoSync', 'getWindowInfo', 'getDeviceInfo', 'getAppBaseInfo']);

/** A stand-in for any wx object: every property is another stand-in, every call answers one. */
function stub() {
  return new Proxy(function() {}, {
    get(_, key) {
      if (key === Symbol.toPrimitive) return () => 0;
      if (typeof key === 'symbol' || key === 'then') return undefined;
      if (INFO_CALLS.has(key)) return () => ({ ...INFO });
      if (key === 'getStorageSync') return () => '';
      if (key === 'getPerformance') return () => ({ now: () => performance.now() * 1000 });
      return stub();
    },
    apply: () => stub(),
    construct: () => stub(),
  });
}

const logged = [];
const quiet = { log() {}, info() {}, warn() {}, debug() {}, error: (...args) => logged.push(args.map(String).join(' ')) };
const ctx = {
  wx: stub(),
  console: quiet,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: (frame) => setTimeout(() => frame(performance.now()), 16),
  cancelAnimationFrame: clearTimeout,
};
ctx.GameGlobal = ctx;
createContext(ctx);
// the boot is async and needs WebGL; its rejection is the stub's, not the bundle's
process.on('unhandledRejection', () => {});

try {
  runInContext(readFileSync(BUNDLE, 'utf8'), ctx, { filename: 'game.js' });
} catch (err) {
  console.error('The WeChat bundle throws while it loads (a browser global read at module load?):');
  console.error(`  ${err && err.name}: ${err && err.message}`);
  process.exit(1);
}
// let the boot's promises run until it reaches WebGL
await new Promise((done) => setTimeout(done, 2000));
const missing = logged.find((line) => line.includes('ReferenceError'));
if (missing) {
  console.error('The WeChat boot reads a global a mini-game lacks:');
  console.error(`  ${missing.split('\n')[0]}`);
  process.exit(1);
}
console.log('WeChat bundle loads and boots up to WebGL without browser globals');
process.exit(0);
