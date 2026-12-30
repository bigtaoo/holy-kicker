import { bloodPicks, actionable, actionsLeft, cardRules, fixedHand, FP, hallWave, isBossWave, isEliteWave, kickFull, TICK_RATE, WAVES,
  xpToNext, type Card, type HurtSource, bossUp, STAGE, type Player, type SimEvent, type SimState, type SiteKind, type WaysideResult,
  trialKills, yardCount } from '@hk/engine';
import { suggestCard } from '@hk/engine/bot/bot';
import { t } from '../../../i18n';
import { BALANCE } from '../../../meta/balance';
import { chestWaves } from '../../../meta/progress';
import type { Game } from '../../../game/Game';
import type { RunPast } from '../../../meta/falls';
import type { Backend } from '../../../net/backend';
import { runLeave } from '../../../net/leaveProps';
import type { Ads, Portal } from '../../../platform/types';
import { buildChanged, buildSlots } from '../../hud/buildSlots';
import { spellCharges, type Charge } from '../../hud/spellCharges';
import { cardText, pairsLine } from '../../cards/cardText';
import { deathCause, fallWave, nearestGoal, type DownInfo } from '../../hud/deathInfo';
import type { RunHud } from '../../hud/RunHud';
import { GATHER, GatherNudge, gatherDir } from '../../hud/gatherNudge';
import { CLEAR_LINE_TIME, clearLine, waveLine } from '../../hud/story';
import { hallFoes, stageBar, stageGoal } from '../../hud/stageGoal';
import type { HintStep } from '../../hud/tutorialHint';
import { newTutorial, stepTutorial, type Tutorial, type TutorialStep } from '../../hud/tutorial';
import { newKickHint, seeKick, stepKickHint, type KickHint } from '../../hud/kickHint';
import { noteFoes, type FoeId } from '../../../meta/foes';
import { litToasts, tiersOf } from '../../hud/synergyRows';

// One run as the shell sees it, frame by frame: it watches the engine's state for a new wave (a
// banner), experience and level-up offers (the card panel), the hero going down (the death panel,
// revive with an ad, what killed the hero and how close he came), the last run's fall and passing
// it, the tutorial's steps and the outcome, and tells the portal when gameplay
// stops and starts again. The first run plays from its first frame, input or not: the kicks are
// automatic and the opening horde starts in kick range, so the first kills come within a second
// (a frozen screen waiting for a key lost desktop players who never pressed one). The one wait is
// a player who cannot reach the game yet (startHold.ts): a desktop whose keys go to the portal's page
// until a click in its iframe, and a phone in a portal that opens with its own consent popup over the
// game, until the first touch. That run stands still on the move hint, since the fight played on
// unsteered under the popup and most such first runs ended on that hint. A revive's ad leaves the keys
// with the portal page too, so any desktop run back from one waits the same way.

/** Seconds of play between two `alive` beats: a run whose page dies with no `leave` still says how far it got. */
export const ALIVE_EVERY = 60;

/** How long the death panel waits for the host to say a rewarded ad can play: a host still loading one
 *  (iOS AdMob waits up to 20 s) would otherwise leave the fallen hero on screen with no panel and no results. */
export const DOWN_AD_WAIT_MS = 2000;

/** The experience in the gems resting within GATHER.reach of `p`, as a share of the next level's. */
function lyingShare(s: SimState, p: Player): number {
  const r2 = (GATHER.reach * FP) ** 2;
  let xp = 0;
  for (const g of s.gems) if (!g.flying && (g.x - p.x) ** 2 + (g.y - p.y) ** 2 <= r2) xp += g.value;
  return xp / Math.max(1, xpToNext(p.level) - p.xp);
}

/**
 * The wave of the next chest (BALANCE.chests) a run on `wave` can still earn, `claimed` a bit per chest,
 * `first` the short first run's (chestWaves); 0 for none.
 */
export function nextChest(wave: number, claimed: number, first = false): number {
  const cleared = Math.max(0, wave - 1);
  return chestWaves(first).find((w, k) => !(claimed & (1 << k)) && w > cleared) ?? 0;
}

