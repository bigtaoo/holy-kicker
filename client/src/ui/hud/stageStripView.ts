import { Container, type Text } from 'pixi.js';
import { t } from '../../i18n';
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
import { stripPlan, type StageReward } from './stageStrip';

// The strip of a won stage (stageStrip.ts says what is on it and where): the slip rises in, its stars stamp
// down, the rewards come in one after another and the two buttons last. The field above stays live, so the
// strip takes no taps but the buttons'.

/** A reward's icon, the gap to its number and the number's size; the chest's icon and the coins in it. */
const CHIP = { icon: 92, gap: 10, text: 64 };
const CHEST = { icon: 124, gap: 14 };
/** The first star lands this long after the slip starts to rise, each later one this much after it. */
const STAMP = { first: 0.35, gap: 0.16 };

export interface StageStripActions {
  /** On to the next stage: the default button, and what the open door does. */
  next: () => void;
  lobby: () => void;
}

export class StageStripView implements Screen {
  readonly view = new Container();
  private readonly reveal = new StepReveal();
  /** A button was pressed: nothing leaves twice. */
  private left = false;

  constructor(private readonly reward: StageReward, private readonly actions: StageStripActions, private readonly icons: IconSheet,
    /** A desktop: the buttons show their keys. */
    private readonly keys: boolean) {}

  layout(f: UiFrame): void {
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

    items.forEach(({ view, counts }, i) => {
      view.position.set(p.items[i].x, p.items[i].y);
      view.scale.set(p.scale);
      view.eventMode = 'none';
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

  /** What was paid, left to right: the copper, the chest with what it held, the gear. */
  private items(): Item[] {
    const { copper, chest, drops } = this.reward;
    const items: Item[] = [];
    if (copper > 0) items.push(chip(this.icons, 'copper', copper, COLORS.copper));
    if (chest) items.push(chestItem(this.icons, chest));
    for (const view of gearTiles(drops, this.icons)) items.push({ view, w: GEAR_TILE, counts: [] });
    return items;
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
}

/** An icon with "+n" beside it. */
function chip(icons: IconSheet, id: string, total: number, color: number): Item {
  const inner = new Container();
  const s = iconSprite(icons, id, CHIP.icon);
  if (s) {
    s.x = CHIP.icon / 2;
    inner.addChild(s);
  }
  const text = label(`+${total}`, CHIP.text, color, { stroke: { color: COLORS.outline, width: 8 } });
  text.anchor.set(0, 0.5);
  text.x = CHIP.icon + CHIP.gap;
  inner.addChild(text);
  return centred(inner, text.x + text.width, [{ text, total }]);
}

/** The chest and what was in it. */
function chestItem(icons: IconSheet, held: { copper: number; jade: number }): Item {
  const inner = new Container();
  const s = iconSprite(icons, 'chest', CHEST.icon);
  if (s) {
    s.x = CHEST.icon / 2;
    inner.addChild(s);
  }
  let x = CHEST.icon;
  const counts: Item['counts'] = [];
  for (const c of [held.copper > 0 && chip(icons, 'copper', held.copper, COLORS.copper),
    held.jade > 0 && chip(icons, 'jade', held.jade, COLORS.jade)]) {
    if (!c) continue;
    c.view.x = x + CHEST.gap + c.w / 2;
    x += CHEST.gap + c.w;
    inner.addChild(c.view);
    counts.push(...c.counts);
  }
  return centred(inner, x, counts);
}

/** `inner`, laid out from x 0 to `w`, about its middle. */
function centred(inner: Container, w: number, counts: Item['counts']): Item {
  inner.x = -w / 2;
  const view = new Container();
  view.addChild(inner);
  return { view, w, counts };
}
