import { Container, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import { getLocale } from '../../i18n';
import { THEME } from '../../theme';
import { DISPLAY_SIZE, fontFor } from './fonts';
import { drawFrame, type FrameName } from './frames';
import { spring, springRest, type Spring } from '../motion/ease';
import { drive, driving } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { pressSpring } from '../motion/pressSpring';

// Small UI building blocks in logical units (the 1080-wide design), in the sticker style of the
// figures: flat colours, a thick dark outline and one hard shadow. Panels sit on a dark drop
// shadow with a thin light rim inside and gold corner brackets; buttons are raised, a darker lip
// under a lighter face that sinks onto the lip while pressed.

/**
 * The shell's surfaces: a temple's dark green-grey lacquer with gold trim for the monk, a
 * spacecraft's cool steel with pale steel-blue trim for the corgi (his white suit and chapter card).
 */
const SURFACES = THEME === 'corgi'
  ? { bg: 0x1b2026, panel: 0x2b333b, panelLocked: 0x22282e, outline: 0x0a0d10, dim: 0x9ba6b0, trim: 0x9db8c9 }
  : { bg: 0x1d2420, panel: 0x2c3631, panelLocked: 0x232a26, outline: 0x0b0e0c, dim: 0x9ca7a1, trim: 0xc9a35a };

export const COLORS = {
  bg: SURFACES.bg,
  panel: SURFACES.panel,
  panelLocked: SURFACES.panelLocked,
  outline: SURFACES.outline,
  text: 0xffffff,
  dim: SURFACES.dim,
  saffron: 0xf0a020,
  copper: 0xd88a4a,
  jade: 0x4fd1a0,
  danger: 0xe0303a,
  /** The panels' corner brackets and the bars' trim. */
  trim: SURFACES.trim,
  /** The one bright highlight gold: selected, evolved, found, the key caps. */
  gold: 0xffd860,
  /** Spells' discs and rims: a deep slate, the cool note next to saffron and jade. */
  slate: 0x5b8499,
};

/** `color` moved towards black (k < 0) or white (k > 0) by |k|. */
export function shade(color: number, k: number): number {
  const to = k < 0 ? 0 : 255;
  const a = Math.abs(k);
  const ch = (shift: number) => {
    const c = (color >> shift) & 0xff;
    return Math.round(c + (to - c) * a) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}

/** How far a panel's and a button's hard shadow drops. */
const DROP = 12;
/** How far a button's face stands above its base. */
export const LIP = 14;

/** A centred bold label; from DISPLAY_SIZE up it is display text (ui/widgets/fonts.ts). */
export function label(text: string, size = 48, fill = COLORS.text, extra: TextStyleOptions = {}, display = size >= DISPLAY_SIZE): Text {
  const t = new Text({
    text,
    style: { fontFamily: fontFor(getLocale(), display), fontSize: size, fill, fontWeight: 'bold', align: 'center', ...extra },
  });
  t.anchor.set(0.5);
  return t;
}

/** The lacquer frame (frames.ts) a panel of `fill` takes by default, with a tint; others keep the
 *  drawn look unless the caller names a frame (panel's `frame`). */
const PANEL_FRAMES = new Map<number, [FrameName, number]>([
  [COLORS.panel, ['panel', 0xffffff]],
  [COLORS.panelLocked, ['panel', 0xb4b4b4]],
]);

/** A button fill's lacquer frame; others keep the drawn look. */
const BUTTON_FRAMES = new Map<number, [FrameName, number]>([
  [COLORS.saffron, ['btn_saffron', 0xffffff]],
  [COLORS.jade, ['btn_jade', 0xffffff]],
  [COLORS.copper, ['btn_copper', 0xffffff]],
  [COLORS.panel, ['btn_grey', 0xa0a0a0]],
  [COLORS.panelLocked, ['btn_grey', 0x8c8c8c]],
]);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The panels drawn in a lacquer frame, whose art brings its own inner rim. */
const framedPanels = new WeakSet<Graphics>();

/** Whether `panel()` drew `g` in a lacquer frame (so a caller adds no rim of its own). */
export function isFramed(g: Graphics): boolean {
  return framedPanels.has(g);
}

/**
 * An invisible fill over the box: a frame is drawn only with textures, which Pixi's hit test
 * skips, so this is what a tap on a framed panel or button lands on. Drawn after the frame: Pixi's
 * texture() takes its alpha from the last fill, so a frame drawn after this one would be clear too.
 */
function hitPath(g: Graphics, x: number, y: number, w: number, h: number, radius: number): void {
  g.roundRect(x, y, w, h, radius).fill({ color: 0x000000, alpha: 0 });
}

/**
 * A panel in its lacquer frame, or null (the corgi, no frame for its fill or a `frame` of null, an
 * inner row drawn with a small radius, the atlas not in). The frame's art reaches a little past its
 * outline, so the box is grown to put the outline where the drawn panel's is.
 */
function framedPanel(w: number, h: number, fill: number, radius: number, frame: FrameName | null | undefined): Graphics | null {
  if (THEME === 'corgi' || radius < 24 || frame === null) return null;
  const f: [FrameName, number] | undefined = frame ? [frame, 0xffffff] : PANEL_FRAMES.get(fill);
  if (!f) return null;
  const c = clamp(Math.min(w, h) / 240, 0.4, 1.4);
  const g = new Graphics();
  const side = 6 * c;
  if (!drawFrame(g, f[0], -w / 2 - side, -h / 2 - 9 * c, w + 2 * side, h + 16 * c, { corner: c, tint: f[1] })) return null;
  hitPath(g, -w / 2, -h / 2, w, h, radius);
  framedPanels.add(g);
  return g;
}

/**
 * A w x h panel of `fill` centred on its origin. COLORS.panel and panelLocked take the lacquer
 * frame once the atlas is in; `frame` names another (a card's kind) or, null, keeps the drawn look.
 */
export function panel(w: number, h: number, fill = COLORS.panel, radius = 28, frame?: FrameName | null): Graphics {
  const framed = framedPanel(w, h, fill, radius, frame);
  if (framed) return framed;
  const g = new Graphics()
    .roundRect(-w / 2, -h / 2 + DROP, w, h, radius).fill({ color: 0x000000, alpha: 0.4 })
    .roundRect(-w / 2, -h / 2, w, h, radius).fill(fill).stroke({ color: COLORS.outline, width: 8 });
  // a thin lighter rim inside the outline, and gold brackets in the corners of the big ones
  const inset = 14;
  g.roundRect(-w / 2 + inset, -h / 2 + inset, w - 2 * inset, h - 2 * inset, Math.max(4, radius - inset / 2))
    .stroke({ color: shade(fill, 0.14), width: 3 });
  if (w >= 300 && h >= 200) corners(g, w, h, inset + 10);
  return g;
}

/** Gold L-shaped brackets in the four corners of a w x h box, `inset` in. */
function corners(g: Graphics, w: number, h: number, inset: number): void {
  const n = 34;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = sx * (w / 2 - inset);
      const y = sy * (h / 2 - inset);
      g.moveTo(x, y - sy * n).lineTo(x, y).lineTo(x - sx * n, y);
    }
  }
  g.stroke({ color: COLORS.trim, width: 6, cap: 'round', join: 'round' });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.circle(sx * (w / 2 - inset - 14), sy * (h / 2 - inset - 14), 4);
  g.fill(COLORS.trim);
}