/**
 * The first run's goal line under the wave counter (docs/retention.md "The first three minutes"):
 * on `wave`, `waveT` ticks in, heading for `chest`, the seconds to its first elite and then, on
 * the elite's wave, to the chest its clearing pays (BALANCE.firstRun.chestWave); past that chest,
 * the seconds to the next elite or boss wave up to the next chest, so no stretch of the run goes
 * without a near goal; null on the chest's own boss wave (the plain next-chest line).
 */
export function firstGoal(wave: number, waveT: number, chest: number, last: number): string | null {
  const g = goalCountdown(wave, waveT, chest, last);
  return g ? t(g.key, { n: g.n }) : null;
}

/** firstGoal's line as its text key and the seconds it counts. */
function goalCountdown(wave: number, waveT: number, chest: number, last: number): {
  key: 'run.eliteIn' | 'run.chestIn' | 'run.bossIn';
  n: number;
} | null {
  const at = BALANCE.firstRun.chestWave;
  const n = (ticks: number) => Math.max(0, Math.ceil(ticks / TICK_RATE));
  if (chest === at && wave <= at) {
    return wave < at ? { key: 'run.eliteIn', n: n((at - wave) * WAVES.ticks - waveT) } : { key: 'run.chestIn', n: n(WAVES.ticks - waveT) };
  }
  for (let w = wave + 1; w <= Math.min(chest, last); w++) {
    const left = n((w - wave) * WAVES.ticks - waveT);
    if (isBossWave(w, last)) return { key: 'run.bossIn', n: left };
    if (isEliteWave(w, last)) return { key: 'run.eliteIn', n: left };
  }
  return null;
}

/** What the watch reads and drives of the run's game. */
export type WatchedGame = Pick<Game, 'engine' | 'paused' | 'pick' | 'slowMo' | 'endSlowMo' | 'downCamBusy' | 'barUp' | 'barsCovered'>;

export interface RunWatchDeps {
  chapter: number;
  /** A wave's copper in this run (meta/progress copperPerWave): a wayside ware's price and a curse's pay read in it. */
  perWave?: number;
  /** One of a new player's first runs (BALANCE.novice.runs): the suggested card wears a tag. */
  novice?: boolean;
  /** A new player (chapter 1 never cleared): the suggested card steers to the healing incense (steerScore). */
  steer?: boolean;
  portal: Pick<Portal, 'gameplayStart' | 'gameplayStop'>;
  ads: Pick<Ads, 'rewardedAvailable'>;
  net: Pick<Backend, 'track'>;
  /** The chapter's past runs on this track (meta/falls.ts); none for a run that keeps no record. */
  past?: RunPast;
  /** Free revives (training) left in the run; they come before the rewarded-ad one. */
  freeRevives(): number;
  /** The run's kills so far. */
  kills(): number;
  /** Keeps the run for the next launch (meta/resume.ts). */
  keepRun(): void;
  /** The run is over (won, after the monk's line). */
  end(): void;
  /** A won run about to end: true when it goes on by itself (a stage's reward strip, the hall open), and `end` is not called. */
  won?(): boolean;
  /** Whether the evolution badge is still to be explained on a card, once per device. */
  pairHint?: { due(): boolean; done(): void };
  /**
   * Whether the Holy Kick's hint is still to be shown (until the first kick, once per device); `spot`: the
   * `kickhint` experiment's louder arm (hud/kickHint.ts kickSpot).
   */
  kickHint?: { due(): boolean; done(): void; key: string; spot?: boolean };
  /** Plays the new-record fanfare. */
  cheer?(): void;
  /** Plays the temple bell of a synergy tier lighting. */
  gong?(): void;
  /**
   * Whether the player has reached the game (startHold.ts), and what starts a run held until then (a first run,
   * or one back from a revive's ad).
   */
  hold?: { reach(): boolean; start(): void };
}

/**
 * The card an opening level-up takes: the first one, which in a first run is the card it steers
 * to (FIRST_RUN_DEALS in the engine) or an evolution that is ready.
 */
export function autoPick(offer: readonly Card[]): number {
  return offer.length > 0 ? 0 : -1;
}

