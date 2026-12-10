import { Container, Graphics } from 'pixi.js';
import { formatAmount, t, type Key } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { lampBlock, lampDye, lampPrice, nextTitleAt, titleCount, titleRank } from '../../meta/lamps';
import type { SaveData } from '../../meta/save';
import { THEME } from '../../theme';
import type { TasksBox } from './achievePanel';
import { dyeDisc } from '../panels/dyePanel';
import { COLORS } from '../widgets/colors';
import { TEMPLE } from '../widgets/palette';
import { button, playTap } from '../widgets/button';
import { PAPER_CARDS } from '../cards/cardDress';
import { SLIP_INK, paperSlip } from '../widgets/paperSlip';
import { fit, label } from '../widgets/text';
import { meter } from '../widgets/meter';

// The lamps page of the tasks panel (meta/lamps.ts; the corgi's beacons): how many are lit and the
// title they earned, the twelve titles as a grid of lamp tiles (a tap names the title), the way to
// the next one and the button that lights the next lamp. Builders only, like economyPanels.ts.

export interface LampActions {
  lightLamp: () => void;
  /** Says a line over the lobby (a title tile's name). */
  toast(text: string): void;
}

const TILE_H = 180;

/** Title `rank`'s name (1 for the first). */
export function lampTitle(rank: number): string {
  return t(`lamps.titles.t${rank}` as Key);
}

/**
 * A butter lamp: a gold bowl on a foot and a flame (a cold wick while unlit), in the sticker
 * outline, `size` tall. A placeholder until the lobby's lamp art lands.
 */
function lampGlyph(size: number, lit: boolean): Graphics {
  const s = size / 140;
  const ink = { color: TEMPLE.outline, width: 7 * s };
  const g = new Graphics();
  if (lit) {
    g.ellipse(0, -28 * s, 20 * s, 34 * s).fill(TEMPLE.cinnabar).stroke(ink);
    g.ellipse(0, -18 * s, 10 * s, 18 * s).fill(TEMPLE.paperLit);
  } else {
    g.moveTo(0, -4 * s).lineTo(0, -20 * s).stroke({ color: TEMPLE.outline, width: 6 * s, cap: 'round' });
  }
  g.roundRect(-14 * s, 38 * s, 28 * s, 22 * s, 4 * s).fill(TEMPLE.bronze).stroke(ink);
  g.roundRect(-34 * s, 56 * s, 68 * s, 14 * s, 6 * s).fill(TEMPLE.bronze).stroke(ink);
  // the bowl, its lower right a step darker for the cel shadow
  g.moveTo(-50 * s, 0).lineTo(50 * s, 0).arc(0, 0, 50 * s, 0, Math.PI).closePath().fill(lit ? TEMPLE.goldLeaf : TEMPLE.creamMuted);
  g.moveTo(8 * s, 6 * s).lineTo(46 * s, 6 * s).arc(8 * s, 6 * s, 38 * s, 0, Math.PI / 2).closePath().fill(
    lit ? TEMPLE.bronze : TEMPLE.inkMuted,
  );
  g.moveTo(-50 * s, 0).lineTo(50 * s, 0).arc(0, 0, 50 * s, 0, Math.PI).closePath().stroke(ink);
  return g;
}

/**
 * A title's tile, `onTap` naming it: a paper slip, lit once its lamp burns, aged before (the corgi's:
 * a saffron or unlit button).
 */
function lampTile(w: number, lit: boolean, onTap: () => void): Container {
  if (!PAPER_CARDS) return button('', w, TILE_H, onTap, { fill: lit ? COLORS.saffron : COLORS.panelLocked });
  const tile = new Container();
  tile.addChild(paperSlip(w, TILE_H, lit ? 'lit' : 'unlit', 20));
  tile.eventMode = 'static';
  tile.cursor = 'pointer';
  tile.on('pointertap', () => {
    playTap();
    onTap();
  });
  return tile;
}

/** The lamps page from the box top `top`. */
export function lampRows(save: SaveData, box: TasksBox, top: number, a: LampActions): Container {
  const L = BALANCE.lamps;
  const c = new Container();
  const wide = box.head === 0;
  const y0 = top + box.head;
  const rank = titleRank(save.lamps);
  // dyes only where there is a dye shop to wear them in (meta/lamps.ts lightLamp)
  const dyes = THEME !== 'corgi';
  const lines: [string, number, number][] = [
    [t('lamps.lit', { n: save.lamps, total: L.count }), 56, COLORS.saffron],
    [rank ? t('lamps.rank', { title: lampTitle(rank) }) : t('lamps.none'), 48, COLORS.text],
    [t('lamps.about', { every: L.titleEvery }), 48, COLORS.dim],
    ...(dyes
      ? [[t('lamps.dyes', { list: L.dyes.map((d) => d.at).join(t('common.listSep')) }), 48, COLORS.dim] as [string, number, number]]
      : []),
  ];
  // a wide box is too short for four lines down: two columns of two
  lines.forEach(([text, size, color], i) => {
    const line = fit(label(text, size, color), wide ? box.w / 2 - 80 : box.w - 80);
    line.position.set(wide ? (i < 2 ? -1 : 1) * box.w / 4 : 0, y0 + (wide ? 195 + (i % 2) * 65 : 195 + i * 65));
    c.addChild(line);
  });

  const cols = wide ? 6 : 4;
  const pitch = Math.min(260, (box.w - 60) / cols);
  const tileW = pitch - 16;
  const gridTop = y0 + (wide ? 400 : 560);
  for (let i = 0; i < titleCount(); i++) {
    const at = (i + 1) * L.titleEvery;
    const lit = save.lamps >= at;
    const tile = lampTile(tileW, lit, () => a.toast(lampTitle(i + 1)));
    tile.position.set((i % cols - (cols - 1) / 2) * pitch, gridTop + Math.floor(i / cols) * (TILE_H + 10));
    // the lamp's number alone: a word with it does not fit a phone's tile (the toast names the title)
    const n = fit(label(formatAmount(at), 56, lit ? SLIP_INK.text : SLIP_INK.dim), tileW - 30);
    n.y = -50;
    const glyph = lampGlyph(80, lit);
    glyph.y = 30;
    tile.addChild(n, glyph);
    const dye = dyes ? lampDye(at) : -1;
    const disc = dye >= 0 ? dyeDisc(BALANCE.dyes.list[dye].id, 24) : null;
    if (disc) {
      disc.position.set(tileW / 2 - 40, 40);
      tile.addChild(disc);
    }
    c.addChild(tile);
  }

  const y = top + box.h - 250;
  const next = nextTitleAt(save.lamps);
  if (next !== null) {
    const from = next - L.titleEvery;
    const gauge = meter(640, (save.lamps - from) / L.titleEvery, COLORS.saffron);
    gauge.view.y = y - 150;
    const text = label(t('lamps.next', { n: next }), 48, COLORS.dim);
    text.y = y - 90;
    c.addChild(gauge.view, text);
  }
  if (save.lamps < L.count) {
    const short = lampBlock(save) === 'copper';
    const price = formatAmount(lampPrice(save.lamps + 1));
    const b = button(t('lamps.light', { n: save.lamps + 1, copper: price }), 820, 120, a.lightLamp, {
      fill: short ? COLORS.panelLocked : COLORS.saffron,
      size: 48,
    });
    b.y = y;
    c.addChild(b);
  } else {
    const done = label(t('lamps.done', { total: L.count }), 48, COLORS.saffron);
    done.y = y;
    c.addChild(done);
  }
  return c;
}
