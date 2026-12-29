import { Application, Container, Graphics, Sprite } from 'pixi.js';
import { Engine, FP, mapOf, quantizeMove, serpentGate, startAt, takeReplay, terrainOf, TICK_RATE, type LocalInputSource, type MonkId,
  type PlayerCommand, type Replay, type SimEvent, type SimState } from '@hk/engine';
import type { Platform } from '../platform/types';
import { STICK_RADIUS, type DragStick } from './dragStick';
import { hoverMove, steer } from './hoverSteer';
import { makeHero, type HeroView } from './heroes';
import type { HudView } from './damageView';
import { HealthBar, starMarkAt } from './healthBar';
import { guardAlpha } from './guardPulse';
import { BOSS_BAR_H, BOSS_BAR_TOP } from './bossBar';
import { hudBand, type HudBand } from './damage';
import { ELITE_HEIGHT } from './cast';
import { learnSpells } from '../dev/learn';
import { heroShadowPose } from './heroShadow';
import { makeShadow, shadowTexture, sizeShadow } from './shadow';
import type { SceneOptions } from './scene';
import type { LevelSettings } from './quality';
import { computeViewport, type Viewport, wideScreen } from './viewport';
import { uiFrame, type UiFrame } from '../ui/layout/uiLayout';
import { LEFT_HAND_SHIFT, hudRows } from '../ui/hud/hudLayout';
import { handed } from '../ui/layout/hands';
import { Autoplay, RUSH_SPEED } from './autoplay';
import { LOCKED_CAMERA, SMOOTH_CAMERA, ease, snapToPixel, type Vec } from './camera';
import { Shake } from './shake';
import { FixedStep, lerpX, lerpY } from './fixedStep';
import { releaseBaked } from './bake';
import { runConfig, runSeed, type RunSetup } from './runSetup';
import type { Art } from './artTypes';
import { wornRig } from './dyedRig';
import { frameWork } from './frameWork';
import { openingZoom, SlowMo, type BeatKind } from './slowMo';
import { WonWalk } from './wonWalk';
import { YardView } from './yardView';
import { drawStick, heroBacking, hurtTint, layStage, makeRing, sideGround, stickSprites } from './stageArt';
import { DevReadout } from './devReadout';
import { sortSteadily } from './steadySort';
import { lateHold } from '../lateArt';
import { LOCAL, reactTo } from './simEvents';
import { drawBodies, drawEffects, HERO_TOP_Z, makeRunViews, type RunViews } from './runViews';
import { ALARM_TIME, alarmLevel, type Alarm } from './threat';
import { motionInstant } from '../ui/motion/policy';

/** How far the boss's affix badges hang under its bar, UI units. */
const BADGES_BELOW_BAR = 90;
/** Seconds the bars take to step aside for a banner, and to come back. */
const BARS_FADE = 0.15;

/** A level-up hand's card action the player sends (the engine's systems/cardActions.ts). */
export type CardAct = Pick<PlayerCommand, 'reroll' | 'ad' | 'ban' | 'skip'>;

// Prototype scene: the hero walks around a field while a horde (jiangshi, foxes and wisps), the
// charging big jiangshi elite and the boss chase him; he auto-kicks the cuju at the nearest enemy.
//
// Logic and drawing are split. The engine (@hk/engine) runs the game at a fixed 30 Hz on
// integer state, fed only by stick commands, so a run is reproducible from its seed and inputs
// and can later run in lockstep online. This class turns the screen's frames into sim ticks
// (FixedStep), draws every sim body interpolated between its last two tick positions, and
// turns the sim's events into animations, effects and numbers (simEvents.ts).

export type { Art } from './artTypes';

const HERO_HEIGHT = 120;
/** Each monk's height, percent of HERO_HEIGHT: the novice is a small boy. */
const MONK_HEIGHT: Record<MonkId, number> = { kicker: 100, fat: 100, novice: 88 };
/** The HUD's fast-forward: sim time per real time while it is on. */
export const FAST_SPEED = 1.5;
/** Seconds the hero's red hurt flash takes to fade. */
const HURT_FLASH = 0.35;
/** The middle of the hero's figure above his feet, where the fade after a blow centres. */
const HERO_MIDDLE = 50;
const HERO_OVER_FX_Z = 1e7 + 0.5;
const SCREEN_AREA = 1080 * 1920;
const DOWN_TINT = 0x8a8a8a;
/** Px the camera jolts as the first run's first elite falls (its hit-stop). */
const ELITE_JOLT = 10;

