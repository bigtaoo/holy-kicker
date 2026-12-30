import { fixedHand } from '@hk/engine/content';
import type { Container } from 'pixi.js';
import type { Graphics } from 'pixi.js';
import { ACT_ROOM, cardActionRow } from './cardActionRow';
import { adRerollDue, type AdState, type HandActs } from './cardActs';
import type { CardAct, RerollAd } from './runActions';
import { spin } from '../widgets/spinner';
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
// (docs/design.md "UI motion"). Under a level-up hand, its actions (cardActionRow.ts): a reroll
// or a ban sends a command and waits for the engine's new hand, which shows like any other.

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
  /** The line under the title; undefined for the panel's own ("Pick one"). */
  private sub: string | undefined;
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
  private clock = 0;
  /** What this hand still allows, null for no actions (a shrine, a first run). */
  private hand: HandActs | null = null;
  private ad: AdState = 'none';
  /** The ban is armed: the next card tapped is banned, not taken. */
  private banning = false;
  /** An action went out (or its ad plays): no more taps until the next hand. */
  private acted = false;
  private spinner: Graphics | null = null;
  /** Counts the hands shown, so an answer from the host about an older one is dropped. */
  private shown = 0;

  constructor(
    private readonly layers: OfferLayers,
    private readonly icons: IconSheet,
    /** A desktop, or a pad or keys used on this device: the keys move a focus over the cards. */
    private readonly keys: () => boolean,
    private readonly build: () => BuildBar | null,
    private readonly onPick: (index: number) => void,
    private readonly acts: { act(a: CardAct): void; adReroll: RerollAd | null; redraw(): void } | null = null,
  ) {}

  /** The cards are up. */
  get open(): boolean {
    return this.cards !== null;
  }

  /** A banner waits: the cards are up or the picked one still plays out. */
  get holding(): boolean {
    return this.cards !== null || this.hold > 0;
  }

  /** Opens `cards` under `title` (and the line `sub`), with the actions `hand` allows; the caller redraws. */
  show(title: string, cards: CardText[], suggest: number, tagged: boolean, soon: boolean, hand: HandActs | null = null,
    sub?: string): void {
    this.nudge = { suggest, touched: false, tagged, soon };
    this.cards = cards;
    this.title = title;
    this.sub = sub;
    this.age = 0;
    this.focus.focus = 0;
    this.picked = false;
    const any = hand && hand.rerolls + hand.adRerolls + hand.bans + hand.skips > 0;
    this.hand = any && this.acts ? hand : null;
    this.banning = this.acted = false;
    const shown = ++this.shown;
    const adReroll = this.acts?.adReroll;
    this.ad = this.hand && adReroll && adRerollDue(this.hand) ? 'asking' : 'none';
    if (this.ad === 'asking') {
      void adReroll!.ready().then((ok) => this.adAnswer(shown, ok ? 'ready' : 'none'), () => this.adAnswer(shown, 'none'));
    }
  }

  /** Puts the panel on `overlay`, unless a card was already picked. */
  draw(f: UiFrame, overlay: Container): void {
    this.panel = null;
    if (this.cards && !this.picked) {
      this.panel = cardPanel(f, this.title, this.cards, this.icons, (i) => this.pick(i), this.keys() ? this.focus : null, this.nudge,
        this.hand ? ACT_ROOM : 0, this.sub);
      this.panel.update(this.age);
      overlay.addChild(this.panel.view);
      const row = this.hand && cardActionRow(f, this.panel.bottom, this.hand, this.ad, this.banning, {
        reroll: (ad) => void this.reroll(ad),
        ban: () => this.arm(true),
        cancel: () => this.arm(false),
        skip: () => this.send({ skip: true }),
      });
      this.spinner = row ? row.spinner : null;
      if (row) overlay.addChild(row.view);
    }
  }

  /** Ages the open cards (a cue as each deals in) and counts the picked card's exit down. */
  update(dt: number): void {
    this.clock += dt;
    if (this.spinner) spin(this.spinner, this.clock);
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
    if (this.banning) {
      const kind = this.cards?.[index]?.kind;
      if (kind === 'spell' || kind === 'passive') this.send({ ban: index });
      return;
    }
    if (this.picked || this.acted) return;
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

  /** An action for the engine; the hand stays up, untouchable, until the engine's next one shows. */
  private send(a: CardAct): void {
    if (this.acted || this.picked) return;
    this.acted = true;
    this.banning = false;
    this.acts?.act(a);
  }

  private arm(on: boolean): void {
    if (this.acted || this.picked) return;
    this.banning = on;
    this.acts?.redraw();
  }

  private adAnswer(shown: number, ad: AdState): void {
    if (shown !== this.shown || !this.cards) return;
    this.ad = ad;
    this.acts?.redraw();
  }

  /** A free reroll at once; an ad one once its ad paid (one that did not leaves the offer up). */
  private async reroll(ad: boolean): Promise<boolean> {
    const adReroll = this.acts?.adReroll;
    if (!ad) {
      this.send({ reroll: true });
      return true;
    }
    if (!adReroll || this.acted || this.picked) return false;
    const shown = this.shown;
    this.acted = true;
    this.ad = 'playing';
    this.acts?.redraw();
    const paid = await adReroll.play().catch(() => false);
    if (shown !== this.shown || !this.cards) return false;
    this.acted = false;
    this.ad = 'ready';
    if (paid) this.send({ reroll: true, ad: true });
    else this.acts?.redraw();
    return paid;
  }

  /** The picked card's icon arcs from `from` to its slot, which shows its change as it lands; false when nothing flies. */
  private flyIcon(text: CardText, from: { x: number; y: number; size: number }): boolean {
    const kind = text.kind === 'spell' || text.kind === 'passive' || text.kind === 'relic' ? text.kind : null;
    const icon = fixedHand(text.kind) ? null : text.icon;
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
