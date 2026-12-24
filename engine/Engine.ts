import { arenaSystem } from './walls';
import { toFp } from './math/fixed';
import { HERO, newVariety, SETUP, varietyOn, type RunConfig } from './config';
import type { HurtFn, SimEvent } from './events';
import { SpatialGrid } from './grid';
import { LocalInputSource, type InputSource, type PlayerCommand } from './input';
import { BRAD_FULL, cosB, sinB, TRIG_ONE } from './math/trig';
import { createState, newElite, newMob, newPlayer, type SimState } from './state';
import { affixSystem } from './systems/affixes';
import { bossSystem, newBoss } from './systems/boss';
import { buildSystem, choosing, maxHpOf, startTechnique } from './systems/build';
import { ballSystem } from './systems/combat';
import { flyerSystem } from './systems/holyKick';
import { ringSystem } from './systems/fish';
import { beadSystem } from './systems/beads';
import { bowlSystem } from './systems/bowl';
import { dropGem } from './systems/drops';
import { dropSystem } from './systems/pickup';
import { eliteSystem } from './systems/elite';
import { spawnPoint } from './systems/horde';
import { hordeSystem } from './systems/hordeStep';
import { applyInput, contactSystem, hurtPlayer, kickSystem, movePlayers } from './systems/players';
import { spellSystem } from './systems/spells';
import { stompSystem } from './systems/stomp';
import { bulletSystem, threatSystem, zoneSystem } from './systems/threats';
import { mapSystem, setupGround } from './systems/props';
import { emergeSystem, shooterSystem } from './systems/marsh';
import { casterSystem, spawnSystem } from './systems/snow';
import { beginWave, waveSystem } from './systems/waveStep';
import { varietySystem } from './systems/variety';
import { newYard } from './systems/yardStep';
import { yardRun } from './yard';
import { stageRun } from './stage';
import { monkBonus } from './systems/monks';
import { mutatorBonus } from './mutators';
import { FORM, formFlag } from './forms';
import { credit, SRC_OTHER } from './tally';

// The simulation: fixed 30 Hz steps over plain integer state, fed only by player commands.
// The system order below is part of the determinism contract (stepOrder in Engine.test.ts):
// changing it, or any rule inside a system, changes every replay, so bump ENGINE_VERSION.

export const ENGINE_VERSION = 68;

export const STEP_ORDER = [
  'input',
  'movePlayers',
  'horde',
  'emerge',
  'elite',
  'boss',
  'affixes',
  'shots',
  'kicks',
  'balls',
  'flyers',
  'rings',
  'beads',
  'bowls',
  'spells',
  'threats',
  'maps',
  'contact',
  'drops',
  'build',
  'variety',
  'waves',
  'spawns',
  'arena',
] as const;

export class Engine {
  readonly state: SimState;
  private readonly grid: SpatialGrid;
  private events: SimEvent[] = [];

  /** A new run of `config`, or with `restored` (snapshot.ts) one that goes on from that state. */
  constructor(config: RunConfig, readonly input: InputSource = new LocalInputSource(), restored?: SimState) {
    this.state = restored ?? createState(config);
    this.grid = new SpatialGrid(toFp(config.sep));
    if (!restored) setup(this.state);
  }

  /** The next tick to be stepped; commands for it are submitted ahead of advance(). */
  get nextTick(): number {
    return this.state.tick + 1;
  }

  submit(cmd: PlayerCommand): void {
    this.input.submit(cmd);
  }

  /** Steps one tick if its commands are known; null while the input source stalls. */
  advance(): SimEvent[] | null {
    const cmds = this.input.take(this.nextTick);
    return cmds ? this.step(cmds) : null;
  }

  /** One tick with these commands (a player without one holds the last). */
  step(cmds: readonly PlayerCommand[]): SimEvent[] {
    const s = this.state;
    const events: SimEvent[] = (this.events = []);
    const hurt: HurtFn = (owner, value, src, x, y) => hurtPlayer(s, events, owner, value, src, x, y);
    s.tick++;
    // network order is not the sim's business: commands apply by owner
    applyInput(s, events, [...cmds].sort((a, b) => a.owner - b.owner));
    // a finished run stands still, and so does a level-up until its card is picked; a revive
    // or a pick (in the input) sets it going again
    if (s.outcome !== 'playing' || choosing(s)) return events;
    credit(s, SRC_OTHER);
    movePlayers(s, events);
    hordeSystem(s, this.grid, events);
    emergeSystem(s, events, hurt);
    eliteSystem(s, events, hurt);
    bossSystem(s, events, hurt);
    affixSystem(s, events);
    shooterSystem(s);
    casterSystem(s);
    bulletSystem(s, hurt);
    kickSystem(s, events);
    ballSystem(s, events);
    flyerSystem(s, events);
    ringSystem(s, events);
    beadSystem(s, events);
    bowlSystem(s, events);
    spellSystem(s, events);
    stompSystem(s, events);
    if (s.config.threats) threatSystem(s);
    zoneSystem(s, events, hurt);
    mapSystem(s, events);
    contactSystem(s, events);
    dropSystem(s, events);
    buildSystem(s, events);
    varietySystem(s, events);
    waveSystem(s, events);
    spawnSystem(s);
    arenaSystem(s);
    return events;
  }

  /** The events of the last step. */
  get lastEvents(): readonly SimEvent[] {
    return this.events;
  }
}

/**
 * Players at the origin, then a chapter's first wave, or for the sandbox the horde on its
 * ring, the elite and boss ahead and optional gems.
 */
function setup(s: SimState): void {
  const c = s.config;
  setupGround(s);
  if (varietyOn(c) || (stageRun(c) && !c.firstRun)) s.variety = newVariety();
  if (yardRun(c)) s.yard = newYard(s, 1);
  for (let i = 0; i < c.players; i++) {
    const p = newPlayer(i, i * SETUP.heroGap, 0, HERO.hp, c.revives, c.relic, mutatorBonus(monkBonus(c.bonus, c.monk), c.mutator), c.monk);
    p.hp = p.maxHp = maxHpOf(p);
    startTechnique(p, c);
    if (c.form) p.form = c.form;
    if (formFlag(c.relic, c.form) === 'fling') p.fling = FORM.flingEvery;
    s.players.push(p);
  }
  if (c.waves > 0) return beginWave(s, 1);
  const p = s.players[0];
  for (let i = 0; i < c.mobs; i++) {
    const m = newMob(0, 0);
    spawnPoint(s, p.x, p.y, m);
    s.mobs.push(m);
  }
  if (c.elite) s.elites.push(newElite(SETUP.sandboxElite.x, SETUP.sandboxElite.y, s.nextId++));
  if (c.boss) s.boss = newBoss(SETUP.sandboxBoss.x, SETUP.sandboxBoss.y);
  for (let i = 0; i < c.drops; i++) {
    const a = s.drop.int(BRAD_FULL);
    const r = SETUP.gemNear + s.drop.int(SETUP.gemSpread);
    dropGem(s, Math.trunc((cosB(a) * r) / TRIG_ONE), Math.trunc((sinB(a) * r) / TRIG_ONE), 1);
  }
}