/** A raised button face: the lip, the face over it, a highlight; the outline round both. */
function buttonFace(w: number, h: number, fill: number): { base: Graphics; face: Graphics } {
  const r = Math.min(28, h / 3);
  const f = THEME === 'corgi' ? undefined : BUTTON_FRAMES.get(fill);
  if (f) {
    // the whole button rides on the face (its lip is in the art), over a soft shadow that stays
    const face = new Graphics();
    if (drawFrame(face, f[0], -w / 2, -h / 2, w, h, { corner: clamp(h / 100, 0.5, 1.3), tint: f[1] })) {
      hitPath(face, -w / 2, -h / 2, w, h, r);
      return { base: new Graphics().roundRect(-w / 2 + 6, -h / 2 + DROP, w - 12, h, r).fill({ color: 0x000000, alpha: 0.3 }), face };
    }
  }
  const base = new Graphics()
    .roundRect(-w / 2, -h / 2 + DROP, w, h, r).fill({ color: 0x000000, alpha: 0.35 })
    .roundRect(-w / 2, -h / 2, w, h, r).fill(shade(fill, -0.35)).stroke({ color: COLORS.outline, width: 8 });
  const face = new Graphics().roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8 - LIP, Math.max(4, r - 4)).fill(fill);
  if (h >= 80) face.roundRect(-w / 2 + 22, -h / 2 + 14, w - 44, Math.min(14, h * 0.1), 7).fill(shade(fill, 0.3));
  return { base, face };
}

