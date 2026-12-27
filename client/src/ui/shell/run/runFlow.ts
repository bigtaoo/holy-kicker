import type { Application } from 'pixi.js';
import { techniqueOf, type SimState } from '@hk/engine';
import { FAST_SPEED, Game, type Art } from '../../../game/Game';
import type { DragStick } from '../../../game/dragStick';
import type { LevelSettings } from '../../../game/quality';
import { playsFresh, rankedRun, type SceneOptions } from '../../../game/scene';
import { eventCue } from '../../../game/soundCues';
import { BALANCE } from '../../../meta/balance';
import { evolvedIn } from '../../../meta/codex';
import { bestTime } from '../../../meta/clearTimes';
import { runPast } from '../../../meta/falls';
import { loadout } from '../../../meta/loadout';
import { stageLoadout } from '../../../meta/stageSettle';
import { copperPerWave, isCleared, runWaves, stage, type Tab } from '../../../meta/progress';
import { dropRun, type SavedRun } from '../../../meta/resume';
import { keepRun, loadRun } from '../../../meta/runKeep';
import { newSave, type SaveData } from '../../../meta/save';
import { runTally, type RunTally } from '../../../meta/taskPool';
import { isTrialRun, trialRun } from '../../../meta/trialRun';
import { loadSettings, toldOnce } from '../../../meta/settings';
import type { Platform, Portal } from '../../../platform/types';
import type { PacedAds } from '../../../platform/adPacing';
import { within } from '../../../platform/adTimeout';
import type { Sound } from '../../../audio/Sound';
import type { Backend, RunResult } from '../../../net/backend';
import { runBuild } from '../../../net/leaveProps';
import { offered } from '../../../net/offers';
import type { PerfReport } from '../../../net/perfReport';
import { doorProps, stageProps } from '../../../net/stageProps';
import type { RunReplays } from '../../../net/runReplays';
import type { Challenge, Device, InterPlace, OfferPlace, PropValue, ReplayWire } from '@hk/protocol';
import { timerShown } from '../../hud/clearTime';
import type { ChallengeFlow } from '../../challenge/challengeFlow';
import type { RankNote } from '../../results/resultsParts';
import { RunHud } from '../../hud/RunHud';
import { endsOnStrip, stripFoot } from '../../hud/stageStrip';
import { runSwitches } from '../../hud/pausePanel';
import { kickSpot } from '../../hud/kickHint';
import { keepLanguage } from '../../panels/settingsPanel';
import { canReport, reportProblem } from '../../panels/problemReport';
import type { PlayerName } from '../../challenge/playerName';
import type { DownInfo } from '../../hud/deathInfo';
import { DOWN_AD_WAIT_MS, RunWatch } from './runWatch';
import { startReach } from './startHold';
import { keepable } from './runSummary';
import { runEnd, type RunEnd } from './runEnd';
import { runShare, type WeeklyLink } from './runShare';
import { settleArena, settleChallenge, settleTrial, settleYard, type SettleKit } from './runEnds';
import { settleChapter } from './runResults';
import { runSetupFor, trackStart } from './runStart';
import { endStage, stageBest, stripDouble, type StageOut } from './stageEnd';
import type { CardKind } from '../../share/shareCard';
import type { ShareOffer } from '../../share/shareOffer';
import type { Screen } from '../../layout/uiLayout';
import { reducedMotion } from '../../layout/media';
import { noteFoes, type FoeId } from '../../../meta/foes';
import { buildReview } from '../../hud/buildReview';

// A run's life (docs/design.md "Flow"), the shell's other half: the run started from the lobby, a
// resumed one or a challenge's, its HUD and RunWatch, the pause, the revives, its end, the payout
// and the results, whose way out is the lobby, the same chapter again or the next one (runResults.ts). The shell
// (Shell.ts) owns the screens and the lobby; it hands this what a run needs through RunHost.

