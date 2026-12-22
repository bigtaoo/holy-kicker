import { BlurFilter, Color, ColorMatrixFilter, Container, FillGradient, Graphics, Rectangle, Sprite, type Renderer,
  type Texture } from 'pixi.js';
import { formatAmount, t } from '../../i18n';
import { seeTab, TABS, tabLock, tabNew, type Lock, type Tab } from '../../meta/progress';
import type { SaveData } from '../../meta/save';
import { dyeAffordable } from '../../meta/dyes';
import { monkAffordable } from '../../meta/monks';
import { iconSprite, lockIcon, lockedLook, type IconSheet } from '../hud/buildBar';
import { lobbyWaiting, tabWaiting } from '../../meta/waiting';
import { isWide, TAB_H, tabCells, TOP_H } from './lobbyLayout';
import type { UiFrame } from '../layout/uiLayout';
import { badge, dot } from '../widgets/badges';
import { COLORS, shade } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { THEME } from '../../theme';
import { button } from '../widgets/button';
import { drawEave } from '../widgets/eave';
import { moonGateBack, moonGateLip } from '../widgets/moonGate';
import { fit, label } from '../widgets/text';
import { stagePillars } from './stageFrame';
import { panel } from '../widgets/panel';

// The lobby's frame around its tabs: the painted courtyard behind everything, the top bar (the
// monk's portrait, name and level, the currencies, settings) and the bottom tab bar.
/** How far the bars reach past the frame, over the safe-area bands (more than any inset). */
const BLEED = 800;

/** The picture on each tab (ids in the icon sheet). */
const TAB_ICONS: Record<Tab, string> = { shop: 'shop', gear: 'robe', play: 'ball', train: 'tab_train', codex: 'codex' };
/** The thin pictures drawn bigger to weigh as much as the round ones: the post (tall), the scroll (wide). */
const TAB_GROW: Partial<Record<Tab, { k: number; dy: number }>> = { train: { k: 1.2, dy: -4 }, codex: { k: 1.4, dy: 0 } };

/**
 * How far the backdrop steps back: saturation and contrast change, brightness factor. The monk's
 * dusk painting is quiet already, so it only steps back a little and its lantern light stays warm;
 * the frozen corgi's daylight courtyard keeps its old, stronger step back.
 */
const STAGE_TONE = THEME === 'corgi'
  ? { saturate: -0.4, contrast: -0.18, brightness: 1.04 }
  : { saturate: -0.08, contrast: -0.04, brightness: 1.0 };
/**
 * Behind the menu tabs (Shop, Train, Codex) the courtyard goes out of focus and loses most of its
 * colour (the dusk indigo and a hint of lantern warmth stay), then lies under a veil of the night and a
 * deeper night rim (docs/art-direction.md section 5: the blur is tinted towards the night, not grey), so it
 * reads as the cold side with a hint of the place rather than a muddy photograph, and the lacquer panels sit
 * on it warm. The corgi keeps its old, greyer tones.
 */
const MENU_TONE = THEME === 'corgi'
  ? { saturate: -0.85, contrast: -0.25, brightness: 0.9, blur: 16 }
  : { saturate: -0.3, contrast: -0.2, brightness: 0.85, blur: 16 };
/** How much of the night lies over the blurred courtyard, and how deep the rim gets. */
const MENU_VEIL = 0.55;
const MENU_RIM = 0.6;

function toned(k: typeof STAGE_TONE): ColorMatrixFilter {
  const tone = new ColorMatrixFilter();
  tone.saturate(k.saturate, true);
  tone.contrast(k.contrast, true);
  tone.brightness(k.brightness, true);
  return tone;
}

/**
 * The last baked menu courtyards, portrait and landscape, and the painting each came from: they outlive the
 * painting, which a run frees.
 */
const baked: [{ from: Texture; out: Texture } | null, { from: Texture; out: Texture } | null] = [null, null];

