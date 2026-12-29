import { BlurFilter, type Application, type Container, type Texture } from 'pixi.js';
import { beadsRings, inZen, MAP_RULES, type SimState } from '@hk/engine';
import { Balls } from './ballView';
import { StaffSwing } from './staffView';
import { FishTaps } from './fishView';
import { BeadsView } from './beadsView';
import { BowlView } from './bowlView';
import type { HeroView } from './heroes';
import { DamageLayer } from './damageView';
import { DropLayer } from './dropView';
import { ThreatLayer } from './threatView';
import { GroundView } from './groundView';
import { FxLayer, GROUND_FX_Z, GROUND_PREWARM } from './fxView';
import { Corpses } from './mobView';
import { eliteBar } from './eliteBar';
import type { EliteCrowd } from './eliteView';
import { KickView } from './kickView';
import { HordeView } from './hordeView';
import { HitFeedback } from './hitFeedback';
import { AuraStack } from './aura';
import { ZenRing } from './zenView';
import { VarietyView } from './varietyView';
import { hordeLooks, makeBosses, makeElites } from './cast';
import { SpellView } from './spellView';
import { ArsenalView } from './arsenalView';
import { SutraView } from './sutraView';
import { SummonView } from './summonView';
import type { Mist } from './mistView';
import type { SceneOptions } from './scene';
import type { Shake } from './shake';
import { KillCamView } from './killCamView';
import { LowHealthView } from './lowHealthView';
import type { RunSetup } from './runSetup';
import type { Art } from './artTypes';
import type { Alarm } from './threat';
import type { EventViews } from './simEvents';
import type { Viewport } from './viewport';

/** Above every mob, below the effects (1e7) and numbers (1e7 + 1). */
export const HERO_TOP_Z = 5e6;

/** A run's views of the world's bodies and effects (Game.ts holds them; simEvents.ts reacts on them). */
export interface RunViews extends EventViews {
  elites: EliteCrowd | null;
  mist: Mist | null;
  corpses: Corpses;
  /** Effects lying on the ground, under the gems and the figures (fxView.ts GROUND_FX_Z). */
  groundFx: FxLayer;
  damage: DamageLayer;
  ground: GroundView | null;
  balls: Balls;
  beads: BeadsView;
  bowls: BowlView;
  aura: AuraStack;
  zen: ZenRing;
  /** Wayside sites and the elites' affix marks (engine 67); none on a run without variety. */
  variety: VarietyView | null;
}

/** What the run's views are built from; `hero` already stands in `world`, under the views. */
interface ViewParts {
  app: Application;
  world: Container;
  art: Art;
  scene: SceneOptions;
  setup: RunSetup;
  s: SimState;
  shadowTex: Texture;
  hero: HeroView;
  mist: Mist | null;
  shake: Shake;
  /** A beat of the low-health heartbeat. */
  heartbeat: () => void;
  /** The hero took a blow. */
  hurt: () => void;
}

