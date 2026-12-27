import type { Texture } from 'pixi.js';
import type { MobSheet } from './mobView';
import type { StageArt } from './stageArt';
import type { YardSet } from './yardSets';
import type { MonkId, NightKind } from '@hk/engine';
import type { TaoAsset } from './tao/TaoActor';
import type { PatrolArt } from '../ui/economy/patrolScene';

// The art a run is drawn with (loaded by art.ts): what every chapter shares, and the chapters'
// own, chapters 3 to 5 from their art packs once a run of theirs has loaded them.

export interface Art {
  /** The kicker's rig. */
  hero: TaoAsset;
  /** The bought monks' rigs (art/monks, an art pack): each loaded by the first run played as him. */
  monks: Partial<Record<MonkId, TaoAsset>>;
  jiangshi: MobSheet;
  /**
   * The monk's elite jiangshi, drawn on their own: the general (the big one) and the court lady (the second
   * twin); the corgi has none and tints its horde's.
   */
  elites?: { general: MobSheet; lady: MobSheet };
  fox: MobSheet;
  cuju: Texture;
  staff: Texture;
  fish: Texture;
  /**
   * The evolved looks: the awakened relics' (the burning Meteor Ball, the Ruyi Staff, the
   * Morning Bell) and the Thunder Roar's lion head.
   */
  awakened: { meteor: Texture; ruyi: Texture; bell: Texture; lion: Texture };
  /** The summons' sprites: the Temple Lions' stone lion, the Wooden Men's post and the Sky Lanterns' lantern. */
  summons: { lion: Texture; wooden: Texture; lantern: Texture };
  /** The Rulai Palm's golden hand. */
  palm: Texture;
  /** The Mountain Palm's (evolved) stone hand. */
  mountain: Texture;
  /**
   * Grounds by chapter from chapter 1; a chapter without its own takes the last one. Chapter 2
   * on add theirs when a run of theirs loads them (loadChapterArt).
   */
  stages: StageArt[];
  /** The boss rig; null when the scene leaves the boss out. */
  boss: TaoAsset | null;
  /** The lobby's painted backdrop: null until it comes in behind the first screen (loadLobbyArt). */
  lobby: Texture | null;
  /** The patrol panel's far hills and roadside props (art/monk/ui/patrol), loaded with the lobby's. */
  patrol: PatrolArt | null;
  /** Build icons by item id (relic, spells, passives) for the HUD and the cards. */
  icons: ReadonlyMap<string, Texture>;
  /** Chapter 1's temple mobs (art pack ch1): null until a run that meets them loads them, and in the corgi's builds, which have none. */
  temple: TempleArt | null;
  /** Chapter 2's mobs and elite (tools/bake_mob.py, specs in art/monk/mobs): null until a run from chapter 2 on loads them. */
  marsh: MarshArt | null;
  /** Chapter 3's, from its art pack: null until a run from chapter 3 on loads it. */
  snow: SnowArt | null;
  /** Chapter 4's, from its art pack: null until a chapter 4 (or 5) run loads it. */
  ghost: GhostArt | null;
  /** Chapter 5's, from its own pack: null until a chapter 5 run loads it. */
  peak: PeakArt | null;
  /** The late mobs and the maps' props (art pack ch1): null until a run from chapter 6 on loads them, and in the corgi's builds. */
  late: LateArt | null;
  /** The yards' walls and gates (tools/yard_walls.py): only once a run in a yard loads them. */
  yard?: YardArt;
  /**
   * The baked bosses, each loaded only for the two chapters that fight it (its own, and the
   * next as the empowered mid-boss) and freed again when a run of a chapter far from those starts.
   */
  bosses: Partial<Record<SheetBoss, MobSheet>>;
}

/** The bosses drawn from a baked sheet (the abbot and the Inner Demon are rigs), the night bosses among them. */
export type SheetBoss = 'carp' | 'witch' | 'judge' | NightKind;

interface TempleArt {
  jar: MobSheet;
  rat: MobSheet;
  hungry: MobSheet;
  crow: MobSheet;
  beast: MobSheet;
}

/** Act 2 on: the late mobs (engine late.ts) and the props of each map's mechanic (groundView). */
export interface LateArt {
  mask: MobSheet;
  serpent: MobSheet;
  fuse: MobSheet;
  /** altar, bubble, pillar, vent, soldier and patch (a soft disc to tint). */
  props: ReadonlyMap<string, Texture>;
}

export interface YardArt {
  /** Whose map's these are, and what the light has to fit in them. */
  set: YardSet;
  /** The wall's face under its coping, seamless along x, and the coping from above, seamless along y. */
  front: Texture;
  side: Texture;
  /** The light through a gate, white to tint. */
  mist: Texture;
  /** gate, post and flame. */
  props: ReadonlyMap<string, Texture>;
  /** What stands in the yard, by its picture (stonePlan.ts), and `breakable`. */
  stones: ReadonlyMap<string, Texture>;
  /** The doors' signs, every map's (doorPlan.ts signIcon). */
  signs: ReadonlyMap<string, Texture>;
}

interface MarshArt {
  ghost: MobSheet;
  toad: MobSheet;
  toadKing: MobSheet;
  /** The clam crawling shut, and sitting open over its pearl. */
  clam: MobSheet | null;
  clamOpen: MobSheet | null;
  leech: MobSheet | null;
  mosquito: MobSheet | null;
}

interface SnowArt {
  wolf: MobSheet;
  wolfLeader: MobSheet;
  wraith: MobSheet;
  skeleton: MobSheet;
  shard: MobSheet;
  snowball: MobSheet | null;
  frostchild: MobSheet | null;
  /** The ice tomb frozen, and the jiangshi it frees. */
  icetomb: MobSheet | null;
  icetombFree: MobSheet | null;
}

interface PeakArt {
  monk: MobSheet;
  shadow: MobSheet;
  /** The Inner Demon: the hero's rig on a cold recolour of his atlas. */
  demon: TaoAsset;
  drum: MobSheet | null;
  eyepillar: MobSheet | null;
  hook: MobSheet | null;
  /** The rock yaksha, chapter 5's elite. */
  yaksha: MobSheet | null;
}

interface GhostArt {
  tongue: MobSheet;
  lantern: MobSheet;
  effigy: MobSheet;
  doorGod: MobSheet;
  /** The Wuchang pair: the white one, and the black one (its alt). */
  wuchang: MobSheet | null;
  wuchangBlack: MobSheet | null;
  umbrella: MobSheet | null;
  peddler: MobSheet | null;
}

/** The rig a run plays monk `monk` with. */
export function monkRig(art: Art, monk: MonkId): TaoAsset {
  return art.monks[monk] ?? art.hero;
}
