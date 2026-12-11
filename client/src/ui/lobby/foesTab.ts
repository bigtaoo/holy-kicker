import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { FOE_HOME, FOE_IDS, foeRank, mergeFoes, type FoeId } from '../../meta/foes';
import { choices } from '../panels/optionRows';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { panel } from '../widgets/panel';

// The Codex tab's Enemies view (docs/design.md "Monster codex"): only the enemies the player has
// met, a page per map they were met on (turned with ‹ and ›, no scrolling, so a pad reaches every
// cell), one cell per enemy with its name, an elite's in saffron and a boss's in gold. Tapping a
// cell shows it below (beside the grid in a landscape lobby): name, rank, one line and its map.

const GAP = 16;
const HEAD_H = 110;
const NAV_H = 130;
const COLS = 2;
const WIDE_COLS = 3;
const CELL_W = 473;
const WIDE_CELL_W = 419;
const CELL_H = 130;
const CELL_MIN = 96;
const DETAIL_H = 320;
const DETAIL_W = 720;

export type CodexView = 'evolutions' | 'enemies' | 'synergies';
const VIEWS: readonly CodexView[] = ['evolutions', 'enemies', 'synergies'];
const viewName = (v: CodexView, evolved: { n: number; total: number }, met: number): string =>
  v === 'evolutions'
    ? t('codex.title', evolved)
    : v === 'enemies'
    ? t('foes.title', { n: met, total: FOE_IDS.length })
    : t('synergy.title');

/** The Codex's title row: Codex n/total (the evolutions) | Enemies n/total | Synergies, the shown view lit. */
export function codexSwitch(view: CodexView, evolved: { n: number; total: number }, met: number, width: number,
  pick: (v: CodexView) => void): Container {
  // each button as wide as its name asks, so a long one (Enemies 12/45) is not squeezed by a short one
  const weights = VIEWS.map((v) => {
    const l = label(viewName(v, evolved, met), 48);
    const w = l.width + 56;
    l.destroy();
    return w;
  });
  const row = choices(VIEWS, (v) => viewName(v, evolved, met), view, (v) => {
    if (v !== view) pick(v);
  }, width, 96, weights);
  row.children.forEach((b, i) => (b.label = `codex:${VIEWS[i]}`));
  return row;
}

export interface FoesView {
  /** The page shown: an index into the maps an enemy was met on. */
  page: number;
  pick: FoeId | null;
}

/** The maps with a met enemy, in order: the view's pages. */
export function foePages(seen: readonly FoeId[]): number[] {
  return [...new Set(mergeFoes(seen).map((id) => FOE_HOME[id]))].sort((a, b) => a - b);
}

/** An enemy's name: a boss's is its bar's. */
export function foeName(id: FoeId): string {
  return foeRank(id) === 'boss' ? t(`boss.${id}` as never) : t(`foe.${id}.name` as never);
}

const mapName = (map: number) => t(`chapter.${map}` as never);

/** The tab's width, the same as the Evolutions view's (codexTab.ts codexWidth). */
export function foesWidth(wide: boolean): number {
  return wide ? WIDE_COLS * (WIDE_CELL_W + GAP) + GAP + DETAIL_W : COLS * (CELL_W + GAP) - GAP;
}

/**
 * The view centred on x = 0 from y = 0 down, at most `room` tall; `head` is the switch to the
 * Evolutions view, drawn in the title row. `set` changes the page or the pick and draws it again.
 */
