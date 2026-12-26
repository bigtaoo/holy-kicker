import { DROPS, EVOLVE, FP, MARSH, TICK_RATE, type SimEvent, type SimState } from '@hk/engine';
import { mapOf } from '@hk/engine/chapters';
import type { ArsenalView } from './arsenalView';
import { latchFx, mosquitoFx, snowburstFx, thawFx } from './bogFrostFx';
import type { BossStage } from './bossStage';
import { blockFx, howlFx, nearestElite } from './eliteView';
import type { DropLayer } from './dropView';
import type { FishTaps } from './fishView';
import type { FxLayer } from './fxView';
import type { HeroView } from './heroes';
import type { HitFeedback } from './hitFeedback';
import type { HordeView } from './hordeView';
import type { KickView } from './kickView';
import type { KillCamView } from './killCamView';
import { altarFx, burstFx, jarBreakFx, lateMobFx, propBreakFx, soldiersFx } from './groundFx';
import { drumFx, escapeFx, hookedFx, pairFx, peddlerFx, rageFx } from './marketPeakFx';
import type { LowHealthView } from './lowHealthView';
import type { Shake } from './shake';
import type { SpellView } from './spellView';
import type { StaffSwing } from './staffView';
import type { SutraView } from './sutraView';
import type { SummonView } from './summonView';
import type { ThreatLayer } from './threatView';
import { summonFx } from './witchView';

// The run's reaction to the sim's events (Game.frame, after each tick): animations, effects and
// numbers. Drawing the state every frame stays in Game.draw.

/** The local player's owner id; online play would get it from the match. */
export const LOCAL = 0;

/** The run's views the events move; `hurt` starts the hero's red flash. */
export interface EventViews {
  hero: HeroView;
  feedback: HitFeedback;
  staff: StaffSwing;
  fish: FishTaps;
  downCam: KillCamView;
  lowHp: LowHealthView;
  fx: FxLayer;
  horde: HordeView;
  boss: BossStage | null;
  shake: Shake;
  threats: ThreatLayer | null;
  drops: DropLayer;
  spells: SpellView;
  arsenal: ArsenalView;
  sutras: SutraView;
  /** The Temple Lions, Wooden Men and Sky Lanterns. */
  summons: SummonView;
  /** The Holy Kick's look. */
  kick: KickView;
  hurt(): void;
}