/**
 * The courtyard for the menu tabs, baked once: a blur every frame would cost a low-end phone its
 * frame rate. Kept (at half resolution, which a blur loses nothing to) after the painting is
 * freed for a run, so the screens around the run sit on it too; `tex` null gives that last bake.
 * `wide` bakes it for a landscape frame: the painting with its mirror image on either side, so the
 * blur runs on across the width and the dark rim lands on the frame's edges, not the painting's.
 */
export function menuBackdrop(renderer: Renderer, tex: Texture, wide?: boolean): Texture;
export function menuBackdrop(renderer: Renderer, tex: Texture | null, wide?: boolean): Texture | null;
export function menuBackdrop(renderer: Renderer, tex: Texture | null, wide = false): Texture | null {
  const slot = wide ? 1 : 0;
  const last = baked[slot];
  if (!tex || tex === last?.from) return last?.out ?? null;
  const panels = wide ? [-1, 0, 1] : [0];
  const w = tex.width * panels.length;
  const scene = new Container();
  const pics = new Container();
  for (const side of panels) {
    const pic = new Sprite(tex);
    pic.anchor.set(0.5, 0);
    pic.scale.x = side ? -1 : 1;
    pic.x = w / 2 + side * tex.width;
    pics.addChild(pic);
  }
  const blur = new BlurFilter({ strength: MENU_TONE.blur, quality: 3 });
  blur.repeatEdgePixels = true;
  pics.filters = [blur, toned(MENU_TONE)];
  const rim = new FillGradient({
    type: 'radial',
    center: { x: 0.5, y: 0.45 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.45 },
    outerRadius: 0.75,
    colorStops: [{ offset: 0, color: 'rgba(20,26,51,0)' }, { offset: 0.55, color: 'rgba(20,26,51,0)' }, { offset: 1,
      color: new Color(TEMPLE.nightDeep).setAlpha(MENU_RIM).toRgbaString() }],
    textureSpace: 'local',
  });
  scene.addChild(pics, new Graphics().rect(0, 0, w, tex.height).fill({ color: COLORS.bg, alpha: MENU_VEIL })
    .rect(0, 0, w, tex.height).fill(rim));
  const out = renderer.generateTexture({ target: scene, frame: new Rectangle(0, 0, w, tex.height), resolution: 0.5 });
  scene.destroy({ children: true });
  rim.destroy();
  last?.out.destroy(true);
  baked[slot] = { from: tex, out };
  return out;
}

/** A portrait bake's landscape twin, when one was baked from the same painting. */
function wideTwin(tex: Texture): Texture | null {
  const [tall, wide] = baked;
  return tall?.out === tex && wide?.from === tall.from ? wide.out : null;
}

/**
 * The baked menu courtyard (menuBackdrop) over the whole frame and the bands past it, for the
 * screens between runs (results, resume); the flat background where there is no painting. A
 * landscape frame takes the bake's landscape twin when there is one. It takes taps, so nothing
 * under it does.
 */
export function menuCover(f: UiFrame, portrait: Texture | null): Container {
  const c = new Container();
  c.addChild(new Graphics().rect(-BLEED, -BLEED, f.w + 2 * BLEED, f.h + 2 * BLEED).fill(COLORS.bg));
  const tex = portrait && isWide(f.w, f.h) ? wideTwin(portrait) ?? portrait : portrait;
  if (tex) {
    const pic = new Sprite(tex);
    pic.anchor.set(0.5);
    pic.scale.set(Math.max(f.w / tex.width, f.h / tex.height));
    pic.position.set(f.w / 2, f.h / 2);
    c.addChild(pic);
  }
  c.eventMode = 'static';
  return c;
}

/** How wide the daylight courtyard stands in a landscape lobby, and the veil over its mirrored wings. */
const STAGE_W = 1500;
const WING_VEIL = 0.55;
/** How far into the stage the veil reaches before it is gone. */
const WING_REACH = 300;
/** The share of the veil's run, from the frame's edge, that stays at full strength. */
const WING_HOLD = 0.3;
const WING_STOPS = 8;

/**
 * The veil from the frame's left (-1) or right (1) edge into the stage; made once and kept. It eases
 * out (smoothstep) over the mirror line instead of ending in a straight ramp: the eye picks out any
 * kink in a gradient's slope as a line of its own, and the mirror line under it as a second one.
 */