export class Game {
  readonly engine: Engine;
  /** Goes on from a restored state, so the input history lacks the ticks before it (no replay). */
  readonly resumed: boolean;
  private readonly loop = new FixedStep();
  private readonly root = new Container();
  /** The boss and elite bars, laid out in the HUD's units under its rows (and the notch). */
  private readonly bars = new Container();
  /** A banner stands where the bars do: they fade out until it goes. */
  barsCovered = false;
  /**
   * The HUD's band with no bar, with an elite's bar, and with the boss's bar and its badges (Game.layout),
   * and the world's transform the numbers fade under it by.
   */
  private hudBands: [HudBand, HudBand, HudBand] | null = null;
  private uiScale = 1; // screen pixels per UI unit
  private readonly hudView: HudView = { band: null, x: 0, y: 0, k: 1 };
  private readonly world = new Container({ isRenderGroup: true }); // y-sorted each frame: a group keeps the stage's list cached
  private readonly playMask = new Graphics();
  private readonly sides: Container;
  private readonly label = new DevReadout();
  private readonly hero: HeroView;
  /** His ground shadow, in the world under the horde, where the figures' own are (heroShadow.ts). */
  private readonly heroShadow: Sprite;
  private readonly heroTall: number;
  private readonly shadowPose = { x: 0, y: 0, rx: 0, ry: 0 };
  /** The bodies, weapons, spells and effects in the world, the kill cam and the low-health look (runViews.ts). */
  private readonly v: RunViews;
  /** The yards' walls, gates and doors (yardView.ts); null on any other run. */
  private readonly yard: YardView | null;
  /** The hero's walk out of a won stage; null until its way opens. */
  private wonWalk: WonWalk | null = null;
  /** What a won stage's strip covers of the frame's foot, in UI units and in pixels. */
  private wayFoot: ((f: UiFrame) => number) | null = null;
  private foot = 0;
  /** World point the camera centres on; trails the hero under the smooth camera. */
  private readonly camPos = { x: 0, y: 0 };
  readonly shake = new Shake(); // the shell turns it off for players who set it so
  private readonly healthBar: HealthBar;
  private reviving = false; // a revive to send with the next command (the death screen's ad paid)
  private picking: number | undefined; // a level-up card to send with the next command
  private acting: CardAct | null = null; // a card action (reroll, ban, skip) to send with the next command
  private readonly slow = new SlowMo();
  /** The Holy Kick's taps seen so far, a Space press to send, and the key hook to drop. */
  private taps = 0;
  private kickKey = false;
  private readonly offKey: (() => void) | undefined;
  private readonly stickBase: Sprite;
  private readonly stickKnob: Sprite;
  private hurtFlash = 0;
  /** Seconds the effects round the hero stay faded after a blow, and where he is (threat.ts). */
  private alarmT = 0;
  private readonly alarm: Alarm = { x: 0, y: 0, level: 0 };
  /** Every tick's events after the view reacted, for the shell (sounds). */
  onEvents: (events: readonly SimEvent[]) => void = () => {};
  /** Each beat of the low-health heartbeat, for the shell (its sound). */
  onHeartbeat: () => void = () => {};
  private vp: Viewport = computeViewport(1, 1);
  private screenKey = '';
  paused = false; // a paused run neither simulates nor animates; it is still drawn
  /** Watching a replay (ui/challenge/replayWatch.ts) up to this tick: offers do not wait, and it stops there; 0 for a run in play. */
  watchEnd = 0;
  /** Whether the last frame stepped the sim: false while paused, on an open offer or once over. */
  stepping = false;
  speed = 1; // sim time per real time: FAST_SPEED fast-forwards the run (ticks and animations), 1 is normal
  private readonly onTick = (t: { deltaMS: number },
    start = performance.now()) => (this.frame(t.deltaMS), (frameWork.run += performance.now() - start));
  /** Dev: the bot playing instead of the stick (?autoplay). */
  private readonly autoplay: Autoplay | null;

