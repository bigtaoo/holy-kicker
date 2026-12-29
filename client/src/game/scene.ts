// Prototype scene switches, read from the web page's query string (?mobs=300&ground=grass
// &hero=top|overfx|sort&ring=1&elite=1, plus types/page/mobres for the mob-type stress test) so readability
// variants can be compared side by side. WeChat and a
// bare URL get the defaults.

import type { FormId, MonkId, RelicId, SpellKind, StatBonus, SutraId, YardMode } from '@hk/engine';
import { CHAPTERS } from '@hk/engine/chapters';
import { SPELL_KINDS } from '@hk/engine/config';
import { MONK_IDS } from '@hk/engine/content';
import { RELIC_IDS } from '@hk/engine/relics';
import { STAGE } from '@hk/engine/stage';
import type { RingMode } from './spells';
import { QUALITY_MODES, type QualityMode } from './quality';
import { GEM_PALETTE, GEM_PALETTES, type GemPalette } from './dropView';
import { CRIT_LOOKS, type CritLook } from './damage';
import { BULLET_LOOKS, type BulletLook, type ZoneLayer, type ZoneLook } from './threatView';
import { BOSS_SIZE } from './nightSize';

/** The yard prototype's modes (?yard=): the engine's two, and the same run on the open map. */
type YardPick = YardMode | 'open';
const YARD_PICKS: readonly YardPick[] = ['five', 'single', 'open'];

/** A stage of a chapter (docs/yard-design.md): four yards and a hall. */
export interface StagePick {
  chapter: number;
  stage: number;
  hard?: boolean;
  /** Picked in the lobby (meta/stagesLive.ts): played with the save and kept in it. A link's stage is neither. */
  live?: boolean;
}

/** 1-1, which plays as a first run. */
export function isFirstStage(p: StagePick): boolean {
  return p.chapter === 1 && p.stage === 1;
}

/** Whether a yard run plays as a fresh account's first: the prototype's yards and a link's 1-1, whatever the save says. */
export function playsFresh(p: StagePick | null): boolean {
  return !p || (isFirstStage(p) && !p.live);
}

/** What the scene holds while a stage of the save's own path is played: from the lobby, as a new save's first run, or resumed. */
export function liveStage(chapter: number, stage: number, hard = false): Pick<SceneOptions, 'yard' | 'stage' | 'kit'> {
  return { yard: 'five', stage: { chapter, stage, hard, live: true }, kit: null };
}

type GroundKind = 'earth' | 'earth_soft' | 'grass' | 'flat';
const GROUNDS: readonly GroundKind[] = ['earth', 'earth_soft', 'grass', 'flat'];

