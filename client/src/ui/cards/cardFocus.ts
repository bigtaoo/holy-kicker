import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { PAPER_CARDS } from './cardDress';
import { spring, springRest, type Spring } from '../motion/ease';
import { drive, driving } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import { TEMPLE } from '../widgets/palette';
import { COLORS } from '../widgets/colors';
import { label } from '../widgets/text';

// The marks a level-up card (cardPanel.ts) wears for the keys and the nudge: its number key, the
// edge of the card Enter would take, and the "Top pick" tag. On the monk's paper cards they are
// lacquer and gold leaf (docs/art-direction.md): the key is a small lacquer seal, and the card in
// focus lifts towards the player on a spring with a gold-leaf edge round it. The corgi's keep the
// gold chip, the thick gold ring and the saffron tag (docs/reskin.md "Frozen").

/** The corgi's ring round the highlighted card, this far out. */
export const FOCUS_PAD = 14;
/** The paper card's gold-leaf edge, this far out, and its soft glow outside it. */
const LEAF_PAD = 7;
const GLOW_PAD = 13;
/** How far the card in focus rises, and how much it grows. */
export const LIFT_Y = 8;
export const LIFT_SCALE = 0.02;
/** The tag pill's height; it sits a little above the card's top edge, so its foot clears the name. */
export const PILL_H = 60;

/** The card's number key, its middle on the card's upper left corner. */
export function keyChip(n: number, cardW: number, cardH: number): Container {
  const chip = new Container();
  const g = new Graphics();
  if (PAPER_CARDS) {
    // a small lacquer seal: gold leaf inside its rim, the number in cream
    g.roundRect(-34, -34, 68, 68, 12).fill(TEMPLE.lacquer).stroke({ color: TEMPLE.outline, width: 6 })
      .roundRect(-25, -25, 50, 50, 6).stroke({ color: TEMPLE.goldLeaf, width: 3 });
  } else {
    g.roundRect(-34, -34, 68, 68, 16).fill(COLORS.gold).stroke({ color: COLORS.outline, width: 6 });
  }
  chip.addChild(g, label(String(n), 48, PAPER_CARDS ? TEMPLE.cream : COLORS.outline));
  chip.position.set(-cardW / 2 + 8, -cardH / 2 + 8);
  return chip;
}

/** The suggested card's tag, a pill on its top edge with its left end at `x`. */
export function suggestTag(x: number, cardH: number): Container {
  const c = new Container();
  const text = label(t('card.suggested'), 48, PAPER_CARDS ? TEMPLE.cream : COLORS.outline);
  const w = Math.ceil(text.width) + 40;
  const pill = new Graphics().roundRect(-w / 2, -PILL_H / 2, w, PILL_H, PILL_H / 2);
  if (PAPER_CARDS) {
    // lacquer like the key, gold leaf inside: saffron is the play button's alone
    pill.fill(TEMPLE.lacquer).stroke({ color: TEMPLE.outline, width: 6 })
      .roundRect(-w / 2 + 7, -PILL_H / 2 + 7, w - 14, PILL_H - 14, PILL_H / 2 - 7).stroke({ color: TEMPLE.goldLeaf, width: 3 });
  } else {
    pill.fill(COLORS.saffron).stroke({ color: COLORS.outline, width: 6 });
  }
  c.addChild(pill, text);
  c.position.set(x + w / 2, -cardH / 2 - 8);
  return c;
}

/** The lift of a card `s` of the way into focus (a spring's position: it may pass 1 a little). */
export function liftPose(s: number): { y: number; scale: number } {
  return { y: -LIFT_Y * s, scale: 1 + LIFT_SCALE * s };
}

export interface FocusMark {
  /** The edge drawn round the card in focus (under the card). */
  ring: Graphics;
  /** Shows or hides the focus; a paper card springs up into it and back down out of it. */
  set(on: boolean): void;
  /** Hides the edge and holds the card where it stands: once a card is taken, focus never moves it again. */
  freeze(): void;
}

/**
 * The focus of a card `w` by `h` with corner radius `r`, whose body, ring and rim sit in `lift`:
 * the thick gold ring alone on the corgi's cards; on paper the gold-leaf edge and the lift.
 */
export function focusMark(lift: Container, w: number, h: number, r: number): FocusMark {
  const ring = new Graphics();
  if (!PAPER_CARDS) {
    ring.roundRect(-w / 2 - FOCUS_PAD, -h / 2 - FOCUS_PAD, w + 2 * FOCUS_PAD, h + 2 * FOCUS_PAD, r + FOCUS_PAD)
      .stroke({ color: COLORS.gold, width: 10 });
    ring.visible = false;
    let still = false;
    return {
      ring,
      set: (on) => {
        if (!still) ring.visible = on;
      },
      freeze: () => {
        still = true;
        ring.visible = false;
      },
    };
  }
  ring.roundRect(-w / 2 - GLOW_PAD, -h / 2 - GLOW_PAD, w + 2 * GLOW_PAD, h + 2 * GLOW_PAD, r + GLOW_PAD)
    .stroke({ color: TEMPLE.goldLeaf, width: 10, alpha: 0.28 })
    .roundRect(-w / 2 - LEAF_PAD, -h / 2 - LEAF_PAD, w + 2 * LEAF_PAD, h + 2 * LEAF_PAD, r + LEAF_PAD)
    .stroke({ color: TEMPLE.goldLeaf, width: 5 });
  const s: Spring = { x: 0, v: 0 };
  let target = 0;
  let still = false;
  let stop: (() => void) | null = null;
  const apply = () => {
    const p = liftPose(s.x);
    lift.y = p.y;
    lift.scale.set(p.scale);
    ring.alpha = Math.max(0, Math.min(1, s.x));
    ring.visible = s.x > 0.01;
  };
  const step = (dt: number) => {
    spring(s, target, dt, 8, 0.55);
    const done = springRest(s, target);
    apply();
    return done;
  };
  apply();
  return {
    ring,
    set(on) {
      const want = on ? 1 : 0;
      if (still || (want === target && (driving(lift, step) || s.x === want))) return;
      target = want;
      if (motionInstant() || lift.destroyed) {
        s.x = target;
        s.v = 0;
        apply();
        return;
      }
      if (!driving(lift, step)) stop = drive(lift, step);
    },
    freeze() {
      still = true;
      if (stop && driving(lift, step)) stop();
      stop = null;
      ring.visible = false;
    },
  };
}
