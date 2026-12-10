import { Container, Graphics } from 'pixi.js';
import { THEME } from '../../theme';
import { COLORS, shade } from './colors';
import { TEMPLE } from './palette';
import { fit, label } from './text';
import { uiSound } from './uiSound';

// A row of tabs where one panel holds two pages (the pause panel's Pause and Build, the results'
// Summary and Build). The monk's are lacquer tabs (docs/art-direction.md "Materials"): the shown one
// lit lacquer with a gold-leaf rim and its name in gold leaf, the others unlit lacquer with a bronze
// rim. The corgi keeps the training road's pills (train/trainTab.ts): lit saffron, the others dark.

const H = 84;
const GAP = 18;
const SLOT = shade(COLORS.bg, -0.04);
const RIM = shade(COLORS.panel, 0.12);
const LACQUER = THEME !== 'corgi';
/** A lacquer tab's corner, its gold-leaf rim's inset and its hard shadow. */
const TAB = { r: 20, rimIn: 8, drop: 6 } as const;

/** A tab's face, `w` wide: lacquer or a pill, `lit` or not. */
function tabFace(w: number, lit: boolean): Graphics {
  const g = new Graphics();
  if (!LACQUER) {
    return g.roundRect(-w / 2, -H / 2, w, H, H / 2).fill(lit ? COLORS.saffron : SLOT).stroke({ color: lit ? COLORS.outline : RIM,
      width: 5 });
  }
  const { r, rimIn: i, drop } = TAB;
  g.roundRect(-w / 2, -H / 2 + drop, w, H, r).fill({ color: 0x000000, alpha: 0.35 });
  g.roundRect(-w / 2, -H / 2, w, H, r).fill(lit ? TEMPLE.lacquerLit : TEMPLE.lacquerDeep).stroke({ color: TEMPLE.outline, width: 6 });
  g.roundRect(-w / 2 + i, -H / 2 + i, w - 2 * i, H - 2 * i, r - i / 2).stroke({ color: lit ? TEMPLE.goldLeaf : TEMPLE.bronze,
    width: lit ? 4 : 3 });
  return g;
}

/** A tab name's ink: gold leaf on the lit lacquer, muted cream on the others; the corgi's dark on saffron, cream. */
function tabInk(lit: boolean): number {
  if (LACQUER) return lit ? TEMPLE.goldLeaf : TEMPLE.creamMuted;
  return lit ? COLORS.outline : COLORS.text;
}

/** Tabs named `names`, `on` lit, the row centred on 0 and at most `maxW` wide; a tap on another calls `pick` with its index. */
export function pillTabs(names: readonly string[], on: number, pick: (i: number) => void, maxW = 900): Container {
  const c = new Container();
  // every tab as wide as the widest label, so the row does not shift between pages
  const each = Math.floor((maxW - GAP * (names.length - 1)) / names.length);
  // the names in the display font where the locale has it, as on the lobby's tabs
  const labels = names.map((n, i) => fit(label(n, 48, tabInk(i === on), {}, LACQUER), each - 56, H - 16));
  const w = Math.min(each, Math.max(...labels.map((l) => l.width)) + 56);
  const total = names.length * w + GAP * (names.length - 1);
  labels.forEach((l, i) => {
    const lit = i === on;
    l.anchor.set(0.5);
    const tab = new Container();
    tab.addChild(tabFace(w, lit), l);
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
