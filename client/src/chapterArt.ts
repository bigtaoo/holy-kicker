import { Assets, type Renderer, type Texture } from 'pixi.js';
import type { MonkId, NightKind } from '@hk/engine';
import { mapOf } from '@hk/engine/chapters';
import { loadDeco, loadMonkArt, loadSheet, loadTao, loadYardArt } from './art';
import { warmTextures } from './gpuWarm';
import { lateArt, lateArtReady, loadLate } from './lateArt';
import type { Art } from './game/Game';
import { CHAPTER_PIECES, piecesFor, piecesKept, type ChapterPiece } from './game/chapterNeeds';
import { GHOST_DECO, MARSH_DECO, PEAK_DECO, SNOW_DECO } from './game/decoView';
import { MARSH_MIST } from './game/mistView';
import type { MobSheet } from './game/mobView';
import type { SceneOptions } from './game/scene';
import type { Platform } from './platform/types';
import { THEME } from './theme';

/** The late art (lateArt.ts), for the shell's lobby-art queue. */
export { lateArt };

// The chapters' art, piece by piece (game/chapterNeeds.ts), in art packs (art/ch<n>/, WeChat
// subpackages): chapter 1's own mobs (its ground and jiangshi are in the main package), chapter 2's misty
// marsh (which the lobby fetches behind the first screen, Shell
// start, so chapter 2 never waits on it), chapter 3's snow pass, chapter 4's ghost market and
// chapter 5's Demon Peak, each with its ground and props, mobs and elite, and the baked bosses on
// their own. A run loads what
// its chapter draws; freeChapterArt drops the mobs and bosses no chapter near the next run's
// draws, so a player back in chapter 1 after the Demon Peak does not carry all five chapters'
// hordes. The grounds and props stay: they are small, and `art.stages` is indexed by chapter.

type Scene = Pick<SceneOptions, 'ground' | 'deco' | 'yard'>;

interface Piece {
  /** The art pack it comes from, a WeChat subpackage. */
  pack?: string;
  /** Loads it into `art`; what it fetches through Assets goes into `got`, to unload with it. */
  load(platform: Platform, scene: Scene, art: Art, got: string[]): Promise<void>;
  drop(art: Art): void;
}

/** A baked mob sheet whose png goes into `got`; with `late`, a placeholder its load fills (lateArt.ts). */
function sheet(platform: Platform, path: string, got: string[], late?: (() => Promise<void>)[] | null) {
  got.push(`${path}.png`);
  return loadSheet(platform, path, undefined, late);
}

/** The corgi's builds have no temple mobs drawn (docs/reskin.md "Frozen"): the jiangshi and fox stand in. */
const TEMPLE_DRAWN = THEME !== 'corgi';

/** A mob sheet only the monk has drawn (every map's newer mobs); null in the corgi's builds. */
function monkSheet(platform: Platform, path: string, got: string[]): Promise<MobSheet> | null {
  return TEMPLE_DRAWN ? sheet(platform, path, got) : null;
}

/** A night boss's own sheet, in its map's pack; the corgi's builds have none drawn (cast.ts nightSheet). */
function nightPiece(k: NightKind, pack: string, path: string): Piece {
  return {
    pack: TEMPLE_DRAWN ? pack : undefined,
    async load(platform, _scene, art, got) {
      const s = await monkSheet(platform, path, got);
      if (s) art.bosses[k] = s;
    },
    drop: (art) => delete art.bosses[k],
  };
}

