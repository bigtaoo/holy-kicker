import { Container, Graphics, Text } from 'pixi.js';
import { THEME } from '../../theme';
import { COLORS, readableOn, shade } from './colors';
import { drawFrame, type FrameName } from './frames';
import { clamp, DROP, hitPath } from './panel';
import { fit, label } from './text';
import { pressSpring } from '../motion/pressSpring';

// Buttons are raised, a darker lip under a lighter face that sinks onto the lip while pressed.

/** How far a button's face stands above its base. */
export const LIP = 14;

/** A button fill's lacquer frame; others keep the drawn look. */
const BUTTON_FRAMES = new Map<number, [FrameName, number]>([
  [COLORS.saffron, ['btn_saffron', 0xffffff]],
  [COLORS.jade, ['btn_jade', 0xffffff]],
  [COLORS.copper, ['btn_copper', 0xffffff]],
  // secondary buttons: lacquer, lit when it can be pressed, unlit when locked
  [COLORS.panel, ['btn_lacquer', 0xffffff]],
  [COLORS.panelLocked, ['btn_lacquer', 0x9a9a9a]],
]);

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
  const fill = o.fill ?? COLORS.saffron;
  // a light label on a light face (cream on saffron) turns to ink, so it stays readable (WCAG AA)
  const ink = readableOn(fill, o.textFill ?? COLORS.text);
  const t = label(text, o.size ?? 56, ink, {}, !o.plain);
  // long translations shrink, then wrap, to fit instead of overflowing (design: leave ~30 % room)
  const video = o.video && videoBadges;
  const badge = video ? videoBadge(h * 0.42, ink) : o.icon ?? null;
  const gap = badge && text ? badge.width + 20 : 0;
  fit(t, w - 48 - gap, h - LIP - 12);
  const { base, face } = buttonFace(w, h, fill);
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
