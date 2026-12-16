// Fails if the built WeChat bundle (client/wechat/js/game.js) throws while it loads. The bundle runs
// in a bare VM context shaped like a mini-game: `wx` (a stub that answers every call), `GameGlobal`,
// timers, `performance` and requestAnimationFrame, but no window, document or navigator. Node has a
// `navigator` of its own, so nothing else catches a module that reads a browser global the moment it
// loads: Pixi 8.23 did (a Safari sniff), and the game stayed white on every phone
// (platform/wechat/wxGlobals.ts). Only loading is judged; the boot that follows needs WebGL, which
// the stub has not, so its failure is expected and ignored. Run after `npm run build:wechat`.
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
      return stub();
    },
    apply: () => stub(),
    construct: () => stub(),
  });
}

const quiet = { log() {}, info() {}, warn() {}, error() {}, debug() {} };
const ctx = {
  wx: stub(),
  console: quiet,
  performance,
  setTimeout: () => 0,
  clearTimeout() {},
  setInterval: () => 0,
  clearInterval() {},
  requestAnimationFrame: () => 0,
  cancelAnimationFrame() {},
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
console.log('WeChat bundle loads without browser globals');