export interface SceneOptions {
  mobs: number;
  ground: GroundKind;
  /** Draw the hero above every mob instead of sorting him by depth. */
  heroOnTop: boolean;
  /** A warm ring on the ground under the hero. */
  ring: boolean;
  /** Draw the hero above the hit sparks and death puffs too (numbers stay on top). */
  heroOverFx: boolean;
  /** A ring under elites, and elites drawn over the horde. */
  eliteRing: boolean;
  /** Fake mob types: the horde cycles through this many hue-shifted copies of the jiangshi. */
  types: number;
  /** Atlas page size the fake types are packed into; 0 gives each type its own texture. */
  page: number;
  /** Resolution of the fake types relative to the baked sheet. */
  mobRes: number;
  /** Area spells cast round-robin around the hero (stress test), and casts per second. */
  spells: SpellKind[];
  rate: number;
  /** Buff layers stacked on the hero, each a halo and two orbs with trails. */
  stack: number;
  ringFx: RingMode;
  /** A blur filter on the effect layer, to measure what a filter costs. */
  blur: boolean;
  /** Effect fill budget in screens (1080x1920 world units); 0 follows the quality level. */
  fxBudget: number;
  /** Render quality forced by ?quality=auto|high|saver; null follows the settings panel. */
  quality: QualityMode | null;
  /** Experience gem colours, for the readability comparison. */
  gem: GemPalette;
  /** Gems scattered around the start (stress test). */
  drops: number;
  /** Enemy attacks for the readability test: bullets and blast zones, and their looks. */
  threats: boolean;
  bullet: BulletLook;
  zone: ZoneLook;
  zoneLayer: ZoneLayer;
  /** Readability of the hero among numbers, spells and elites: crit colour, numbers fading
   * over the hero, a dark backing behind him, the elite ring colour and the fox tint. */
  crit: CritLook;
  numFade: boolean;
  heroBack: boolean;
  eliteColor: EliteColor;
  foxTint: boolean;
  /** Ground decorations against the tile repeat: none, faint patches only, or patches and props. */
  deco: DecoMode;
  /** A stage's low mist (chapter 2's marsh); off to compare the bare ground. */
  mist: boolean;
  /** Smooth eases the hero's starts and stops and the camera after him; lock is the old hard follow. */
  cam: 'smooth' | 'lock';
  /** Mobs jammed in the crowd land and stand instead of hopping in place. */
  settle: boolean;
  /** Mobs blocked by a neighbour ahead wait instead of pressing on, so a jam stands still. */
  queue: boolean;
  /** The crowd behind the front ring dims with distance, and mobs vary a little in size and tone. */
  calm: boolean;
  /** Mobs closer than this push apart (world units; a mob is 80 tall). */
  sep: number;
  /** Near-white faces and talismans toned down (tools/soften_mob.py), or the plain sheet. */
  softFace: boolean;
  /** Mobs standing in a jam breathe a little instead of freezing. */
  sway: boolean;
  /** The fallen-abbot boss (cutout rig, telegraphed slam, health bar), and its height in world units. */
  boss: boolean;
  bossSize: number;
  /** Simulation seed, for reproducing a run; 0 picks a random one. */
  seed: number;
  /**
   * Play the chapter's waves (growing horde, elites, bosses, death). Off is the sandbox for
   * stress tests (a fixed horde of `mobs`, no death): ?waves=0, and the default once ?mobs= is set.
   */
  waves: boolean;
  /** Dev: a chapter run starts at the end of the wave before this one (?wave=20 for the first mid-boss). */
  wave: number;
  /** Dev: a run started with ?direct plays this chapter (?chapter=2); 0 keeps the save's. */
  chapter: number;
  /** Dev: the relic for every run, whatever the save says (?relic=staff); null keeps the save's. */
  relic: RelicId | null;
  /** Dev: the relic's form for every chapter run (?form=1 or 2, docs/mastery.md Part 2), mastered or not; null keeps the save's. */
  form: FormId | null;
  /** Dev: every sutra for every run, whatever the save has earned (?sutras). */
  sutras: boolean;
  /** Dev: the run starts with these spells, e.g. `talisman,bomb:5,knives` (?learn; dev/learn.ts). */
  learn: string;
  /** Dev: no stats from gear and training, to compare with a fresh account (?bare). */
  bare: boolean;
  /** Dev: the run plays hard mode whatever the lobby shows (?hard). */
  hard: boolean;
  /** Dev: with ?direct, the first screen is an arena run (meta/arena.ts) instead of a chapter's (?arena). */
  arena: boolean;
  /**
   * Dev, a prototype: with ?direct, the first screen is a run in the walled yards: a stage's (?yard=3-2, see `stage`), or a
   * fresh account's first run in five yards (?yard=five), in one (?yard=single) or, to compare with, on the open map
   * (?yard=open).
   */
  yard: YardPick | null;
  /** The stage ?yard=C-S plays: chapter C's stage S; 1-1 for a bare ?yard and one that names no mode. */
  stage: StagePick | null;
  /** The gear that stage plays with in place of the save's (dev/stageKit.ts; the entry sets it); null the save's own. */
  kit: { readonly bonus: StatBonus; readonly sutras: readonly SutraId[] } | null;
  /** Dev: the first screen is the title screen a new save opens on, whatever the save says (?title; ui/title/TitleScreen.ts). */
  title: boolean;
  /** Dev: offline, the lobby shows a daily and a weekly challenge made up on the device (?challenge; online the server's records win). */
  challenge: boolean;
  /** Dev: the weeks in the save count as closed, so their rewards are claimed now (?challenge=settle; offline: rank 2 of 10). */
  settleWeeks: boolean;
  /** Dev: the experiment arms this save is put in, whatever it was in (?arm=first20:short, meta/experiments.ts); '' none. */
  arm: string;
  /** Dev: the monk for every run, whatever the save says (?monk=fat); null keeps the save's. */
  monk: MonkId | null;
  /** Dev: the balance bot plays (?autoplay), for videos and soak tests. */
  autoplay: boolean;
  /** Dev: records this many seconds of the first run to a video file (?record=20); 0 off. */
  record: number;
  /** Dev: with ?autoplay the bot rushes to this wave before a recording starts (?from=25); 0 off. */
  from: number;
}

export type DecoMode = 'none' | 'patches' | 'props';
const DECO_MODES: readonly DecoMode[] = ['none', 'patches', 'props'];

export type EliteColor = 'red' | 'white' | 'violet';
const ELITE_COLORS: readonly EliteColor[] = ['red', 'white', 'violet'];

