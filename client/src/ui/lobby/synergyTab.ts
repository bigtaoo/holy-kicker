import { Container, Graphics } from 'pixi.js';
import { SPELL_IDS, TAG_IDS, TAGS, type PassiveId, type SpellId, type Tag } from '@hk/engine';
import { cardMonk } from '@hk/engine/monkCards';
import { t } from '../../i18n';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { bonusLine, tagName, tierMark } from '../hud/synergyRows';
import { TAG_COLOR, tagGlyph } from '../hud/tagGlyph';
import { COLORS } from '../widgets/colors';
import { fit, label } from '../widgets/text';
import { panel } from '../widgets/panel';

// The Codex tab's Synergies view (docs/cards.md "Codex"): the six tags, never hidden, one cell each
// with its glyph, its name and the cards that carry it; tapping a cell shows both its tiers below
// (beside the grid in a landscape lobby) and the cards' names.

const GAP = 16;
const HEAD_H = 110;
const COLS = 3;
const CELL_W = 310;
const CELL_H = 210;
const ICON = 52;
const DETAIL_W = 720;
const DETAIL_H = 680;
const GOLD = COLORS.gold;

/** Every card that carries `tag`, the spells first, in the engine's order. */
export function tagCards(tag: Tag): (SpellId | PassiveId)[] {
  return (Object.keys(TAGS) as (SpellId | PassiveId)[]).filter((id) => TAGS[id].includes(tag));
}

const rows = Math.ceil(TAG_IDS.length / COLS);
const gridH = rows * CELL_H + (rows - 1) * GAP;
const gridW = COLS * (CELL_W + GAP) - GAP;

/** The view's width: the grid, and in landscape the detail beside it. */
export function synergyWidth(wide: boolean): number {
  return wide ? gridW + GAP * 2 + DETAIL_W : gridW;
}

/** The view's height from its title row down. */
export function synergyHeight(wide: boolean): number {
  return HEAD_H + (wide ? Math.max(gridH, DETAIL_H) : gridH + GAP * 2 + DETAIL_H);
}

/**
 * The view centred on x = 0 from y = 0 down; `head` is the Codex's switch, drawn in the title row,
 * `pick` the tag shown in detail and `set` picks another.
 */
export function synergyTab(head: Container, icons: IconSheet, pick: Tag, set: (tag: Tag) => void, wide = false): Container {
  const c = new Container();
  head.y = HEAD_H / 2 - 10;
  c.addChild(head);
  const total = synergyWidth(wide);
  const gridX = wide ? -total / 2 + gridW / 2 : 0;
  const top = HEAD_H + (wide ? Math.max(0, DETAIL_H - gridH) / 2 : 0);
  TAG_IDS.forEach((tag, i) => {
    const cell = tagCell(tag, icons, tag === pick);
    const col = i % COLS;
    cell.position.set(gridX + (col - (COLS - 1) / 2) * (CELL_W + GAP), top + Math.floor(i / COLS) * (CELL_H + GAP) + CELL_H / 2);
    cell.on('pointertap', () => tag !== pick && set(tag));
    c.addChild(cell);
  });
  const detail = tagDetail(pick, wide ? DETAIL_W : gridW);
  if (wide) detail.position.set(total / 2 - DETAIL_W / 2, HEAD_H + Math.max(gridH, DETAIL_H) / 2);
  else detail.y = HEAD_H + gridH + GAP * 2 + DETAIL_H / 2;
  c.addChild(detail);
  return c;
}

function tagCell(tag: Tag, icons: IconSheet, selected: boolean): Container {
  const cell = new Container();
  cell.label = `synergy:${tag}`;
  cell.addChild(panel(CELL_W, CELL_H));
  if (selected) {
    cell.addChild(
      new Graphics().roundRect(-CELL_W / 2 + 8, -CELL_H / 2 + 8, CELL_W - 16, CELL_H - 16, 22).stroke({ color: GOLD, width: 6 }),
    );
  }
  // the glyph over the name, so the name has the cell's whole width at 48
  const glyph = tagGlyph(tag, 24);
  const name = fit(label(tagName(tag), 48, selected ? GOLD : COLORS.text), CELL_W - 30);
  glyph.y = -CELL_H / 2 + 38;
  name.y = -12;
  // the cards that carry it, small, underneath
  const ids = tagCards(tag);
  const step = Math.min(ICON + 6, (CELL_W - 30) / ids.length);
  ids.forEach((id, i) => {
    const s = iconSprite(icons, id, Math.min(ICON, step - 4));
    if (!s) return;
    s.position.set((i - (ids.length - 1) / 2) * step, 56);
    cell.addChild(s);
  });
  cell.addChild(glyph, name);
  cell.eventMode = 'static';
  cell.cursor = 'pointer';
  return cell;
}

/** The tag's mark for tier `tier` (II, IV) in a pill of its colour. */
function tierPill(tag: Tag, tier: number): Container {
  const c = new Container();
  const text = label(tierMark(tier), 48, COLORS.outline);
  const w = Math.max(84, text.width + 32);
  c.addChild(new Graphics().roundRect(-w / 2, -32, w, 64, 32).fill(TAG_COLOR[tag]).stroke({ color: COLORS.outline, width: 5 }), text);
  return c;
}

/** The picked tag in a panel `w` wide: its name, both tiers each beside its mark, and its cards' names. */
function tagDetail(tag: Tag, w: number): Container {
  const c = new Container();
  c.addChild(panel(w, DETAIL_H));
  const max = w - 120;
  const glyph = tagGlyph(tag, 32);
  const name = fit(label(tagName(tag), 56, GOLD), max - 80);
  const headW = 64 + 16 + name.width;
  glyph.position.set(-headW / 2 + 32, -DETAIL_H / 2 + 60);
  name.position.set(-headW / 2 + 80 + name.width / 2, glyph.y);
  c.addChild(glyph, name);
  let y = glyph.y + 56;
  const wrap = (width: number) => ({ wordWrap: true, wordWrapWidth: width, breakWords: true, lineHeight: 56 });
  for (const tier of [1, 2]) {
    const pill = tierPill(tag, tier);
    const line = label(bonusLine(tag, tier), 48, COLORS.text, wrap(max - 120));
    line.anchor.set(0, 0);
    line.position.set(-max / 2 + 120, y);
    pill.position.set(-max / 2 + 48, y + 30);
    c.addChild(pill, line);
    y += Math.max(70, line.height) + 16;
  }
  const names = tagCards(tag).map((id) => cardName(id)).join(t('common.listSep'));
  const cards = label(names, 48, COLORS.dim, wrap(max));
  const room = DETAIL_H / 2 - 30 - y;
  if (cards.height > room) cards.scale.set(Math.max(0.1, room / cards.height));
  cards.anchor.set(0.5, 0);
  cards.y = y;
  c.addChild(cards);
  return c;
}

/** A card's name; a monk's own card names its monk too (docs/monk-personality.md). */
function cardName(id: SpellId | PassiveId): string {
  if (SPELL_IDS.includes(id as SpellId)) return t(`spell.${id as 'palm'}.name`);
  const name = t(`passive.${id as 'eye'}.name`);
  const monk = cardMonk(id);
  return monk ? t('monk.codexOnly', { name, monk: t(`monk.${monk}.name`) }) : name;
}