export class RunWatch {
  /** The wave of the chest the run was last heading for (0 for none). */
  private chestAhead = 0;
  /**
   * The short first run: its earlier first chest, its countdowns and its first elite's beat (the hand pick's
   * is the engine's Player.hand).
   */
  private readonly first: boolean;
  /** The first run's hand-picked offer (the engine's Player.hand) is up, waiting for its pick event; whether its first elite fell. */
  private handUp = false;
  private eliteBeat = false;
  /** The tiers the hero's tags lit at the last pick (synergyRows.ts tiersOf), so a pick that lights one says so. */
  private tiers: number[];
  /** The wave the HUD last showed, and whether the death panel is up. */
  private shownWave = -1;
  downShown = false;
  /** Seconds left on the monk's line after a won run's boss, before the results. */
  private clearWait: number | null = null;
  /** The offer whose cards the HUD shows; null when none are up. */
  private shownOffer: readonly Card[] | null = null;
  /** The hero levelled up since the last pick, so the hand up is that level's; true for a hand already up when the watch begins. */
  private levelled = true;
  tutorial: Tutorial | null;
  /** Level-ups left that take a card by themselves (the first run's opening, BALANCE.firstRun). */
  private autoPicks: number;
  /** What the last blow that hurt the local hero came from. */
  private lastBlow: HurtSource | null = null;
  /** What felled the hero last and the nearest goal he fell short of (null while he never fell). */
  fall: DownInfo | null = null;
  /** Seconds of play since the last `alive` beat. */
  private sinceAlive = 0;
  /** Seconds on screen since the run began, the pause panel left out (each frame capped at a second). */
  private runSecs = 0;
  /** The tutorial step last reported (null until the first one goes out). */
  private toldStep: TutorialStep | null = null;
  /** The nudge to walk over the gems piling up around a hero who stands still. */
  private readonly gather = new GatherNudge();
  /** The line low on the screen the HUD was last told to show. */
  private hint: HintStep = 'done';
  /** The Holy Kick's hint (kickHint.ts); never armed once the device has kicked. */
  private kick: KickHint = newKickHint();
  /** The local hero's kicks seen (run_end's `kicks`, the kickhint experiment's primary, docs/experiments.md). */
  kicks = 0;
  /** What the build strip was last drawn from (buildChanged), and the recharges filled in place every frame. */
  private readonly buildSeen: unknown[] = [];
  private readonly charges: (Charge | null)[] = [];
  /** The run stands still until the player reaches the game (RunWatchDeps.hold). */
  held: boolean;
  /** The enemies seen on the field this run, for the Codex (foes.ts), looked over once a second. */
  readonly foes = new Set<FoeId>();
  private foeWait = 0;

  constructor(
    private readonly game: WatchedGame,
    private readonly hud: RunHud,
    private readonly d: RunWatchDeps,
    /** The run teaches moving (the first run, not a replay or a resumed one). */
    teach: boolean,
  ) {
    this.tutorial = teach ? newTutorial() : null;
    const c = game.engine.state.config;
    this.first = !!c.firstRun && c.waves < BALANCE.waves;
    this.autoPicks = teach ? BALANCE.firstRun.autoPicks : 0;
    this.held = teach && !!d.hold && !d.hold.reach();
    if (this.held) game.paused = true;
    if (teach) hud.setTutorial(this.hint = 'move');
    if (d.kickHint) hud.kickKey = d.kickHint.key;
    this.tiers = tiersOf(game.engine.state.players[0]);
  }

  /** A wayside site's news (docs/run-variety.md): one stands near, its trial began, was won or lost. */
  private wayside(kind: SiteKind, result: WaysideResult): void {
    if (result === 'up') this.hud.say(t(`site.near.${kind}`));
    else if (result === 'won') this.hud.say(t('site.trial.won'));
    else if (result === 'lost') this.hud.say(t('site.trial.lost'));
    else if (result === 'trial') {
      const trial = this.game.engine.state.variety?.trial;
      if (trial)
        this.hud.say(
          trial.kind === 'fell' ? t('site.trial.fell', { n: trialKills(this.game.engine.state.config) }) : t('site.trial.unhit'),
        );
    }
  }