export interface ButtonOptions {
  fill?: number;
  size?: number;
  textFill?: number;
  /** Marks a button that plays a rewarded ad with a video badge (a portal requirement). */
  video?: boolean;
  /** A picture left of the label (an icon sprite), or alone when the label is empty. */
  icon?: Container | null;
  /** The label in the body font, for a label that is a picture made of letters (the pause sign). */
  plain?: boolean;
}

let tapSound = () => {};

/** What every button does on a tap besides its own action (the shell plays a click). */
export function onButtonTap(fn: () => void): void {
  tapSound = fn;
}

/** The button click, for tappable things that are not buttons. */
export function playTap(): void {
  tapSound();
}

let videoBadges = true;

/** With the ad-free card (iOS) or in Basic Launch (CrazyGames) a rewarded offer pays at once
 *  with no ad, so it loses the badge. */
export function showVideoBadges(on: boolean): void {
  videoBadges = on;
}

/**
 * A tappable raised button with a centred label. It sinks onto its lip while pressed and fires
 * on release over it, so a drag that starts on a button and leaves it does nothing; released, it
 * springs back, and a mouse over it lifts it (motion/pressSpring.ts).
 */
export function button(text: string, w: number, h: number, onTap: () => void, o: ButtonOptions = {}): Container {
  const c = new Container();
  const t = label(text, o.size ?? 56, o.textFill ?? COLORS.text, {}, !o.plain);
  // long translations shrink, then wrap, to fit instead of overflowing (design: leave ~30 % room)
  const video = o.video && videoBadges;
  const badge = video ? videoBadge(h * 0.42, o.textFill ?? COLORS.text) : o.icon ?? null;
  const gap = badge && text ? badge.width + 20 : 0;
  fit(t, w - 48 - gap, h - LIP - 12);
  const { base, face } = buttonFace(w, h, o.fill ?? COLORS.saffron);
  // the face, the badge and the label ride together LIP above the button's middle
  const top = new Container();
  top.addChild(face, t);
  face.y = LIP / 2;
  if (badge && video) {
    t.x = gap / 2;
    badge.x = t.x - t.width / 2 - gap + badge.width / 2;
    top.addChild(badge);
  } else if (badge) {
    // an icon keeps to the left end, so a label changed later stays clear of it
    badge.x = text ? -w / 2 + 24 + badge.width / 2 : 0;
    t.x = gap / 2;
    top.addChild(badge);
  }
  c.addChild(base, top);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  let down = false;
  const motion = pressSpring(c, { parts: [base, top], top, restY: -LIP / 2, sink: LIP * 0.6 });
  c.on('pointerdown', () => {
    down = true;
    motion.press(true);
  });
  const reset = () => {
    down = false;
    motion.press(false);
  };
  c.on('pointerupoutside', reset);
  c.on('pointerleave', reset);
  c.on('pointerover', (e) => motion.hover(true, e));
  c.on('pointerout', () => motion.hover(false));
  c.on('pointerup', () => {
    const fire = down;
    reset();
    if (fire) {
      tapSound();
      onTap();
    }
  });
  return c;
}

/** A keycap with `text` (Enter, Esc) on the upper right corner of a `w` by `h` button, for desktops. */
export function keyCap(b: Container, w: number, h: number, text: string): void {
  const l = label(text, 48, COLORS.outline);
  const cw = Math.max(76, l.width + 28);
  const cap = new Container();
  cap.addChild(new Graphics().roundRect(-cw / 2, -32, cw, 64, 16).fill(COLORS.gold).stroke({ color: COLORS.outline, width: 5 }), l);
  cap.position.set(w / 2 - cw / 2 + 10, -h / 2 - 6);
  b.addChild(cap);
}

