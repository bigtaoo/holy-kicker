import type { Container, Renderer, Texture } from 'pixi.js';
import { actOf, isNight, mapOf, midBossOf, rushOf, WAVES, type BossKind, type EliteKind, type MobKind, type NightKind } from '@hk/engine';
import { BossBar } from './bossBar';
import { Boss } from './bossView';
import { BossStage, type BossViews } from './bossStage';
import { CarpView } from './carpView';
import { DemonView } from './demonView';
import { EliteCrowd, EliteView } from './eliteView';
import type { FxPool } from './fx';
import type { Art } from './Game';
import { MOB_HEIGHT } from './hordeView';
import { NIGHT_SCALE, PUPPET_SCALE } from './nightSize';
import { NightView } from './nightView';
import { fakeMobTypes } from './mobTypes';
import type { MobLook, MobSheet } from './mobView';
import { NIGHT_RIM, nightRim, outlineSheet } from './outline';
import { eyeRecolor, lazyRecolor } from './eyeSheet';
import { vision } from '../ui/layout/vision';
import type { EliteColor, SceneOptions } from './scene';
import { makeRing } from './stageArt';
import { JUDGE_STYLE, StaffBossView, WITCH_STYLE } from './witchView';
import { wispSheet } from './wispSheet';

// Who a run is played against, by chapter (engine CHAPTER_MOBS, CHAPTER_ELITES,
// CHAPTER_BOSSES): the looks of the horde's kinds, the elites' views and the boss views.

/** The elite is a big jiangshi (the monk's a general, his twin a court lady). */
export const ELITE_HEIGHT = 140;
/** The toad king, chapter 2's elite, squat and wide. */
const TOAD_KING_HEIGHT = 150;
/** The wolf leader, chapter 3's elite: long rather than tall. */
const WOLF_LEADER_HEIGHT = 125;
const ELITE_RING: Record<EliteColor, number> = { red: 0xe0303a, white: 0xffffff, violet: 0xb04cff };
/** The corgi's big jiangshi is a darker steel blue than the horde; the mid-boss's second twin a slate violet. */
const ELITE_TINTS = [0x9fb2d8, 0xb4a6d4];
/** Chapter 3's jiangshi are frosted a pale ice blue. */
const FROST_TINT = 0xb8d0f0;
/** The temple's jiangshi come in three robes: their own teal, a dusk blue and a grey lilac (multiply tints, cold only). */
const JIANGSHI_TINTS = [0xffffff, 0xb8c8f4, 0xd0c4e4];
/** One cold colour per ghost kind, so a mixed horde reads kind by kind: the water ghost blue-green,
 * the long-tongue ghost grey violet, the paper effigy and its scraps ice white (multiply tints). */
const WATER_TINT = 0xa8e4dc;
const TONGUE_TINT = 0xc4b8e0;
const EFFIGY_TINT = 0xe4f0ff;
/** The door god, chapter 4's elite: a big statue. */
const DOOR_GOD_HEIGHT = 155;
/** The rock yaksha, chapter 5's elite: a little taller still, its boulder held over its head. */
const YAKSHA_HEIGHT = 170;
/** The Bone Witch is drawn a little taller than the abbot, the Underworld Judge taller still. */
const WITCH_SCALE = 1.1;
const JUDGE_SCALE = 1.2;
/** The Inner Demon is the hero's rig half as tall again as him: a boss, still plainly his copy. */
const DEMON_SCALE = 0.6;
/** The late mobs' stand-ins wear a cold violet over their borrowed looks (multiply). */
const LATE_TINT = 0xc8b0f0;
/** The puppeteer's puppets: a pale lavender, half see-through. */
const PUPPET_TINT = 0xc8b8f0;
const PUPPET_ALPHA = 0.55;
/** Chapter 4's lantern ghost floats a little taller than a toad squats. */
const LANTERN_HEIGHT = 80;
/** Kinds that never wear the night rim: the glowing wisps, and the puppets drawn from a boss's sheet. */
const NO_RIM: ReadonlySet<MobKind> = new Set<MobKind>(['swarm', 'puppet']);