const PIECES: Record<ChapterPiece, Piece> = {
  // chapter 1's ghost jars, rats, hungry ghosts, night crows and tomb beasts; a first run still
  // fetching its late art takes them in behind it, as they first come on wave 4
  temple: {
    pack: TEMPLE_DRAWN ? 'ch1' : undefined,
    async load(platform, _scene, art, got) {
      if (!TEMPLE_DRAWN) return;
      const late: (() => Promise<void>)[] | null = lateArtReady() ? null : [];
      const [jar, rat, hungry, crow, beast] = await Promise.all(
        (['jar', 'rat', 'hungry', 'crow', 'beast'] as const).map((name) => sheet(platform, `art/ch1/mobs/${name}`, got, late)),
      );
      art.temple = { jar, rat, hungry, crow, beast };
      if (late) void loadLate(() => Promise.all(late.map((load) => load())).then(() => undefined));
    },
    drop: (art) => void (art.temple = null),
  },
  marsh: {
    pack: 'ch2',
    async load(platform, { ground, deco }, art, got) {
      const [marsh, marshDeco, ghost, toad, toadKing, clam, clamOpen, leech, mosquito] = await Promise.all([
        ground === 'flat' ? null : Assets.load<Texture>('art/ch2/ground/marsh.png'),
        deco === 'none' ? null : loadDeco(platform, 'art/ch2/ground/marsh_deco'),
        // the water ghost, toad and toad king, the clam (shut and open), leech and mosquito
        sheet(platform, 'art/ch2/mobs/waterghost', got),
        sheet(platform, 'art/ch2/mobs/toad', got),
        sheet(platform, 'art/ch2/mobs/toad_king', got),
        monkSheet(platform, 'art/ch2/mobs/clam', got),
        monkSheet(platform, 'art/ch2/mobs/clam_open', got),
        monkSheet(platform, 'art/ch2/mobs/leech', got),
        monkSheet(platform, 'art/ch2/mobs/mosquito', got),
      ]);
      art.stages[1] = { ground: marsh, deco: marshDeco, style: MARSH_DECO, mist: MARSH_MIST };
      art.marsh = { ghost, toad, toadKing, clam, clamOpen, leech, mosquito };
    },
    drop: (art) => void (art.marsh = null),
  },
  // the night bosses (engine night.ts): the Soul-Eating Bell, Old Softshell, the Snow Ogre, the Shadow Puppeteer, the Stone Fiend
  bell: nightPiece('bell', 'ch1', 'art/ch1/mobs/bell'),
  turtle: nightPiece('turtle', 'ch2', 'art/ch2/mobs/softshell'),
  ogre: nightPiece('ogre', 'ch3', 'art/ch3/mobs/ogre'),
  puppeteer: nightPiece('puppeteer', 'ch4', 'art/ch4/mobs/puppeteer'),
  golem: nightPiece('golem', 'ch5', 'art/ch5/mobs/golem'),
  // the Black Carp King
  carp: {
    pack: 'ch2',
    load: async (platform, _scene, art, got) => void (art.bosses.carp = await sheet(platform, 'art/ch2/mobs/carp', got)),
    drop: (art) => delete art.bosses.carp,
  },
  snow: {
    pack: 'ch3',
    async load(platform, { ground, deco }, art, got) {
      const [snow, snowDeco, wolf, wolfLeader, wraith, skeleton, shard, snowball, frostchild, icetomb, icetombFree] = await Promise.all([
        ground === 'flat' ? null : Assets.load<Texture>('art/ch3/ground/snow.png'),
        deco === 'none' ? null : loadDeco(platform, 'art/ch3/ground/snow_deco'),
        sheet(platform, 'art/ch3/mobs/wolf', got),
        sheet(platform, 'art/ch3/mobs/wolf_leader', got),
        sheet(platform, 'art/ch3/mobs/icewraith', got),
        sheet(platform, 'art/ch3/mobs/skeleton', got),
        sheet(platform, 'art/ch3/mobs/shard', got),
        monkSheet(platform, 'art/ch3/mobs/snowball', got),
        monkSheet(platform, 'art/ch3/mobs/frostchild', got),
        monkSheet(platform, 'art/ch3/mobs/icetomb', got),
        monkSheet(platform, 'art/ch3/mobs/icetomb_free', got),
      ]);
      art.stages[2] = { ground: snow, deco: snowDeco, style: SNOW_DECO, mist: null };
      art.snow = { wolf, wolfLeader, wraith, skeleton, shard, snowball, frostchild, icetomb, icetombFree };
    },
    drop: (art) => void (art.snow = null),
  },
  // the Bone Witch
  witch: {
    pack: 'ch3',
    load: async (platform, _scene, art, got) => void (art.bosses.witch = await sheet(platform, 'art/ch3/mobs/witch', got)),
    drop: (art) => delete art.bosses.witch,
  },
  ghost: {
    pack: 'ch4',
    async load(platform, { ground, deco }, art, got) {
      const [street, streetDeco, tongue, lantern, effigy, doorGod, wuchang, wuchangBlack, umbrella, peddler] = await Promise.all([
        ground === 'flat' ? null : Assets.load<Texture>('art/ch4/ground/street.png'),
        deco === 'none' ? null : loadDeco(platform, 'art/ch4/ground/street_deco'),
        sheet(platform, 'art/ch4/mobs/tongue', got),
        sheet(platform, 'art/ch4/mobs/lantern', got),
        sheet(platform, 'art/ch4/mobs/effigy', got),
        sheet(platform, 'art/ch4/mobs/doorgod', got),
        // the Wuchang pair (white and black), the paper umbrella and the ghost peddler
        monkSheet(platform, 'art/ch4/mobs/wuchang_white', got),
        monkSheet(platform, 'art/ch4/mobs/wuchang_black', got),
        monkSheet(platform, 'art/ch4/mobs/umbrella', got),
        monkSheet(platform, 'art/ch4/mobs/peddler', got),
      ]);
      art.stages[3] = { ground: street, deco: streetDeco, style: GHOST_DECO, mist: null };
      art.ghost = { tongue, lantern, effigy, doorGod, wuchang, wuchangBlack, umbrella, peddler };
    },
    drop: (art) => void (art.ghost = null),
  },
  // the Underworld Judge
  judge: {
    pack: 'ch4',
    load: async (platform, _scene, art, got) => void (art.bosses.judge = await sheet(platform, 'art/ch4/mobs/judge', got)),
    drop: (art) => delete art.bosses.judge,
  },
  peak: {
    pack: 'ch5',
    async load(platform, { ground, deco }, art, got) {
      const [cave, caveDeco, monk, shadow, demon, drum, eyepillar, hook, yaksha] = await Promise.all([
        ground === 'flat' ? null : Assets.load<Texture>('art/ch5/ground/cave.png'),
        deco === 'none' ? null : loadDeco(platform, 'art/ch5/ground/cave_deco'),
        sheet(platform, 'art/ch5/mobs/monk', got),
        sheet(platform, 'art/ch5/mobs/shadow', got),
        loadTao(platform, 'art/ch5/demon').then((a) => (got.push('art/ch5/demon/atlas.png'), a)),
        // the drum demon, the eye pillar and the soul hook
        monkSheet(platform, 'art/ch5/mobs/drum', got),
        monkSheet(platform, 'art/ch5/mobs/eyepillar', got),
        monkSheet(platform, 'art/ch5/mobs/hook', got),
        // the rock yaksha, its elite
        monkSheet(platform, 'art/ch5/mobs/yaksha', got),
      ]);
      art.stages[4] = { ground: cave, deco: caveDeco, style: PEAK_DECO, mist: null };
      art.peak = { monk, shadow, demon, drum, eyepillar, hook, yaksha };
    },
    drop: (art) => void (art.peak = null),
  },
  // act 2 on: the masked dancer, trail serpent and fuse ghost, and the maps' props
  late: {
    pack: TEMPLE_DRAWN ? 'ch1' : undefined,
    async load(platform, _scene, art, got) {
      if (!TEMPLE_DRAWN) return;
      got.push('art/ch1/ground/late.png');
      const [mask, serpent, fuse, props] = await Promise.all([
        sheet(platform, 'art/ch1/mobs/mask', got),
        sheet(platform, 'art/ch1/mobs/serpent', got),
        sheet(platform, 'art/ch1/mobs/fuse', got),
        loadDeco(platform, 'art/ch1/ground/late'),
      ]);
      art.late = { mask, serpent, fuse, props: props.frames };
    },
    drop: (art) => void (art.late = null),
  },
};

