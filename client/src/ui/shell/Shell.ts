import type { Application } from 'pixi.js';
import type { MonkId } from '@hk/engine';
import type { Art, Game } from '../../game/Game';
import { DragStick, STICK_RADIUS } from '../../game/dragStick';
import type { LevelSettings, QualityMode } from '../../game/quality';
import { liveStage, playsFresh, type SceneOptions } from '../../game/scene';
import { BALANCE } from '../../meta/balance';
import { EXPERIMENTS, enroll, experimentTag, forcedArms } from '../../meta/experiments';
import { backQuiet } from '../../meta/back';
import { dayKey } from '../../meta/daily';
import type { Tab } from '../../meta/progress';
import type { SavedRun } from '../../meta/resume';
import type { SaveData } from '../../meta/save';
import { prefsInForce } from '../layout/prefsInForce';
import type { SaveStore } from '../../meta/saveStore';
import { loadSettings } from '../../meta/settings';
import { stagesLive } from '../../meta/stagesLive';
import { pacedAds, type PacedAds } from '../../platform/adPacing';
import { bracketed } from '../../platform/brackets';
import type { Platform, Portal } from '../../platform/types';
import { Sound } from '../../audio/Sound';
import { languageProps, type Backend } from '../../net/backend';
import type { PerfReport } from '../../net/perfReport';
import { RunReplays } from '../../net/runReplays';
import type { Device, OfferPlace, PropValue } from '@hk/protocol';
import { loadMonkArt } from '../../art';
import { loadRunArt, lateArt, loadChapterArt } from '../../chapterArt';
import { LobbyScreen } from '../lobby/LobbyScreen';
import { LobbyArtLoad } from './lobbyArtLoad';
import { parseInvite } from '../../meta/invite';
import { ChallengeFlow } from '../challenge/challengeFlow';
import { settleFault, shellFaultGuard } from './shellFaults';
import { lobbyScreen } from './shellLobby';
import { ReminderBook } from './reminders';
import type { RunFlow, RunPick } from './run/runFlow';
import type { SettingsActions } from '../panels/settingsPanel';
import { PlayerName } from '../challenge/playerName';
import type { ReplayView } from '../challenge/replayWatch';
import type { Screen } from '../layout/uiLayout';
import { UpdatePrompt } from '../panels/updatePrompt';
import { onButtonTap } from '../widgets/button';
import { onUiSound } from '../widgets/uiSound';
import { ScreenHost } from './screenHost';
import { shellFrame } from './shellFrame';
import { firstScreen, offerResume, type OpeningHost } from './shellOpening';
import { leaveProps, placeOf, rewardedAd, type Place } from './shellReports';
import { FocusNav } from './focusNav';

// The game's flow (docs/design.md "Flow"): the first launch goes straight into chapter 1, afterwards lobby -> run ->
// results -> lobby. Owns the save, the current screen, the lobby and its routes (a chapter, a challenge, a replay, the
// resume offer), and the host's ads and portal hooks. The run itself, from its start to its results, is RunFlow's
// (run/runFlow.ts); the engine runs the chapter's waves and RunWatch follows each run frame by frame. The run's code (the
// game view, the engine's systems, the HUD, the results) is its own chunk (run/runKit.ts), fetched behind the lobby and
// awaited with a run's art: the first screen downloads the lobby alone. The first screen and the resume offer are in
// shellOpening.ts, the lobby's routes in shellLobby.ts, a frame's work in shellFrame.ts and what analytics hear in shellReports.ts.
// run/ holds the run's half of the shell; specs/ the headless shell's tests (testkit/testShell.ts), by area.