  constructor(
    private readonly app: Application,
    private readonly platform: Platform,
    art: Art,
    private readonly scene: SceneOptions,
    /** Bound to the host's input once, by the shell, and shared by every run. */
    private readonly stick: DragStick,
    setup: RunSetup,
    /** A run left unfinished, to go on with (meta/resume.ts; `setup` must match its config), or a replay's engine to watch. */
    restored?: SimState | Engine,
  ) {
    const from = restored instanceof Engine ? restored.state : restored;
    const seed = from?.config.seed ?? runSeed(scene, setup);
    // a new run takes the screen's shape for good: its view and where the horde comes in
    const wide = setup.wide ?? wideScreen(app.screen.width, app.screen.height, platform.sideways === true);
    this.engine = restored instanceof Engine
      ? restored
      : new Engine(from?.config ?? runConfig(scene, seed, { ...setup, wide }), undefined, from);
    this.resumed = !!restored;
    this.autoplay = scene.autoplay ? new Autoplay(LOCAL, seed, scene.from) : null;
    const chapter = setup.waves > 0;
    const s = this.engine.state;
    // dev: skip ahead, so the next tick begins the asked-for wave
    if (chapter && scene.wave > 1 && !restored) startAt(s, Math.min(scene.wave, setup.waves));
    if (scene.learn && !restored) learnSpells(s, scene.learn);
    Object.assign(this.camPos, { x: lerpX(s.players[0], 1), y: lerpY(s.players[0], 1) }); // a resumed or sought run opens on its hero

    sortSteadily(this.world);
    const stage = art.stages[Math.min(mapOf(setup.chapter), art.stages.length) - 1];
    const { ground, mist } = layStage(this.world, app.renderer, stage, { chapter: setup.chapter, cam: this.camPos,
      heroAt: () => this.hero.view.position, deco: scene.deco, mist: scene.mist, arena: !!s.config.arena });
    const shadowTex = shadowTexture(app.renderer);
    const monk = setup.monk ?? 'kicker';
    this.heroTall = Math.round((HERO_HEIGHT * MONK_HEIGHT[monk]) / 100);
    this.hero = makeHero(wornRig(art, monk, setup.dye ?? null), this.heroTall);
    this.heroShadow = makeShadow(shadowTex, 0, 0); // sized and placed every frame
    this.healthBar = new HealthBar(starMarkAt(setup));
    this.world.addChild(this.heroShadow, this.hero.view, this.healthBar.view);
    this.healthBar.view.visible = chapter;
    if (scene.ring) this.hero.view.addChildAt(makeRing(app.renderer, 0xffb030), 0);
    if (scene.heroBack) this.hero.view.addChildAt(heroBacking(app.renderer, HERO_HEIGHT), 0);
    this.v = makeRunViews({ app, world: this.world, art, scene, setup, s, shadowTex, hero: this.hero, mist, shake: this.shake,
      heartbeat: () => this.onHeartbeat(), hurt: () => {
        this.hurtFlash = HURT_FLASH;
        this.alarmT = ALARM_TIME;
      } });
    this.yard = s.yard && art.yard ?
      new YardView(this.world, ground, setup.chapter, !!s.config.wide, s.yard, art.yard, shadowTex, () => terrainOf(this.engine.state)) :
      null;
    this.taps = stick.taps;
    this.offKey = platform.onKey?.((code, repeat) => code === 'Space' && !repeat && (this.kickKey = true));

    this.root.addChild(this.world, this.label.view);
    if (this.v.boss) this.bars.addChild(...this.v.boss.huds);
    if (this.v.elites?.bar) this.bars.addChild(this.v.elites.bar.view);
    this.root.addChild(this.bars);
    this.root.mask = this.playMask;
    [this.stickBase, this.stickKnob] = stickSprites(app.renderer, STICK_RADIUS);
    this.sides = sideGround(stage.ground, app.screen, this.root, this.world, setup.chapter);
    app.stage.addChild(this.sides, this.playMask, this.root, this.v.lowHp.view, this.stickBase, this.stickKnob);

    this.label.view.visible = import.meta.env.DEV && !scene.record;
    app.ticker.add(this.onTick);
  }

  /** Removes the run from the stage (destroy unparents) and frees the textures it baked. Shared art
   *  textures stay loaded for the next run. */
  destroy(): void {
    this.app.ticker.remove(this.onTick);
    this.stick.fixed = null;
    this.stick.kickAt = null;
    this.offKey?.();
    this.v.kick.destroy();
    for (const c of [this.sides, this.playMask, this.root, this.v.lowHp.view, this.stickBase, this.stickKnob])
      c.destroy({ children: true });
    releaseBaked(this.app.renderer);
  }

  /** Quality level parts that live in the scene; the runtime handles resolution and fps. */
  applyQuality(s: LevelSettings): void {
    // an explicit ?fxbudget= in the URL wins, for stress tests
    this.v.fx.pool.budget = this.v.groundFx.pool.budget = (this.scene.fxBudget || s.fxBudget) * SCREEN_AREA;
    this.v.damage.pool.max = s.numbers;
    this.label.level = s.name;
  }

