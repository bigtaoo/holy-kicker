// Fails if the built WeChat bundle (client/wechat/js/game.js) cannot load and boot in a mini-game.
// The bundle runs in a bare VM context shaped like one: `wx` (a stub that answers every call, reads
// the package's own files, loads every image and succeeds every callback API), `GameGlobal`, timers
// and requestAnimationFrame, a WebGL context that draws nothing, but no window, document, navigator,
// performance or URLSearchParams (iOS has none). Node has some of those of its own, so nothing else
// catches a bundle that reads one: Pixi 8.23 read `navigator` at load and the game stayed white on
// every phone, then the boot needed `performance`, listener functions on globalThis and its document,
// and URLSearchParams (platform/wechat/wxGlobals.ts stands them in). The boot runs to the end (touch
// handlers, share menu); any error it logs as failed fails the check, and so does a bundle whose
// Pixi has no event system (it took no tap at all on a phone). Run after `npm run build:wechat`;
// WX_LOAD_VERBOSE=1 prints what it logged and which wx APIs it touched.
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
const asked = new Set();
const INFO_CALLS = new Set(['getSystemInfoSync', 'getWindowInfo', 'getDeviceInfo', 'getAppBaseInfo']);

/** A stand-in for any wx object: every property is another stand-in, every call answers one. */
function stub() {
  return new Proxy(function() {}, {
    get(_, key) {
      if (typeof key === 'string') asked.add(key);
      if (key === Symbol.toPrimitive) return () => 0;
      if (typeof key === 'symbol' || key === 'then') return undefined;
      if (INFO_CALLS.has(key)) return () => ({ ...INFO });
      if (key === 'getStorageSync') return () => '';
      if (key === 'getPerformance') return () => ({ now: () => performance.now() * 1000 });
      if (key === 'createCanvas') return canvas;
      if (key === 'readFileSync') return readPackage;
      if (key === 'createImage') return image;
      return stub();
    },
    // an API with callbacks succeeds (loadSubpackage, loadFont, …)
    apply: (_, __, [options]) => {
      if (options && typeof options.success === 'function') {
        setTimeout(() => {
          options.success(stub());
          options.complete?.();
        });
      }
      return stub();
    },
    construct: () => stub(),
  });
}

const PACKAGE = fileURLToPath(new URL('../client/wechat/', import.meta.url));