// Defaults picked from the 300-mob readability comparisons (2026-10-01), checked under a
// simulated red-blind view too: a red elite ring vanished on grass, gold crits matched the hero.
export const DEFAULT_SCENE: SceneOptions = {
  mobs: 40,
  ground: 'grass',
  heroOnTop: true,
  ring: true,
  heroOverFx: true,
  eliteRing: true,
  types: 1,
  page: 0,
  mobRes: 1,
  spells: [],
  rate: 1,
  stack: 0,
  ringFx: 'band',
  blur: false,
  fxBudget: 0,
  quality: null,
  gem: GEM_PALETTE,
  drops: 0,
  threats: false,
  bullet: 'violet',
  zone: 'fill',
  zoneLayer: 'top',
  crit: 'orange',
  numFade: true,
  heroBack: true,
  eliteColor: 'white',
  foxTint: true,
  deco: 'props',
  mist: true,
  cam: 'smooth',
  settle: true,
  queue: true,
  calm: true,
  sep: 75,
  softFace: true,
  sway: true,
  boss: true,
  bossSize: BOSS_SIZE,
  seed: 0,
  waves: true,
  wave: 1,
  chapter: 0,
  relic: null,
  form: null,
  sutras: false,
  learn: '',
  bare: false,
  hard: false,
  arena: false,
  yard: null,
  stage: null,
  kit: null,
  title: false,
  challenge: false,
  settleWeeks: false,
  arm: '',
  monk: null,
  autoplay: false,
  record: 0,
  from: 0,
};

/** No dev switch changes the rules of a run, so it may go on the leaderboard. */
export function rankedRun(s: SceneOptions): boolean {
  const d = DEFAULT_SCENE;
  return s.waves && s.wave === d.wave && s.mobs === d.mobs && s.spells.length === 0 && s.drops === d.drops && !s.threats
    && s.relic === d.relic && s.form === d.form && !s.sutras && !s.learn && !s.bare && !s.hard && s.monk === d.monk && !s.autoplay;
}