/** The looks of every mob kind in chapter `chapter` (0 for the sandbox). */
export function hordeLooks(renderer: Renderer, art: Art, scene: SceneOptions, chapter: number,
  shadowTex: Texture): Record<MobKind, MobLook[]> {
  // under a red–green palette the red eyes turn to its danger colour, each sheet baked when its kind first comes (eyeSheet.ts)
  const recolor = eyeRecolor(renderer, vision());
  // from act 3 the horde wears the night rim (outline.ts), baked like the eyes when a kind first comes
  const rimmed = new Map<MobSheet, MobSheet>();
  const rim = chapter > 0 && actOf(chapter) >= NIGHT_RIM.fromAct ?
    (sheet: MobSheet) =>
      rimmed.get(sheet) ?? rimmed.set(sheet, sheet.meta.outline ? sheet : outlineSheet(renderer, sheet, nightRim(sheet.meta)))
        .get(sheet)!
    : null;
  const bakeFor = (kind: MobKind) => {
    const r = NO_RIM.has(kind) ? null : rim;
    return r && recolor ? (sheet: MobSheet) => r(recolor(sheet)) : (r ?? recolor);
  };
  const look = (sheet: MobSheet, kind: MobKind, shadow: [number, number], facesLeft = true, tint?: number,
    height = MOB_HEIGHT[kind]): MobLook => {
    const l: MobLook = { sheet, height, facesLeft, shadow, shadowTex, tint };
    const bake = bakeFor(kind);
    return bake ? lazyRecolor(l, 'sheet', bake) : l;
  };
  /** A look with a second sheet (a clam open, a tomb broken), set on it so a lazy sheet stays lazy. */
  const withAlt = (l: MobLook, alt: MobSheet | undefined, kind: MobKind): MobLook => {
    l.alt = alt;
    const bake = bakeFor(kind);
    return bake ? lazyRecolor(l, 'alt', bake) : l;
  };
  const jiangshi = fakeMobTypes(renderer, art.jiangshi, scene.types, scene.page, scene.mobRes);
  // the looks go by the chapter's map (chapter 7 is the marsh again)
  const map = chapter > 0 ? mapOf(chapter) : 0;
  // chapter 2's walkers are water ghosts, chapter 3's frosted jiangshi, chapter 4's long-tongue
  // ghosts (its emergers too); its shooters are lantern ghosts. Chapter 2's kinds only spawn once
  // its art is loaded; the jiangshi stands in before that
  const waterGhost = art.marsh?.ghost ?? art.jiangshi;
  const tongue = art.ghost && map >= 4;
  const ghost = tongue ? art.ghost!.tongue : waterGhost;
  const ghostTint = tongue ? TONGUE_TINT : art.marsh ? WATER_TINT : undefined;
  const snow = art.snow;
  const marsh = art.marsh;
  const market = art.ghost;
  const effigy = market?.effigy ?? art.jiangshi;
  // chapter 5's walkers are every earlier chapter's in turn, its runners shadows
  const peak = map >= 5 ? art.peak : null;
  const temple = art.temple;
  const late = art.late;
  const walkers = peak ?
    [look(art.jiangshi, 'chaser', [27, 9]), look(ghost, 'chaser', [27, 9], true, ghostTint),
      look(waterGhost, 'chaser', [27, 9], true, art.marsh ? WATER_TINT : undefined)]
    : map === 2 || (market && map >= 4) ?
    [look(ghost, 'chaser', [27, 9], true, ghostTint)]
    : jiangshi.flatMap((sheet) => (map === 3 ? [FROST_TINT] : JIANGSHI_TINTS).map((t) => look(sheet, 'chaser', [27, 9], true, t)));
  return {
    chaser: walkers,
    // a white tint: the shadow is drawn in its own colours, not the fox's lavender
    runner: [peak ? look(peak.shadow, 'runner', [36, 9], true, 0xffffff) : look(art.fox, 'runner', [36, 9], false)],
    swarm: [look(wispSheet(renderer), 'swarm', [18, 6])],
    emerger: [look(ghost, 'emerger', [27, 9], true, ghostTint)],
    shooter: [
      market && map >= 4
        ? look(market.lantern, 'shooter', [26, 8], true, undefined, LANTERN_HEIGHT)
        : look(art.marsh?.toad ?? art.jiangshi, 'shooter', [34, 10]),
    ],
    // chapter 3's kinds only spawn once its pack is loaded; the fox stands in before that
    wolf: [look(snow?.wolf ?? art.fox, 'wolf', [38, 10])],
    caster: [look(snow?.wraith ?? art.jiangshi, 'caster', [26, 8])],
    skeleton: [look(snow?.skeleton ?? art.jiangshi, 'skeleton', [28, 9])],
    shard: [look(snow?.shard ?? art.jiangshi, 'shard', [26, 8])],
    effigy: [look(effigy, 'effigy', [28, 9], true, market ? EFFIGY_TINT : undefined)],
    scrap: [look(effigy, 'scrap', [18, 6], true, market ? EFFIGY_TINT : undefined)],
    monk: [look(art.peak?.monk ?? art.jiangshi, 'monk', [30, 9])],
    // chapter 1's temple mobs (the corgi has none drawn: its jiangshi and fox stand in)
    jar: [look(temple?.jar ?? art.jiangshi, 'jar', [28, 9])],
    rat: [temple ? look(temple.rat, 'rat', [24, 7]) : look(art.fox, 'rat', [24, 7], false)],
    hungry: [look(temple?.hungry ?? art.jiangshi, 'hungry', [28, 9])],
    crow: [look(temple?.crow ?? art.jiangshi, 'crow', [26, 8])],
    beast: [look(temple?.beast ?? art.jiangshi, 'beast', [44, 13])],
    // chapter 2's clam (shut, and open over its pearl), leech and mosquitoes; chapter 3's snowball,
    // frost child and ice tomb (frozen, and the jiangshi it frees)
    clam: [withAlt(look(marsh?.clam ?? art.jiangshi, 'clam', [36, 10]), marsh?.clamOpen ?? undefined, 'clam')],
    leech: [look(marsh?.leech ?? art.jiangshi, 'leech', [32, 9])],
    mosquito: [look(marsh?.mosquito ?? art.jiangshi, 'mosquito', [14, 5])],
    snowball: [look(snow?.snowball ?? art.jiangshi, 'snowball', [36, 10])],
    frostchild: [look(snow?.frostchild ?? art.jiangshi, 'frostchild', [26, 8])],
    icetomb: [withAlt(look(snow?.icetomb ?? art.jiangshi, 'icetomb', [34, 10]), snow?.icetombFree ?? undefined, 'icetomb')],
    // chapter 4's Wuchang pair (white, and black from the alt sheet), paper umbrella and ghost peddler;
    // chapter 5's drum demon, eye pillar and soul hook
    wuchang: [withAlt(look(market?.wuchang ?? art.jiangshi, 'wuchang', [28, 9]), market?.wuchangBlack ?? undefined, 'wuchang')],
    umbrella: [look(market?.umbrella ?? art.jiangshi, 'umbrella', [24, 7])],
    peddler: [look(market?.peddler ?? art.jiangshi, 'peddler', [30, 9])],
    drum: [look(art.peak?.drum ?? art.jiangshi, 'drum', [38, 11])],
    eyepillar: [look(art.peak?.eyepillar ?? art.jiangshi, 'eyepillar', [40, 12])],
    hook: [look(art.peak?.hook ?? art.jiangshi, 'hook', [32, 9])],
    // act 2's late mobs: the masked dancer, trail serpent and fuse ghost (the corgi has none
    // drawn: earlier kinds stand in, tinted cold)
    mask: [late ? look(late.mask, 'mask', [30, 9]) : look(market?.wuchang ?? art.jiangshi, 'mask', [28, 9], true, LATE_TINT)],
    serpent: [late ? look(late.serpent, 'serpent', [34, 10]) : look(marsh?.leech ?? art.jiangshi, 'serpent', [32, 9], true, LATE_TINT)],
    fuse: [late ? look(late.fuse, 'fuse', [30, 9]) : look(market?.lantern ?? art.jiangshi, 'fuse', [26, 8], true, LATE_TINT)],
    // the puppeteer's puppets: his own sheet, see-through lavender, casting no shadow
    puppet: [{ ...look(art.bosses.puppeteer ?? art.jiangshi, 'puppet', [0, 0], true, PUPPET_TINT, scene.bossSize * PUPPET_SCALE),
      alpha: PUPPET_ALPHA }],
  };
}

