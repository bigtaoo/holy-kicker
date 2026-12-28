// first, so that errors thrown while the rest loads are caught too (net/earlyErrors.ts)
import { takeEarlyErrors } from './net/earlyErrors';
import { ENGINE_VERSION } from './engineVersion';
import { Assets } from 'pixi.js';
import { loadArt, useWebp, webpDecodes } from './art';
import { warmTextures } from './gpuWarm';
import { DEFAULT_LOCALE, getLocale, loadLocale, setLocale } from './i18n';
import { cleanMsg, watchAnomalies } from './net/anomaly';
import { AnomalyStash } from './net/anomalyStash';
import { apiBase, Backend } from './net/backend';
import { BoardOutbox } from './net/boardOutbox';
import { CloudSync, SYNC_EVERY_MS } from './net/cloudSync';
import { Gate, GateRecheck, showGate } from './net/gate';
import { hitchContext, liveMobs, memProbe, PerfReport, sessionDevice } from './net/perfReport';
import { forgetMe } from './net/forgetMe';
import { deviceTimeZone, PrivacyChoice } from './net/privacyChoice';
import { patchGraphicsDestroy } from './game/graphicsDestroy';
import { levelRange, lowBattery, useMsaa } from './game/quality';
import { QualityRuntime, gpuName } from './game/qualityRuntime';
import type { SceneOptions } from './game/scene';
import { scheduleOf, setSchedule } from './meta/events';
import { enrollsNew } from './meta/experiments';
import { cachedLive, refreshLive } from './net/live';
import { SafeStore, SaveStore, type KeyValueStore } from './meta/saveStore';
import { loadSettings, pickLocale } from './meta/settings';
import type { Platform } from './platform/types';
import { healthAdvice } from './ui/panels/healthAdvice';
import { privacyToast } from './ui/panels/privacyUi';
import { DISPLAY_FAMILY, DISPLAY_FILE, setDisplayFont } from './ui/widgets/fonts';
import { Shell } from './ui/shell/Shell';
import { deviceOffline, watchNetwork } from './ui/layout/media';
import { setSentBack, setStagesLive, stagesLive } from './meta/stagesLive';
import { setStill } from './ui/motion/policy';
import { holdLate, lateArt } from './lateArt';
import { THEME, themedStore } from './theme';

// Boot shared by every entry: the language, the renderer, the art, then the shell. The
// platform is fully initialised before this runs (CrazyGames waits for its SDK first, since
// the save lives in the SDK's data module).
/** The page's loading screen bar and its share (index.html), at `share` of the way; no page on WeChat. */
function bootBar(share: number): void {
  if (typeof document === 'undefined') return;
  const page = document.getElementById?.('boot');
  page?.style.setProperty('--p', share.toFixed(3));
  page?.querySelector('em')?.setAttribute('data-p', String(Math.round(share * 100)));
}

/** The longest the boot waits on the display font, and on the cloud save before an experiment's arm is rolled (ms). */
const FONT_WAIT_MS = 4000;
const CLOUD_WAIT_MS = 4000;

/** `p`, or null once `ms` have gone by first. */
function capped<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((done) => setTimeout(() => done(null), ms))]);
}

export interface BootOptions {
  skipDetections?: boolean;
  direct?: boolean;
  /** Each step as boot reaches it, with what it says about itself (main.ios.ts's launch report). */
  stage?: (stage: string, info?: string) => void;
}

export async function boot(platform: Platform, scene: SceneOptions, opts: BootOptions = {}) {
  try {
    return await bootGame(platform, scene, opts);
  } catch (err) {
    // no reporter came up: what went wrong waits on the device for the next launch (net/anomalyStash.ts)
    try {
      const stash = new AnomalyStash(platform.storage);
      for (const e of [...takeEarlyErrors(), { msg: cleanMsg(err) }]) stash.push({ kind: 'error', place: 'boot', ...e });
    } catch {
      /* the storage is the platform's; boot's own failure is what the caller shows */
    }
    throw err;
  }
}