export function parseScene(query: string): SceneOptions {
  const q = new URLSearchParams(query);
  const mobs = Number(q.get('mobs'));
  const ground = q.get('ground') as GroundKind;
  const mobsSet = Number.isInteger(mobs) && mobs > 0;
  return {
    mobs: mobsSet ? Math.min(mobs, 2000) : DEFAULT_SCENE.mobs,
    ground: GROUNDS.includes(ground) ? ground : DEFAULT_SCENE.ground,
    heroOnTop: q.has('hero') ? q.get('hero') !== 'sort' : DEFAULT_SCENE.heroOnTop,
    heroOverFx: q.has('hero') ? q.get('hero') === 'overfx' : DEFAULT_SCENE.heroOverFx,
    eliteRing: q.has('elite') ? q.get('elite') === '1' : DEFAULT_SCENE.eliteRing,
    ring: q.has('ring') ? q.get('ring') === '1' : DEFAULT_SCENE.ring,
    types: Math.min(64, intAtLeast(q.get('types'), 1, DEFAULT_SCENE.types)),
    page: [1024, 2048, 4096].includes(Number(q.get('page'))) ? Number(q.get('page')) : DEFAULT_SCENE.page,
    spells: (q.get('spells') ?? '').split(',').filter((k): k is SpellKind => SPELL_KINDS.includes(k as SpellKind)),
    rate: num(q.get('rate'), 0.1, 20, DEFAULT_SCENE.rate),
    stack: Math.round(num(q.get('stack'), 0, 30, DEFAULT_SCENE.stack)),
    ringFx: q.get('ringfx') === 'quad' ? 'quad' : DEFAULT_SCENE.ringFx,
    blur: q.has('blur') ? q.get('blur') === '1' : DEFAULT_SCENE.blur,
    fxBudget: num(q.get('fxbudget'), 0, 50, DEFAULT_SCENE.fxBudget),
    quality: QUALITY_MODES.includes(q.get('quality') as QualityMode) ? (q.get('quality') as QualityMode) : DEFAULT_SCENE.quality,
    mobRes: num(q.get('mobres'), 0.25, 1, DEFAULT_SCENE.mobRes),
    gem: GEM_PALETTES.includes(q.get('gem') as GemPalette) ? (q.get('gem') as GemPalette) : DEFAULT_SCENE.gem,
    drops: Math.round(num(q.get('drops'), 0, 20000, DEFAULT_SCENE.drops)),
    threats: q.has('threats') ? q.get('threats') === '1' : DEFAULT_SCENE.threats,
    bullet: BULLET_LOOKS.includes(q.get('bullet') as BulletLook) ? (q.get('bullet') as BulletLook) : DEFAULT_SCENE.bullet,
    zone: q.get('zone') === 'edge' ? 'edge' : DEFAULT_SCENE.zone,
    zoneLayer: (['under', 'over', 'top'] as const).find((z) => z === q.get('zonez')) ?? DEFAULT_SCENE.zoneLayer,
    crit: CRIT_LOOKS.find((c) => c === q.get('crit')) ?? DEFAULT_SCENE.crit,
    numFade: q.has('numfade') ? q.get('numfade') === '1' : DEFAULT_SCENE.numFade,
    heroBack: q.has('heroback') ? q.get('heroback') === '1' : DEFAULT_SCENE.heroBack,
    eliteColor: ELITE_COLORS.find((c) => c === q.get('elitecolor')) ?? DEFAULT_SCENE.eliteColor,
    foxTint: q.has('foxtint') ? q.get('foxtint') === '1' : DEFAULT_SCENE.foxTint,
    deco: DECO_MODES.find((d) => d === q.get('deco')) ?? DEFAULT_SCENE.deco,
    mist: q.has('mist') ? q.get('mist') === '1' : DEFAULT_SCENE.mist,
    cam: q.get('cam') === 'lock' ? 'lock' : DEFAULT_SCENE.cam,
    settle: q.has('settle') ? q.get('settle') === '1' : DEFAULT_SCENE.settle,
    queue: q.has('queue') ? q.get('queue') === '1' : DEFAULT_SCENE.queue,
    calm: q.has('calm') ? q.get('calm') === '1' : DEFAULT_SCENE.calm,
    sep: num(q.get('sep'), 30, 120, DEFAULT_SCENE.sep),
    softFace: q.has('face') ? q.get('face') !== 'white' : DEFAULT_SCENE.softFace,
    sway: q.has('sway') ? q.get('sway') === '1' : DEFAULT_SCENE.sway,
    boss: q.has('boss') ? q.get('boss') === '1' : DEFAULT_SCENE.boss,
    bossSize: num(q.get('bosssize'), 130, 600, DEFAULT_SCENE.bossSize),
    seed: intAtLeast(q.get('seed'), 1, DEFAULT_SCENE.seed),
    waves: q.has('waves') ? q.get('waves') === '1' : !mobsSet && DEFAULT_SCENE.waves,
    wave: Math.min(50, intAtLeast(q.get('wave'), 1, DEFAULT_SCENE.wave)),
    chapter: Math.min(CHAPTERS, intAtLeast(q.get('chapter'), 1, DEFAULT_SCENE.chapter)),
    relic: RELIC_IDS.find((r) => r === q.get('relic')) ?? DEFAULT_SCENE.relic,
    form: q.get('form') === '1' ? 1 : q.get('form') === '2' ? 2 : DEFAULT_SCENE.form,
    sutras: q.has('sutras'),
    learn: q.get('learn') ?? '',
    bare: q.has('bare'),
    hard: q.has('hard'),
    arena: q.has('arena'),
    ...parseYard(q.get('yard')),
    kit: null,
    title: q.has('title'),
    challenge: q.has('challenge'),
    settleWeeks: q.get('challenge') === 'settle',
    arm: q.get('arm') ?? '',
    monk: MONK_IDS.find((m) => m === q.get('monk')) ?? DEFAULT_SCENE.monk,
    autoplay: q.has('autoplay'),
    record: num(q.get('record'), 1, 120, DEFAULT_SCENE.record),
    from: Math.min(50, intAtLeast(q.get('from'), 1, DEFAULT_SCENE.from)),
  };
}

/** What ?yard asks for: one of the prototype's modes, or a stage's five yards. */
function parseYard(v: string | null): Pick<SceneOptions, 'yard' | 'stage'> {
  if (v === null) return { yard: DEFAULT_SCENE.yard, stage: DEFAULT_SCENE.stage };
  const mode = YARD_PICKS.find((y) => y === v);
  if (mode) return { yard: mode, stage: null };
  const [, c, n] = /^(\d+)-(\d+)$/.exec(v) ?? [];
  const [chapter, stage] = [Number(c), Number(n)];
  const named = chapter >= 1 && chapter <= CHAPTERS && stage >= 1 && stage <= STAGE.count;
  return { yard: 'five', stage: named ? { chapter, stage } : { chapter: 1, stage: 1 } };
}

function intAtLeast(v: string | null, min: number, fallback: number): number {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= min ? n : fallback;
}

/** A number within [min, max], or the fallback. */
function num(v: string | null, min: number, max: number, fallback: number): number {
  const n = Number(v);
  return v !== null && v !== '' && n >= min && n <= max ? n : fallback;
}