const fades = new Map<number, FillGradient>();
function wingFade(dir: number): FillGradient {
  let g = fades.get(dir);
  if (!g) {
    const stops = Array.from({ length: WING_STOPS + 1 }, (_, i) => {
      const k = i / WING_STOPS;
      const ease = k * k * (3 - 2 * k);
      const at = WING_HOLD + (1 - WING_HOLD) * k;
      return { offset: dir < 0 ? at : 1 - at, color: new Color(COLORS.bg).setAlpha(WING_VEIL * (1 - ease)).toRgbaString() };
    });
    stops.push({ offset: dir < 0 ? 0 : 1, color: stops[0].color });
    stops.sort((a, b) => a.offset - b.offset);
    g = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, colorStops: stops, textureSpace: 'local' });
    fades.set(dir, g);
  }
  return g;
}

/**
 * The painted courtyard in daylight, covering the frame between the bars; `baked` for the menu
 * tabs' picture (menuBackdrop), which is toned already. The painting is portrait: a landscape
 * frame shows it as a stage in the middle, with the painting mirrored past both its edges, under a
 * veil of the background, so the courtyard runs on without a seam but the stage stays the subject.
 * `tint` multiplies the painting (the planet's colour, lobbyAmbient stageTint); `veil` lays the
 * background colour over it all, for a landscape menu tab's panels.
 */
export function scenery(f: UiFrame, tex: Texture | null, baked = false, tint = 0xffffff, veil = 0): Container {
  const c = new Container();
  if (!tex) return c;
  const room = f.h - TOP_H - TAB_H;
  const stage = isWide(f.w, f.h) && !baked;
  const w = stage ? STAGE_W : f.w;
  const scale = Math.max(w / tex.width, room / tex.height);
  const inner = new Container();
  // a stage set, not a second subject: the painting a step greyer and flatter than the figures on it
  const tone = baked ? [] : [toned(STAGE_TONE)];
  // one filter over the painting and its mirrors: a filter per sprite renders each into its own
  // pixel-rounded texture, whose soft rims show the background as a line where they meet
  const pics = new Container();
  pics.filters = tone;
  inner.addChild(pics);
  for (const side of stage ? [-1, 0, 1] : [0]) {
    const pic = new Sprite(tex);
    pic.anchor.set(0.5, 1);
    pic.scale.set(side ? -scale : scale, scale);
    // the courtyard's floor meets the tab bar; a taller picture loses sky first
    pic.position.set(f.w / 2 + side * tex.width * scale, f.h - TAB_H);
    pic.tint = tint;
    pics.addChild(pic);
  }
  if (stage) {
    const run = f.w / 2 - tex.width * scale / 2 + WING_REACH;
    for (const dir of [-1, 1]) {
      inner.addChild(new Graphics().rect(dir < 0 ? 0 : f.w - run, TOP_H, run, room).fill(wingFade(dir)));
    }
    // the monk's stage is a bay of the hall: posts on the mirror lines frame it (stageFrame.ts)
    const half = tex.width * scale / 2;
    if (THEME !== 'corgi') inner.addChild(stagePillars(f.w / 2 - half, f.w / 2 + half, TOP_H, f.h - TAB_H));
  }
  // a menu tab's panels over the stage: the place stays, a step back
  if (veil) inner.addChild(new Graphics().rect(0, TOP_H, f.w, room).fill({ color: COLORS.bg, alpha: veil }));
  const mask = new Graphics().rect(0, TOP_H, f.w, room).fill(0xffffff);
  inner.mask = mask;
  c.addChild(inner, mask);
  return c;
}

/** The bars' colour: the monk's deep lacquer (a full-width beam in the face colour is too loud, and the
 *  open tab's lit lacquer must stand off it), the corgi's panel steel. */
const BAR_FILL = THEME === 'corgi' ? COLORS.panel : TEMPLE.lacquerDeep;

/** The eave along a monk bar's inner edge: how thick its beam is and how far its tips curl. */
const BAR_EAVE = { depth: 26, curl: 34 };

