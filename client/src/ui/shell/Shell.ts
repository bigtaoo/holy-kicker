import type { Application } from 'pixi.js';
import { isBossWave, type MonkId } from '@hk/engine';
import type { Art, Game } from '../../game/Game';
import { DragStick, STICK_RADIUS } from '../../game/dragStick';
import type { LevelSettings, QualityMode } from '../../game/quality';
import type { SceneOptions } from '../../game/scene';
import { computeViewport, wideScreen } from '../../game/viewport';
import { BALANCE } from '../../meta/balance';
import { EXPERIMENTS, enroll, experimentTag, forcedArms } from '../../meta/experiments';
import { backQuiet, visit } from '../../meta/back';
import { dayKey, rollDay } from '../../meta/daily';
import { fixPatrolClock, startPatrol } from '../../meta/patrol';
import type { Tab } from '../../meta/progress';
import { dropRun, loadRun, type SavedRun } from '../../meta/resume';
import type { SaveData } from '../../meta/save';
import type { Prefs } from '../../meta/prefs';
import { setMotionChoice, touchOnly } from '../layout/media';
import { setTouchChoice } from '../layout/hands';
import { setVision } from '../layout/vision';
import type { SaveStore } from '../../meta/saveStore';
import { loadSettings } from '../../meta/settings';
import { pacedAds, type PacedAds } from '../../platform/adPacing';
import { bracketed } from '../../platform/brackets';
import type { Platform, Portal } from '../../platform/types';
import { Sound } from '../../audio/Sound';
import { languageProps, type Backend } from '../../net/backend';
import { runLeave } from '../../net/leaveProps';
import type { PerfReport } from '../../net/perfReport';
import { RunReplays } from '../../net/runReplays';
import type { Device, OfferPlace, PropValue } from '@hk/protocol';
import { loadMonkArt, loadPic } from '../../art';
import { loadRunArt, lateArt, loadChapterArt } from '../../chapterArt';
import { wornRig } from '../../game/dyedRig';
import { isTrialRun } from '../../meta/trialRun';
import { wornDye } from '../../meta/dyes';
import { LobbyScreen } from '../lobby/LobbyScreen';
import { LobbyArtLoad } from './lobbyArtLoad';
import { parseInvite } from '../../meta/invite';
import { ChallengeFlow } from '../challenge/challengeFlow';
import { ResumeScreen } from '../results/ResumeScreen';
import { TitleScreen } from '../title/TitleScreen';
import { THEME } from '../../theme';
import { settleFault, shellFaultGuard } from './shellFaults';
import { lobbyActions } from './shellLobby';
import { ReminderBook } from './reminders';
import type { RunFlow, RunPick } from './runFlow';
import type { SettingsActions } from '../panels/settingsPanel';
import { PlayerName } from '../challenge/playerName';
import type { ReplayView } from '../challenge/replayWatch';
import { publishSpots } from '../layout/spots';
import { uiFrame, type Screen } from '../layout/uiLayout';
import { UpdatePrompt } from '../panels/updatePrompt';
import { onButtonTap } from '../widgets/button';
import { onUiSound } from '../widgets/uiSound';
import { ScreenHost } from './screenHost';
import { FocusNav } from './focusNav';

// The game's flow (docs/design.md "Flow"): the first launch goes straight into chapter 1, afterwards lobby -> run ->
// results -> lobby. Owns the save, the current screen, the lobby and its routes (a chapter, a challenge, a replay, the
// resume offer), and the host's ads and portal hooks. The run itself, from its start to its results, is RunFlow's
// (runFlow.ts); the engine runs the chapter's waves and RunWatch follows each run frame by frame. The run's code (the
// game view, the engine's systems, the HUD, the results) is its own chunk (runKit.ts), fetched behind the lobby and
// awaited with a run's art: the first screen downloads the lobby alone.

