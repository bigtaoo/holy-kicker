import type { Application } from 'pixi.js';
import { ARENA, SUTRA_IDS, TICK_RATE, WAVES, techniqueOf, type SimState, type SpellId } from '@hk/engine';
import { FAST_SPEED, Game, type Art } from '../../game/Game';
import type { DragStick } from '../../game/dragStick';
import type { LevelSettings } from '../../game/quality';
import { rankedRun, type SceneOptions } from '../../game/scene';
import { setupOf, withDye } from '../../game/runSetup';
import { eventCue } from '../../game/soundCues';
import { chapterLook } from '../../chapterArt';
import { BALANCE } from '../../meta/balance';
import { arenaSetup, settleArena } from '../../meta/arena';
import { challengeSetup } from '../../meta/challenge';
import { evolvedIn } from '../../meta/codex';
import { bestTime, noteTime } from '../../meta/clearTimes';
import { noteFall, runPast } from '../../meta/falls';
import { loadout } from '../../meta/loadout';
import { formOf, noteMastery, rankUps } from '../../meta/mastery';
import { doubleCopper, earnedSutras, isCleared, runWaves, settleRun, type Reward, type Tab } from '../../meta/progress';
import { dropRun, keepRun, loadRun, type SavedRun } from '../../meta/resume';
import type { SaveData } from '../../meta/save';
import { lessonCards, runTechnique, takeLesson } from '../../meta/techniques';
import { trainNode } from '../../meta/training';
import { lobbyWaiting, lossStep, takeStep, waitingCount } from '../../meta/waiting';
import { tomorrowOf, type Tomorrow } from '../../meta/tomorrow';
import { runTally, type RunTally } from '../../meta/taskPool';
import { afterRun } from '../../meta/welcome';
import { recordTrial } from '../../meta/trial';
import { isTrialRun, trialRun } from '../../meta/trialRun';
import { countRun } from '../../meta/codex';
import { eventRun } from '../../meta/events';
import { loadSettings, toldOnce } from '../../meta/settings';
import type { Platform, Portal } from '../../platform/types';
import type { PacedAds } from '../../platform/adPacing';
import { within } from '../../platform/adTimeout';
import type { Sound } from '../../audio/Sound';
import type { Backend, RunResult } from '../../net/backend';
import { runBuild } from '../../net/leaveProps';
import { offered } from '../../net/offers';
import type { PerfReport } from '../../net/perfReport';
import type { RunReplays } from '../../net/runReplays';
import type { Challenge, Device, InterPlace, OfferPlace, PropValue, ReplayWire } from '@hk/protocol';
import { timerShown } from '../hud/clearTime';
import { menuBackdrop } from '../lobby/lobbyBars';
import type { ChallengeFlow } from '../challenge/challengeFlow';
import { ArenaResultsScreen } from '../results/ArenaResultsScreen';
import { ChallengeResultsScreen } from '../results/ChallengeResultsScreen';
import { ResultsScreen, type ResultsActions } from '../results/ResultsScreen';
import type { RankNote } from '../results/resultsParts';
import { RunHud } from '../hud/RunHud';
import { runSwitches } from '../hud/pausePanel';
import { keepLanguage } from '../panels/settingsPanel';
import { canReport, reportProblem } from '../panels/problemReport';
import type { PlayerName } from '../challenge/playerName';
import type { DownInfo } from '../hud/deathInfo';
import { DOWN_AD_WAIT_MS, RunWatch } from './runWatch';
import { keepable, reachedWave } from './runSummary';
import { runEnd } from './runEnd';
import { runShare, weeklyInvite, weeklyLink, type WeeklyLink } from './runShare';
import type { CardKind } from '../share/shareCard';
import type { ShareOffer } from '../share/shareOffer';
import type { Screen } from '../layout/uiLayout';
import { reducedMotion } from '../layout/media';
import { mergeFoes, noteFoes, type FoeId } from '../../meta/foes';
import { buildReview, type BuildReview } from '../hud/buildReview';

