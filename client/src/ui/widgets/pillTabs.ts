import { Container, Graphics } from 'pixi.js';
import { COLORS, shade } from './colors';
import { fit, label } from './text';
import { uiSound } from './uiSound';

// A row of pill tabs, the training road's look (train/trainTab.ts): the shown one lit saffron with
// dark text, the others dark with light text. Used where one panel holds two pages (the pause
// panel's Pause and Build, the results' Summary and Build).

const H = 84;
const GAP = 18;
const SLOT = shade(COLORS.bg, -0.04);
const RIM = shade(COLORS.panel, 0.12);

/** Tabs named `names`, `on` lit, the row centred on 0 and at most `maxW` wide; a tap on another calls `pick` with its index. */
export function pillTabs(names: readonly string[], on: number, pick: (i: number) => void, maxW = 900): Container {
  const c = new Container();
  // every tab as wide as the widest label, so the row does not shift between pages
  const each = Math.floor((maxW - GAP * (names.length - 1)) / names.length);
  const labels = names.map((n, i) => fit(label(n, 48, i === on ? COLORS.outline : COLORS.text), each - 56, H - 16));
  const w = Math.min(each, Math.max(...labels.map((l) => l.width)) + 56);
  const total = names.length * w + GAP * (names.length - 1);
  labels.forEach((l, i) => {
    const lit = i === on;
    l.anchor.set(0.5);
    const tab = new Container();
    tab.addChild(
      new Graphics().roundRect(-w / 2, -H / 2, w, H, H / 2).fill(lit ? COLORS.saffron : SLOT).stroke({ color: lit ? COLORS.outline : RIM,
        width: 5 }),
      l,
    );
    tab.x = -total / 2 + w / 2 + i * (w + GAP);
    if (!lit) {
      tab.eventMode = 'static';
      tab.cursor = 'pointer';
      tab.on('pointertap', () => {
        uiSound('uiTab');
        pick(i);
      });
    }
    c.addChild(tab);
  });
  return c;
}

/** The tabs' height. */
export const PILL_H = H;