/**
 * A bar's lacquer from y, h tall, with the outline and a gold trim line inside it at `edge`. The
 * monk's edge is an eave instead (docs/art-direction.md section 6): the tab bar's top edge a roof's,
 * its tips curling up into the courtyard's corners; the top bar's lower edge hanging, its tips down.
 */
function bar(w: number, y: number, h: number, edge: number, trimBelow: boolean): Graphics {
  const g = new Graphics().rect(0, y, w, h).fill(BAR_FILL);
  if (THEME === 'corgi') {
    return g.rect(0, edge - 3, w, 6).fill(COLORS.outline)
      .rect(0, trimBelow ? edge + 3 : edge - 9, w, 6).fill(COLORS.trim);
  }
  // the beam's flat face lies over the edge, the outline on the courtyard's side of it
  const { depth, curl } = BAR_EAVE;
  return drawEave(g, 0, trimBelow ? edge - 3 : edge + 3, w, depth, curl, { up: trimBelow, fill: BAR_FILL, trim: COLORS.trim });
}

export interface TopBarActions {
  monks: () => void;
  settings: () => void;
  /** Rolls a new dice name; null when a portal account names the player. */
  reroll: (() => void) | null;
}

/** The portrait's radius inside the monk's moon gate (its ring ends where the corgi's disc does). */
const AVATAR_R = 48;

export function topBar(w: number, save: SaveData, shown: string, icons: IconSheet, a: TopBarActions): Container {
  const c = new Container();
  // the bar runs on into the safe-area band above the frame
  c.addChild(bar(w, -BLEED, TOP_H + BLEED, TOP_H - 3, false));
  // the avatar is the monk played as; it opens the monk panel
  const avatar = new Container();
  avatar.position.set(90, TOP_H / 2);
  // the monk's portrait in a moon gate (docs/art-direction.md section 6); the corgi keeps its saffron disc
  const temple = THEME !== 'corgi';
  avatar.addChild(temple ?
    moonGateBack(AVATAR_R, { ring: 10, glow: 0 })
    : new Graphics().circle(0, 0, 58).fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 6 }));
  // the portrait's head and shoulders, cut to the circle
  const face = iconSprite(icons, `monk_${save.monk}`, 230);
  if (face) {
    face.y = 62;
    const mask = new Graphics().circle(0, 0, temple ? AVATAR_R - 2 : 53).fill(0xffffff);
    face.mask = mask;
    avatar.addChild(face, mask);
  }
  if (temple) avatar.addChild(moonGateLip(AVATAR_R));
  // a monk or a robe dye the wallet would buy (no dye shop on the corgi build)
  if (monkAffordable(save) || (THEME !== 'corgi' && dyeAffordable(save, Date.now()))) avatar.addChild(dot(44, -44));
  avatar.eventMode = 'static';
  avatar.cursor = 'pointer';
  avatar.on('pointertap', a.monks);
  // the name and level roll a new name, the die next to it says so; the currencies first, so the
  // name knows its room
  const who = new Container();
  const die = a.reroll ? DIE_ROOM : 0;
  const name = label(shown, 48, COLORS.text, { align: 'left' });
  const purseLeft = purse(c, w, save, icons, NAME_X + name.width + die + NAME_GAP);
  fit(name, purseLeft - NAME_GAP - NAME_X - die, 60);
  name.anchor.set(0, 0.5);
  name.position.set(NAME_X, TOP_H / 2 - 26);
  const level = label(t('lobby.level', { level: save.level }), 48, COLORS.dim);
  level.anchor.set(0, 0.5);
  level.position.set(NAME_X, TOP_H / 2 + 28);
  who.addChild(name, level);
  if (a.reroll) {
    // the painted die (the sheet's `dice`), tilted the other way on every roll
    const d = iconSprite(icons, 'dice', 72);
    if (d) {
      d.position.set(name.x + name.width + 42, name.y);
      d.rotation = save.dice % 2 ? 0.18 : -0.18;
      who.addChild(d);
    }
    const right = Math.max(name.x + name.width + DIE_ROOM, level.x + level.width) + 10;
    who.hitArea = { contains: (x: number, y: number) => x >= NAME_X - 10 && x <= right && y >= 0 && y <= TOP_H };
    who.eventMode = 'static';
    who.cursor = 'pointer';
    who.on('pointertap', a.reroll);
  }
  c.addChild(avatar, who);

  const icon = iconSprite(icons, 'settings', 88);
  const gear = button(icon ? '' : '⚙', 100, 100, a.settings, { fill: COLORS.panelLocked, size: 56, icon });
  gear.position.set(w - 80, TOP_H / 2 - 4);
  gear.label = 'settings'; // an icon alone: tests find it by name
  c.addChild(gear);
  return c;
}