/** Pieces loading or loaded, with the urls each fetched through Assets. */
const loaded = new Map<ChapterPiece, { done: Promise<void>; urls: string[] }>();

/** Loads the art a run of `chapter` draws into `art`, what is not loaded yet. */
export async function loadChapterArt(platform: Platform, scene: Scene, art: Art, chapter: number): Promise<void> {
  const want = piecesFor(chapter);
  for (const key of CHAPTER_PIECES) {
    if (!want.has(key)) continue;
    let entry = loaded.get(key);
    if (!entry) {
      const piece = PIECES[key];
      const urls: string[] = [];
      const done = (piece.pack ? platform.loadPack(piece.pack) : Promise.resolve()).then(() => piece.load(platform, scene, art, urls));
      entry = { done, urls };
      loaded.set(key, entry);
      // a failed load is forgotten, so the next call tries again
      done.catch(() => loaded.delete(key));
    }
    await entry.done;
  }
}

/**
 * Frees the mobs and bosses neither chapter `chapter` nor the next draws. Called as a run of
 * `chapter` is about to load, with no run on screen; it waits out loads in flight first.
 */
async function freeChapterArt(art: Art, chapter: number): Promise<void> {
  await Promise.allSettled([...loaded.values()].map((e) => e.done));
  const keep = piecesKept(chapter);
  for (const [key, entry] of loaded) {
    if (keep.has(key)) continue;
    loaded.delete(key);
    PIECES[key].drop(art);
    await Promise.all(entry.urls.map((url) => Assets.unload(url)));
  }
}