  /** Re-fit to the screen whenever its size changes (resize, rotation, portal iframe). */
  private layout(): void {
    const { width, height } = this.app.screen;
    const key = `${width}x${height}`;
    if (key === this.screenKey) return;
    this.screenKey = key;
    const vp = (this.vp = computeViewport(width, height, this.engine.state.config.wide === true));
    this.root.position.set(vp.playX, vp.playY);
    this.playMask.clear().rect(vp.playX, vp.playY, vp.playW, vp.playH).fill(0xffffff);
    this.v.lowHp.layout(vp);
    this.label.layout(vp.scale);
    const f = uiFrame(vp, this.platform.safeInsets());
    // a landscape frame lifts the bars to just under the build strip (hudLayout.ts)
    this.bars.y = f.y - vp.playY + (hudRows(f).bossTop - BOSS_BAR_TOP) * f.scale;
    this.uiScale = f.scale;
    this.foot = this.wayFoot ? vp.playY + vp.playH - f.y - (f.h - this.wayFoot(f)) * f.scale : 0;
    const rows = hudRows(f);
    const shift = handed() === 'left' ? LEFT_HAND_SHIFT : 0;
    const band = (bar: number) => hudBand(f.x - vp.playX, f.y - vp.playY, f.scale, rows.waveY, bar, shift);
    // an elite's bar has no badges; the boss's, down past the affix badges under it (bossStage.ts)
    this.hudBands = [band(0), band(rows.bossTop + BOSS_BAR_H), band(rows.bossTop + BOSS_BAR_H + BADGES_BELOW_BAR)];
    this.v.boss?.layout(vp.playW, f.scale);
    this.v.elites?.bar?.layout(vp.playW, f.scale);
  }

  /** The run's replay so far, from its input history (a resumed run's lacks the ticks before it). */
  replay(): Replay {
    return takeReplay(this.engine, (this.engine.input as LocalInputSource).history, 1);
  }

  /** Brings the downed hero back on the next tick (the engine checks he has a revive left). */
  revive(): void {
    this.reviving = true;
  }

  /** Whether the kill cam is still playing after the hero went down (the death panel waits). */
  downCamBusy(): boolean {
    return this.v.downCam.busy;
  }

  /** Takes card `index` of the open level-up offer on the next tick. */
  pick(index: number): void {
    this.picking = index;
  }

  /** Sends a card action on the open level-up hand with the next tick (the engine checks what is left). */
  act(a: CardAct): void {
    this.acting = a;
  }

  /**
   * A beat of slow motion (the first run's, game/slowMo.ts). The elite's lands as a blow at
   * (x, y), world units: a burst on the fallen elite and a jolt of the camera.
   */
  slowMo(kind: BeatKind = 'card', x = 0, y = 0): void {
    this.slow.start(kind);
    if (kind !== 'elite') return;
    this.v.fx.pool.beat(x, y - ELITE_HEIGHT / 2);
    this.shake.blow(ELITE_JOLT);
  }

  /** Ends a beat of slow motion of `kind` at once, if one is playing. */
  endSlowMo(kind: BeatKind): void {
    this.slow.end(kind);
  }