/** What a run needs from the shell. */
export interface RunHost {
  readonly app: Application;
  readonly platform: Platform;
  readonly art: Art;
  readonly scene: SceneOptions;
  readonly stick: DragStick;
  readonly net: Backend;
  readonly device: Device;
  readonly sound: Sound;
  readonly ads: PacedAds;
  readonly portal: Portal;
  readonly names: PlayerName;
  readonly challenge: ChallengeFlow;
  readonly replays: RunReplays;
  save(): SaveData;
  commit(save: SaveData): void;
  setScreen(screen: Screen | null): void;
  /** The lobby, opened on `tab` (the results' next step). */
  showLobby(tab?: Tab | 'trial' | null): void;
  /** A run of `chapter`, once its art is in (`pick`: a challenge's or the arena's). */
  play(chapter: number, left?: SavedRun, from?: 'again' | 'next' | null, pick?: RunPick): void;
  /** Plays the rewarded ad offered at `at`; resolves whether it paid. */
  rewarded(at: OfferPlace): Promise<boolean>;
  quality(): LevelSettings | null;
  perf(): PerfReport | null;
  /** The lobby's art goes until the next lobby asks for it again. */
  freeLobbyArt(): void;
  /** Puts the screens back above a run just added to the stage. */
  raiseUi(): void;
}

/** What a run that is not a chapter's plays: a daily or weekly challenge, the arena, the season trial, or the yard prototype. */
export type RunPick = Challenge | 'arena' | 'trial' | 'yard' | null;

/** Seconds between two buzzes: a swarm's hits would otherwise rattle the phone without a break. */
const BUZZ_GAP = 0.4;

export class RunFlow {
  game: Game | null = null;
  private hud: RunHud | null = null;
  watch: RunWatch | null = null;
  /** The enemies the ended run's watch saw, for the Codex (settle adds those still on the field). */
  private met: FoeId[] = [];
  chapter = 1;
  private hard = false; // the run in play is hard mode
  private yard = false; // it is in the yards (?direct&yard, or a stage from the lobby): not kept for the next launch
  private ranked = false; // a run under the normal rules, which may go on a board; a link's yards never
  /** A stage's end, reported and paid: a won one's as its strip comes up, before the run leaves the screen. */
  private told: StageOut | null = null;
  /** Free revives (training) left in this run; they come before the rewarded-ad one. */
  private freeRevives = 0;
  kills = 0; // enemies defeated in this run, for the daily tasks
  private downs = { elites: 0, bosses: 0 }; // elites and bosses defeated, for the same
  /** When the phone last buzzed (performance.now()). */
  private buzzed = 0;

  constructor(private readonly host: RunHost) {}

  /**
   * The host went to the background: a fight waits on the pause panel, and is kept in case the game is closed for good.
   * A first run still held for the player (startHold.ts) stands still already: a portal pausing it (Playgama does, as
   * its page takes the focus for its consent dialog) must not put a menu over the move hint before the player has moved.
   */
  hidden(): void {
    if (!this.watch?.held) this.hud?.pauseForHost();
    this.keep();
  }