  /** The run's events (Shell feeds them in from Game.onEvents): remembers the last blow that hurt. */
  see(events: readonly SimEvent[]): void {
    for (const e of events) {
      if (e.type === 'hurt' && e.owner === 0 && e.value > 0) this.lastBlow = e.src;
      if (e.type === 'pickup' && e.owner === 0) this.hud.gemSpark(e.tier);
      if (e.type === 'kickReady' && e.owner === 0 && this.d.kickHint?.due()) this.kick = seeKick(this.kick, 'ready');
      const kicked = (e.type === 'holyKick' || e.type === 'kickRing' || e.type === 'kickDash') && e.owner === 0;
      if (kicked) this.kicks++;
      if (kicked && this.kick.phase !== 'done') {
        this.kick = seeKick(this.kick, 'kicked');
        this.d.kickHint?.done();
        if (this.d.kickHint?.spot) this.game.endSlowMo('kick');
      }
      // the first run's hand-picked card, taken however it was (a tap, the bot, a card that took
      // itself) and even when the next level's offer came in the same tick: slow motion and its name
      if (e.type === 'pick' && e.owner === 0 && this.handUp) {
        this.handUp = false;
        this.game.slowMo();
        this.hud.say(t('card.gained', { name: cardText({ kind: e.kind, id: e.id }, this.game.engine.state.players[0]).name }));
      }
      // a pick or a skip ends its level's hand; the next level's, dealt in the same tick, says so after it
      if ((e.type === 'pick' || (e.type === 'cards' && e.action === 'skip')) && e.owner === 0) this.levelled = false;
      if (e.type === 'levelUp' && e.owner === 0) this.levelled = true;
      if (e.type === 'hallFoe') this.hud.say(hallFoes(this.game.engine.state));
      if (e.type === 'wayside') this.wayside(e.kind, e.result);
      // a pick that lights a synergy tier says which (docs/cards.md)
      if (e.type === 'pick' && e.owner === 0) {
        const p = this.game.engine.state.players[0];
        const lit = litToasts(this.tiers, p);
        for (const line of lit) this.hud.say(line);
        if (lit.length > 0) this.d.gong?.();
        this.tiers = tiersOf(p);
      }
      // the first run's first elite down: a hit-stop on it and a stamp
      if (e.type === 'eliteDown' && this.first && !this.eliteBeat) {
        this.eliteBeat = true;
        this.game.slowMo('elite', e.x / FP, e.y / FP);
        this.hud.stamp(t('run.eliteDown'));
      }
    }
  }