const RESUME_FROM_WAVE = 3; // the first wave a run left unfinished must have reached to be offered again on the next launch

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
  /** The lobby came on screen (boot.ts asks the kill switch again from here, net/gate.ts GateRecheck). */
  onLobby: () => void = () => {};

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
    this.challenge = new ChallengeFlow(net, () => this.screens.relayout(), scene.challenge, scene.settleWeeks); // the lobby is drawn again when the record comes
    this.challenge.invite = parseInvite(platform.invitedWith?.());
    this.save = this.enrolled(this.names.withDice(store.load()));
    store.save(this.save);
    this.applyPrefs(this.save.prefs);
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
    const place = this.place();
    const r = this.runs;
    if (place === 'run' && r?.game)
      return { place, secs,
        ...runLeave(r.game.engine.state, r.chapter, r.kills, r.watch?.tutorial?.step ?? null, this.platform.attention?.()) };
    if (this.screen instanceof LobbyScreen) return { place, secs, tab: this.screen.shownTab };
    return { place, secs };
  }

  /** Where the player is, as `leave` and `anomaly` name it. */
  place(): 'lobby' | 'results' | 'run' | 'title' | 'other' {
    if (this.screen instanceof LobbyScreen) return 'lobby';
    if (this.screen instanceof TitleScreen) return 'title';
    if (this.screen?.results) return 'results';
    return this.runs?.game ? 'run' : 'other';
  }

  // The first screen, settled once it is up (`direct`, ?direct: no lobby); then the late art, the lobby's, chapter 2's.
  async start(direct = false): Promise<void> {
    await this.firstScreen(direct);
    // the run's code behind the lobby, so a tap on play waits on the chapter's art alone
    void this.runFlow().catch(() => undefined);
    // the art for later waits while the title screen is up: PLAY's run needs the line to itself
    void this.titlePlayed.then(() => lateArt()).then(() => this.lobbyArt.ready()).then(() =>
      loadChapterArt(this.platform, this.scene, this.art, 2)
    ).catch(() => undefined);
  }

  private async firstScreen(direct: boolean): Promise<void> {
    this.portal.loaded(); // before the first run's gameplayStart: CrazyGames ignores one sent while loading
    let left = direct ? null : loadRun(this.platform.storage);
    // a run left in its first waves is not worth a question: it starts over
    if (left && left.state.wave < RESUME_FROM_WAVE) {
      dropRun(this.platform.storage);
      left = null;
    }
    if (left) this.offerResume(left);
    // a new save opens on the title screen (the monk's; the frozen corgi goes straight in), PLAY starts its first run
    else if (this.scene.title || (!direct && !this.save.firstRunDone && THEME !== 'corgi')) this.showTitle();
    else if (direct || !this.save.firstRunDone)
      await this.play(this.scene.chapter || this.save.chapter, undefined, null, direct && this.scene.arena ? 'arena' : null);
    else {
      await this.lobbyArt.ready();
      this.showLobby();
    }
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
    this.applyPrefs(this.save.prefs);
    if (this.screen instanceof LobbyScreen) this.showLobby();
  }

  /** The save's control and accessibility choices put in force: the bindings, the palette, the motion. */
  private applyPrefs(p: Prefs): void {
    this.platform.input?.bind(p.keys, p.pad);
    setVision(p.vision);
    setMotionChoice(p.motion);
    // the stick and the hand are a touch screen's (the page shows them there alone)
    if (touchOnly()) setTouchChoice(p.stick, p.hand);
    else setTouchChoice('float', 'right');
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
    if (save.prefs !== this.save.prefs) this.applyPrefs(save.prefs);
    this.save = save;
    this.store.save(save);
    // a rolled name reaches the boards from here
    this.names.sync(save);
  }

  /** `open` opens the lobby on its settings panel (after a language change), on a tab (the results' next step) or on the trial's page (after a trial run). */
  private showLobby(open: 'settings' | 'trial' | Tab | null = null): void {
    if (!this.lobbyArt.in) {
      void this.lobbyArt.ready().then(() => this.showLobby(open));
      return;
    }
    // a new day's counters, the patrol once it opens, and a return gift after days away (meta/back.ts)
    const now = Date.now();
    const save = visit(startPatrol(fixPatrolClock(rollDay(this.save, now), now), now), now);
    if (save !== this.save) this.commit(save);
    // a renamed or newly signed-in portal account reaches the boards from here
    this.names.sync(this.save);
    loadMonkArt(this.platform, this.art, this.save.monk).catch(() => undefined); // the patrol panel shows the chosen monk
    this.challenge.refresh();
    this.reminders?.sync(now);
    const lobby = new LobbyScreen(this.save, this.names, lobbyActions({
      platform: this.platform,
      art: this.art,
      sound: this.sound,
      names: this.names,
      net: this.net,
      ads: this.ads,
      challenge: this.challenge,
      privacy: this.privacy,
      reminders: this.reminders,
      save: () => this.save,
      commit: (save) => this.commit(save),
      relobby: (save) => this.relobby(save),
      play: (chapter, c) => void this.play(chapter, undefined, null, c ?? null),
      settingsAgain: () => this.showLobby('settings'),
      setQuality: (quality) => this.onQualityMode(quality),
      watchReplay: (v) => this.watchReplay(v),
      rewarded: (at) => this.rewarded(at),
    }), this.art.icons, this.app.renderer, this.art.lobby,
      () => ({ rig: wornRig(this.art, this.save.monk, wornDye(this.save, this.save.monk)?.id ?? null), art: this.art.patrol,
        icons: this.art.icons }));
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

  /** The title screen, told to the backend (`title`; one left there sends its `leave` from `title`). */
  private showTitle(): void {
    this.net.track('title');
    const logo = loadPic('art/ui/logo.png').catch(() => null);
    let played = () => {};
    this.titlePlayed = new Promise((r) => (played = r));
    this.setScreen(
      new TitleScreen({ hero: this.art.hero, cuju: this.art.cuju }, logo,
        () => void this.play(this.scene.chapter || this.save.chapter).then(played), this.device === 'desktop'),
    );
  }

  /** The last run was left unfinished: go on with it, or give it up (settled like a give-up in the run). */
  private offerResume(left: SavedRun): void {
    const { config: c, outcome, players } = left.state;
    const giveUp = () => void this.runFlow().then((r) => r.giveUp(left), () => this.showLobby());
    // won (kept in the moment before its results), or fallen with no revive left, there is nothing to go on with
    if (outcome === 'won' || (outcome === 'lost' && players[0].revives === 0)) return giveUp();
    this.setScreen(
      new ResumeScreen({ chapter: c.chapter, hard: c.hard, wave: left.state.wave, waves: c.waves, trial: isTrialRun(c) }, { resume: () => {
        this.net.track('run_resume', { chapter: c.chapter, hard: c.hard, wave: Math.max(1, left.state.wave),
          ...(isTrialRun(c) && { trial: true }) });
        void this.play(c.chapter, left);
      }, giveUp }, this.lobbyArt.ready().then(() => this.lobbyArt.bakeMenu()), this.device === 'desktop'),
    );
  }

  /** Starts a run of `chapter` (or goes on with `left`; `from` the results' Play again or Next chapter) once its art is in (a later chapter's pack or a monk's rig may need fetching). */
  private play(chapter: number, left?: SavedRun, from: 'again' | 'next' | null = null, c: RunPick = null): Promise<void> {
    // the tap starts the perf event's ready time
    this.perf?.tapped();
    return this.withArt(chapter,
      left?.state.config.monk ?? (typeof c === 'string' ? undefined : (c?.loadout?.monk as MonkId | undefined)) ?? this.scene.monk ??
        this.save.monk, () => {
      // a run other than the one resumed after a fault starts with a clean slate
      if (!left) this.faultedRun = false;
      this.runs?.start(chapter, left, from, c);
    });
  }

  /** The run's flow, its chunk fetched on first use (runKit.ts); a failed fetch is tried again on the next call. */
  private runFlow(): Promise<RunFlow> {
    this.runsLoading ??= import('./runKit').then(({ RunFlow }) => (this.runs ??= new RunFlow({
      app: this.app,
      platform: this.platform,
      art: this.art,
      scene: this.scene,
      stick: this.stick,
      net: this.net,
      device: this.device,
      sound: this.sound,
      ads: this.ads,
      portal: this.portal,
      names: this.names,
      challenge: this.challenge,
      replays: this.replays,
      save: () => this.save,
      commit: (save) => this.commit(save),
      setScreen: (screen) => this.setScreen(screen),
      showLobby: (tab) => this.showLobby(tab ?? null),
      play: (chapter, left, from, pick) => void this.play(chapter, left, from, pick),
      rewarded: (at) => this.rewarded(at),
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

  /** Runs `then` once `chapter`'s art, `monk`'s rig and the run's code are in; on a failure, the lobby (the next tap tries again). */
  private withArt(chapter: number, monk: MonkId, then: () => void): Promise<void> {
    if (this.loading) return Promise.resolve();
    this.loading = true;
    return Promise.all([loadRunArt(this.app.renderer, this.platform, this.scene, this.art, chapter, monk), this.runFlow()]).then(() => {
      this.loading = false;
      then();
    }, (err: unknown) => {
      this.loading = false;
      console.error(err);
      this.showLobby();
    });
  }

  /** Watches a weekly's top run in the run view (ui/challenge/replayWatch.ts), with its sounds; Back goes to the lobby. */
  private watchReplay(v: ReplayView): void {
    void this.withArt(v.replay.config.chapter, v.replay.config.monk, async () => {
      const { Game, ReplayScreen, eventCue, setupOf } = await import('./runKit');
      this.setScreen(new ReplayScreen(v, { back: () => this.showLobby(), game: (engine) => {
        const g = new Game(this.app, this.platform, this.art, { ...this.scene, autoplay: false, record: 0 }, this.stick,
          setupOf(engine.state.config), engine);
        if (this.quality) g.applyQuality(this.quality);
        g.onEvents = (events) => events.map((e) => eventCue(e, 0)).forEach((cue) => cue && this.sound.play(cue));
        this.app.stage.addChild(this.screens.ui);
        return g;
      } }, this.art.icons));
      this.lobbyArt.free();
    });
  }

  /** A rewarded ad, counted when it paid (`at` says where it was offered), and the offer as taken or failed. A host that throws paid nothing: the screen waiting on it must get its answer. */
  private async rewarded(at: OfferPlace): Promise<boolean> {
    const paid = await this.ads.rewarded().catch(() => false);
    if (paid) this.net.track('ad', this.ads.adFree() ? { at, free: true } : { at });
    this.net.track('offer', { at, outcome: paid ? 'taken' : 'failed' });
    return paid;
  }

  /** A frame threw (here or anywhere in the ticker, qualityRuntime.ts): reported, then the run or the screen is put up afresh (ui/shell/faultGuard.ts). Never throws. */
  fault(err: unknown): void {
    settleFault(this.faults, err, (e) => this.onFault(e), () => this.recover());
  }

  /** A run goes to the resume offer (settled like a give-up when it faulted once already, or is never kept); anything else to a fresh lobby. */
  private recover(): void {
    const runs = this.runs;
    if (runs?.game) {
      const left = this.faultedRun ? null : runs.shelve();
      this.faultedRun = !!left;
      if (left) return this.offerResume(left);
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
    const { width, height } = this.app.screen;
    const key = `${width}x${height}`;
    // a run's HUD (and a replay's) lays out in the frame the run plays in (a recording's too), and the
    // screens between runs (lobby, results) in the one the next run would play in
    this.screens.layout(width, height, key, () => {
      const run = this.runs?.game?.engine.state.config;
      return run ? run.wide === true : this.screen?.runWide ?? wideScreen(width, height, this.platform.sideways === true);
    });
    this.updates?.update(this.screen instanceof LobbyScreen && this.screen.idle, key,
      () => uiFrame(computeViewport(width, height), this.platform.safeInsets()));
    this.screens.coverSideways(width, height, key, () => this.runs?.hidden());
    publishSpots(this.place(), this.app.stage, this.app.canvas, width, height, performance.now());
    // only a run ticking on screen counts towards the next interstitial
    const runs = this.runs;
    if (runs?.playing) this.ads.played(this.app.ticker.deltaMS);
    if (runs?.watch) runs.watch.update(this.app.ticker.deltaMS / 1000);
    else this.screen?.update?.(this.app.ticker.deltaMS / 1000);
    this.nav.update(this.app.ticker.deltaMS / 1000);
    // the run has the battle music (the boss's on the mid-boss and boss waves, through to the results), every screen around it the lobby's
    const s = runs?.game?.engine.state;
    this.sound.flush(s ? (s.config.waves > 0 && isBossWave(s.wave, s.config.waves) ? 'boss' : 'battle') : 'lobby', this.app.ticker.deltaMS,
      runs?.game?.downCamBusy() ? 0.25 : 1);
  }
}
