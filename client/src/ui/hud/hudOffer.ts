import type { Container } from 'pixi.js';
import { evolvedIcon, iconSprite, type BuildBar, type IconSheet } from './buildBar';
import { PAPER_CARDS } from '../cards/cardDress';
import { dealStart } from '../cards/cardGate';
import { PICK_TIME, cardPanel, type CardNudgeState, type CardPanel } from '../cards/cardPanel';
import type { CardText } from '../cards/cardText';
import { FLIGHT, FLIGHT_DELAY, dealsBetween, flightPoint } from './hudMotion';
import { tween } from '../motion/nodeTween';
import { motionInstant } from '../motion/policy';
import type { UiFrame } from '../layout/uiLayout';
import { uiSound } from '../widgets/uiSound';

// The in-run overlay's level-up and shrine cards (cardPanel.ts): they deal in, wait for a pick and
// play it out, and the picked card's icon flies from the card to its slot on the build strip
// (docs/design.md "UI motion").

export interface OfferLayers {
  /** Where a picked card plays out, past the overlay's next rebuild. */
  readonly fx: Container;
  /** Over everything, so it is never under the next cards: the picked icon flying to its slot. */
  readonly top: Container;
}

export class HudOffer {
  /** The open cards; null when none are up. */
  cards: CardText[] | null = null;
  private title = '';
  /** Seconds since the cards opened (they rise in locked), and their panel in this layout. */
  private age = 0;
  private panel: CardPanel | null = null;
  /** The card the keys would take, on a desktop. */
  private readonly focus = { focus: 0 };
  private nudge: CardNudgeState = { suggest: 0, touched: false, tagged: false };
  /** Whether one was tapped (waiting for the engine). */
  private picked = false;
  /** Seconds the picked card still plays out, a banner waiting under it. */
  private hold = 0;

  constructor(
    private readonly layers: OfferLayers,
    private readonly icons: IconSheet,
    /** A desktop, or a pad or keys used on this device: the keys move a focus over the cards. */
    private readonly keys: () => boolean,
    private readonly build: () => BuildBar | null,
    private readonly onPick: (index: number) => void,
  ) {}

  /** The cards are up. */
  get open(): boolean {
    return this.cards !== null;
  }

  /** A banner waits: the cards are up or the picked one still plays out. */
  get holding(): boolean {
    return this.cards !== null || this.hold > 0;
  }

  /** Opens `cards` under `title`; the caller redraws. */
  show(title: string, cards: CardText[], suggest: number, tagged: boolean, soon: boolean): void {
    this.nudge = { suggest, touched: false, tagged, soon };
    this.cards = cards;
    this.title = title;
    this.age = 0;
    this.focus.focus = 0;
    this.picked = false;
  }

  /** Puts the panel on `overlay`, unless a card was already picked. */
  draw(f: UiFrame, overlay: Container): void {
    this.panel = null;
    if (this.cards && !this.picked) {
      this.panel = cardPanel(f, this.title, this.cards, this.icons, (i) => this.pick(i), this.keys() ? this.focus : null, this.nudge);
      this.panel.update(this.age);
      overlay.addChild(this.panel.view);
    }
  }

  /** Ages the open cards (a cue as each deals in) and counts the picked card's exit down. */
  update(dt: number): void {
    if (this.panel && this.cards) {
      const was = this.age;
      this.age += dt;
      this.panel.update(this.age);
      // still motion lays the hand down at once: one cue for it, not one per card's would-be beat
      const starts = motionInstant() ? [0] : this.cards.map((_, i) => dealStart(i));
      if (dealsBetween(was, this.age, starts) > 0) uiSound('deal');
    }
  }

  /** The banner's wait after a pick, counted down after the frame's other work. */
  tick(dt: number): void {
    this.hold = Math.max(0, this.hold - dt);
  }

  key(code: string, repeat: boolean): void {
    this.panel?.key(code, repeat);
  }

  private pick(index: number): void {
    if (this.picked) return;
    this.picked = true;
    this.hold = motionInstant() ? 0 : PICK_TIME;
    const cards = this.panel;
    const text = this.cards?.[index];
    this.panel = null;
    if (cards && text) {
      // the panel plays its pick out in the effects layer, past the overlay's next rebuild
      this.layers.fx.addChild(cards.view);
      const spot = cards.iconSpot(index);
      if (spot && this.flyIcon(text, spot)) cards.hideIcon(index); // the card goes blank only as its icon leaves
      cards.pick(index);
    }
    this.onPick(index);
  }

  /** The picked card's icon arcs from `from` to its slot, which shows its change as it lands; false when nothing flies. */
  private flyIcon(text: CardText, from: { x: number; y: number; size: number }): boolean {
    const kind = text.kind === 'spell' || text.kind === 'passive' || text.kind === 'relic' ? text.kind : null;
    const icon = text.kind === 'shrine' ? null : text.icon;
    const build = this.build();
    const to = icon ? build?.target(kind, icon) : null;
    const art = icon && to ? (text.kind === 'evolve' ? evolvedIcon : iconSprite)(this.icons, icon, from.size) : null;
    if (!icon || !to || !art || !build) {
      art?.destroy();
      if (!PAPER_CARDS) uiSound('pick'); // on paper the seal's thump (cardPick.ts) is the pick's one sound
      return false;
    }
    build.expect(icon);
    const base = art.scale.x;
    art.position.set(from.x, from.y);
    this.layers.top.addChild(art);
    tween(art, (p) => {
      const at = flightPoint(p, from, to, to.size / from.size);
      art.position.set(at.x, at.y);
      art.scale.set(base * at.scale);
    }, { dur: FLIGHT, delay: FLIGHT_DELAY, ease: (k) => k, onDone: () => (art.destroy(), this.build()?.land()) });
    return true;
  }
}