export class Shell {
  private save: SaveData;
  private readonly stick = new DragStick(STICK_RADIUS);
  /** The screen over the run, its wipe and layout, and the sideways cover (screenHost.ts). */
  private readonly screens: ScreenHost;
  /** The menus by the keys and the pad: the focus ring (focusNav.ts). */
  readonly nav: FocusNav;
  private shownMs = 0; // milliseconds on screen since the last `leave` event
  private quality: LevelSettings | null = null;
  /** Switches the render quality mode (boot.ts wires it to the quality runtime). */
  onQualityMode: (mode: QualityMode) => void = () => {};
  /** The `perf` sender (boot.ts feeds it the battle frames); a meter per real run. */
  perf: PerfReport | null = null;
  private loading = false; // a chapter's art pack is being fetched; taps on play wait for it
  private titlePlayed: Promise<void> = Promise.resolve(); // the title screen's PLAY has started the first run
  private readonly lobbyArt: LobbyArtLoad;
  private readonly challenge: ChallengeFlow; // the challenges: their records, the run in play and its replay, the weeks to pay
  private readonly replays: RunReplays; // each real run's replay, while the server collects them
  readonly sound: Sound;
  /** The host's ads, with the game silent while one plays and the interstitials paced (platform/adPacing.ts). */
  private readonly ads: PacedAds;
  /** The host's session hooks, each gameplay start or stop sent once. */
  private readonly portal: Portal;
  private readonly names: PlayerName;
  /** The run in play, from its start to its results (runFlow.ts); null until the run's chunk is in (runKit.ts). */
  private runs: RunFlow | null = null;
  private runsLoading: Promise<RunFlow> | null = null;
  /** The iOS app's reminders, booked on the way to the lobby and to the background; null on hosts without them. */
  private readonly reminders: ReminderBook | null;
  /** The iOS app's hot updates, offered over a free lobby; null on hosts without them. */
  private readonly updates: UpdatePrompt | null;
  private readonly faults = shellFaultGuard();
  /** The run on screen was resumed after a fault: one more fault settles it rather than offering it again. */
  private faultedRun = false;
  /** Reports a frame that threw (boot.ts wires it to the `anomaly` event). */
  onFault: (err: unknown) => void = () => {};
  /** Deletes the player's data and starts afresh (boot.ts, net/forgetMe.ts); null where there is no backend. */
  forgetMe: (() => Promise<boolean>) | null = null;
  /** The lobby came on screen (boot.ts asks the kill switch again from here, net/gate.ts GateRecheck). */
  onLobby: () => void = () => {};
  /** Whether the cloud save's last pass failed (boot.ts wires it to CloudSync.stalled; the account panel says so). */
  syncStalled: () => boolean = () => false;

  constructor(
    private readonly app: Application,
    private readonly platform: Platform,
    private readonly art: Art,
    private readonly scene: SceneOptions,
    private readonly store: SaveStore,
    /** Analytics and the leaderboard (net/backend.ts). */
    private readonly net: Backend,
    /** The kind of device (analytics); on a desktop the first run's move hint also names the keyboard. */
    private readonly device: Device = 'mobile',
    private readonly privacy: SettingsActions['privacy'] = null, // the player's privacy answer (net/privacyChoice.ts); null offline
    /** The device's memory, cores and GPU class for `session` (net/perfReport.ts sessionDevice). */
    deviceProps: Record<string, PropValue> = {},
  ) {
    this.screens = new ScreenHost(app, platform);
    this.names = new PlayerName(net, platform.storage, platform.portal);
    this.lobbyArt = new LobbyArtLoad(platform, art, this.app.renderer);
    this.replays = new RunReplays(net);
    // the lobby is drawn again when the record comes
    this.challenge = new ChallengeFlow(net, () => this.screens.relayout(), scene.challenge, scene.settleWeeks);
    this.challenge.invite = parseInvite(platform.invitedWith?.());
    this.save = this.enrolled(this.names.withDice(store.load()));
    store.save(this.save);
    prefsInForce(this.platform, this.save.prefs);
    const settings = loadSettings(platform.storage);
    this.sound = new Sound(platform, settings.volume, settings.music);
    // none on the first day of a return gift (meta/back.ts)
    this.ads = pacedAds(this.sound.muteDuring(platform.ads), BALANCE.ads.interstitialMinutes * 60_000,
      () => backQuiet(this.save.back, dayKey(Date.now())));
    this.portal = bracketed(platform.portal);
    this.reminders = platform.notify ? new ReminderBook(platform.notify, platform.storage, () => this.save) : null;
    this.updates = platform.updates ? new UpdatePrompt(platform.updates, this.screens.ui) : null;
    onButtonTap(() => this.sound.play('tap'));
    onUiSound((cue) => this.sound.play(cue));
    platform.bindStick(app, this.stick);
    // the keys and a pad's buttons walk the menus with a focus ring, or reach the screen (focusNav.ts)
    this.nav = new FocusNav(app.stage, app.stage, () => this.app.screen, () => this.screen);
    platform.onKey?.((code, repeat) => this.nav.key(code, repeat));
    app.canvas?.addEventListener?.('pointerdown', () => this.nav.pointer());
    // coming back to a run mid-fight is unfair; it waits on the pause panel instead, and is kept in case the game is closed for good
    platform.onHide(() => {
      this.runs?.hidden();
      this.reminders?.sync();
      this.updates?.hidden();
    });
    // nor is a fight the player can no longer steer: Resume takes a click, which brings the keys back
    platform.onKeysLost?.(() => this.runs?.hidden());
    app.stage.addChild(this.screens.ui);
    app.ticker.add(() => this.tick());
    net.track('session', { runs: this.save.runs, level: this.save.level, device: this.device, ...deviceProps,
      ...languageProps(platform, globalThis.navigator?.languages), ...platform.sessionProps?.(),
      ...(this.challenge.invite ? { invite: this.challenge.invite.week } : {}) });
    net.onLeave(() => this.leaving());
  }