/** Where the name starts, its gap to the currencies and the die's share of its row. */
const NAME_X = 160;
const NAME_GAP = 24;
const DIE_ROOM = 84;

/**
 * The currencies right-aligned, left of the settings button: a dark pill with the coin over its left
 * end. In a row; stacked in a column when the row would squeeze a name that ends at `nameEnd` (a
 * portrait frame's longer names). Returns the purse's left edge.
 */
function purse(c: Container, w: number, save: SaveData, icons: IconSheet, nameEnd: number): number {
  const amounts = [[save.jade, 'jade', COLORS.jade], [save.copper, 'copper', COLORS.copper]] as const;
  const texts = amounts.map(([amount]) => label(formatAmount(amount), 48));
  const right = w - 160;
  const rowLeft = texts.reduce((x, text) => x - text.width - 70 - 40, right) + 40 - COIN_R + 8;
  const stack = nameEnd > rowLeft;
  // a column's pills share one width, so their right ends and their coins line up
  const pillW = Math.max(...texts.map((text) => text.width)) + 70;
  let x = right;
  let edge = right;
  amounts.forEach(([, id, color], i) => {
    const text = texts[i];
    const y = stack ? TOP_H / 2 + (i === 0 ? -1 : 1) * STACK_DY : TOP_H / 2;
    const h = stack ? 56 : 60;
    text.anchor.set(1, 0.5);
    text.position.set(x - 18, y);
    const left = x - (stack ? pillW : text.width + 70);
    const pill = new Graphics().roundRect(left, y - h / 2, x - left, h, h / 2).fill(shade(COLORS.outline, 0.08)).stroke({
      color: shade(COLORS.panel, 0.2),
      width: 3,
    });
    const size = stack ? 64 : 76;
    const coin = iconSprite(icons, id, size) ?? new Graphics().circle(0, 0, 24).fill(color).stroke({ color: COLORS.outline, width: 5 });
    coin.position.set(left + 8, y);
    // named, so a claim's coins can find their counter (rewardFlightView.ts)
    coin.label = `coin_${id}`;
    text.label = `amount_${id}`;
    c.addChild(pill, coin, text);
    edge = Math.min(edge, left + 8 - size / 2);
    if (!stack) x = left - 40;
  });
  return edge;
}

/** A row coin's half-size, and a column's step from the bar's middle to each pill's. */
const COIN_R = 38;
const STACK_DY = 32;

export interface TabBarActions {
  select(tab: Tab, save: SaveData): void;
  locked(lock: Lock): void;
}

/**
 * The five tabs along the bottom, always all of them (a locked one greyed with a padlock, saying on
 * a tap when it opens): picture over name, the open one raised in lit lacquer with a gold-leaf rim and a gold name (PLAY
 * is the lobby's only saffron thing, docs/art-direction.md section 13). A tab with things to
 * collect behind it wears a red badge with their count (meta/waiting.ts), the same count the
 * results screen sends the player here with; a tab with only something new to see has a dot,
 * and while a new player's arrow points somewhere (`hint`), only that tab keeps its dot.
 */