/**
 * Everything a run of `chapter` as `monk` draws: frees what no chapter near it draws first (so a
 * phone never holds every chapter's horde), loads the chapter's art and the monk's rig, then
 * sends them to the GPU now rather than the first time a mob or the boss comes on. A run in yards the
 * scene does not ask for (a challenge's stage, its replay) says so with `yards`.
 */
export async function loadRunArt(renderer: Renderer, platform: Platform, scene: Scene, art: Art, chapter: number, monk: MonkId,
  yards = false): Promise<void> {
  await freeChapterArt(art, chapter);
  await Promise.all([loadChapterArt(platform, scene, art, chapter), loadMonkArt(platform, art, monk),
    yards || (scene.yard && scene.yard !== 'open') ? loadYardArt(platform, art, mapOf(chapter)) : null]);
  warmTextures(renderer, art);
  // art that joined the late queue (the temple mobs) uploads once it is in, not on its first draw
  if (!lateArtReady()) void lateArt().then(() => warmTextures(renderer, art));
}

/** A chapter as the results' "Up next" shows it: its map's ground tile and its signature enemy's first frame. */
export interface ChapterLook {
  chapter: number;
  /** The ground tile; null where the scene draws the flat field. */
  ground: Texture | null;
  foe: Texture | null;
}

/** Each map's signature enemy, by map: the fox, the water ghost, the ice wraith, the lantern ghost, the Demon Peak's monk. */
const FOES: ((art: Art) => MobSheet | undefined)[] = [
  (art) => art.fox,
  (art) => art.marsh?.ghost,
  (art) => art.snow?.wraith,
  (art) => art.ghost?.lantern,
  (art) => art.peak?.monk,
];

/** Loads `chapter`'s art (so the next run starts sooner too) and picks its look from it. */
export async function chapterLook(platform: Platform, scene: Scene, art: Art, chapter: number): Promise<ChapterLook> {
  await Promise.all([loadChapterArt(platform, scene, art, chapter), lateArt()]);
  const map = mapOf(chapter);
  return { chapter, ground: art.stages[map - 1]?.ground ?? null, foe: FOES[map - 1](art)?.textures[0] ?? null };
}
