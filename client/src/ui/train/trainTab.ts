import { Container, Graphics } from 'pixi.js';
import { formatAmount, t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import type { SaveData } from '../../meta/save';
import { nextNode, trainBlock, trainingStats, trainNode, valueTimes, type TrainStat } from '../../meta/training';
import { iconSprite, lockedLook, type IconSheet } from '../hud/buildBar';
import { statsPanel } from '../gear/gearTab';
import { glow } from '../motion/rewardFx';
import { statLines, statText } from '../gear/statText';
import { boardPage, boardRows, BOARD_COLS, BOARD_ROW, pageCount, pageRange, ringPulse, rowFit } from './trainBoard';
import { gateAt, mountainBack, mountainSteps, templeBox, type MountainSpec } from './trainMountain';
import { gateRows, nodeScale, stairLink, stairPos, type StairSpec } from './trainStair';
import { TEMPLE } from '../widgets/palette';
import { roadLights, roadView, trainTapped } from './trainRoad';
import { COLORS, shade } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { panel } from '../widgets/panel';

// The lobby's Train tab (docs/design.md "Training", "Lobby layout"): the whole line on its own
// board as a stone stairway up a night mountain to the summit temple (trainMountain.ts,
// trainStair.ts), its nodes in three plain states (trained: full colour on a paper disc with a
// gold-leaf rim; next: bigger, in a breathing saffron ring; the rest: grey silhouettes on dark
// stone discs), smaller toward the peak, the picked node's card with the Train button, and what the trained nodes add up to
// (only once there is something). Tapping a node shows what it gives and the level that opens it.
// The line comes in pages of valueStep nodes, with tabs on the board's title band; the pages after
// the first wear a gold ×2 (×3, ...) on their tab and their nodes' card: each node there adds that much more.
// A screen tall enough shows the whole line on one board; the ×2 hangs on the shrine gate where its stretch begins.

export interface TrainActions {
  train(): void;
  /** Shows node `n` in the card (null: the next one). */
  pick(n: number | null): void;
  toast(text: string): void;
}

const W = 1040;
/** The board's title band, and the summit's band under it over the flights (the temple, or the mountain going on up). */
const HEAD = 110;
const SUMMIT = 130;
/**
 * How far a whole line squeezed into a phone's column lets the summit band shrink (the temple rises into the
 * title band beside the plaque).
 */
const SUMMIT_MIN = 20;
/** How far apart a page's flights may spread to fill a phone's column. */
const TALL_ROW = 150;
const BOARD_PAD = 34;
const NODE_R = 40;
const NEXT_R = 48;
const GAP = 30;
const CARD_H = 380;
const LINE_H = 62;
/** The title plaque's height. */
const PLAQUE_H = 80;
/** The page tabs' rim and fill; a node ahead's dark stone disc. */
const ROAD = shade(COLORS.panel, 0.12);
const SLOT = shade(COLORS.bg, -0.04);
const STONE = 0x2a3160;

/** One colour per stat, so the line reads as a pattern. */
const STAT_COLOR: Partial<Record<TrainStat, number>> = {
  attack: 0xf07040,
  maxHp: 0xffa98a,
  xp: COLORS.trim,
  copper: COLORS.copper,
  magnet: COLORS.jade,
  revive: COLORS.gold,
};

/** Each stat's painted icon on the icon sheet (art/monk/icons/train_*). */
const STAT_ICON: Partial<Record<TrainStat, string>> = {
  attack: 'train_attack',
  maxHp: 'train_hp',
  xp: 'train_xp',
  copper: 'train_copper',
  magnet: 'train_magnet',
  revive: 'train_revive',
};

function statIcon(icons: IconSheet, stat: TrainStat, size: number) {
  const id = STAT_ICON[stat];
  return id ? iconSprite(icons, id, size) : null;
}

const PAGE = BALANCE.training.valueStep;
const NODES = BALANCE.training.nodes;

/** A board of `size` nodes a page, its rows `row` apart. */
function boardH(size: number, row = BOARD_ROW, summit = SUMMIT): number {
  return HEAD + summit + boardRows(Math.min(size, NODES)) * row + BOARD_PAD;
}

/** A gold chip saying a node adds `times` its first value (×2, ×3, ...). */
function timesChip(times: number, size: number): Container {
  const c = new Container();
  const l = label(t('train.times', { n: times }), size, COLORS.outline);
  l.anchor.set(0.5);
  const w = l.width + 24;
  const h = size + 14;
  c.addChild(new Graphics().roundRect(-w / 2, -h / 2, w, h, h / 2).fill(COLORS.gold).stroke({ color: COLORS.outline, width: 4 }), l);
  return c;
}

function statsH(lines: number, lineH = LINE_H): number {
  return 110 + Math.max(1, Math.ceil(lines / 2)) * lineH + 40;
}

/** A page tab's gap from its range to its ×2 chip. */
const TAB_CHIP_GAP = 10;

/** The totals' rows at their closest, under a whole line's board (48-unit text). */
const TIGHT_LINE_H = 54;

/** A landscape tab's least margin left and right of the board and the card. */
const WIDE_MARGIN = 80;

/** Where the tab goes: `room` down to the tab bar, `frameW` across, `wide` in a landscape lobby. */
export interface TrainRoom {
  room: number;
  frameW: number;
  wide: boolean;
}

/**
 * The tab centred on x = 0 from y = 0 down; `picked` is the node shown in the card. The board
 * shows the whole line on one page where it fits, else a page of valueStep nodes with tabs.
 * In a column the card sits just above the tab bar, the totals between it and the board; a
 * phone tall enough draws the whole line, its rows squeezed as far as MIN_ROW to leave room for
 * what a fully trained line adds up to (so the board does not change with training). A
 * landscape lobby too short for the column, or one whose whole board fits beside the card (a
 * 4:3 frame), puts the card and the totals right of the board instead: the board grows to fill
 * the height (as far as the width allows), the card and the totals stretch to its height.
 */
export function trainTab(save: SaveData, icons: IconSheet, picked: number | null, actions: TrainActions, at: TrainRoom): Container {
  const c = new Container();
  const lines = save.trained > 0 ? statLines(trainingStats(save)) : null;
  const most = statLines(trainingStats({ ...save, trained: NODES })).length;
  const tight = (n: number) => GAP + statsH(n, TIGHT_LINE_H);
  const wideK = (bh: number) => Math.min((at.room - GAP) / bh, (at.frameW - 2 * WIDE_MARGIN - GAP - W) / W);
  // what a column leaves the board's rows under the card and the totals
  const rowsRoom = (stats: number) => at.room - HEAD - BOARD_PAD - GAP - CARD_H - stats;
  const rows = boardRows(NODES);
  const fitRoom = rowsRoom(tight(most));
  const whole = at.wide ? wideK(boardH(NODES)) >= 1 : rowFit(fitRoom - SUMMIT_MIN, rows) !== null;
  const size = whole ? NODES : PAGE;
  let row = BOARD_ROW;
  let summit = SUMMIT;
  if (whole && !at.wide) {
    // the rows first (to BOARD_ROW), then the summit band takes what is left
    const free = rowsRoom(lines ? tight(lines.length) : 0);
    row = rowFit(free - SUMMIT_MIN, rows)!;
    summit = Math.min(SUMMIT, free - rows * row);
  } else if (!at.wide) {
    // a page in a column: its flights spread out to fill it, as the whole line would
    row = Math.min(TALL_ROW, Math.max(BOARD_ROW, (fitRoom - SUMMIT) / boardRows(PAGE)));
  }
  const bh = boardH(size, row, summit);
  const shown = picked ?? nextNode(save)?.n ?? null;
  const page = shown === null ? pageCount(NODES, size) - 1 : boardPage(shown, size);
  const board = boardView(save, icons, shown, page, size, row, summit, actions);
  if (at.wide && (whole || bh + GAP + CARD_H + (lines ? GAP + statsH(lines.length) : 0) > at.room)) {
    const k = Math.max(1, wideK(bh));
    const tall = Math.max(bh * k, CARD_H + (lines ? GAP + statsH(lines.length) : 0));
    const top = Math.max(0, (at.room - tall) / 2);
    const left = -(W * k + GAP + W) / 2;
    board.scale.set(k);
    board.position.set(left + (W * k) / 2, top + tall / 2);
    c.addChild(board);
    const x = left + W * k + GAP + W / 2;
    // nothing trained yet: the card alone, beside the board's middle; no card of dashes
    const card = nodeCard(save, icons, shown, actions);
    card.position.set(x, lines ? top + CARD_H / 2 : top + tall / 2);
    c.addChild(card);
    if (lines) {
      const h = tall - CARD_H - GAP;
      // the rows spread down the stretched panel, up to twice as far apart
      const n = Math.max(1, Math.ceil(lines.length / 2));
      const stats = statsPanel(t('train.total'), lines, h, W, Math.min(2 * LINE_H, (h - 150) / n));
      stats.position.set(x, top + CARD_H + GAP + h / 2);
      c.addChild(stats);
    }
    return c;
  }
  board.position.set(0, bh / 2);
  c.addChild(board);
  // the card just above the tab bar (right under the board when the room is short of the column)
  const bottom = Math.max(at.room, bh + GAP + CARD_H + (lines ? tight(lines.length) : 0));
  const card = nodeCard(save, icons, shown, actions);
  card.position.set(0, bottom - CARD_H / 2);
  c.addChild(card);
  // nothing trained yet: no card of dashes; else the totals centred between the board and the card
  if (lines) {
    const free = bottom - CARD_H - bh - 2 * GAP;
    const n = Math.max(1, Math.ceil(lines.length / 2));
    const lineH = Math.max(TIGHT_LINE_H, Math.min(2 * LINE_H, (free - 150) / n));
    const stats = statsPanel(t('train.total'), lines, Math.min(free, statsH(lines.length, lineH)), W, lineH);
    stats.position.set(0, bh + GAP + free / 2);
    c.addChild(stats);
  }
  return c;
}

/**
 * The board centred on (0, 0): the night mountain, its title on a lacquer plaque (with the page
 * tabs when the line takes more than one page of `size` nodes), then page `page`'s stairway of
 * nodes, rows `row` apart. The ×2 of the stretch after the first valueStep nodes hangs on the
 * shrine gate at the landing where it begins (the line's foot page shows it at its top).
 */
function boardView(save: SaveData, icons: IconSheet, shown: number | null, page: number, size: number, row: number, summit: number,
  actions: TrainActions): Container {
  const pages = pageCount(NODES, size);
  const { first, last } = pageRange(page, size, NODES);
  const h = boardH(size, row, summit);
  const c = new Container();
  c.addChild(panel(W, h));
  const stair: StairSpec = { rows: boardRows(last - first + 1), row, flight0: (first - 1) / BOARD_COLS, flights: boardRows(NODES) };
  const top = -h / 2 + HEAD + summit;
  // a gate at the landing where each stretch of bigger values starts, when it is on this page
  const gates = gateRows(PAGE, NODES, stair);
  const m: MountainSpec = {
    w: W,
    h,
    top,
    stair,
    lit: Math.max(0, Math.min(save.trained, last) - first + 1),
    summit: last === NODES,
    whole: pages === 1,
    gates: gates.map((g) => g.row),
  };
  c.addChild(mountainBack(icons, m));
  const head = label(t('train.progress', { n: save.trained, total: NODES }), 56, COLORS.saffron);
  head.y = -h / 2 + 62;
  const plaque = c.addChild(new Graphics());
  c.addChild(head);
  if (pages > 1) {
    // the title moves left for the page tabs on the right
    const tabs = pageTabs(save, page, pages, actions);
    tabs.position.set(W / 2 - 40 - tabs.width, -h / 2 + 62);
    fit(head, W - 160 - tabs.width);
    head.anchor.set(0, 0.5);
    head.x = -W / 2 + 70;
    c.addChild(tabs);
  }
  if (pages === 1) {
    // one page: the plaque on the right, as wide as the band beside the summit temple (and its
    // drum) where the squeezed temple rises into the title band, else the whole band
    const temple = templeBox(m);
    const left = temple && temple.top < head.y + PLAQUE_H / 2 + 8 ? Math.max(-W / 2 + 40, temple.right + 16) : -W / 2 + 40;
    fit(head, W / 2 - 40 - left - 64, PLAQUE_H - 10);
    head.x = W / 2 - 40 - (head.width + 64) / 2;
  }
  // a lacquer plaque under the title, over the night sky
  const pw = head.width + 64;
  const px = pages > 1 ? head.x - 32 : head.x - pw / 2;
  plaque.roundRect(px, head.y - PLAQUE_H / 2, pw, PLAQUE_H, 16).fill(TEMPLE.lacquerDeep).stroke({ color: TEMPLE.outline, width: 5 })
    .roundRect(px + 7, head.y - PLAQUE_H / 2 + 7, pw - 14, PLAQUE_H - 14, 11).stroke({ color: TEMPLE.goldLeaf, width: 3 });
  c.addChild(mountainSteps(m));
  const place = (n: number) => n - first + 1;
  const at = (n: number) => {
    const p = stairPos(place(n), stair);
    return { x: p.x, y: top + p.y };
  };
  const link = (n: number) => stairLink(place(n), stair).map((p) => ({ x: p.x, y: top + p.y }));
  const next = nextNode(save)?.n ?? null;
  // smaller toward the peak: the nodes, their halos and their pops
  const scale = (n: number) => nodeScale(stair.flight0 + Math.floor((place(n) - 1) / BOARD_COLS), stair.flights);
  const road = { first, last, trained: save.trained, at, link, r: NODE_R, scale,
    color: (n: number) => STAT_COLOR[trainNode(n).stat] ?? COLORS.dim };
  // the road along the steps under the nodes: gold leaf as far as the training has come, a groove beyond
  const under = c.addChild(roadView(road));
  const views = new Map<number, Container>();
  for (let n = first; n <= last; n++) {
    const node = nodeView(icons, trainNode(n).stat, n <= save.trained ? 'trained' : n === next ? 'next' : 'future',
      n === shown && n !== next);
    // smaller toward the peak, on the inner container: roadLights pops the outer one
    node.children[0].scale.set(scale(n));
    node.position.copyFrom(at(n));
    node.eventMode = 'static';
    node.cursor = 'pointer';
    node.on('pointertap', () => actions.pick(n));
    views.set(n, c.addChild(node));
  }
  // the walking spark and a just-trained node's moment, over the nodes
  c.addChild(roadLights(road, next, views, under));
  // each gate's ×2 (×3, ...) over the nodes, so the next one's ring does not hide it
  for (const { row, after } of gates) {
    const g = gateAt(m, row);
    const chip = timesChip(valueTimes(after + 1), 48);
    chip.position.set(g.x, g.y - 88);
    c.addChild(chip);
  }
  return c;
}

/** The page tabs from x 0 rightwards, centred on y 0: the shown one lit, the later ones with their ×2 chip. */
function pageTabs(save: SaveData, page: number, pages: number, actions: TrainActions): Container {
  const c = new Container();
  const next = nextNode(save)?.n ?? null;
  let x = 0;
  for (let p = 0; p < pages; p++) {
    const { first, last } = pageRange(p, PAGE, BALANCE.training.nodes);
    const on = p === page;
    const l = label(t('train.page', { from: first, to: last }), 48, on ? COLORS.outline : COLORS.text);
    l.anchor.set(0.5);
    // a later page's ×2 inside its tab, after the range
    const chip = valueTimes(first) > 1 ? timesChip(valueTimes(first), 48) : null;
    const inner = l.width + (chip ? TAB_CHIP_GAP + chip.width : 0);
    const w = inner + 44;
    const tab = new Container();
    tab.addChild(
      new Graphics().roundRect(-w / 2, -42, w, 84, 42).fill(on ? COLORS.saffron : SLOT).stroke({ color: on ? COLORS.outline : ROAD,
        width: 5 }),
      l,
    );
    l.x = (l.width - inner) / 2;
    if (chip) {
      chip.x = (inner - chip.width) / 2;
      tab.addChild(chip);
    }
    tab.x = x + w / 2;
    x += w + 12;
    // a page's tab shows the next node when the line is on that page, else the page's first
    tab.eventMode = 'static';
    tab.cursor = 'pointer';
    tab.on('pointertap', () => actions.pick(next !== null && next >= first && next <= last ? null : first));
    c.addChild(tab);
  }
  return c;
}

type NodeState = 'trained' | 'next' | 'future';

/**
 * One node, drawn on an inner container (its depth scale): trained full colour on a paper disc, the next
 * bigger and ringed, the rest grey on stone.
 */
function nodeView(icons: IconSheet, stat: TrainStat, state: NodeState, picked: boolean): Container {
  const outer = new Container();
  const c = outer.addChild(new Container());
  const r = state === 'next' ? NEXT_R : NODE_R;
  const color = STAT_COLOR[stat] ?? COLORS.dim;
  if (picked) c.addChild(new Graphics().circle(0, 0, r + 12).stroke({ color: 0xffffff, width: 6 }));
  if (state === 'next') {
    // a saffron glow and ring breathing round the badge, so the next step finds the eye
    const halo = glow(r * 2, r * 2, COLORS.saffron, { steps: 3, spread: 12, alpha: 0.7, round: true });
    const ring = new Graphics().circle(0, 0, r + 8).stroke({ color: COLORS.saffron, width: 7 });
    ring.onRender = () => {
      const p = ringPulse(performance.now() / 1000);
      ring.scale.set(p.scale);
      ring.alpha = p.alpha;
      halo.alpha = 1.25 - p.alpha;
      halo.scale.set(2 - p.scale);
    };
    c.addChild(halo, ring);
  }
  const disc = new Graphics().circle(0, 0, r);
  // a node ahead: dark stone with a faint rim in its stat's colour, so the line reads as a pattern
  if (state === 'future')
    disc.fill(STONE).stroke({ color: shade(color, -0.45), width: 5 }).circle(0, 0, r + 3).stroke({ color: TEMPLE.outline, width: 3 });
  else if (state === 'next') disc.fill(TEMPLE.paperLit).stroke({ color: COLORS.saffron, width: 9 });
  else
    disc.fill(TEMPLE.paperLit).stroke({ color: TEMPLE.goldLeaf, width: 6 }).circle(0, 0, r + 4).stroke({ color: TEMPLE.outline, width: 4 });
  c.addChild(disc);
  const icon = statIcon(icons, stat, r * 1.5);
  if (icon) {
    if (state === 'future') lockedLook(icon, true);
    c.addChild(icon);
  }
  return outer;
}

function nodeCard(save: SaveData, icons: IconSheet, n: number | null, actions: TrainActions): Container {
  const c = new Container();
  c.addChild(panel(W, CARD_H));
  if (n === null) {
    c.addChild(label(t('train.done'), 56, COLORS.saffron));
    return c;
  }
  const node = trainNode(n);
  const bought = n <= save.trained;
  const isNext = n === save.trained + 1;
  // past the first stretch a node adds that many times more: its ×2 by the stat
  const times = valueTimes(n);
  const chip = times > 1 && node.stat !== 'revive' ? timesChip(times, 48) : null;
  const what = fit(label(statText(node.stat, node.value), 64, STAT_COLOR[node.stat] ?? COLORS.text), 760 - (chip ? chip.width + 24 : 0));
  what.y = -110;
  const icon = statIcon(icons, node.stat, 96);
  if (icon) {
    // the icon, the stat and its ×2 as one centred line
    const w = 96 + 24 + what.width + (chip ? 24 + chip.width : 0);
    icon.position.set(-w / 2 + 48, -110);
    what.x = -w / 2 + 120 + what.width / 2;
    c.addChild(icon);
  } else if (chip) what.x = -(24 + chip.width) / 2;
  const sub = label(`#${n} · ${t('lobby.level', { level: node.level })}`, 48, COLORS.dim);
  sub.y = -30;
  c.addChild(what, sub);
  if (chip) {
    chip.position.set(what.x + what.width / 2 + 24 + chip.width / 2, -110);
    c.addChild(chip);
  }
  if (bought) return c;
  const block = isNext ? trainBlock(save) : 'level';
  const ok = isNext && block === null;
  const text = block === 'level' && save.level < node.level
    ? t('train.needLevel', { level: node.level })
    : `${t('train.buy')}  ${formatAmount(node.cost)}`;
  const b = button(text, 620, 140, () => {
    if (ok) {
      trainTapped(n);
      actions.train();
    } else if (isNext && block === 'copper') actions.toast(t('gear.noCopper'));
    // the level is the player's, the one under his name in the top bar: say so, and how it grows
    else if (isNext && block === 'level') actions.toast(t('train.levelHint'));
    else if (!isNext) actions.pick(null);
  }, { fill: ok ? COLORS.saffron : COLORS.panelLocked, textFill: ok ? COLORS.outline : COLORS.dim });
  b.y = 95;
  c.addChild(b);
  return c;
}