  /** `pick`: a run of that daily challenge (its own setup, no revives, never kept for the next launch), or of the arena (the same). */
  start(chapter: number, left?: SavedRun, from: 'again' | 'next' | null = null, pick: RunPick = null): void {
    const h = this.host;
    const yard = (this.yard = !left && pick === 'yard');
    const stagePick = yard ? h.scene.stage : null;
    this.told = null;
    const live = !!stagePick?.live; // a stage from the lobby: the save's own run
    // the yard prototype and a link's 1-1 play a fresh account's first run, whatever the save says; a link's later stage
    // plays with the gear it was tuned with (dev/stageKit.ts), else the save's
    const fresh = yard && playsFresh(stagePick);
    const save = fresh ? newSave() : h.save();
    const arena = !left && pick === 'arena';
    const trial = !left && pick === 'trial' ? trialRun(save, Date.now()) : null;
    // a trial kept and resumed looks as a fresh one: none of the hard chapter's record, no clock
    const trialing = left ? isTrialRun(left.state.config) : !!trial;
    const c = h.challenge.begin(left || typeof pick === 'string' ? null : pick);
    this.chapter = chapter; // a trial's caller passes trialChapter, whose art is loaded
    this.hard = left ? left.state.config.hard : !!trial || (yard ? !!stagePick?.hard : !c && !arena && (h.scene.hard || save.hard));
    h.setScreen(null);
    // no run draws the lobby
    h.freeLobbyArt();
    const lo = live && stagePick ? stageLoadout(save, stagePick) : loadout(save, chapter, this.hard);
    const waves = h.scene.waves ? runWaves(save, chapter, this.hard, h.scene.wave) : 0;
    this.freeRevives = left ? left.freeRevives : c || arena || trial ? 0 : lo.freeRevives;
    const begun = { chapter, hard: this.hard, waves, left, c, arena, trial, loadout: lo, stage: stagePick,
      yard: yard && h.scene.yard !== 'open' ? h.scene.yard ?? undefined : undefined };
    const game = (this.game = new Game(h.app, h.platform, h.art, h.scene, h.stick, runSetupFor(h, save, begun), left?.state));
    const ranked = (this.ranked = rankedRun(h.scene) && !h.scene.record && (!yard || live));
    h.replays.begin(game, ranked);
    this.kills = left?.kills ?? 0;
    this.downs = { elites: left?.elites ?? 0, bosses: left?.bosses ?? 0 };
    h.perf()?.start(ranked, chapter, game.engine.state.config);
    const quality = h.quality();
    if (quality) game.applyQuality(quality);
    // the system's reduce-motion wish turns it off for the run; the pause switch can still turn it on
    game.shake.on = loadSettings(h.platform.storage).shake && !reducedMotion();
    game.onEvents = (events) => {
      this.watch?.see(events);
      for (const e of events) {
        if (e.type === 'mobDown') this.kills++;
        else if (e.type === 'eliteDown') this.downs.elites++;
        else if (e.type === 'bossDown') this.downs.bosses++;
        const door = doorProps(game.engine.state, e);
        if (door) h.net.track('door', door);
        const cue = eventCue(e, 0);
        if (cue) h.sound.play(cue);
        if (cue === 'levelUp' || cue === 'hurt') this.buzz(cue === 'hurt');
      }
    };
    game.onHeartbeat = () => h.sound.play('heartbeat');
    // an arena run counts its waves up with no last one
    const hud = (this.hud = new RunHud(arena ? 0 : game.engine.state.config.waves || BALANCE.waves, trialing ? 'trial' : this.hard, {
      pause: () => this.setPaused(true),
      resume: () => this.setPaused(false),
      setFast: (fast) => {
        if (this.game) this.game.speed = fast ? FAST_SPEED : 1;
      },
      giveUp: () => this.end(),
      revive: () => this.revive(),
      pick: (index) => this.game?.pick(index),
      cardAct: (a) => this.game?.act(a),
      // a reroll by ad only online and where ads play (docs/content.md "Card actions")
      adReroll: h.net.online && !h.ads.adFree()
        ? { ready: () => offered(this.track, 'reroll', h.ads.rewardedAvailable()), play: () => h.rewarded('reroll') }
        : null,
      setLanguage: (locale) => keepLanguage(h.platform.storage, locale),
      switches: runSwitches(h.platform.storage, h.sound, game.shake, !!h.platform.vibrate),
      review: () => (this.game ? buildReview(this.game.engine.state.players[0]) : null),
      report: canReport(h.net, import.meta.env.DEV) ? () => reportProblem(h.platform, h.net, () => this.game, h.scene) : null,
    }, h.art.icons, h.device === 'desktop', () => h.platform.keysReach?.() ?? true,
      () => !!h.platform.input && (h.platform.input.padUsed || h.platform.input.keyUsed)));
    // a finger on the kick's ring kicks, never steers (Game.ts clears this as the run ends)
    h.stick.kickAt = () => hud.kickSpot();
    // the run adds itself to the stage; keep the UI above it
    h.raiseUi();
    h.setScreen(hud);
    // the first run teaches moving; a replayed first chapter, a resumed run or a dev bot's does not
    const teach = !save.firstRunDone && h.scene.waves && (fresh || live || !yard) && !left && !h.scene.autoplay && !h.scene.record;
    const reach = startReach(h.platform, h.stick, h.device === 'desktop');
    this.watch = new RunWatch(game, hud, {
      chapter,
      perWave: copperPerWave(stage(chapter, this.hard)),
      novice: save.runs < BALANCE.novice.runs,
      steer: save.cleared === 0,
      portal: h.portal,
      net: h.net,
      // the death panel asks the host only when it would offer the ad's revive, and waits on its answer only briefly
      ads: { ...h.ads,
        rewardedAvailable: () => offered(this.track, 'revive', within(h.ads.rewardedAvailable(), DOWN_AD_WAIT_MS).catch(() => false)) },
      // a challenge earns none of the chapter's chests and leaves its best and its last fall alone
      past: c || arena || trialing || stagePick ? undefined : runPast(save, chapter, this.hard),
      freeRevives: () => this.freeRevives,
      kills: () => this.kills,
      pairHint: toldOnce(h.platform.storage, 'pairsTold', live || !yard),
      kickHint: { ...toldOnce(h.platform.storage, 'kickTold', live || !yard), key: h.platform.input?.keyBinds.kick[0] ?? 'Space',
        spot: kickSpot(save) },
      keepRun: () => this.keep(),
      end: () => this.end(),
      won: () => this.wonStage(),
      cheer: () => h.sound.play('cleared'),
      gong: () => h.sound.play('bell'),
      // a pause panel opened while the run waits keeps it until Resume
      hold: reach ? { reach, start: () => void (hud.pauseShown || this.setPaused(false)) } : undefined,
    }, !!teach);
    // the clock only where time already matters: a chapter cleared before on this track (against its best), or a challenge
    // the arena's against its best's time
    hud.setTimer(
      arena
        ? save.arenaBest.tenths
        : stagePick?.live
        ? stageBest(save, stagePick)
        : trialing
        ? null
        : timerShown(isCleared(save, chapter, this.hard), !!c)
        ? (c ? 0 : bestTime(save, chapter, this.hard))
        : null,
    );
    if (!this.watch.held) h.portal.gameplayStart();
    // a resumed fight waits on the pause panel until the player looks (a card choice or the death panel holds it anyway)
    const s = game.engine.state;
    // the prototype's plain yards report nothing, a stage's link does
    if (yard && !stagePick) return;
    if (!left) trackStart(h, save, s, begun, from, trialing);
    else if (s.outcome === 'playing' && s.players[0].offer.length === 0) hud.pauseForHost();
  }