  /** Where the player is as the game goes to the background, and for how long it was on screen. */
  private leaving(): Record<string, PropValue> {
    const secs = Math.round(this.shownMs / 1000);
    this.shownMs = 0;
    return leaveProps(this.place(), secs, this.screen, this.runs, this.platform);
  }

  /** Where the player is, as `leave` and `anomaly` name it. */
  place(): Place {
    return placeOf(this.screen, this.runs);
  }

  // The first screen, settled once it is up (`direct`, ?direct: no lobby); then the late art, the lobby's, chapter 2's.
  async start(direct = false): Promise<void> {
    await firstScreen(this.opening(), direct);
    // the run's code behind the lobby, so a tap on play waits on the chapter's art alone
    void this.runFlow().catch(() => undefined);
    // the art for later waits while the title screen is up: PLAY's run needs the line to itself
    void this.titlePlayed.then(() => lateArt()).then(() => this.lobbyArt.ready()).then(() =>
      loadChapterArt(this.platform, this.scene, this.art, 2)
    ).catch(() => undefined);
  }

  get run(): Game | null { // the current run, for dev console hooks
    return this.runs?.game ?? null;
  }

  /** The privacy toast waits: the first run's opening hint (drag to move) is on screen, or the run is paused (its panel or cards). */
  get toastWaits(): boolean {
    const r = this.runs;
    return !!r && (r.watch?.tutorial?.step === 'move' || (r.game !== null && !r.playing));
  }

  /** Records a share from the host's menu, with the screen it was made from. */
  shared(to: 'chat' | 'moments'): void {
    const from = this.screen instanceof LobbyScreen ? 'lobby' : this.place() === 'results' ? 'results' : 'run';
    this.net.track('share', { to, from });
  }

  applyQuality(s: LevelSettings): void {
    this.quality = s;
    this.runs?.game?.applyQuality(s);
  }

  /** Re-reads the save after the portal account changed (a guest signed in). */
  reloadSave(): void {
    const loaded = this.names.withDice(this.store.load());
    this.save = this.enrolled(loaded);
    if (this.save.arms !== loaded.arms) this.store.save(this.save);
    prefsInForce(this.platform, this.save.prefs);
    if (this.screen instanceof LobbyScreen) this.showLobby();
  }

  /** Redraws the lobby on the tab the player is on, a buy or restore's toast kept (the ad-free card's price or ownership changed). */
  redrawLobby(): void {
    if (this.screen instanceof LobbyScreen) this.screen.relayout();
  }

  private get screen(): Screen | null {
    return this.screens.screen;
  }

  private setScreen(screen: Screen | null): void {
    this.screens.set(screen);
  }

  /** What the run's host (RunHost) and the lobby's (ShellLobbyHost) both take from the shell. */
  private kit() {
    const { app, platform, art, scene, stick, net, device, sound, ads, portal, names, challenge } = this;
    return { app, platform, art, scene, stick, net, device, sound, ads, portal, names, challenge, save: () => this.save,
      commit: (save: SaveData) => this.commit(save), rewarded: (at: OfferPlace) => this.rewarded(at) };
  }

