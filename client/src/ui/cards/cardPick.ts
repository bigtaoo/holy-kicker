import { Graphics, type Container } from 'pixi.js';
import { PAPER_CARDS } from './cardDress';
import { tween } from '../motion/nodeTween';
import { sealStamp } from '../widgets/sealStamp';
import { PICK_OUT, PICK_TIME, landsBetween, pickPose } from '../widgets/sealTimeline';
import { uiSound } from '../widgets/uiSound';

// The level-up card taken (cardPanel.ts pick), played out in PICK_TIME, after which the panel
// destroys itself. On the monk's paper cards a vermilion seal stamps the card taken while the
// others drop away (sealTimeline.ts pickPose); the corgi's card grows and flashes white while the
// others sink, as it always did. Either way the run plays on under it from the next frame.

/** A card of the panel: its node (posed by the deal), its body (the paper), and its resting height. */
export interface PickCard {
  c: Container;
  body: Container;
  y: number;
}

/** The corgi's pick: the others sink this far over PICK_OUT seconds, then the card taken fades. */
const PICK_SINK = 60;
const PICK_FADE = PICK_TIME - PICK_OUT;

/** The seal's size on a card `h` high, and how far in from the card's lower right corner it lands. */
const sealSize = (h: number) => Math.min(150, h * 0.46);
const SEAL_IN_X = 56;
const SEAL_IN_Y = 50;
/** The seal lands a little askew, as a hand stamps it. */
const SEAL_TURN = -0.12;

/** Plays card `index` of `cards` (each `w` by `h`, radius `r`) being taken, then destroys `view`. */
export function playPick(view: Container, cards: readonly PickCard[], index: number, w: number, h: number, r: number): void {
  const chosen = cards[index];
  chosen.c.rotation = 0;
  const rest = cards.filter((_, i) => i !== index);
  const isCard = (v: Container) => cards.some((cd) => cd.c === v);
  const onDone = () => view.destroy({ children: true });
  if (!PAPER_CARDS) {
    const flash = new Graphics().roundRect(-w / 2, -h / 2, w, h, r).fill(0xffffff);
    chosen.body.addChild(flash);
    const total = PICK_OUT + PICK_FADE;
    tween(view, (p) => {
      const k = Math.min(1, (p * total) / PICK_OUT);
      chosen.c.scale.set(1 + 0.08 * Math.sin(k * Math.PI * 0.75));
      flash.alpha = 0.7 * (1 - k);
      for (const o of rest) {
        o.c.y = o.y + PICK_SINK * k;
        o.c.alpha = 1 - k;
      }
      // the backdrop and the heading go with the others; the chosen card fades last, its icon already off
      for (const v of view.children) if (!isCard(v)) v.alpha = 1 - k;
      chosen.c.alpha = 1 - Math.max(0, (p * total - PICK_OUT) / PICK_FADE);
    }, { dur: total, ease: (k) => k, onDone });
    return;
  }
  const size = sealSize(h);
  const seal = sealStamp(chosen.body, w / 2 - SEAL_IN_X - size / 2, h / 2 - SEAL_IN_Y - size / 2, size, SEAL_TURN);
  let last = -1;
  tween(view, (p) => {
    const t = p * PICK_TIME;
    if (landsBetween(last, t)) uiSound('stamp');
    last = t;
    const pose = pickPose(t);
    seal.pose(t);
    chosen.c.scale.set(pose.chosenScale);
    chosen.c.alpha = pose.chosenAlpha;
    for (const o of rest) {
      o.c.y = o.y + pose.restY;
      o.c.alpha = pose.restAlpha;
    }
    for (const v of view.children) if (!isCard(v)) v.alpha = pose.backAlpha;
  }, { dur: PICK_TIME, ease: (k) => k, onDone });
}