  /** Keeps the run in play for the next launch (meta/resume.ts); not the sandbox or a dev bot's run. */
  private keep(): void {
    const s = this.game?.engine.state;
    const { scene, platform, challenge } = this.host;
    if (!s || this.yard || !keepable(s, scene, !!challenge.run)) return;
    keepRun(platform.storage, { state: s, freeRevives: this.freeRevives, kills: this.kills, ...this.downs });
  }

  /** A short buzz where the phone can and the player lets it, at most one per BUZZ_GAP seconds. */
  private buzz(strong: boolean): void {
    const { platform } = this.host;
    const now = performance.now();
    if (!platform.vibrate || now - this.buzzed < BUZZ_GAP * 1000 || !loadSettings(platform.storage).haptics) return;
    this.buzzed = now;
    platform.vibrate(strong);
  }

  /** The run is ticking: not paused (by the player or a held panel's pause). */
  get playing(): boolean {
    return !!this.game && !this.game.paused;
  }

  private setPaused(paused: boolean): void {
    if (!this.game) return;
    this.game.paused = paused;
    this.host.portal[paused ? 'gameplayStop' : 'gameplayStart']();
  }

  private async revive(): Promise<boolean> {
    if (this.freeRevives > 0 && this.game) {
      this.freeRevives--;
      this.game.revive();
      return true;
    }
    const paid = await this.host.rewarded('revive');
    if (!paid || !this.game) return false;
    // the engine stands the hero up on its next tick; watchRun then resumes the portal
    this.game.revive();
    return true;
  }