  /** `save` put in the experiments running here (meta/experiments.ts), and the events tagged with its arms. */
  private enrolled(save: SaveData): SaveData {
    const s = enroll(save, this.platform.host, Math.random, EXPERIMENTS, forcedArms(this.scene.arm));
    this.net.tag(experimentTag(s), s.tester);
    return s;
  }

  private commit(save: SaveData): void {
    // the mark is one way, and an open lobby still holds the save from before it was set
    if (this.save.tester && !save.tester) save = { ...save, tester: true };
    if (save.tester !== this.save.tester) this.net.tag(experimentTag(save), save.tester);
    // a monk bought or chosen in the lobby: his rig loads, and the lobby's figure steps in once it is there
    if (save.monk !== this.save.monk) loadMonkArt(this.platform, this.art, save.monk).catch(() => undefined);
    if (save.prefs !== this.save.prefs) prefsInForce(this.platform, save.prefs);
    this.save = save;
    this.store.save(save);
    // a rolled name reaches the boards from here
    this.names.sync(save);
    // and the scores and achievements Game Center keeps (the iOS app)
    this.platform.gameService?.saved(save);
  }

  /**
   * `open` opens the lobby on its settings panel (after a language change), on a tab (the results' next step)
   * or on the trial's page (after a trial run).
   */
  private showLobby(open: 'settings' | 'trial' | Tab | null = null): void {
    if (!this.lobbyArt.in) {
      void this.lobbyArt.ready().then(() => this.showLobby(open));
      return;
    }
    const lobby = lobbyScreen({
      ...this.kit(),
      privacy: this.privacy,
      reminders: this.reminders,
      forget: this.forgetMe,
      relobby: (save) => this.relobby(save),
      play: (chapter, c) => void this.play(chapter, undefined, null, c ?? null),
      playStage: (chapter, stage, hard) => {
        Object.assign(this.scene, liveStage(chapter, stage, hard));
        void this.play(chapter, undefined, null, 'yard');
      },
      settingsAgain: () => this.showLobby('settings'),
      setQuality: (quality) => this.onQualityMode(quality),
      watchReplay: (v) => this.watchReplay(v),
      syncStalled: () => this.syncStalled(),
    });
    if (open === 'settings') lobby.openSettings();
    else if (open === 'trial') lobby.openTrial();
    else if (open) lobby.openTab(open);
    this.setScreen(lobby);
    this.onLobby();
  }

  /** Keeps `save` and draws the lobby again with it. */
  private relobby(save: SaveData): void {
    this.commit(save);
    this.showLobby();
  }

  /** What the first screen and the resume offer need from the shell (shellOpening.ts). */
  private opening(): OpeningHost {
    return { ...this.kit(), lobbyArt: this.lobbyArt, setScreen: (screen) => this.setScreen(screen),
      play: (chapter, left, from, pick) => this.play(chapter, left, from, pick), showLobby: () => this.showLobby(),
      giveUp: (left) => void this.runFlow().then((r) => r.giveUp(left), () => this.showLobby()),
      titled: (played) => {
        this.titlePlayed = played;
      } };
  }

  /**
   * Starts a run of `chapter` (or goes on with `left`; `from` the results' Play again or Next chapter) once
   * its art is in (a later chapter's pack or a monk's rig may need fetching).
   */
  private play(chapter: number, left?: SavedRun, from: 'again' | 'next' | null = null, c: RunPick = null): Promise<void> {
    // the tap starts the perf event's ready time
    this.perf?.tapped();
    // a stage played from the lobby leaves the scene with it, so the open field's run loads no yard art
    if (c !== 'yard' && this.scene.stage?.live) Object.assign(this.scene, { yard: null, stage: null });
    return this.withArt(chapter,
      left?.state.config.monk ?? (typeof c === 'string' ? undefined : (c?.loadout?.monk as MonkId | undefined)) ?? this.scene.monk ??
        // the yard prototype and a link's 1-1 play a fresh account's first run, the kicker's
        (c === 'yard' && playsFresh(this.scene.stage) ? 'kicker' : this.save.monk), () => {
      // a run other than the one resumed after a fault starts with a clean slate
      if (!left) this.faultedRun = false;
      this.runs?.start(chapter, left, from, c);
    }, left ?
      left.state.config.yard !== undefined
      : c === 'trial' || c === 'arena'
      ? stagesLive()
      : typeof c === 'object' && c?.stage !== undefined);
  }