/** A video camera's play sign: a rounded frame with a triangle, `h` tall, centred. */
export function videoBadge(h: number, color: number): Graphics {
  const w = h * 1.4;
  const g = new Graphics().roundRect(-w / 2, -h / 2, w, h, h * 0.22).stroke({ width: h * 0.13, color });
  const r = h * 0.26;
  return g.poly([-r * 0.7, -r, r, 0, -r * 0.7, r]).fill(color);
}

/** A button's label, for callers that change it later. */
export function buttonLabel(b: Container): Text {
  const top = b.children[1] as Container;
  return top.children.find((c): c is Text => c instanceof Text)!;
}

/** How far fit() shrinks a text before it wraps it instead: past this it gets hard to read. */
const MIN_SCALE = 0.75;

/**
 * Fits a text into `maxW`, keeping it centred: it shrinks to MIN_SCALE, then wraps onto two
 * lines (when they fit `maxH`), and only a text that still overflows shrinks further.
 */
export function fit(t: Text, maxW: number, maxH = Infinity): Text {
  t.scale.set(1);
  // a text its caller wraps itself only shrinks
  const own = t.style.wordWrap && !wrapped.has(t);
  if (!own) t.style.wordWrap = false;
  const width = t.width;
  if (width <= maxW) return t;
  if (own || width * MIN_SCALE <= maxW) return shrink(t, maxW / width);
  const tall = t.height;
  const cjk = /^(zh|ja|ko|th)/.test(getLocale());
  for (const s of [1, MIN_SCALE]) {
    t.style.wordWrap = true;
    t.style.breakWords = cjk;
    t.style.wordWrapWidth = maxW / s;
    if (t.width <= maxW / s + 1 && t.height < tall * 2.5 && t.height * s <= maxH) {
      wrapped.add(t);
      return shrink(t, s);
    }
  }
  t.style.wordWrap = false;
  return shrink(t, maxW / width);
}

/** The texts fit() wrapped, which it may unwrap again. */
const wrapped = new WeakSet<Text>();

function shrink(t: Text, s: number): Text {
  t.scale.set(s);
  return t;
}

/** A dark full-screen layer that swallows taps, for modal panels. */
export function backdrop(w: number, h: number, alpha = 0.6, color = 0x000000): Graphics {
  // reaches past the frame's top and bottom, over the safe-area bands the UI keeps clear of
  const g = new Graphics().rect(0, -h, w, 3 * h).fill({ color, alpha });
  g.eventMode = 'static';
  return g;
}

/** A red dot that marks something to collect, at (x, y). */
export function dot(x: number, y: number): Graphics {
  // a white ring inside the outline, so the red still reads on a red picture (the pouch, the chests)
  const d = new Graphics().circle(x, y, 22).fill(COLORS.outline).circle(x, y, 18.5).fill(0xffffff).circle(x, y, 13.5).fill(COLORS.danger);
  d.label = 'dot';
  return d;
}

/**
 * A red badge on something waiting to be collected, at (x, y): a dot for one, the count in it for
 * more, so the badges on screen add up to the results screen's "Collect N in the lobby"
 * (meta/waiting.ts). Hidden for none. Unlike dot(), oneDot() never hides it.
 */
export function badge(x: number, y: number, n: number): Container {
  const c = new Container();
  c.label = 'badge';
  c.position.set(x, y);
  c.visible = n > 0;
  if (n <= 1) {
    c.addChild(dot(0, 0));
    return c;
  }
  const r = 34;
  c.addChild(new Graphics().circle(0, 0, r).fill(COLORS.outline).circle(0, 0, r - 4).fill(0xffffff).circle(0, 0, r - 9).fill(COLORS.danger));
  const num = fit(label(n > 99 ? '99+' : String(n), 48, COLORS.text), 2 * r - 14);
  num.y = 1;
  c.addChild(num);
  return c;
}