/** One tick's events on state `s`. Positions arrive in FP. */
export function reactTo(v: EventViews, events: readonly SimEvent[], s: SimState): void {
  for (const e of events) {
    switch (e.type) {
      case 'kick':
        if (e.owner === LOCAL) v.hero.attack(s.players[0].relicId);
        break;
      case 'sweep': {
        v.feedback.sweep(e);
        const p = s.players.find((q) => q.owner === e.owner);
        if (e.owner !== LOCAL || !p) break;
        v.staff.swing(e.brad, e.reach / FP, e.full, p.facing, e.half);
        v.hero.swing();
        break;
      }
      case 'ring': {
        const p = s.players.find((q) => q.owner === e.owner);
        if (e.owner === LOCAL && p) v.fish.tap(e.x / FP, e.y / FP, e.reach / FP, e.stun, p.awakened, p.facing, v.hero.hand('hand_b'));
        break;
      }
      case 'hurt':
        if (e.owner === LOCAL) {
          v.hero.hurt();
          v.hurt();
          v.downCam.struck(e.src, e.x, e.y);
          if (e.src === 'mob' || e.src === 'crowd') v.horde.threaten();
        }
        break;
      case 'heroDown':
        if (e.owner === LOCAL && s.config.waves > 0) v.downCam.down(s);
        break;
      case 'revive':
        if (e.owner === LOCAL) [v.downCam, v.lowHp].forEach((v) => v.reset());
        break;
      case 'hit':
        v.feedback.hit(e, s);
        break;
      case 'eliteDown':
        v.feedback.eliteDown(e);
        break;
      case 'cleared':
        v.hero.cheer?.('proud');
        v.feedback.rout(s);
        break;
      case 'mobDown':
        v.feedback.mobDown(e, s);
        break;
      case 'block': {
        // a door god's shield, or a fallen monk's gong (held toward the hero)
        const g = e.index < s.mobs.length ? null : nearestElite(s.elites, e.x, e.y);
        blockFx(v.fx.pool, e.x / FP, e.y / FP, g ? g.vx : s.players[0].x - e.x, g ? 80 : 45);
        break;
      }
      case 'emerge':
        v.horde.emerge(e.x / FP, e.y / FP, e.index);
        break;
      case 'howl':
        howlFx(v.fx.pool, e.x / FP, e.y / FP, e.radius / FP);
        break;
      case 'summon':
        // the witch's summoning, or a hero's wooden man or lanterns
        if ('spell' in e) v.summons.on(e);
        else summonFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'pounce':
        v.summons.on(e);
        break;
      case 'mosquitoes':
        mosquitoFx(v.fx.pool, e.x / FP, e.y / FP, MARSH.mosquito.radius / FP);
        break;
      case 'latch':
        latchFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'snowburst':
        snowburstFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'thaw':
        thawFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      // the late ground (groundFx.ts): its blows, props breaking, the map's moments, the late mobs winding up
      case 'burst':
        burstFx(v.fx.pool, e.kind, e.x / FP, e.y / FP, e.radius / FP);
        break;
      case 'jarBreak':
        jarBreakFx(v.fx.pool, mapOf(s.config.chapter), e.x / FP, e.y / FP);
        break;
      case 'propBreak':
        propBreakFx(v.fx.pool, e.kind, e.x / FP, e.y / FP);
        break;
      case 'mapEvent':
        if (e.kind === 'soldiers') soldiersFx(v.fx.pool, e.x / FP, e.y / FP);
        else altarFx(v.fx.pool, e.kind === 'altarDone', e.x / FP, e.y / FP);
        break;
      case 'maskMark':
      case 'fuseLit':
      case 'serpent':
        lateMobFx(v.fx.pool, e.type, e.x / FP, e.y / FP);
        break;
      case 'pair':
        pairFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'peddler':
        peddlerFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'escape':
        escapeFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'rage':
        rageFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'drum':
        drumFx(v.fx.pool, e.x / FP, e.y / FP);
        v.horde.beat(e.x / FP, e.y / FP, e.radius / FP);
        break;
      case 'yardOpen': // the doors swing open
        v.shake.blow();
        break;
      case 'hooked':
        hookedFx(v.fx.pool, e.x / FP, e.y / FP);
        break;
      case 'bossCast':
      case 'bossDive':
      case 'bossWindup':
      case 'bossSlam':
      case 'bossDown':
      case 'bossBack':
      case 'bossNext': // the rush's next boss enters as a boss coming back
      case 'night': // a night boss's attack struck (nightView.ts)
      case 'bossMove': // a map boss's act move (engine bossMoves.ts)
      case 'boulder': // a rock yaksha threw its boulder (its zone draws the fall)
        if (e.type === 'bossDown') {
          v.shake.blow();
          v.hero.cheer?.('proud');
        }
        if (s.boss) v.boss?.react(e, s.boss);
        break;
      case 'blast':
        v.threats?.blast(e.x / FP, e.y / FP, e.radius / FP);
        break;
      case 'pickup': {
        const p = s.players.find((q) => q.owner === e.owner);
        if (p && e.owner === LOCAL) v.drops.pickup(p.x / FP, p.y / FP, e.tier);
        if (e.owner === LOCAL && e.tier >= DROPS.tiers.length) v.hero.cheer?.('happy');
        break;
      }
      case 'cast':
      case 'palm':
      case 'clang':
        v.spells.cast(e);
        break;
      case 'bomb':
      case 'boom':
      case 'seal':
        if (e.type === 'boom') v.feedback.boom(e);
        v.arsenal.on(e);
        break;
      case 'bolt':
        v.spells.bolt(e.x0 / FP, e.y0 / FP, e.x1 / FP, e.y1 / FP, e.gold);
        break;
      case 'bloom':
      case 'roar':
        v.sutras.react(e);
        break;
      case 'pick':
        if (e.owner === LOCAL) v.hero.cheer?.('happy');
        break;
      case 'wave':
        v.hero.cheer?.('proud');
        break;
      case 'bellUp':
        if (e.owner === LOCAL) v.spells.bellUp();
        break;
      case 'kickReady':
      case 'holyKick':
      case 'kickChain':
      case 'kickBurst':
      case 'kickRing':
      case 'kickDash':
      case 'kickDashEnd':
        v.kick.on(e);
        break;
      case 'bellBreak':
        if (e.owner === LOCAL && s.players[0].spells.some((sp) => sp.id === 'bell' && sp.evolved)) {
          v.spells.guard(EVOLVE.bellGuard / TICK_RATE);
        }
        break;
    }
  }
  v.feedback.tick(s);
}