  private frame(frameMs: number): void {
    this.layout();
    // a finished run (won, or lost until a revive) and an open level-up are drawn but not
    // stepped, until the command that resumes them is ready
    const s = this.engine.state;
    if (this.autoplay && s.players[0].offer.length > 0 && this.picking === undefined && !this.acting && !this.paused) {
      const c = this.autoplay.pick(s, frameMs);
      if (c?.pick !== undefined) this.picking = c.pick;
      else if (c) this.acting = { reroll: c.reroll, ad: c.ad, ban: c.ban, skip: c.skip };
    }
    const choosing = s.players[0].offer.length > 0 && this.picking === undefined && !this.acting;
    const over = this.watchEnd ? s.tick >= this.watchEnd : (s.outcome !== 'playing' && !this.reviving) || choosing;
    this.stepping = !this.paused && !over && !lateHold(s);
    const real = Math.min(frameMs / 1000, 0.05);
    if (!this.stepping) {
      // a tap or Space on a stopped run (a card, the pause) is no kick
      this.taps = this.stick.taps;
      this.kickKey = false;
      // a beat runs out on real time behind a card or the pause, so its camera punch eases off instead of freezing in
      this.slow.step(real);
      // a stopped run stands still, but for the kill cam's slow motion after the hero goes down
      // and a won run, where the last boss falls and the fx play out under the closing line
      const cam = this.v.downCam.step(this.paused ? 0 : real, this.stick.presses);
      const dt = s.outcome === 'won' && !this.paused && !this.watchEnd ? real : cam;
      this.draw(this.loop.alpha, dt, this.paused ? 0 : this.v.downCam.busy ? dt : real);
      // last, as going through the door ends this game
      if (!this.paused) this.wonWalk?.update(real, this.moveInput());
      return;
    }
    // the Holy Kick's hit-stop: a beat with the sim and the view held
    if (this.v.kick.hold(real)) {
      this.draw(this.loop.alpha, 0, real);
      return;
    }
    const speed = (this.rushing ? RUSH_SPEED : this.speed) * this.slow.step(real), steps = this.loop.advance(frameMs, speed),
      start = performance.now();
    for (let i = 0; i < steps && !(this.watchEnd && s.tick >= this.watchEnd); i++) {
      this.engine.submit(this.command());
      const events = this.engine.advance();
      // null only while a network input source waits for the server; never offline
      if (!events) break;
      reactTo(this.v, events, this.engine.state);
      this.onEvents(events);
    }
    frameWork.sim += performance.now() - start; // engine steps, with the reactions to their events
    this.draw(this.loop.alpha, real * speed, real);
  }

  /** A boss's or an elite's bar shows: a portrait frame's build strip gives its row to it (RunHud.setBarUp). */
  get barUp(): boolean {
    return this.bars.children.some((c) => c.visible);
  }

  /** Dev: the bot is still rushing to the ?from wave, so a recording waits. */
  get rushing(): boolean {
    return this.autoplay?.rushing(this.engine.state) ?? false;
  }

  /**
   * Opens the way out of a won stage's hall: the hero walks on, in the view alone, and `through` is called
   * once as he goes through the door. `foot` is what the strip covers of the frame's foot, UI units.
   */
  openWay(foot: (f: UiFrame) => number, through: () => void): void {
    this.wonWalk = new WonWalk(this.engine.state, this.loop.alpha, through);
    this.wayFoot = foot;
    this.screenKey = '';
  }

  /** Where the player steers now: the stick, the keys or a hovering mouse; nowhere while the bot plays. */
  private moveInput(): Vec {
    if (this.autoplay) return { x: 0, y: 0 };
    const hover = (at: { x: number; y: number }) => hoverMove(this.world.toLocal(at), this.hero.view.position);
    return steer(this.stick.origin() !== null, this.stick.read(), this.platform.readKeys(), this.platform.hover, hover);
  }

  /** The player's command for the next tick, quantized at the input edge. */
  private command() {
    const m = this.moveInput();
    const revive = this.reviving;
    const pick = this.picking;
    const act = this.acting;
    this.reviving = false;
    this.picking = undefined;
    this.acting = null;
    const move = this.autoplay ? this.autoplay.move(this.engine.state) : quantizeMove(m.x, m.y);
    // a quick tap (or click) or Space asks for the Holy Kick; the engine ignores it until charged
    const kick = this.kickKey || this.stick.taps !== this.taps;
    this.taps = this.stick.taps;
    this.kickKey = false;
    return { owner: LOCAL, tick: this.engine.nextTick, ...move, revive, pick, ...act, ...(kick ? { kick } : {}) };
  }