async function bootGame(platform: Platform, scene: SceneOptions, opts: BootOptions) {
  const stage = opts.stage ?? (() => undefined);
  // the script is in: about a third of the way (the bar crept there on its own while it came)
  bootBar(0.3);
  // destroyed trees free their graphics' contexts (game/graphicsDestroy.ts)
  patchGraphicsDestroy();
  const since = () => (typeof performance === 'undefined' ? 0 : performance.now());
  const script = since();
  const settings = loadSettings(platform.storage);
  // every language past en is its own chunk (zh bundled on WeChat): fetched while the renderer comes up,
  // awaited before the first text is drawn (English if it fails)
  const locale = pickLocale(settings, platform.languages());
  const lang = loadLocale(locale).then((ok) => setLocale(ok ? locale : DEFAULT_LOCALE));
  // the first screen's colour sheets come as WebP where the browser decodes them (a quarter of
  // the bytes; art.ts falls back to the PNG on any failed load); WeChat ships the PNGs alone
  const webp = opts.skipDetections ? Promise.resolve(false) : webpDecodes();
  let mode = scene.quality ?? settings.quality;
  let low = false;
  stage('probe');
  const device = await platform.probe();
  const msaa = useMsaa(mode, device);
  stage('app', `msaa=${msaa ? 1 : 0}`);
  const app = await platform.createApp(msaa);
  device.gpu = gpuName(app.renderer);
  stage('gl', `res=${app.renderer.resolution} msaa=${msaa ? 1 : 0} ${app.screen.width}x${app.screen.height}`);
  await Assets.init({ skipDetections: opts.skipDetections });
  const query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  // dev: ?still shows every UI tween's end at once (ui/motion/policy.ts)
  if (import.meta.env.DEV) setStill(query.has('still'));
  // dev: ?stages puts the yard stages in the lobby, played and kept with the save (meta/stagesLive.ts)
  if (import.meta.env.DEV && query.has('stages')) setStagesLive(true);
  const api = apiBase(platform.host, import.meta.env.DEV, query, import.meta.env.VITE_HK_API);
  // a host that blocks the backend plays offline, but its own analytics still follow the privacy answer
  const base = platform.backendBlocked ? null : api;
  const net = new Backend(platform, base, __HK_BUILD__, getLocale, new BoardOutbox(new SafeStore(base ? pageStorage() : null)));
  // set before the shell's first event: in the EEA nothing goes out until the player says yes
  const privacy = api ? new PrivacyChoice(net, platform, api, deviceTimeZone()) : null;
  const store = new SaveStore(platform.storage);
  // the kill switch (net/gate.ts): asked behind the art, its answer awaited before the first screen
  const gate = new Gate({ base, host: platform.host, game: THEME, build: __HK_BUILD__, engine: ENGINE_VERSION }, platform.storage);
  const gated = gate.check(import.meta.env.DEV ? query.get('gate') : null);
  const reloadPage = () => {
    gate.leaving();
    location.reload();
  };
  let shell: Shell | null = null;
  // the cloud save where the host keeps none of its own (docs/cloud-save.md "The cloud save")
  const cloud = base && (platform.host === 'web' || platform.host === 'ios') ?
    new CloudSync({
      base,
      game: THEME,
      kv: platform.storage,
      store,
      reload: () => shell?.reloadSave(),
      playing: () => shell?.place() === 'run',
    }) :
    null;
  // a ranked run names the slot a fresh sync wrote, so the server can hold its loadout against it
  if (cloud) net.proof = () => cloud.prove();
  // a save about to be put in an experiment's arm is merged with the cloud first, so the arm is the
  // merged save's (docs/experiments.md): the pass runs behind the art once the gate says play (a
  // stopped build never touches the cloud), the shell waits on both at most CLOUD_WAIT_MS
  const merged = cloud && enrollsNew(() => store.current(), platform.host)
    ? capped(gated.then((v) => (v === 'play' ? cloud.auto() : null)), CLOUD_WAIT_MS)
    : null;
  // the display font, before the first text is measured; system fonts if it fails or is slow
  const font = capped(platform.loadFont(DISPLAY_FILE, DISPLAY_FAMILY).catch(() => null), FONT_WAIT_MS);
  await lang;
  // a game in China opens on the health advice for games (WeChat; ui/panels/healthAdvice.ts)
  const advice = platform.host === 'wechat' ? healthAdvice(app, () => platform.safeInsets()) : null;
  useWebp(await webp);
  // a new save's first screen is a run: its code comes in beside the art rather than after it, and the
  // late art (lateArt.ts) waits for the first screen instead of sharing a slow network with both
  if (opts.direct || !store.current().firstRunDone) void import('./ui/shell/run/runKit').catch(() => null);
  let shown = () => {};
  holdLate(new Promise<void>((done) => (shown = done)));
  // WeChat ships its art in the package and the iOS app on the device: only the web waits on a network
  stage('art');
  const art = await loadArt(platform, scene, (k) => bootBar(0.35 + 0.55 * k), platform.host !== 'wechat' && platform.host !== 'ios');
  setDisplayFont(await font);
  // on the GPU behind the loading screen, not in the first run's first frame
  warmTextures(app.renderer, art);
  void lateArt().then(() => warmTextures(app.renderer, art));
  const artMs = since();
  const verdict = await gated;
  if (verdict !== 'play') {
    // the page over the loading screen; a portal's own loading cover lifts so the player sees it
    stage('gate', verdict);
    platform.portal.loaded();
    showGate(verdict, reloadPage);
    return new Promise<never>(() => undefined);
  }
  // the yard stages or the open field, before the shell picks its first screen
  setSentBack(gate.field);
  stage('shell');
  await merged;
  // the events this device goes by (meta/events.ts): the last schedule the server sent, then its fresh one
  setSchedule(scheduleOf(cachedLive(platform.storage), THEME));
  shell = new Shell(app, platform, art, scene, store, net, device.tablet ? 'tablet' : device.mobile ? 'mobile' : 'desktop', privacy,
    sessionDevice(device));
  const quality = new QualityRuntime(app, levelRange(mode, device), (s) => shell.applyQuality(s), () => !shell.run?.stepping,
    () => shell.place() !== 'run', platform.density?.bind(platform));
  // frame rates and things gone wrong on the device (the `perf` and `anomaly` events)
  const probe = memProbe(app);
  const perf = (shell.perf = new PerfReport(net, probe));
  const anomalies = watchAnomalies(app, platform, net, probe, () => {
    const place = shell.place();
    const s = shell.run?.engine.state;
    return place === 'run' && s ? { place, wave: Math.max(1, s.wave) } : { place };
  }, takeEarlyErrors());
  shell.onFault = (err) => anomalies.error(err);
  // a build left open hears a stop or a reload on its way back to the lobby, never in a run
  // and is sent to the open field or back there, between two runs
  const recheck = new GateRecheck(gate, Date.now, (v) => showGate(v, reloadPage), () => shell.place() === 'run', () => {
    const was = stagesLive();
    setSentBack(gate.field);
    if (stagesLive() !== was) shell.redrawLobby();
  });
  shell.onLobby = () => recheck.lobby();
  // Settings › Account & data › Delete my data: the server's copy and the device's, then a fresh start
  if (privacy && base) shell.forgetMe = () => forgetMe({ net, cloud, store, kv: platform.storage, restart: reloadPage });
  quality.onFault = (err) => shell.fault(err);
  quality.onBattleFrame = (f) => {
    const s = shell.run?.engine.state;
    perf.frame(f, s ? liveMobs(s) : 0, s ? hitchContext(s) : 0);
    anomalies.frame(f.ms);
    platform.analytics?.frame(f.ms);
  };
  // a ?quality= dev switch pins the mode for the session
  if (!scene.quality) shell.onQualityMode = (m) => quality.setRange(levelRange(mode = m, device, low));
  platform.onBattery((b) => {
    if (lowBattery(b, low) === low) return;
    low = !low;
    quality.setRange(levelRange(mode, device, low));
  });
  bootBar(0.95);
  stage('start');
  await shell.start(opts.direct);
  stage('started');
  shown();
  // the page's loading screen (index.html) goes once the first screen is up; no page on WeChat
  if (typeof document !== 'undefined') document.getElementById?.('boot')?.remove();
  advice?.close();
  net.loaded({ script, art: artMs });
  void cloud?.auto();
  platform.onHide(() => void cloud?.auto());
  if (cloud) {
    // a failed pass tries again each minute and at once when the network comes back; the account panel says it waits
    shell.syncStalled = () => cloud.stalled();
    watchNetwork(() => void (deviceOffline() ? null : cloud.reconnect()));
    setInterval(() => void (cloud.stalled() ? cloud.auto() : null), SYNC_EVERY_MS);
  }
  if (base) {
    void refreshLive(() => net.live(), platform.storage).then((live) => {
      setSchedule(scheduleOf(live, THEME));
      shell.redrawLobby();
    });
  }
  if (privacy?.noticeDue()) {
    privacyToast(app, () => platform.safeInsets(), () => shell.toastWaits, () => privacy.noticeShown());
  }
  return { app, shell, quality, device, cloud, gate };
}

/**
 * The page's own storage, for what is too big for a host's (a portal's cloud data): the board runs
 * waiting to go (net/boardOutbox.ts); null where there is none.
 */
function pageStorage(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : themedStore(localStorage);
  } catch {
    return null;
  }
}