/** The package's own files, as the file system manager reads them. */
function readPackage(path, encoding) {
  const bytes = readFileSync(PACKAGE + String(path).replace(/^\/+/, ''));
  return encoding ? bytes.toString(encoding) : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

/** Every wx.createCanvas(), in order, and which of them WebGL drew on: only the first is on screen. */
const canvases = [];
const drawnOn = new Set();
function canvas() {
  const c = stub();
  const index = canvases.length;
  canvases.push(new Error().stack.split('\n').slice(2, 6).join('\n'));
  // what the game sets on it (size, listener functions) stays, as on a wx canvas
  const own = new Map();
  return new Proxy(c, {
    get(target, key) {
      if (own.has(key)) return own.get(key);
      if (key === 'getContext') {
        return (type) => {
          if (/webgl/.test(type)) {
            drawnOn.add(index);
            return webgl();
          }
          return stub();
        };
      }
      return target[key];
    },
    set: (_, key, value) => (own.set(key, value), true),
    defineProperty: (_, key, desc) => (own.set(key, desc.value), true),
  });
}

/** wx.createImage(): loads whatever it is given, as a 64x64 picture. */
function image() {
  const img = { width: 64, height: 64, naturalWidth: 64, naturalHeight: 64, complete: false, onload: null, onerror: null };
  let src = '';
  Object.defineProperty(img, 'src', {
    get: () => src,
    set(value) {
      src = value;
      setTimeout(() => {
        img.complete = true;
        img.onload?.();
      });
    },
  });
  img.addEventListener = (type, fn) => {
    if (type === 'load') setTimeout(() => src && fn());
  };
  img.removeEventListener = () => {};
  return img;
}

/** A WebGL2 context that draws nothing but answers like one: distinct numbers for its constants,
 *  success for every status, an empty program, so Pixi's renderer comes up and the boot runs on. */
function webgl() {
  const constants = new Map();
  const constant = (name) => {
    if (!constants.has(name)) constants.set(name, 0x8000 + constants.size);
    return constants.get(name);
  };
  const program = new Set(['ACTIVE_ATTRIBUTES', 'ACTIVE_UNIFORMS', 'ACTIVE_UNIFORM_BLOCKS', 'ATTACHED_SHADERS']);
  const answers = {
    canvas: null,
    drawingBufferWidth: 1170,
    drawingBufferHeight: 2532,
    isContextLost: () => false,
    // as WeChat on iOS reports it: no stencil buffer, which Pixi 8.23's WebGL probe rejects
    getContextAttributes: () => ({ alpha: true, antialias: false, stencil: false, depth: true, premultipliedAlpha: true }),
    getSupportedExtensions: () => [],
    getExtension: () => null,
    getParameter: (p) => p === constant('VERSION') ? 'WebGL 2.0' : p === constant('SHADING_LANGUAGE_VERSION') ? 'WebGL GLSL ES 3.00' : 16,
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getShaderParameter: () => true,
    getProgramParameter: (_, p) => [...program].some((name) => constant(name) === p) ? 0 : true,
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    checkFramebufferStatus: () => constant('FRAMEBUFFER_COMPLETE'),
    getError: () => 0,
    getUniformBlockIndex: () => 0,
    getAttribLocation: () => -1,
  };
  return new Proxy({}, { get(_, key) {
    if (typeof key === 'symbol') return undefined;
    if (key in answers) return answers[key];
    if (/^[A-Z0-9_]+$/.test(key)) return constant(key);
    return () => ({});
  } });
}

const logged = [];
const said = [];
const quiet = { log: (...a) => said.push(a.join(' ')), info: (...a) => said.push(a.join(' ')),
  warn: (...a) => said.push('W ' + a.join(' ')), debug() {},
  error: (...args) => logged.push(args.map((a) => (a && a.stack ? `${a}\n${a.stack}` : String(a))).join(' ')) };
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
// which events are listened for on the global: none until the bundle stands the function in
// (wxGlobals.ts), then every registration through it is seen. Pixi's event system listens for
// `mouseup` there; without that system no tap reaches a card or a button.
const listened = new Set();
let addListener;
Object.defineProperty(ctx, 'addEventListener', {
  get() {
    const fn = addListener;
    return fn && ((type, ...rest) => (listened.add(type), fn(type, ...rest)));
  },
  set: (fn) => void (addListener = fn),
});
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
// let the boot run to its end
await new Promise((done) => setTimeout(done, 3000));
if (process.env.WX_LOAD_VERBOSE) console.log([...said, ...logged, [...asked].join(' ')].join('\n'));
const failed = logged.find((line) => /boot failed|ReferenceError/.test(line));
if (failed) {
  console.error('The WeChat boot fails in a mini-game (a browser global it lacks?):');
  console.error(`  ${failed.split('\n').slice(0, 3).join('\n  ')}`);
  process.exit(1);
}
if (process.env.WX_LOAD_VERBOSE)
  console.log(`canvases: ${canvases.length}, WebGL on ${[...drawnOn].join(',')}\n${canvases.join('\n--\n')}`);
if (!drawnOn.has(0)) {
  console.error('WebGL never reaches the first wx.createCanvas(), the only one on screen: the game draws off screen');
  console.error(`  WebGL on canvases ${[...drawnOn].join(',') || 'none'} of ${canvases.length} (Pixi fell back to 2D?)`);
  process.exit(1);
}
if (!asked.has('onTouchStart')) {
  console.error('The WeChat boot did not get as far as listening for touches within 3 s');
  process.exit(1);
}
if (!listened.has('mouseup')) {
  console.error("Pixi's event system never listens: no tap reaches a card or a button (is pixi.js/events imported?)");
  console.error(`  listened for on the global: ${[...listened].join(', ') || 'nothing'}`);
  process.exit(1);
}
console.log('WeChat bundle loads and boots in a mini-game without browser globals');
process.exit(0);
