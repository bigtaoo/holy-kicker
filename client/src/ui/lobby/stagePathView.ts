import { mapOf } from '@hk/engine/chapters';
import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { iconSprite, lockIcon, type IconSheet } from '../hud/buildBar';
import { entrances } from '../motion/clock';
import { drive, shake } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { badge } from '../widgets/badges';
import { playTap } from '../widgets/button';
import { COLORS, shade } from '../widgets/colors';
import { moonGateBack, moonGateLip } from '../widgets/moonGate';
import { TEMPLE } from '../widgets/palette';
import { panel } from '../widgets/panel';
import { paperLantern } from '../widgets/paperLantern';
import { silhouette } from '../widgets/silhouette';
import { starRow } from '../widgets/stars';
import { fit, label } from '../widgets/text';
import { chapterArrows, chapterTitle, type ChapterHead } from './chapterHead';
import { breatheAt } from './lobbyMotionTiming';
import { CARD } from './playCard';
import * as P from './stagePath';

// The chapter's card when a chapter is five stages (docs/design.md "Chapter path"): four paper
// lanterns on an arch of prayer beads and the boss in the moon gate under it, each with its stars
// and its chest. Fed by plain data (stagePath.ts); a tap on a stage that can be played picks it for
// PLAY, on a locked one says what opens it.

export interface StagePathDeps extends Pick<ChapterHead, 'playable' | 'waiting' | 'select'> {
  icons: IconSheet;
  path: P.ChapterPath;
  form: P.PathForm;
  /** The picked stage, already checked (pickOf); null in a chapter still locked. */
  picked: number | null;
  /** The foot's line in place of the star rule: the season's trial on the hard track. */
  note?: string | null;
  /** The leaderboard's button, when there is one to show. */
  ranks: Container | null;
  pick(stage: number): void;
  openChest(stage: number): void;
  toast(text: string): void;
}

const NUMBER_STROKE = { stroke: { color: COLORS.outline, width: 8 } };
/** What a chest not earned yet is dimmed by: its colours go out, its lines stay sharp. */
const CHEST_DARK = 0x6a5040;
/** A star not won yet, solid: the lantern's tassel ends behind it. */
const STAR_OFF = CARD.starOff ?? shade(CARD.fill, -0.22);
/** A boss not reached yet, in the night's blues. */
const BOSS_DARK = [0x0b1024, 0x7f8cc0] as const;
/** The clock of the picked stage's little swell. */
const PICK_KEY = 'path:pick';
const PICK_IN = 0.18;
/** How the next stage breathes. */
const BREATH = { period: 2.4, amp: 0.035 };

/** The card, its top at 0, its form's height. */
export function stagePathCard(d: StagePathDeps): Container {
  const { path, form } = d;
  const card = new Container();
  const back = panel(P.PATH_W, form.h, CARD.fill);
  back.y = form.h / 2;
  card.addChild(back, cordArt(form, path), chapterTitle(path.chapter, path.hard), starTotal(form, path));
  if (d.ranks) {
    d.ranks.position.set(form.ranks.x, form.ranks.y);
    card.addChild(d.ranks);
  }
  const arrows = chapterArrows({ chapter: path.chapter, playable: d.playable, waiting: d.waiting, select: d.select });
  if (arrows.length > 0) card.addChild(...arrows);
  // the stages in reading order, so the focus ring finds them so
  path.stages.forEach((s, i) => card.addChild(stageNode(d, s, i)));
  path.stages.forEach((s, i) => {
    const chest = s.chest === 'taken' ? null : chestNode(d, s, i);
    if (chest) card.addChild(chest);
  });
  if (form.rule !== null) {
    const foot = d.note ? label(d.note, 48, CARD.quiet) : label(t('lobby.starRule', { n: BALANCE.stars.lowest }), 48, CARD.accent);
    const rule = fit(foot, P.FOOT_W, 60);
    rule.y = form.rule;
    card.addChild(rule);
  }
  return card;
}