export function foesTab(seen: readonly FoeId[], head: Container, view: FoesView, set: (v: FoesView) => void, room = Infinity,
  wide = false): Container {
  const c = new Container();
  head.y = HEAD_H / 2 - 10;
  c.addChild(head);
  const width = foesWidth(wide);
  const pages = foePages(seen);
  if (pages.length === 0) {
    const none = fit(label(t('foes.unseen'), 48, COLORS.dim), width - 80);
    none.y = HEAD_H + NAV_H / 2;
    c.addChild(none);
    return c;
  }
  const page = Math.min(Math.max(0, view.page), pages.length - 1);
  const map = pages[page];
  const shown = mergeFoes(seen).filter((id) => FOE_HOME[id] === map);
  c.addChild(nav(map, page, pages.length, width, (d) => set({ page: (page + d + pages.length) % pages.length, pick: null })));

  const cols = wide ? WIDE_COLS : COLS;
  const cellW = wide ? WIDE_CELL_W : CELL_W;
  const rows = Math.ceil(shown.length / cols);
  const top = HEAD_H + NAV_H;
  const below = wide ? GAP : 2 * GAP + DETAIL_H;
  const cellH = Math.max(CELL_MIN, Math.min(CELL_H, Math.floor((room - top - below - (rows - 1) * GAP) / rows)));
  const gridW = cols * (cellW + GAP) - GAP;
  const gridX = wide ? -width / 2 + gridW / 2 : 0;
  shown.forEach((id, i) => {
    const cell = foeCell(id, id === view.pick, cellW, cellH);
    cell.position.set(gridX + (i % cols - (cols - 1) / 2) * (cellW + GAP), top + Math.floor(i / cols) * (cellH + GAP) + cellH / 2);
    cell.on('pointertap', () => set({ page, pick: id }));
    c.addChild(cell);
  });
  const gridH = rows * cellH + (rows - 1) * GAP;
  const pick = view.pick && shown.includes(view.pick) ? view.pick : null;
  const detail = wide ? foeDetail(pick, DETAIL_W, Math.max(gridH, DETAIL_H)) : foeDetail(pick, width, DETAIL_H);
  if (wide) detail.position.set(width / 2 - DETAIL_W / 2, top + Math.max(gridH, DETAIL_H) / 2);
  else detail.y = top + gridH + 2 * GAP + DETAIL_H / 2;
  c.addChild(detail);
  return c;
}

/** ‹ the map's name and the page › */
function nav(map: number, page: number, total: number, width: number, turn: (d: number) => void): Container {
  const row = new Container();
  row.y = HEAD_H + NAV_H / 2 - 10;
  const prev = button('‹', 140, 100, () => turn(-1), { fill: COLORS.panelLocked });
  const next = button('›', 140, 100, () => turn(1), { fill: COLORS.panelLocked });
  prev.label = 'foes:prev';
  next.label = 'foes:next';
  prev.x = -width / 2 + 70;
  next.x = width / 2 - 70;
  const name = fit(label(`${mapName(map)}  ${page + 1}/${total}`, 56, COLORS.gold), width - 360);
  row.addChild(prev, name, next);
  return row;
}

function foeCell(id: FoeId, selected: boolean, w: number, h: number): Container {
  const cell = new Container();
  const rank = foeRank(id);
  cell.addChild(panel(w, h));
  if (selected)
    cell.addChild(new Graphics().roundRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 22).stroke({ color: COLORS.gold, width: 6 }));
  const colour = rank === 'boss' ? COLORS.gold : rank === 'elite' ? COLORS.saffron : COLORS.text;
  cell.addChild(fit(label(foeName(id), 48, colour), w - 50));
  cell.label = `foe:${id}`;
  cell.eventMode = 'static';
  cell.cursor = 'pointer';
  return cell;
}

/** The picked enemy in a panel `w` x `h`: name and rank, its line, and where it is found. */
function foeDetail(id: FoeId | null, w: number, h: number): Container {
  const c = new Container();
  c.addChild(panel(w, h));
  const max = w - (h > DETAIL_H ? 120 : 60);
  if (!id) {
    c.addChild(fit(label(t('foes.pick'), 48, COLORS.dim), max));
    return c;
  }
  const rank = foeRank(id);
  const tag = rank === 'mob' ? '' : `  ·  ${t(rank === 'boss' ? 'foes.boss' : 'foes.elite')}`;
  const name = fit(label(foeName(id) + tag, 56, COLORS.gold), max);
  name.y = -h / 2 + 56;
  const where = fit(label(t('foes.map', { map: mapName(FOE_HOME[id]) }), 48, COLORS.dim), max);
  where.y = h / 2 - 50;
  const line = label(t(`foe.${id}.line` as never), 48, undefined, { wordWrap: true, wordWrapWidth: max, breakWords: true, lineHeight: 56 });
  const room = where.y - name.y - 100;
  if (line.height > room) line.scale.set(room / line.height);
  line.y = (name.y + where.y) / 2;
  c.addChild(name, line, where);
  return c;
}