  /** A frame threw in this run (Shell.fault): takes it off screen unsettled and kept for the resume
   *  offer, as a fresh view may well play on; null, with nothing done, for a run that is never kept
   *  or is over already (won, or fallen with no revive left: it goes on to its results). */
  shelve(): SavedRun | null {
    if (!this.game) return null;
    const { outcome, players } = this.game.engine.state;
    if (outcome === 'won' || (outcome === 'lost' && players[0].revives === 0)) return null;
    try {
      this.keep();
    } catch {
      return null;
    }
    const left = loadRun(this.host.platform.storage);
    if (left?.state.tick !== this.game.engine.state.tick) return null;
    this.drop();
    return left;
  }

  /** Takes the run off screen without settling it (its kept copy, if any, stays for the resume offer). */
  drop(): void {
    const game = this.game;
    [this.game, this.hud, this.watch] = [null, null, null];
    this.host.portal.gameplayStop();
    try {
      game?.destroy();
    } catch {
      /* a half-built run: whatever it holds goes with the page */
    }
  }

  /**
   * A won stage: its reward strip comes up over the open hall, and the run ends by one of its buttons or
   * the hero walking on (docs/yard-design.md section 9). False when it ends on the results instead.
   */
  private wonStage(): boolean {
    const { host: h, game, hud } = this;
    const at = this.yard ? h.scene.stage : null;
    if (!game || !hud || !at) return false;
    // told and kept now, as the page may be closed on the strip
    const reward = this.tellStage(game)?.strip ?? null;
    if (!endsOnStrip(at.stage, reward)) return false;
    const leave = (then: () => void) => {
      if (this.game !== game) return;
      this.close(game);
      then();
    };
    const next = () => leave(() => {
      h.scene.stage = { ...at, stage: at.stage + 1 };
      h.play(at.chapter, undefined, 'next', 'yard');
    });
    const { double, available } = stripDouble(this.kit, reward);
    hud.showStrip(reward, { next, lobby: () => leave(() => h.showLobby()), double }, available);
    game.openWay(stripFoot, next);
    return true;
  }

  /** What the run in play leaves for its end: read while it still stands, once. */
  private left(game: Game) {
    const replay = this.host.challenge.capture(game);
    void this.host.replays.end();
    return { fall: this.watch?.fall ?? null, replay, kicks: this.watch?.kicks ?? null };
  }

  /** Reports a stage's run and pays it (stageEnd.ts), once: what its strip or its results show. Nothing for a prototype yard. */
  private tellStage(game: Game): StageOut | null {
    const s = game.engine.state;
    const at = this.host.scene.stage;
    if (this.told || !at || !stageProps(s).stage) return this.told;
    const { fall, replay, kicks } = this.left(game);
    const foes = new Set(this.watch?.foes);
    noteFoes(s, foes);
    const { end, rank } = this.report(s, this.ranked, fall, replay, kicks);
    this.told = endStage(this.kit, { s, at, waves: end.waves, rank, fall, foes: [...foes] });
    return this.told;
  }

  /** Takes the run in play off screen, over. */
  private close(game: Game): void {
    game.destroy();
    this.game = null;
    this.hud = null;
    // the death panel already told the portal
    if (!this.watch?.downShown) this.host.portal.gameplayStop();
    this.met = [...(this.watch?.foes ?? [])];
    this.watch = null;
  }

  /** Ends the run in play as a give-up: paid out, and on to its results. */
  end(): void {
    const game = this.game;
    if (!game) return;
    const s = game.engine.state;
    if (this.yard) {
      const results = this.tellStage(game)?.results;
      this.close(game);
      return results ? results() : settleYard(this.host, s);
    }
    const { fall, replay, kicks } = this.left(game);
    this.close(game);
    this.settle(s, fall, replay, kicks);
  }

  /** The last run, left unfinished, given up from the resume screen: settled like a give-up in the run. */
  giveUp(left: SavedRun): void {
    const c = left.state.config;
    [this.chapter, this.hard, this.kills, this.downs] = [c.chapter, c.hard, left.kills, { elites: left.elites, bosses: left.bosses }];
    this.settle(left.state);
  }