/** Marks that the pick moved, so the card drawn next swells the new one. */
export function pickMoved(): void {
  entrances.start(PICK_KEY);
}

/** The chapter's stars won of all. */
function starTotal(form: P.PathForm, path: P.ChapterPath): Container {
  const c = new Container();
  const star = new Graphics().star(0, 0, 5, 24, 11.5, 0).fill(COLORS.gold).stroke({ color: COLORS.outline, width: 5, join: 'round' });
  const n = label(`${P.starsWon(path)} / ${P.STARS_MAX}`, 48, CARD.quiet);
  n.anchor.set(0, 0.5);
  const half = (48 + 12 + n.width) / 2;
  star.x = 24 - half;
  n.x = 60 - half;
  c.addChild(star, n);
  c.position.set(form.total.x, form.total.y);
  return c;
}

function cordArt(form: P.PathForm, path: P.ChapterPath): Graphics {
  const g = new Graphics();
  for (const cord of P.cords(form, path)) {
    const pts = cord.line.map((p) => [p.x, p.y]).flat();
    g.poly(pts, false).stroke({ color: COLORS.outline, width: 10, cap: 'round', join: 'round' });
    g.poly(pts, false).stroke({ color: cord.lit ? TEMPLE.vermilion : TEMPLE.lacquerUnlit, width: 4, cap: 'round', join: 'round' });
    for (const b of cord.beads) {
      g.circle(b.x, b.y, 8).fill(cord.lit ? TEMPLE.goldLeaf : TEMPLE.lacquerUnlit).stroke({ color: COLORS.outline, width: 4 });
      if (cord.lit) g.circle(b.x - 2.5, b.y - 2.5, 2.5).fill({ color: 0xffffff, alpha: 0.7 });
    }
  }
  return g;
}

/** One stage: its lantern or gate, and the stars under it, tapped as one. */
function stageNode(d: StagePathDeps, s: P.PathStage, i: number): Container {
  const at = P.stageSpot(d.form, i);
  const node = new Container();
  node.label = `stage_${i + 1}`;
  const picked = d.picked === i;
  const art = i === P.BOSS ? gate(d, s, picked) : lantern(s, i, picked, d.form.drop);
  // both hang from their spot, so a lantern swells and breathes from its knot
  art.position.set(at.at.x, at.at.y);
  move(art, picked, s.state === 'next');
  const stars = starRow(s.stars, P.STAR, STAR_OFF);
  stars.position.set(at.stars.x, at.stars.y);
  node.addChild(art, stars);
  const r = i === P.BOSS ? d.form.gateR + d.form.gateRing : P.RING_R;
  node.hitArea = new Rectangle(at.mid.x - r, at.mid.y - r, 2 * r, at.stars.y + P.STAR - at.mid.y + r);
  node.eventMode = 'static';
  node.cursor = 'pointer';
  node.on('pointertap', () => {
    playTap();
    if (P.canPick(s)) {
      if (!picked) d.pick(i);
      return;
    }
    const need = P.openedBy(d.path, i);
    shake(art);
    if (need) d.toast(t('lobby.stageLocked', { stage: need }));
  });
  return node;
}

/** The picked stage swells as it is picked; the next one breathes. */
function move(art: Container, picked: boolean, next: boolean): void {
  if (motionInstant() || (!picked && !next)) return;
  drive(art, () => {
    const p = picked ? entrances.progress(PICK_KEY, PICK_IN) : 1;
    const swell = 1 + 0.1 * Math.sin(Math.PI * p);
    art.scale.set(swell * (next ? breatheAt(performance.now() / 1000, BREATH.period, BREATH.amp) : 1));
    return !next && p >= 1;
  });
}

/** The saffron ring round the stage PLAY starts. */
const ring = (y: number, r: number): Graphics =>
  new Graphics().circle(0, y, r).fill({ color: COLORS.saffron, alpha: 0.22 }).stroke({ color: COLORS.outline, width: 12 })
    .circle(0, y, r).stroke({ color: COLORS.saffron, width: 7 });