  update(dt: number): void {
    const { game, hud, d } = this;
    const s = game.engine.state;
    // a Resume on the pause panel starts it too
    if (this.held && (!game.paused || d.hold!.reach())) {
      this.held = false;
      if (game.paused) d.hold!.start();
    }
    hud.setBarUp(game.barUp);
    hud.update(dt);
    game.barsCovered = hud.barCovered;
    hud.setTick(s.tick);
    if (s.yard) hud.setYard(s.yard.n, yardCount(s.config), stageBar(s), !!s.yard.stage);
    if ((this.foeWait -= dt) <= 0) {
      this.foeWait = 1;
      noteFoes(s, this.foes);
    }
    if (s.yard?.stage) this.stage(s);
    else if (s.wave !== this.shownWave) {
      // the last run's fall stays marked until this run gets past it, which the banner cheers;
      // clearing more waves than the chapter's best ever did is cheered louder (a new record)
      const fell = d.past?.fell ?? 0;
      const best = d.past?.best ?? 0;
      const broke = this.shownWave > 0 && this.shownWave <= fell && s.wave > fell;
      const record = best > 0 && this.shownWave > 0 && this.shownWave - 1 <= best && s.wave - 1 > best;
      this.shownWave = s.wave;
      hud.setWave(s.wave);
      hud.setLastFall(s.wave <= fell ? fell : 0);
      const ahead = d.past ? nextChest(s.wave, d.past.chests, this.first) : 0;
      const chest = ahead <= s.config.waves ? ahead : 0;
      // the chest the last shown wave was heading for has just been earned
      const earned = this.chestAhead > 0 && s.wave - 1 >= this.chestAhead;
      this.chestAhead = chest;
      hud.setNextChest(chest);
      const last = s.config.waves;
      const warning = isBossWave(s.wave, last) ? 'boss' : isEliteWave(s.wave, last) ? 'elite' : null;
      if (s.wave > 0) {
        const cheer = record ? t('run.newRecord') : broke ? t('run.brokeThrough') : null;
        hud.announce(s.wave, warning, waveLine(d.chapter, s.wave, last), cheer, record, earned);
        if (record || earned) d.cheer?.();
        // kept at each wave too, in case the game dies without going to the background first
        d.keepRun();
      }
    }
    if (this.first && this.chestAhead > 0) {
      const g = goalCountdown(s.wave, s.waveT, this.chestAhead, s.config.waves);
      hud.setNextChest(this.chestAhead, g ? t(g.key, { n: g.n }) : null, g?.n ?? null);
    }
    const p = s.players[0];
    // a beat each minute of play (a frame's step capped, so a stalled tab does not count as play)
    if (s.outcome === 'playing' && !game.paused && (this.sinceAlive += Math.min(dt, 1)) >= ALIVE_EVERY) {
      this.sinceAlive = 0;
      d.net.track('alive', runLeave(s, d.chapter, d.kills(), this.tutorial?.step ?? null));
    }
    if (!game.paused) this.runSecs += Math.min(dt, 1);
    if (this.tutorial && !game.paused && p.offer.length === 0) {
      this.tutorial = stepTutorial(this.tutorial, dt, p.moving);
    }
    const teaching = this.tutorial !== null && this.tutorial.step !== 'done';
    const nudge = !teaching && !game.paused && p.offer.length === 0 && s.outcome === 'playing' &&
      this.gather.step(dt, p.moving, p.moving ? 1 : lyingShare(s, p));
    // the kick's hint takes the line when nothing else does, and stays until a kick or its time is up;
    // in the experiment's spot arm it comes with a slow-motion beat and has no time limit
    const spot = d.kickHint?.spot === true;
    const kickWas = this.kick.phase;
    this.kick = stepKickHint(this.kick, dt, !this.held && !teaching && !game.paused && p.offer.length === 0 && s.outcome === 'playing',
      spot);
    if (spot && kickWas === 'armed' && this.kick.phase === 'up') game.slowMo('kick');
    // a held run shows the keys and asks for the click; a fallen monk is told nothing
    const hint = this.held
      ? 'move'
      : s.outcome !== 'playing'
      ? 'done'
      : teaching
      ? this.tutorial!.step
      : this.kick.phase === 'up'
      ? 'kick'
      : nudge
      ? 'gather'
      : 'done';
    if (hint !== this.hint)
      hud.setTutorial(this.hint = hint, hint === 'gather' ? gatherDir(s.gems.filter((g) => !g.flying), p.x, p.y, GATHER.reach * FP) : 2);
    // each step as it is reached, so a funnel shows which one first runs end on, and how long in
    if (this.tutorial && this.tutorial.step !== this.toldStep) {
      this.toldStep = this.tutorial.step;
      d.net.track('tutorial', { step: this.toldStep, secs: Math.round(this.runSecs) });
    }
    hud.setXp(p.level, p.xp / xpToNext(p.level));
    hud.setKick(p.charge, kickFull(p));
    hud.setVariety(s.variety, bossUp(s), trialKills(s.config));
    if (buildChanged(this.buildSeen, p)) hud.setBuild(buildSlots(p));
    hud.setCharges(spellCharges(p, this.charges));
    // offers come one after another (several levels at once, a shrine's insight), each a new list
    if (p.offer.length > 0 && this.shownOffer !== p.offer) {
      this.shownOffer = p.offer;
      this.handUp = p.hand;
      // the first run's opening level-ups, and any before the player ever moved, take a card by
      // themselves: a modal over a fight the player has not touched yet lost desktop players (most
      // of those who left at the move hint had the cards up), and so did one every few seconds
      // in the first half minute; a shrine's or a wayside site's choice is always the player's
      const fixed = fixedHand(p.offer[0].kind);
      if ((this.autoPicks > 0 || this.tutorial?.step === 'move') && !fixed) {
        this.autoPicks = Math.max(0, this.autoPicks - 1);
        const i = autoPick(p.offer);
        game.pick(i);
        // the hand-picked one says its name with its blast (see)
        if (!p.hand) hud.say(t('card.gained', { name: cardText(p.offer[i], p).name }));
      } else {
        const [title, sub] = offerTitle(s, this.levelled);
        const ins = this.game.engine.state.config.inscriptions ?? [];
        const texts = p.offer.map((c) => cardText(c, p, ins, d.perWave, bloodPicks(this.game.engine.state.config)));
        // the evolution badge, explained on the first card that wears one and has a line to spare (and no inscription note)
        const paired = d.pairHint?.due() ? texts.find((c) => c.pairs.length > 0 && c.lines.length < 3 && !c.note) : undefined;
        if (paired) {
          paired.note = pairsLine(paired);
          d.pairHint!.done();
        }
        // the first run's first card of its own: the hand comes sooner, and the pick blasts the crowd
        const hand = actionable(p) ? { ...actionsLeft(s, p), heal: cardRules(s.config).skipHeal } : null;
        // a site's hand wears no suggestion: its trade is the player's to weigh
        hud.showOffer(title, texts, fixed ? -1 : suggestCard(p, !!this.d.steer, ins), !!this.d.novice && !fixed, p.hand, hand, sub);
      }
    } else if (p.offer.length === 0) {
      this.levelled = false;
      if (this.shownOffer) {
        this.shownOffer = null;
        hud.hideOffer();
      }
    }
    if (s.outcome === 'playing' && this.downShown) {
      this.downShown = false;
      if (d.hold && !d.hold.reach()) {
        this.held = true;
        game.paused = true;
      } else d.portal.gameplayStart();
    }
    if (s.outcome === 'won') {
      // the run stands still on the monk's line after the boss, then the results
      if (this.clearWait === null) {
        this.clearWait = CLEAR_LINE_TIME;
        d.portal.gameplayStop();
        // a stage's hall falls without a word but the chapter's last, the boss's
        if (s.yard?.stage && s.config.stage !== STAGE.count) hud.say(t('run.hallClear'));
        else hud.speak(clearLine(d.chapter, s.wave, s.config.waves));
      }
      if (this.clearWait <= 0) return;
      this.clearWait -= dt;
      if (this.clearWait <= 0 && !d.won?.()) d.end();
    } else if (s.outcome === 'lost' && !this.downShown && !game.downCamBusy()) {
      this.downShown = true;
      d.portal.gameplayStop();
      // the death panel only asks about a revive; with none to offer the results come at once
      // (they say what felled the hero too), and the ad's offer waits, spinning, for the host to say it can play
      const info = this.fallInfo();
      if (p.revives === 0) d.end();
      else if (d.freeRevives() > 0) hud.showDown('free', info);
      else {
        hud.showDown('checking', info);
        void d.ads.rewardedAvailable().then((ok) => {
          if (!this.downShown || hud.view.destroyed) return;
          if (ok) hud.showDown('ad', info);
          else d.end();
        });
      }
    }
  }

