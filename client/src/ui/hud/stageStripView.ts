import { Container, type Text } from 'pixi.js';
import { t } from '../../i18n';
import { lanternGlyph } from '../economy/economyBits';
import { GEAR_TILE, gearTiles } from '../gear/gearTiles';
import type { Screen, UiFrame } from '../layout/uiLayout';
import { spot } from '../layout/spots';
import { StepReveal } from '../results/stepReveal';
import { button, keyCap, playTap } from '../widgets/button';
import { COLORS } from '../widgets/colors';
import { paperSlip } from '../widgets/paperSlip';
import { panelKey } from '../widgets/panelKeys';
import { starRow } from '../widgets/stars';
import { label } from '../widgets/text';
import { iconSprite, type IconSheet } from './buildBar';
import { shownCopper, stripPlan, type DoubleOffer, type StageReward } from './stageStrip';

// The strip of a won stage (stageStrip.ts says what is on it and where): the slip rises in, its stars stamp
// down, the rewards come in one after another and the two buttons last. The field above stays live, so the
// strip takes no taps but the buttons'. Where the host has an ad, a small "x2" beside the copper plays it;
// the way on stays open meanwhile.

/** A reward's icon, the gap to its number and the number's size; the chest's icon; the ad's button. */
const CHIP = { icon: 92, gap: 10, text: 64 };
const CHEST = 124;
const DOUBLE = { w: 216, h: 112, text: 60 };
/** The first star lands this long after the slip starts to rise, each later one this much after it. */
const STAMP = { first: 0.35, gap: 0.16 };

export interface StageStripActions {
  /** On to the next stage: the default button, and what the open door does. */
  next: () => void;
  lobby: () => void;
  /** Plays the ad that doubles the copper; true once it paid. */
  double?: () => Promise<boolean>;
}

export class StageStripView implements Screen {
  readonly view = new Container();
  private readonly reveal = new StepReveal();
  /** A button was pressed: nothing leaves twice. */
  private left = false;
  private frame: UiFrame | null = null;
  private offer: DoubleOffer = 'hidden';

  constructor(private readonly reward: StageReward, private readonly actions: StageStripActions, private readonly icons: IconSheet,
    /** A desktop: the buttons show their keys. */
    private readonly keys: boolean,
    /** Whether an ad is there to double the copper. */
    adAvailable: Promise<boolean> = Promise.resolve(false)) {
    if (actions.double && reward.copper > 0) void adAvailable.then((ok) => ok && this.setOffer('offered'));
  }

  layout(f: UiFrame): void {
    this.frame = f;
    this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.reveal.reset();
    const items = this.items();
    const p = stripPlan(f, items.map((i) => i.w));
    const slip = new Container();
    slip.position.set(p.slip.x, p.slip.y);
    slip.eventMode = 'none';
    slip.addChild(paperSlip(p.slip.w, p.slip.h, 'lit'));
    this.view.addChild(slip);
    this.reveal.rise(slip, 0);

    const stars = starRow(this.reward.stars, p.stars.size, COLORS.bg);
    stars.position.set(p.stars.x, p.stars.y);
    stars.eventMode = 'none';
    this.view.addChild(stars);
    this.reveal.rise(stars, 0);
    stars.children.slice(0, this.reward.stars).forEach((s, i) => this.reveal.stamp(s, STAMP.first + i * STAMP.gap));

    items.forEach(({ view, counts, live }, i) => {
      view.position.set(p.items[i].x, p.items[i].y);
      view.scale.set(p.scale);
      if (!live) view.eventMode = 'none';
      this.view.addChild(view);
      const at = this.reveal.rise(view, 3 + i);
      for (const c of counts) this.reveal.count(c.text, c.total, at + 0.1);
    });

    const go = (what: () => void) => () => this.leave(what);
    const lobby = button(t('results.lobby'), p.lobby.w, p.lobby.h, go(this.actions.lobby), { fill: COLORS.panel, size: 52 });
    const next = button(t('results.nextStage'), p.next.w, p.next.h, go(this.actions.next), { size: 60 });
    if (this.keys) {
      keyCap(lobby, p.lobby.w, p.lobby.h, t('common.keyEsc'));
      keyCap(next, p.next.w, p.next.h, t('common.keyEnter'));
    }
    lobby.position.set(p.lobby.x, p.lobby.y);
    next.position.set(p.next.x, p.next.y);
    this.view.addChild(spot('lobby', lobby), spot('next', next));
    this.reveal.rise(next, 4 + items.length);
    this.reveal.rise(lobby, 5 + items.length);
    this.reveal.show();
  }