/** Lantern `i`, hung from 0. */
function lantern(s: P.PathStage, i: number, picked: boolean, drop: number): Container {
  const c = new Container();
  const on = s.state !== 'locked';
  const k = picked ? P.PICKED : 1;
  if (picked) c.addChild(ring(drop, P.RING_R));
  c.addChild(paperLantern(P.LANTERN_W * k, P.LANTERN_H * k, drop, { lit: on, glow: false }));
  const n = label(String(i + 1), picked ? 64 : 54, on ? TEMPLE.cream : TEMPLE.creamMuted, NUMBER_STROKE);
  n.y = drop;
  // the knot over the cord's end
  const knot = new Graphics().circle(0, 0, 11).fill(on ? TEMPLE.goldLeaf : TEMPLE.bronze).stroke({ color: COLORS.outline, width: 5 });
  c.addChild(n, knot);
  return c;
}

/** The boss in the moon gate: its face once the hall is open, its shape in the night until then. */
function gate(d: StagePathDeps, s: P.PathStage, picked: boolean): Container {
  const c = new Container();
  const { gateR: r, gateRing } = d.form;
  const on = s.state !== 'locked';
  if (picked) c.addChild(ring(0, r + gateRing + 12));
  c.addChild(moonGateBack(r, { ring: gateRing, glow: 0 }));
  const face = new Sprite();
  face.anchor.set(0.5);
  if (!on) silhouette(face, ...BOSS_DARK, true);
  const cut = new Graphics().circle(0, 0, r - 3).fill(0xffffff);
  face.mask = cut;
  c.addChild(face, cut, moonGateLip(r, on ? {} : { lip: TEMPLE.bronze }));
  const map = mapOf(d.path.chapter) - 1;
  withFaces((all) => {
    if (face.destroyed) return;
    face.texture = all[map];
    face.scale.set((2 * r) / FACE);
  });
  if (!on) {
    const lock = lockIcon(d.icons, 60);
    lock.position.set(r * 0.78, r * 0.72);
    c.addChild(lock);
  }
  return c;
}

/** A stage's chest at its corner: waiting it is lit and can be opened, not earned yet it is unlit. */
function chestNode(d: StagePathDeps, s: P.PathStage, i: number): Container | null {
  const c = new Container();
  const { at: node, chest: at } = P.stageSpot(d.form, i);
  c.position.set(at.x, at.y);
  c.label = `stage_chest_${i + 1}`;
  const waiting = s.chest === 'waiting';
  const icon = iconSprite(d.icons, 'chest', waiting ? P.CHEST + 8 : P.CHEST);
  if (!waiting) {
    c.eventMode = 'none';
    if (!icon) return null;
    icon.tint = CHEST_DARK;
    c.addChild(icon);
    return c;
  }
  c.addChild(new Graphics().circle(0, 0, 44).fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 5 }));
  if (icon) c.addChild(icon);
  // on the outer side of a lantern's chest, off its number; on the inner side of the boss's, off the second lantern's stars
  c.addChild(badge(node.x < 0 ? -34 : 34, -32, 1));
  c.hitArea = new Rectangle(-52, -52, 104, 104);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.on('pointertap', () => {
    playTap();
    d.openChest(i);
  });
  return c;
}

/** The five bosses' faces in a row, map 1's first (tools/boss_faces.py). */
const FACES = 'art/ui/boss_faces.png';
const FACE = 224;
let faces: Texture[] | null = null;
let loading: Promise<Texture[] | null> | null = null;

const cutFaces = (sheet: Texture): Texture[] =>
  Array.from({ length: 5 }, (_, i) => new Texture({ source: sheet.source, frame: new Rectangle(i * FACE, 0, FACE, FACE) }));

/** Hands `use` the faces, now or once they have loaded; without them the gate shows the night. */
function withFaces(use: (all: Texture[]) => void): void {
  if (faces) return use(faces);
  loading ??= Assets.load<Texture>(FACES).then((sheet) => (faces = cutFaces(sheet)), () => ((loading = null), null));
  void loading.then((all) => all && use(all));
}