  /** The run's flow, its chunk fetched on first use (runKit.ts); a failed fetch is tried again on the next call. */
  private runFlow(): Promise<RunFlow> {
    this.runsLoading ??= import('./run/runKit').then(({ RunFlow }) => (this.runs ??= new RunFlow({
      ...this.kit(),
      replays: this.replays,
      setScreen: (screen) => this.setScreen(screen),
      showLobby: (tab) => this.showLobby(tab ?? null),
      play: (chapter, left, from, pick) => void this.play(chapter, left, from, pick),
      quality: () => this.quality,
      perf: () => this.perf,
      freeLobbyArt: () => this.lobbyArt.free(),
      raiseUi: () => this.app.stage.addChild(this.screens.ui),
    })), (err: unknown) => {
      this.runsLoading = null;
      throw err;
    });
    return this.runsLoading;
  }

  /**
   * Runs `then` once `chapter`'s art (`yards`: its walls too), `monk`'s rig and the run's code are in; on a failure, the
   * lobby (the next tap tries again).
   */
  private withArt(chapter: number, monk: MonkId, then: () => void | Promise<void>, yards = false): Promise<void> {
    if (this.loading) return Promise.resolve();
    this.loading = true;
    return Promise.all([loadRunArt(this.app.renderer, this.platform, this.scene, this.art, chapter, monk, yards), this.runFlow()]).then(
      () => {
        this.loading = false;
        // what `then` throws or rejects with rejects the returned promise, the same for a sync or an async one
        return then();
      },
      (err: unknown) => {
        this.loading = false;
        console.error(err);
        this.showLobby();
      },
    );
  }

  /** Watches a weekly's top run in the run view (ui/challenge/replayWatch.ts), with its sounds; Back goes to the lobby. */
  private watchReplay(v: ReplayView): void {
    void this.withArt(v.replay.config.chapter, v.replay.config.monk, async () => {
      const { replayScreen } = await import('./run/runKit');
      const { app, platform, art, scene, stick, sound, quality } = this;
      // the lobby goes at once, as for a run: left up under the wipe it would draw the art freed below
      this.setScreen(null);
      this.setScreen(
        replayScreen(v, { app, platform, art, scene, stick, sound, quality, ui: this.screens.ui, back: () => this.showLobby() }),
      );
      this.lobbyArt.free();
    }, !!v.replay.config.yard);
  }

  /** A rewarded ad offered at `at` (shellReports.ts). */
  private rewarded(at: OfferPlace): Promise<boolean> {
    return rewardedAd(this.ads, this.net, at);
  }

  /**
   * A frame threw (here or anywhere in the ticker, qualityRuntime.ts): reported, then the run or the screen
   * is put up afresh (ui/shell/faultGuard.ts). Never throws.
   */
  fault(err: unknown): void {
    settleFault(this.faults, err, (e) => this.onFault(e), () => this.recover());
  }

  /**
   * A run goes to the resume offer (settled like a give-up when it faulted once already, or is never kept);
   * anything else to a fresh lobby.
   */
  private recover(): void {
    const runs = this.runs;
    if (runs?.game) {
      const left = this.faultedRun ? null : runs.shelve();
      this.faultedRun = !!left;
      if (left) return offerResume(this.opening(), left);
      try {
        runs.end();
        return;
      } catch {
        runs.drop();
      }
    }
    this.faultedRun = false;
    this.showLobby();
  }

  private tick(): void {
    try {
      this.frame();
    } catch (err) {
      this.fault(err);
    }
  }

  private frame(): void {
    // frames only come while the game is on screen; a long stall (a breakpoint, a suspended tab) counts as one second
    this.shownMs += Math.min(this.app.ticker.deltaMS, 1000);
    const { app, platform, screens, runs, updates, ads, nav, sound } = this;
    shellFrame({ app, platform, screens, runs, updates, ads, nav, sound, screen: () => this.screen, place: () => this.place() });
  }
}