/** Builds the run's views over `world`, in the order they stack. */
export function makeRunViews(
  { app, world, art, scene, setup, s, shadowTex, hero, mist, shake, heartbeat, hurt }: ViewParts,
): RunViews {
  const chapter = setup.waves > 0;
  const balls = new Balls(world, art.cuju, art.awakened.meteor, shadowTex);
  // the crescent draws over the horde, under the elite
  const staff = new StaffSwing(world, art.staff, art.awakened.ruyi, HERO_TOP_Z - 3);
  const fish = new FishTaps(world, hero.held, art.fish, art.awakened.bell, HERO_TOP_Z - 3);
  const beads = new BeadsView(app.renderer, world);
  const bowls = new BowlView(app.renderer, world, shadowTex);
  const sutras = new SutraView(app.renderer, world, HERO_TOP_Z - 3, art.awakened.lion);
  const corpses = new Corpses(world);
  const fx = new FxLayer(app.renderer);
  const groundFx = new FxLayer(app.renderer, GROUND_FX_Z, GROUND_PREWARM);
  const damage = new DamageLayer(app.renderer, scene.crit, scene.numFade);
  world.addChild(groundFx.view, fx.view, damage.view);
  const drops = new DropLayer(app.renderer, world, scene.gem, fx.pool);
  // a chapter's shooters fire bullets
  const threats = scene.threats || chapter
    ? new ThreatLayer(app.renderer, world, scene.bullet, scene.zone, scene.zoneLayer, fx.pool)
    : null;
  // a stage's yards have one behind the map's mark alone
  const ground = s.ground || (s.yard?.stage && setup.chapter >= MAP_RULES.from) ? new GroundView(world, art.late) : null;
  const horde = new HordeView(world, hordeLooks(app.renderer, art, scene, setup.chapter, shadowTex), scene, fx.pool);
  // in a chapter the elite and boss arrive later, so their views wait hidden
  const elites = s.elites.length > 0 || chapter ? makeElites(app.renderer, world, art, scene, chapter, shadowTex, HERO_TOP_Z) : null;
  const boss = makeBosses(app.renderer, world, art, scene, chapter ? setup.chapter : 0, !!s.boss, shadowTex, fx.pool);
  const feedback = new HitFeedback({ fx, damage, shake, horde, elites, boss, corpses, balls, staff, fish, beads, bowls });
  // like the elite, the boss draws over the horde
  if (boss && scene.eliteRing) boss.setZ(HERO_TOP_Z - 1);
  if (scene.blur) fx.view.filters = [new BlurFilter({ strength: 6, quality: 2 })];
  const spells = new SpellView(app.renderer, world, fx.pool, groundFx.pool, scene.ringFx, { tex: art.palm, mountain: art.mountain,
    z: HERO_TOP_Z - 2 });
  const arsenal = new ArsenalView(app.renderer, world, fx.pool, groundFx.pool, scene.ringFx, art.icons);
  const summons = new SummonView(world, art.summons, shadowTex, fx.pool, groundFx.pool, scene.ringFx);
  const aura = new AuraStack(scene.stack);
  const zen = new ZenRing(world);
  const downCam = new KillCamView(world, { hero: hero.view, horde, elites, boss }, shake);
  const lowHp = new LowHealthView(app.renderer, heartbeat);
  const kick = new KickView(world, (k) => horde.lookOf(k), fx.pool, shake, HERO_TOP_Z + 10);
  const variety = s.variety ? new VarietyView(world, GROUND_FX_Z - 0.05, HERO_TOP_Z + 20) : null;
  return { hero, feedback, staff, fish, downCam, lowHp, fx, horde, boss, shake, threats, drops, spells, arsenal, sutras, summons, kick,
    hurt, elites, mist, corpses, groundFx, damage, ground, balls, beads, bowls, aura, zen, variety };
}

/** Draws the bodies and the hero's weapons and spells `alpha` of the way through the last tick, the hero at (hx, hy). */
export function drawBodies(v: RunViews, s: SimState, alpha: number, dt: number, hx: number, hy: number, vp: Viewport,
  paused: boolean): void {
  const p = s.players[0];
  const heroZ = v.hero.view.zIndex;
  v.horde.draw(s.mobs, alpha, dt, hx, hy, vp);
  v.elites?.draw(v.horde.routed ? [] : s.elites, alpha, dt, hx, hy, eliteBar(s));
  v.corpses.update(dt);
  v.mist?.update(dt);
  v.balls.sync(s.balls, alpha, dt);
  v.bowls.sync(s.bowls, alpha, dt, v.hero.hand());
  const hand = v.hero.hand();
  v.staff.draw(hx, hy, hx + hand.x, hy + hand.y, heroZ);
  v.fish.update(dt);
  v.beads.draw(s.beads, p.relicId === 'beads' && !p.dead ? beadsRings(p) : [], alpha, hx, hy, heroZ);
  v.spells.draw(s.fields, s.cymbals, alpha, dt, paused);
  v.arsenal.draw(s.talismans, s.knives, alpha, dt, hx, hy);
  v.summons.draw(s.lions, s.dummies, s.lanterns, s.tick, alpha, dt);
  v.sutras.draw(s.lotuses, s.darts, p, alpha, dt, hx, hy);
  v.spells.drawBell(p.bell && !p.dead, hx, hy, heroZ, dt);
  v.zen.update(dt, inZen(p) && !p.dead, hx, hy);
  v.kick.draw(s.flyers, alpha, dt, hx, hy);
  v.variety?.draw(s, alpha, dt, hx, hy, vp);
}

/** Draws the effects (on fxDt), the drops, the bullets, the ground and the boss, the effects round `alarm` faded. */
export function drawEffects(v: RunViews, s: SimState, alpha: number, dt: number, fxDt: number, hx: number, hy: number, alarm: Alarm): void {
  v.fx.update(fxDt, v.aura.parts, alarm);
  v.groundFx.update(fxDt, [], alarm);
  v.drops.draw(s.gems, alpha);
  v.threats?.draw(s.bullets, s.zones, alpha);
  v.ground?.draw(s.ground, s.mobs, alpha);
  v.boss?.draw(s.boss, alpha, dt, hx, hy, s.ground?.props);
}