/**
 * A night boss's own sheet (chapterArt.ts), or, in the corgi's builds, which have none drawn, the
 * jiangshi standing in under the boss's cold tint (nightView.ts STAND_IN_TINT).
 */
function nightSheet(art: Art, k: NightKind): { sheet: MobSheet; own: boolean } {
  const own = art.bosses[k];
  return own ? { sheet: own, own: true } : { sheet: art.jiangshi, own: false };
}

/** The elites' views; the mid-boss twins share a bar in a chapter. */
export function makeElites(renderer: Renderer, world: Container, art: Art, scene: SceneOptions, chapter: boolean, shadowTex: Texture,
  topZ: number): EliteCrowd {
  const looks: Record<EliteKind, MobLook> = {
    charger: { sheet: art.elites?.general ?? art.jiangshi, height: ELITE_HEIGHT, facesLeft: true, shadow: [46, 14], shadowTex },
    toadKing: { sheet: art.marsh?.toadKing ?? art.jiangshi, height: TOAD_KING_HEIGHT, facesLeft: true, shadow: [70, 20], shadowTex },
    wolfLeader: { sheet: art.snow?.wolfLeader ?? art.jiangshi, height: WOLF_LEADER_HEIGHT, facesLeft: true, shadow: [64, 16], shadowTex },
    doorGod: { sheet: art.ghost?.doorGod ?? art.jiangshi, height: DOOR_GOD_HEIGHT, facesLeft: true, shadow: [60, 18], shadowTex },
    yaksha: { sheet: art.peak?.yaksha ?? art.ghost?.doorGod ?? art.jiangshi, height: YAKSHA_HEIGHT, facesLeft: true, shadow: [58, 17],
      shadowTex },
  };
  // the monk's second twin is the court lady (her rim baked in like the general's)
  const lady: MobLook | null = art.elites ? { ...looks.charger, sheet: art.elites.lady } : null;
  // the elites alone get the sticker rim (outline.ts), baked when one of a kind first comes;
  // on the plain horde it glared
  const rimmed = new Map<EliteKind, MobLook>();
  const recolor = eyeRecolor(renderer, vision());
  const eyes = (look: MobLook): MobLook => (recolor ? { ...look, sheet: recolor(look.sheet) } : look);
  // the chapter elites come with it baked in (bake_mob.py), so no plain copy sits beside it
  const rim = (kind: EliteKind) => {
    const look = looks[kind];
    if (rimmed.has(kind)) return rimmed.get(kind)!;
    const seen = eyes(look);
    return rimmed.set(kind, seen.sheet.meta.outline ? seen : { ...seen, sheet: outlineSheet(renderer, seen.sheet) }).get(kind)!;
  };
  const ring = () => makeRing(renderer, ELITE_RING[scene.eliteColor], 1.8, scene.eliteColor !== 'red');
  // only the corgi's big jiangshi, its horde's sheet, is tinted; the others are drawn in their own colours
  const tint = (k: number, kind: EliteKind) => (kind === 'charger' && !art.elites ? ELITE_TINTS[k % ELITE_TINTS.length] : 0xffffff);
  let ladySeen: MobLook | null = null;
  const lookOf = (k: number, kind: EliteKind) => (kind === 'charger' && lady && k % 2 === 1 ? (ladySeen ??= eyes(lady)) : rim(kind));
  return new EliteCrowd(
    (k, kind) => new EliteView(kind, world, lookOf(k, kind), ring(), tint(k, kind), scene.eliteRing, topZ),
    chapter ? new BossBar('boss.twins') : null,
  );
}