export function tabBar(w: number, h: number, save: SaveData, current: Tab, icons: IconSheet, a: TabBarActions,
  hint: Tab | null = null): Container {
  const c = new Container();
  const { x0, tw } = tabCells(w, h, TABS.length);
  c.addChild(bar(w, h - TAB_H, TAB_H + BLEED, h - TAB_H + 3, true));
  const waiting = lobbyWaiting(save, Date.now());
  TABS.forEach((tab, i) => {
    const lock = tabLock(save, tab);
    const active = tab === current;
    const cell = new Container();
    cell.position.set(x0 + tw * i, h - TAB_H / 2 + 4);
    if (active) {
      // the raised highlight is the bar's, under every cell, so it can spring across to the next tab (lobbyMotion.ts)
      const glow = c.addChildAt(new Graphics()
        .roundRect(-tw / 2 + 8, -TAB_H / 2 + 6, tw - 16, TAB_H - 20, 26).fill(TEMPLE.lacquerDeep).stroke({ color: COLORS.outline,
          width: 6 })
        .roundRect(-tw / 2 + 12, -TAB_H / 2 + 10, tw - 24, TAB_H - 40, 22).fill(TEMPLE.lacquerLit)
        .stroke({ color: COLORS.trim, width: 4, alignment: 1 }), 1);
      glow.position.copyFrom(cell.position);
      glow.label = 'tabGlow';
    }
    const grow = TAB_GROW[tab] ?? { k: 1, dy: 0 };
    const pic = iconSprite(icons, TAB_ICONS[tab], (active ? 100 : 86) * grow.k);
    if (pic) {
      pic.y = (active ? -38 : -30) + grow.dy;
      if (active) pic.label = 'tabPic';
      if (lock) lockedLook(pic, true);
      cell.addChild(pic);
    }
    const name = fit(label(t(`tab.${tab}` as never), 48, active ? COLORS.gold : lock ? COLORS.dim : COLORS.text, {
      stroke: { color: COLORS.outline, width: 6 },
    }), tw - 24);
    // clear of the window's bottom edge: a browser's rounding or zoom must not clip the names
    name.y = active ? 38 : 44;
    cell.addChild(name);
    if (lock) {
      const l = lockIcon(icons, 52);
      l.position.set(tw / 2 - 40, -TAB_H / 2 + 44);
      cell.addChild(l);
    } else if (!active) {
      // the open tab shows what is waiting itself
      const n = tab === 'play' || tab === 'shop' || tab === 'train' ? tabWaiting(waiting, tab) : 0;
      if (n > 0) cell.addChild(badge(tw / 2 - 30, -TAB_H / 2 + 30, n));
      else if ((!hint || hint === tab) && tabNew(save, tab)) cell.addChild(dot(tw / 2 - 30, -TAB_H / 2 + 30));
    }
    cell.eventMode = 'static';
    cell.cursor = 'pointer';
    cell.on('pointertap', () => {
      if (lock) return a.locked(lock);
      a.select(tab, tabNew(save, tab) ? seeTab(save, tab) : save);
    });
    c.addChild(cell);
  });
  return c;
}

/**
 * A gold arrow over `tab`'s cell, pointing down at it; the lobby bobs it by its pivot. It starts under
 * PLAY, in another colour: in saffron and over the button's edge it read as a part of the button.
 */
export function hintArrow(w: number, h: number, tab: Tab): Container {
  const c = new Container();
  const { x0, tw } = tabCells(w, h, TABS.length);
  c.position.set(x0 + tw * TABS.indexOf(tab), h - TAB_H + 22);
  c.addChild(new Graphics()
    .poly([-20, -58, 20, -58, 20, -34, 48, -34, 0, 12, -48, -34, -20, -34]).fill(COLORS.gold).stroke({ color: COLORS.outline, width: 7 }));
  c.eventMode = 'none';
  return c;
}

/** A passing message over the tab bar: a dark pill, so it reads as a message and not as part of the tab under it. */
export function toastPill(f: UiFrame, text: string): Container {
  const words = fit(label(text, 48, COLORS.text), f.w - 140);
  const toast = new Container();
  toast.addChild(panel(words.width + 80, 96, COLORS.panel, 48), words);
  toast.position.set(f.w / 2, f.h - TAB_H - 80);
  toast.eventMode = 'none';
  return toast;
}