  /** Draws the sim state `alpha` of the way through its last tick; dt is the frame's view time, real its real time. */
  private draw(alpha: number, dt: number, real: number): void {
    const walk = this.wonWalk; // a won stage's hero walks on in the view alone
    const s = walk?.drawn ?? this.engine.state;
    const p = s.players[0];
    const hx = walk?.at.x ?? lerpX(p, alpha);
    const hy = walk?.at.y ?? lerpY(p, alpha);
    const { moving, facing } = walk ?? p;
    this.v.feedback.frame(dt, hx, hy, moving && !p.dead, facing);
    this.hero.holdStaff(this.v.staff.advance(dt));
    this.hero.update(dt, facing, moving, s, alpha);
    this.hero.view.position.set(hx, hy);
    this.hero.view.zIndex = this.scene.heroOnTop ? (this.scene.heroOverFx ? HERO_OVER_FX_Z : HERO_TOP_Z) : hy;
    // a red flash that fades, not a see-through blink: a 10 Hz strobe over the crowd is tiring
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    // a downed hero lies greyed out until revived
    this.hero.view.tint = p.dead ? DOWN_TINT : hurtTint(this.hurtFlash / HURT_FLASH);
    // untouchable (after a blow, a revive, a pick or the bell) pulses softly
    this.hero.view.alpha = p.dead ? 0.6 : guardAlpha(p.hurtCd, alpha);
    this.healthBar.update(dt, p.hp, p.maxHp, p.lowest);
    this.healthBar.view.position.set(hx, hy + 22);
    this.healthBar.view.zIndex = this.hero.view.zIndex + 0.25;
    this.v.lowHp.update(real, p.hp, p.maxHp, s.config.waves > 0 && s.outcome === 'playing' && !p.dead);

    drawBodies(this.v, s, alpha, dt, hx, hy, this.vp, this.paused);
    this.v.aura.update(dt, hx, hy, this.v.fx.pool);
    // just after a blow the effects round the hero fade, so the mobs biting him show through
    this.alarmT = Math.max(0, this.alarmT - dt);
    Object.assign(this.alarm, { x: hx, y: hy - HERO_MIDDLE, level: alarmLevel(this.alarmT) });
    // the elite's hit-stop slows the bodies but not the bursts and the numbers, so it reads as a blow, not a stall
    const fxDt = this.slow.kind === 'elite' ? real : dt;
    drawEffects(this.v, s, alpha, dt, fxDt, hx, hy, this.alarm);

    // into another yard the camera cuts with the hero, in the dark
    if (this.yard && walk) this.yard.wayOut = walk.openT;
    const step = walk?.step ?? { x: (p.x - p.px) / FP, y: (p.y - p.py) / FP };
    if (s.yard && this.yard?.draw(s.yard, walk ? 0 : alpha, dt, real, { x: hx, y: hy }, step, serpentGate(s))) {
      this.camPos.x = hx;
      this.camPos.y = hy;
    }
    const vp = this.vp; // camera: eases after the hero, on whole pixels; locked on in a paused replay, whose seek passes no view time
    ease(this.camPos, hx, hy, dt,
      (this.scene.cam === 'lock' || (this.watchEnd > 0 && this.paused) ? LOCKED_CAMERA : SMOOTH_CAMERA).camEase);
    const res = this.app.renderer.resolution;
    const sh = this.shake.step(real); // real time, not sim time
    // the kill cam eases in toward the killing blow
    const cam = this.v.downCam.frame(this.camPos, vp.playW / vp.scale, vp.playH / vp.scale);
    // after it, as it tips a downed hero over and the shadow goes under the body
    const shade = heroShadowPose(this.shadowPose, hx, hy, this.hero.view.rotation, this.heroTall);
    this.heroShadow.position.set(shade.x, shade.y);
    sizeShadow(this.heroShadow, shade.rx, shade.ry);
    // the first run starts a little closer, so its opening crowd fills the screen
    let k = vp.scale * cam.zoom * this.slow.zoom * (s.config.firstRun ? openingZoom(s.tick / TICK_RATE) : 1);
    const hud = this.hudView;
    const eliteBar = this.v.elites?.bar?.view;
    const bossUp = this.bars.children.some((c) => c.visible && c !== eliteBar);
    hud.band = this.hudBands?.[bossUp ? 2 : eliteBar?.visible ? 1 : 0] ?? null;
    if (this.yard) {
      const under = hud.band ? Math.max(hud.band.bottom, hud.band.column) : 0;
      k *= this.yard.frame(cam, { w: vp.playW / 2 / k, h: vp.playH / 2 / k, hud: under / k, ui: this.uiScale / k, foot: this.foot / k });
    }
    this.world.scale.set(k);
    this.world.position.set(snapToPixel(vp.playW / 2 - cam.x * k + sh.x, res), snapToPixel(vp.playH / 2 - cam.y * k + sh.y, res));
    this.bars.alpha = motionInstant() ?
      (this.barsCovered ? 0 : 1)
      : Math.max(0, Math.min(1, this.bars.alpha + (this.barsCovered ? -real : real) / BARS_FADE));
    // the numbers fade under the HUD by this frame's camera
    hud.x = this.world.x;
    hud.y = this.world.y;
    hud.k = this.world.scale.y;
    this.v.damage.update(fxDt, hx, hy, this.alarm, hud);

    drawStick(this.stick, this.stickBase, this.stickKnob, STICK_RADIUS, this.app.screen.width, this.app.screen.height);
    if (this.watchEnd) this.stickBase.visible = this.stickKnob.visible = this.label.view.visible = false;
    this.label.update(dt, this.app.ticker.FPS, s);
  }
}