/**
 * The boss views a run needs: its map's boss (every boss of its rush from act 4, engine rushOf) and, from chapter 2 on, the last chapter's
 * as the mid-boss (empowered, but the Inner Demon on the temple map from chapter 6); the abbot alone in the
 * sandbox (if it has a boss). Null for none.
 */
export function makeBosses(renderer: Renderer, world: Container, art: Art, scene: SceneOptions, chapter: number, sandboxBoss: boolean,
  shadowTex: Texture, fx: FxPool): BossStage | null {
  const kinds = new Set<BossKind>();
  if (chapter > 0) {
    for (const k of rushOf(chapter)) kinds.add(k);
    // the mid-bosses: the last chapter's boss, or a night boss (engine night.ts)
    for (const w of WAVES.midBosses) if (chapter >= 2) kinds.add(midBossOf(chapter, w));
  } else if (sandboxBoss) kinds.add('abbot');
  const views: BossViews = {};
  if (kinds.has('abbot') && art.boss) views.abbot = new Boss(renderer, world, art.boss, shadowTex, scene.bossSize, fx);
  if (kinds.has('carp') && art.bosses.carp) views.carp = new CarpView(renderer, art.bosses.carp, world, shadowTex, scene.bossSize, fx);
  if (kinds.has('witch') && art.bosses.witch)
    views.witch = new StaffBossView(renderer, art.bosses.witch, world, shadowTex, scene.bossSize * WITCH_SCALE, fx, WITCH_STYLE);
  if (kinds.has('judge') && art.bosses.judge)
    views.judge = new StaffBossView(renderer, art.bosses.judge, world, shadowTex, scene.bossSize * JUDGE_SCALE, fx, JUDGE_STYLE);
  if (kinds.has('demon') && art.peak)
    views.demon = new DemonView(renderer, world, art.peak.demon, shadowTex, scene.bossSize * DEMON_SCALE, fx);
  for (const k of kinds) {
    if (!isNight(k)) continue;
    const { sheet, own } = nightSheet(art, k);
    views[k] = new NightView(k, sheet, own, world, shadowTex, scene.bossSize * NIGHT_SCALE[k], fx);
  }
  return Object.keys(views).length > 0 ? new BossStage(views) : null;
}