  /** A stage's run on the HUD (stageGoal.ts): its yards and kills, never its waves; the hall says so as he comes in. */
  private stage(s: SimState): void {
    const { hud } = this;
    if (s.wave !== this.shownWave) {
      this.shownWave = s.wave;
      hud.setWave(s.wave);
      if (s.wave > 0) this.d.keepRun();
      if (hallWave(s.config, s.wave)) hud.say(t('site.sign.hall'), t('run.hallComes'));
      else if (isEliteWave(s.wave, s.config.waves)) hud.say(t('run.elite'));
    }
    const goal = stageGoal(s);
    hud.setNextChest(0, goal?.line ?? null, goal?.n ?? null);
  }

  /** What felled the hero just now, and the nearest goal the run fell short of. */
  private fallInfo(): DownInfo {
    const s = this.game.engine.state;
    const cause = deathCause(this.lastBlow, s.players[0].level, fallWave(s));
    this.fall = { cause, monk: s.players[0].monk, goal: this.d.past ? nearestGoal(s.wave, s.config.waves, this.d.past, this.first) : null };
    return this.fall;
  }
}

/**
 * An offer's title: a shrine's blessing, a wayside site's trade (by what its cards are), a level-up, or
 * without one (`levelled`) a bonus pick: a yard's, the altar's, the shrine's insight. The merchant's comes
 * with a line of its own under it: what the wares are paid from.
 */
function offerTitle(s: SimState, levelled: boolean): [title: string, sub?: string] {
  const offer = s.players[0].offer;
  if (offer[0].kind === 'shrine') return [t('card.shrine')];
  if (offer.some((c) => c.kind === 'curse')) return [t('site.title.stele')];
  if (offer.some((c) => c.kind === 'wayside' && c.id === 'blood')) return [t('site.title.blood')];
  if (offer[0].kind === 'wayside') return [t('site.title.merchant'), t('site.paid')];
  return [t(levelled ? 'card.levelUp' : 'card.bonus')];
}