  update(dt: number): void {
    this.reveal.update(dt);
  }

  /** Enter goes on, Escape to the lobby; the first key shows the strip whole. */
  key(code: string, repeat: boolean): void {
    const k = panelKey(code, repeat);
    if (k !== 'ok' && k !== 'back') return;
    if (!this.reveal.done) return this.reveal.skip();
    playTap();
    this.leave(k === 'ok' ? this.actions.next : this.actions.lobby);
  }

  destroy(): void {
    this.view.destroy({ children: true });
  }

  /** What was paid, left to right: the copper with the ad that doubles it, the lanterns, the chest waiting in the lobby, the gear. */
  private items(): Item[] {
    const { chest, drops, lanterns } = this.reward;
    const copper = shownCopper(this.reward, this.offer);
    const items: Item[] = [];
    if (copper > 0) items.push(chip(iconSprite(this.icons, 'copper', CHIP.icon), CHIP.icon, `+${copper}`, COLORS.copper, copper));
    if (this.offer === 'offered' || this.offer === 'playing') items.push(this.doubleItem());
    if (lanterns) items.push(chip(lanternGlyph(CHIP.icon), CHIP.icon, `+${lanterns}`, COLORS.saffron, lanterns));
    if (chest) items.push(chip(iconSprite(this.icons, 'chest', CHEST), CHEST, t('gear.count', { n: 1 }), COLORS.jade));
    for (const view of gearTiles(drops, this.icons)) items.push({ view, w: GEAR_TILE, counts: [] });
    return items;
  }

  /** The ad's button, about its middle like every reward. */
  private doubleItem(): Item {
    const b = button(this.offer === 'playing' ? '…' : '×2', DOUBLE.w, DOUBLE.h, () => this.double(), { size: DOUBLE.text, video: true });
    const view = new Container();
    view.addChild(spot('double', b));
    return { view, w: DOUBLE.w, counts: [], live: true };
  }

  private double(): void {
    if (this.offer !== 'offered' || !this.actions.double) return;
    this.setOffer('playing');
    void this.actions.double().then((paid) => this.setOffer(paid ? 'paid' : 'offered'), () => this.setOffer('offered'));
  }

  /** An ad may end after the way on was taken: nothing is left to draw then. */
  private setOffer(offer: DoubleOffer): void {
    this.offer = offer;
    if (this.frame && !this.view.destroyed) this.layout(this.frame);
  }

  private leave(go: () => void): void {
    if (this.left) return;
    this.left = true;
    go();
  }
}

/** One reward, drawn about its middle, `w` wide, and the numbers on it that count up. */
interface Item {
  view: Container;
  w: number;
  counts: { text: Text; total: number }[];
  /** It takes taps. */
  live?: boolean;
}

/** An icon `size` wide with `text` beside it, which counts up to `total` when there is one. */
function chip(icon: Container | null, size: number, text: string, color: number, total?: number): Item {
  const inner = new Container();
  if (icon) {
    icon.x = size / 2;
    inner.addChild(icon);
  }
  const line = label(text, CHIP.text, color, { stroke: { color: COLORS.outline, width: 8 } });
  line.anchor.set(0, 0.5);
  line.x = size + CHIP.gap;
  inner.addChild(line);
  return centred(inner, line.x + line.width, total === undefined ? [] : [{ text: line, total }]);
}

/** `inner`, laid out from x 0 to `w`, about its middle. */
function centred(inner: Container, w: number, counts: Item['counts']): Item {
  inner.x = -w / 2;
  const view = new Container();
  view.addChild(inner);
  return { view, w, counts };
}