// A run's life (docs/design.md "Flow"), the shell's other half: the run started from the lobby, a
// resumed one or a challenge's, its HUD and RunWatch, the pause, the revives, its end, the payout
// and the results, whose way out is the lobby, the same chapter again or the next one. The shell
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

/** What a run that is not a chapter's plays: a daily or weekly challenge, the arena, or the season trial. */
export type RunPick = Challenge | 'arena' | 'trial' | null;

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
  /** Free revives (training) left in this run; they come before the rewarded-ad one. */
  private freeRevives = 0;
  kills = 0; // enemies defeated in this run, for the daily tasks
  private downs = { elites: 0, bosses: 0 }; // elites and bosses defeated, for the same
  /** When the phone last buzzed (performance.now()). */
  private buzzed = 0;

  constructor(private readonly host: RunHost) {}

  /** The host went to the background: a fight waits on the pause panel, and is kept in case the game is closed for good. */
  hidden(): void {
    this.hud?.pauseForHost();
    this.keep();
  }

  /** `pick`: a run of that daily challenge (its own setup, no revives, never kept for the next launch), or of the arena (the same). */
  start(chapter: number, left?: SavedRun, from: 'again' | 'next' | null = null, pick: RunPick = null): void {
    const h = this.host;
    const save = h.save();
    const arena = !left && pick === 'arena';
    const trial = !left && pick === 'trial' ? trialRun(save, Date.now()) : null;
    // a trial kept and resumed looks as a fresh one: none of the hard chapter's record, no clock
    const trialing = left ? isTrialRun(left.state.config) : !!trial;
    const c = h.challenge.begin(left || typeof pick === 'string' ? null : pick);
    this.chapter = chapter; // a trial's caller passes trialChapter, whose art is loaded
    this.hard = left ? left.state.config.hard : !!trial || (!c && !arena && (h.scene.hard || save.hard));
    h.setScreen(null);
    // no run draws the lobby
    h.freeLobbyArt();
    const { bonus, freeRevives, inscriptions } = loadout(save, chapter, this.hard);
    const waves = h.scene.waves ? runWaves(save, chapter, this.hard, h.scene.wave) : 0;
    this.freeRevives = left ? left.freeRevives : c || arena || trial ? 0 : freeRevives;
    const game =
      (this.game = new Game(h.app, h.platform, h.art, h.scene, h.stick,
        withDye(save, left ? setupOf(left.state.config) : c ? challengeSetup(save, c) : arena ? arenaSetup(save) : trial ?? {
          chapter,
          waves,
          revives: BALANCE.revives + freeRevives,
          relic: h.scene.relic ?? save.relic,
          ...(h.scene.form ? { form: h.scene.form } : formOf(save, h.scene.relic ?? save.relic)),
          sutras: h.scene.sutras ? SUTRA_IDS : earnedSutras(save),
          bonus: h.scene.bare ? {} : bonus,
          inscriptions: h.scene.bare ? [] : inscriptions,
          hard: this.hard,
          // the engine's first run (its packs, magnet, dealt cards and hand pick) is the short one only,
          // as the client's beats and chests are; a dev start of a long chapter is an ordinary run
          monk: h.scene.monk ?? save.monk,
          firstRun: !save.firstRunDone && waves > 0 && waves < BALANCE.waves,
          technique: runTechnique(save),
        }), left?.state));
    h.replays.begin(game, rankedRun(h.scene) && !h.scene.record);
    this.kills = left?.kills ?? 0;
    this.downs = { elites: left?.elites ?? 0, bosses: left?.bosses ?? 0 };
    h.perf()?.start(rankedRun(h.scene) && !h.scene.record, chapter);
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
    // the run adds itself to the stage; keep the UI above it
    h.raiseUi();
    h.setScreen(hud);
    // the first run teaches moving; a replayed first chapter, a resumed run or a dev bot's does not
    const teach = !save.firstRunDone && h.scene.waves && !left && !h.scene.autoplay && !h.scene.record;
    this.watch = new RunWatch(game, hud, {
      chapter,
      novice: save.runs < BALANCE.novice.runs,
      steer: save.cleared === 0,
      portal: h.portal,
      net: h.net,
      // the death panel asks the host only when it would offer the ad's revive, and waits on its answer only briefly
      ads: { ...h.ads,
        rewardedAvailable: () => offered(this.track, 'revive', within(h.ads.rewardedAvailable(), DOWN_AD_WAIT_MS).catch(() => false)) },
      // a challenge earns none of the chapter's chests and leaves its best and its last fall alone
      past: c || arena || trialing ? undefined : runPast(save, chapter, this.hard),
      freeRevives: () => this.freeRevives,
      kills: () => this.kills,
      pairHint: toldOnce(h.platform.storage, 'pairsTold'),
      kickHint: { ...toldOnce(h.platform.storage, 'kickTold'), key: h.platform.input?.keyBinds.kick[0] ?? 'Space' },
      keepRun: () => this.keep(),
      end: () => this.end(),
      cheer: () => h.sound.play('cleared'),
      // a desktop first run, or one back from a revive's ad, waits for the keys; a pause panel opened meanwhile keeps it until Resume
      hold: h.device === 'desktop' && h.platform.keysReach
        ? { reach: () => h.platform.keysReach!(), start: () => void (hud.pauseShown || this.setPaused(false)) }
        : undefined,
    }, !!teach);
    // the clock only where time already matters: a chapter cleared before on this track (against its best), or a challenge
    // the arena's against its best's time
    hud.setTimer(
      arena
        ? save.arenaBest.tenths
        : trialing
        ? null
        : timerShown(isCleared(save, chapter, this.hard), !!c)
        ? (c ? 0 : bestTime(save, chapter, this.hard))
        : null,
    );
    if (!this.watch.held) h.portal.gameplayStart();
    // a resumed fight waits on the pause panel until the player looks (a card choice or the death panel holds it anyway)
    const s = game.engine.state;
    // the technique the hero did start with: none on a first run, nor a sutra's spell without its sutra
    const technique = techniqueOf(s.config);
    if (!left)
      h.net.track('run_start', {
        chapter,
        hard: this.hard,
        waves: s.config.waves,
        monk: c?.loadout?.monk ?? h.scene.monk ?? save.monk,
        relic: c?.loadout?.relic ?? h.scene.relic ?? save.relic,
        ...(s.config.form && { form: s.config.form }),
        ...(from && { [from]: true }),
        ...(c && { challenge: c.id }),
        ...(arena && { arena }),
        ...(trialing && { trial: true }),
        ...(technique && { technique }),
        ...(s.config.inscriptions?.length ? { inscriptions: s.config.inscriptions.join(',') } : {}),
      });
    else if (s.outcome === 'playing' && s.players[0].offer.length === 0) hud.pauseForHost();
  }

  /** Keeps the run in play for the next launch (meta/resume.ts); not the sandbox or a dev bot's run. */
  private keep(): void {
    const s = this.game?.engine.state;
    const { scene, platform, challenge } = this.host;
    if (!s || !keepable(s, scene, !!challenge.run)) return;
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

  /** Ends the run in play as a give-up: paid out, and on to its results. */
  end(): void {
    if (!this.game) return;
    const s = this.game.engine.state;
    const replay = this.host.challenge.capture(this.game);
    void this.host.replays.end();
    this.game.destroy();
    this.game = null;
    this.hud = null;
    // the death panel already told the portal
    if (!this.watch?.downShown) this.host.portal.gameplayStop();
    const fall = this.watch?.fall ?? null;
    this.met = [...(this.watch?.foes ?? [])];
    this.watch = null;
    this.settle(s, fall, replay);
  }

  /** The last run, left unfinished, given up from the resume screen: settled like a give-up in the run. */
  giveUp(left: SavedRun): void {
    const c = left.state.config;
    [this.chapter, this.hard, this.kills, this.downs] = [c.chapter, c.hard, left.kills, { elites: left.elites, bosses: left.bosses }];
    this.settle(left.state);
  }

  // Pays out the run that ended in `s` (`waves` fully cleared), tells the backend, enters it on its board when no dev switch
  // bent the rules, with its replay for the server to check (the results show the rank once it comes), and shows the results, with what felled the hero (`fall`).
  private settle(s: SimState, fall: DownInfo | null = null, replay: ReplayWire | null = null): void {
    const h = this.host;
    const cause = fall?.cause;
    dropRun(h.platform.storage);
    const p = s.players[0];
    const seen = new Set(this.met);
    noteFoes(s, seen);
    const foes = [...seen];
    this.met = [];
    const end = runEnd({
      s,
      chapter: this.chapter,
      hard: this.hard,
      kills: this.kills,
      ranked: rankedRun(h.scene),
      challenge: h.challenge.run,
      name: h.names.board(h.save()),
      named: h.names.ranked(),
      online: h.net.online,
      cause,
      build: runBuild(s, this.kills),
    });
    const { run, waves, counted } = end;
    h.perf()?.end();
    h.net.track('run_end', end.track);
    const rank: Promise<RankNote> = end.board ? h.net.submitRun(end.board, replay) : Promise.resolve(end.note);
    void h.net.flush();
    if (end.challenge) return this.settleChallenge(s, end.challenge.run, waves, end.challenge.ranked, foes);
    if (s.config.arena) return this.settleArena(s, run, waves, rank, foes);
    if (isTrialRun(s.config)) return this.settleTrial(s, waves, foes);
    const won = s.outcome === 'won';
    const time = won && counted ? { tenths: run.tenths, best: bestTime(h.save(), this.chapter, this.hard) } : null;
    const timed = won && counted ? noteTime(h.save(), this.chapter, this.hard, run.tenths) : h.save();
    const { reward, save: played } = settleRun(noteFall(timed, this.chapter, this.hard, s), { chapter: this.chapter, hard: this.hard, waves,
      length: s.config.waves, offerings: p.offerings, altars: s.ground?.altars ?? 0, evolved: evolvedIn(p), foes, kills: this.kills,
      revived: p.revives < s.config.revives, lowest: p.lowest, relic: p.relicId });
    const after = afterRun(played, Date.now(), this.tally(s, waves, reward.stars, waves, this.chapter));
    const { gift } = after;
    // a running event's lanterns and a copper bounty's extra (meta/events.ts), shown with the copper the run paid
    const events = eventRun(after.save, Date.now(), { waves, hard: this.hard, won, copper: reward.copper });
    const paid = { ...reward, copper: reward.copper + events.bonus, lanterns: events.lanterns, bounty: events.percent,
      carried: events.carried?.haul };
    // the first run's lesson: its two technique cards, the first one taken until the player taps the other
    const cards = s.config.firstRun ? lessonCards(p.spells) : null;
    const save = cards ? takeLesson(events.save, cards[0]) : events.save;
    // paid before the results show, so closing the tab now keeps the reward
    h.commit(save);
    if (gift) h.net.track('claim', { what: 'gift', n: 0, copper: gift.copper, jade: gift.jade, drops: gift.drops.length });
    if (events.carried) h.net.track('claim', events.carried.track);
    if (paid.firstClear || paid.intro) h.portal.celebrate();
    const share = this.share(s, run, 'chapter', reachedWave(waves, reward.intro ? waves : BALANCE.waves), won ? reward.stars : 0);
    this.showResults({ ...paid, gift, time, tomorrow: this.tomorrow(save) }, waves, rank, s.outcome === 'lost' ? fall : null, cards,
      buildReview(p), share);
  }

  /** A challenge run's end: its milestones paid (the day's first run only), sent with its replay, and its own results. */
  private settleChallenge(s: SimState, run: RunResult, waves: number, ranked: boolean, foes: FoeId[]): void {
    const h = this.host;
    const settled = h.challenge.settle(h.save(), s, run, waves, this.kills, ranked);
    // the Codex keeps the enemies a challenge run met too
    const done = { ...settled, save: { ...settled.save, foes: mergeFoes(settled.save.foes, foes) } };
    // a weekly run goes on the host's own weekly board too (Playgama's)
    if (done.weekly && ranked && h.net.boardsOn) h.platform.boards?.weekly(done.weekly.id, run);
    // a daily's waves count towards the relic's mastery, a weekly's (its own loadout) not
    const mastered = done.weekly ? done.save : noteMastery(done.save, s.players[0].relicId, waves);
    const save = afterRun(mastered, Date.now(), this.tally(s, waves, 0, done.weekly ? 0 : waves)).save;
    h.commit(save);
    if (done.reward.streak) h.net.track('claim', { what: 'streak', n: done.reward.streak, jade: done.reward.streakJade });
    const tomorrow = !done.weekly && done.reward.counted ? this.tomorrow(save) : null;
    const dare = weeklyLink(h.platform, done, run.won, run.tenths);
    h.setScreen(
      new ChallengeResultsScreen({ ...done, time: run.won ? run.tenths : null, tomorrow, ranks: rankUps(done.save, mastered) }, {
        double: async () => {
          const paid = await h.rewarded('challenge_double');
          if (paid) h.commit({ ...h.save(), copper: h.save().copper + done.reward.copper });
          return paid;
        },
        next: () => void h.ads.midgame(this.inter('challenge_next')).then(() => h.showLobby()),
        invite: weeklyInvite(h, dare),
        share: this.share(s, run, done.weekly ? 'weekly' : 'daily', reachedWave(done.waves, done.last), 0, dare),
      }, offered(this.track, 'challenge_double', h.ads.rewardedAvailable(), done.reward.copper > 0), h.art.icons, h.device === 'desktop',
        menuBackdrop(h.app.renderer, h.art.lobby)),
    );
  }

  /** A season trial run's end (meta/trial.ts): its best this season kept, and on to the trial's page, where what it reached waits to be claimed. */
  private settleTrial(s: SimState, waves: number, foes: FoeId[]): void {
    const h = this.host;
    const now = Date.now();
    const save = h.save();
    const run = { kills: this.kills, evolved: evolvedIn(s.players[0]), foes };
    h.commit(afterRun(recordTrial({ ...save, ...countRun(save, run) }, now, waves), now, this.tally(s, waves, 0)).save);
    void h.ads.midgame(this.inter('results_lobby')).then(() => h.showLobby('trial'));
  }

  /** What tomorrow holds once today's daily is played, else null. */
  private tomorrow(save: SaveData): Tomorrow | null {
    const d = this.host.challenge.daily(save);
    return d ? tomorrowOf(save, Date.now(), d.state === 'done', d.streak) : null;
  }

  /** An arena run's end: copper for the minutes survived, the best kept, and its own results. */
  private settleArena(s: SimState, run: RunResult, waves: number, rank: Promise<RankNote>, foes: FoeId[]): void {
    const h = this.host;
    const { save, reward } = settleArena(h.save(), { waves: run.wave, tenths: run.tenths, kills: this.kills,
      evolved: evolvedIn(s.players[0]), foes });
    h.commit(afterRun(save, Date.now(), this.tally(s, waves, 0)).save);
    h.setScreen(new ArenaResultsScreen({ wave: run.wave, tenths: run.tenths, reward }, { double: async () => {
      const paid = await h.rewarded('double');
      if (paid) h.commit({ ...h.save(), copper: h.save().copper + reward.copper });
      return paid;
    }, next: () => void h.ads.midgame(this.inter('results_lobby')).then(() => h.showLobby()),
      again: () => h.play(ARENA.chapter, undefined, 'again', 'arena'), share: this.share(s, run, 'arena', run.wave) },
      offered(this.track, 'double', h.ads.rewardedAvailable(), reward.copper > 0), rank, h.art.icons, h.device === 'desktop',
      menuBackdrop(h.app.renderer, h.art.lobby)));
  }

  /** What the run that ended in `s` offers to share (ui/share/): its card, `wave` reached and `stars` won, with `invite` the weekly dare. */
  private share(s: SimState, run: RunResult, kind: CardKind, wave: number, stars = 0, invite: WeeklyLink | null = null): ShareOffer | null {
    const review = buildReview(s.players[0]);
    return runShare(this.host, s, { kind, chapter: this.chapter, hard: this.hard && kind === 'chapter', wave, tenths: run.tenths,
      kills: this.kills, stars, review }, invite);
  }

  /** What the run that ended in `s` adds to the task boards (meta/taskPool.ts): `mastery` the waves its relic's mastery counted, `chapter` a chapter run's. */
  private tally(s: SimState, waves: number, stars: number, mastery = 0, chapter = 0): RunTally {
    const { relic, monk, hard } = s.config;
    const evolved = evolvedIn(s.players[0]);
    const technique = techniqueOf(s.config);
    return runTally({ waves, kills: this.kills, ...this.downs, evolved: evolved.length, stars, relic, monk, hard, mastery,
      technique: technique !== null && evolved.includes(technique), chapter });
  }

  /** Reports an offer to analytics. */
  private readonly track = (e: 'offer', p: Record<string, PropValue>) => this.host.net.track(e, p);

  /** Reports the interstitial that started after the button at `at`. */
  private inter(at: InterPlace): () => void {
    return () => this.host.net.track('ad', { kind: 'inter', at });
  }

  /** Today's daily challenge, offered after a lost chapter run while it is still to play today. */
  private dailyOffer(leave: (then: () => void, at: InterPlace | null) => void): ResultsActions['daily'] {
    const h = this.host;
    const d = h.challenge.daily(h.save());
    if (!d || d.state !== 'open') return null;
    const minutes = Math.ceil((d.challenge.waves * WAVES.ticks) / TICK_RATE / 60);
    return { minutes, go: () => leave(() => h.play(d.chapter, undefined, null, d.challenge), null) };
  }

  private showResults(reward: Reward, waves: number, rank: Promise<RankNote>, fall: DownInfo | null,
    cards: [SpellId, SpellId] | null = null, review: BuildReview | null = null, share: ShareOffer | null = null): void {
    const h = this.host;
    let leaving = false;
    // the interstitial sits on the break after the results (adPacing.ts: at most one every few minutes of play), never
    // inside a run, never after the first run (the tutorial) and never on Play again, which keeps the player playing
    const leave = (then: () => void, at: InterPlace | null) => {
      if (leaving) return;
      leaving = true;
      void (at && h.save().runs > 1 ? h.ads.midgame(this.inter(at)) : Promise.resolve()).then(then);
    };
    // a lost run's way back is the same chapter again (not the tutorial: firstRunDone is set), a first clear's the chapter it opened
    const save = h.save();
    const opened = reward.firstClear && (save.chapter !== this.chapter || save.hard !== this.hard);
    h.setScreen(new ResultsScreen(reward, waves, {
      double: async () => {
        const paid = await h.rewarded('double');
        if (paid) h.commit(doubleCopper(h.save(), reward));
        return paid;
      },
      next: (tab) => leave(() => h.showLobby(tab), 'results_lobby'),
      again: !reward.firstClear
        ? () => leave(() => h.play(this.chapter, undefined, 'again'), null)
        : opened
        ? () => leave(() => h.play(h.save().chapter, undefined, 'next'), 'results_next')
        : null,
      waiting: () => waitingCount(lobbyWaiting(h.save(), Date.now())),
      step: () => (reward.firstClear ? null : lossStep(h.save())),
      upgrade: (step) =>
        leave(() => {
          const done = takeStep(h.save(), step);
          h.commit(done.save);
          for (const node of done.trained) h.net.track('buy', { item: 'train', node, spent: trainNode(node).cost, from: 'results' });
          if (step.tab === 'gear') h.net.track('buy', { item: 'merge', n: step.n, spent: done.spent, from: 'results' });
          h.play(this.chapter, undefined, 'again');
        }, null),
      daily: fall ? this.dailyOffer(leave) : null,
      // the opened chapter's art, loaded now for its preview and the run Next chapter starts
      preview: opened ? chapterLook(h.platform, h.scene, h.art, save.chapter).catch(() => null) : undefined,
      lesson: cards && { cards, chosen: () => h.save().technique, pick: (id) => h.commit(takeLesson(h.save(), id)) },
      review,
      share,
    }, offered(this.track, 'double', h.ads.rewardedAvailable(), reward.copper > 0), rank, fall, h.art.icons, h.device === 'desktop',
      menuBackdrop(h.app.renderer, h.art.lobby)));
  }
}