/** Keeps the first shown red dot (dot()) under `groups`, searched in order, and hides the others: one ask at a time. */
export function oneDot(groups: readonly Container[]): void {
  let kept = false;
  const walk = (c: Container) => {
    if (!c.visible) return;
    // a badge counts something to collect: it always shows
    if (c.label === 'badge') return;
    if (c.label === 'dot') {
      if (kept) c.visible = false;
      kept = true;
    }
    for (const child of c.children) walk(child);
  };
  groups.forEach(walk);
}

export interface Meter {
  view: Container;
  /** Moves the fill to `share`: it springs there, a drop leaving a pale trail that catches up
   *  after a beat. `wrap` (the levels gained) runs it to full and flashes once per level, then on
   *  from empty. */
  set(share: number, o?: { wrap?: number; snap?: boolean }): void;
  /** A brief white flash over the bar. */
  flash(): void;
}

const TRAIL_HOLD = 0.4;

/** A horizontal bar `h` tall centred on (0, 0), filled to `share`; moving it rescales the fill,
 *  so updating it every frame redraws nothing. */
export function meter(w: number, share: number, color: number, h = 28): Meter {
  const view = new Container();
  const back = new Graphics().roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 14).fill(COLORS.outline);
  const bar = (fill: number, alpha = 1) => {
    const g = new Graphics().roundRect(0, 0, w, h, 10).fill({ color: fill, alpha });
    g.position.set(-w / 2, -h / 2);
    return g;
  };
  const trail = bar(0xffffff, 0.55);
  const fill = bar(color);
  const glow = new Graphics().roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 14).fill(0xffffff);
  glow.alpha = 0;
  view.addChild(back, trail, fill, glow);
  const clamp = (x: number) => Math.max(0.001, Math.min(1, x));
  const s: Spring = { x: clamp(share), v: 0 };
  let target = s.x;
  let tail = s.x;
  let hold = 0;
  let wrapTo: number | null = null;
  /** The fills to full still to run before wrapTo: one per level gained. */
  let wraps = 0;
  let glowing = 0;
  const draw = () => {
    fill.scale.x = clamp(s.x);
    trail.scale.x = clamp(Math.max(tail, s.x));
    trail.visible = tail > s.x + 0.002;
    glow.alpha = 0.6 * Math.max(0, glowing);
  };
  const step = (dt: number) => {
    spring(s, target, dt, 5, 0.85);
    if (wrapTo !== null && s.x >= 0.985) {
      // full: flash, then on from empty with no trail (to full again for each further level)
      s.x = tail = 0.001;
      s.v = 0;
      glowing = 1;
      if (--wraps <= 0) {
        target = wrapTo;
        wrapTo = null;
        wraps = 0;
      }
    }
    hold -= dt;
    if (hold <= 0) tail += (s.x - tail) * (1 - Math.exp(-dt * 9));
    if (tail < s.x) tail = s.x;
    glowing -= dt * 3.5;
    const rest = wrapTo === null && springRest(s, target) && tail - s.x < 0.002 && glowing <= 0;
    if (rest) tail = s.x;
    draw();
    return rest;
  };
  const run = () => {
    // asking the node (not a flag) survives a stopTweens
    if (!view.destroyed && !driving(view, step)) drive(view, step);
  };
  const set = (share: number, o: { wrap?: number; snap?: boolean } = {}) => {
    const to = clamp(share);
    const gained = Math.max(0, Math.floor(o.wrap ?? 0));
    if (!gained && wrapTo === null && to === target) return;
    if (o.snap || motionInstant()) {
      s.x = tail = target = to;
      s.v = 0;
      wrapTo = null;
      wraps = 0;
      draw();
      return;
    }
    if (gained) {
      // a level gained runs to full, flashes, then on from empty; levels still pending add up
      wrapTo = to;
      wraps += gained;
      target = 1;
    } else if (wrapTo !== null) {
      wrapTo = to;
    } else {
      // a fresh drop holds its trail a beat; under steady damage the trail drains behind the fill
      if (to < target && tail - s.x < 0.002) {
        tail = s.x;
        hold = TRAIL_HOLD;
      }
      target = to;
    }
    run();
  };
  draw();
  return {
    view,
    set,
    flash() {
      if (motionInstant()) return;
      glowing = 1;
      run();
    },
  };
}