  // Pays out the run that ended in `s` (`waves` fully cleared), tells the backend, enters it on its board when no dev switch
  // bent the rules, with its replay for the server to check (the results show the rank once it comes), and
  // shows the results, with what felled the hero (`fall`) and the kicks its watch saw (`kicks`, null for a run given up from
  // the resume screen).
  private settle(s: SimState, fall: DownInfo | null = null, replay: ReplayWire | null = null, kicks: number | null = null): void {
    const h = this.host;
    dropRun(h.platform.storage);
    const seen = new Set(this.met);
    noteFoes(s, seen);
    const foes = [...seen];
    this.met = [];
    const { end, rank } = this.report(s, rankedRun(h.scene), fall, replay, kicks);
    const { run, waves, counted } = end;
    if (end.challenge) return settleChallenge(this.kit, s, end.challenge.run, waves, end.challenge.ranked, foes);
    if (s.config.arena) return settleArena(this.kit, s, run, waves, rank, foes);
    if (isTrialRun(s.config)) return settleTrial(this.kit, s, waves, foes);
    settleChapter(this.kit, { s, run, waves, counted, rank, fall, foes });
  }

  /** Tells the backend of the run that ended in `s`: its `run_end`, and its entry where it goes on a board (never when not `ranked`). */
  private report(s: SimState, ranked: boolean, fall: DownInfo | null, replay: ReplayWire | null,
    kicks: number | null): { end: RunEnd; rank: Promise<RankNote> } {
    const h = this.host;
    const end = runEnd({
      s,
      chapter: this.chapter,
      hard: this.hard,
      kills: this.kills,
      ranked,
      challenge: h.challenge.run,
      name: h.names.board(h.save()),
      named: h.names.ranked(),
      online: h.net.online,
      cause: fall?.cause,
      build: kicks === null ? runBuild(s, this.kills) : { ...runBuild(s, this.kills), kicks },
    });
    h.perf()?.end();
    h.net.track('run_end', end.track);
    const rank: Promise<RankNote> = end.board ? h.net.submitRun(end.board, replay) : Promise.resolve(end.note);
    void h.net.flush();
    return { end, rank };
  }

  /** What the run that ended in `s` offers to share (ui/share/): its card, `wave` reached, `stars` won, `invite` the weekly dare. */
  private share(s: SimState, run: RunResult, kind: CardKind, wave: number, stars = 0, invite: WeeklyLink | null = null): ShareOffer | null {
    const review = buildReview(s.players[0]);
    return runShare(this.host, s, { kind, chapter: this.chapter, hard: this.hard && kind === 'chapter', wave, tenths: run.tenths,
      kills: this.kills, stars, review }, invite);
  }

  /**
   * What the run that ended in `s` adds to the task boards (meta/taskPool.ts): `mastery` the waves its
   * relic's mastery counted, `chapter` a chapter run's.
   */
  private tally(s: SimState, waves: number, stars: number, mastery = 0, chapter = 0): RunTally {
    const { relic, monk, hard } = s.config;
    const evolved = evolvedIn(s.players[0]);
    const technique = techniqueOf(s.config);
    return runTally({ waves, kills: this.kills, ...this.downs, evolved: evolved.length, stars, relic, monk, hard, mastery,
      technique: technique !== null && evolved.includes(technique), chapter });
  }

  /** What the settling of a challenge's, the arena's or a trial's run needs from this one (runEnds.ts). */
  private get kit(): SettleKit {
    return { host: this.host, chapter: this.chapter, hard: this.hard, kills: this.kills, track: this.track, inter: (at) => this.inter(at),
      tally: (...a) => this.tally(...a), share: (...a) => this.share(...a) };
  }

  /** Reports an offer to analytics. */
  private readonly track = (e: 'offer', p: Record<string, PropValue>) => this.host.net.track(e, p);

  /** Reports the interstitial that started after the button at `at`. */
  private inter(at: InterPlace): () => void {
    return () => this.host.net.track('ad', { kind: 'inter', at });
  }
}
