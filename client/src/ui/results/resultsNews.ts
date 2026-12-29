import { Container, Graphics } from 'pixi.js';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import type { Haul } from '../../meta/haul';
import type { Reward } from '../../meta/progress';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { dropName, haulName, TIER_COLORS } from '../gear/gearText';
import type { Part } from './resultsParts';
import { tomorrowText } from './resultsNext';
import { flowRows } from './resultsRows';
import { starRow } from '../widgets/stars';
import { statLines } from '../gear/statText';
import { COLORS, shade } from '../widgets/colors';
import { lanternGlyph } from '../economy/economyBits';
import { label } from '../widgets/text';
import { dyeName } from '../panels/dyePanel';

// The results screen's quieter pieces (ResultsScreen.ts): the record ribbon in the header, and
// the rarer news (chests waiting, a Codex entry, the welcome gift, tomorrow's) as a row of small
// chips, an icon and a few words each in white on a dark pill whose rim carries the meaning's
// colour (copper, jade for what waits, the tier for gear, red for hard mode), instead of a stack
// of coloured sentences competing with the rewards.

/** A gold ribbon with folded tails carrying `text`: the header's "new best" (unfurled by resultsCeremonyView.ts). */
export function ribbon(text: string, size = 48): Container {
  const c = new Container();
  const l = label(text, size, COLORS.outline, {}, true);
  const w = l.width + 70;
  const h = size + 30;
  const tail = h * 0.62;
  const back = shade(COLORS.gold, -0.35);
  const stroke = { color: COLORS.outline, width: 5, join: 'round' as const };
  const g = new Graphics();
  // the tails, folded behind the band and notched
  for (const s of [-1, 1]) {
    const x0 = s * (w / 2 - 20);
    const x1 = s * (w / 2 + tail);
    g.poly([x0, -h / 2 + 14, x1, -h / 2 + 14, x1 - s * tail * 0.45, 14 + 2, x1, h / 2 + 14, x0, h / 2 + 14]).fill(back).stroke(stroke);
  }
  g.roundRect(-w / 2, -h / 2, w, h, 12).fill(COLORS.gold).stroke(stroke);
  // a light edge along the top, the sticker style's one highlight
  g.roundRect(-w / 2 + 12, -h / 2 + 8, w - 24, 6, 3).fill({ color: 0xffffff, alpha: 0.45 });
  c.addChild(g, l);
  return c;
}

interface Chip {
  icon: Container | null;
  text: string;
  rim: number;
}

/** One chip: the icon, then the words, on a dark pill with a coloured rim. */
function chipView({ icon, text, rim }: Chip, maxW: number): Container {
  const c = new Container();
  const ICON = 64;
  const pad = 22;
  const textX = icon ? pad + ICON + 14 : pad + 6;
  const l = label(text, 48, COLORS.text, { wordWrap: true, wordWrapWidth: maxW - textX - pad, breakWords: true, align: 'left' });
  l.anchor.set(0, 0.5);
  const w = textX + l.width + pad;
  const h = Math.max(78, l.height + 24);
  l.position.set(textX - w / 2, 0);
  c.addChild(
    new Graphics().roundRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 39)).fill(shade(COLORS.outline, 0.1)).stroke({ color: rim, width: 4,
      alpha: 0.85 }),
  );
  if (icon) {
    icon.position.set(-w / 2 + pad + ICON / 2, 0);
    c.addChild(icon);
  }
  c.addChild(l);
  return c;
}

/** A gear piece's icon in a small frame of its tier's colour. */
function gearIcon(icons: IconSheet, item: string, tier: number): Container {
  const c = new Container();
  const color = TIER_COLORS[tier];
  c.addChild(new Graphics().roundRect(-32, -32, 64, 64, 12).fill(shade(color, -0.55)).stroke({ color, width: 4 }));
  const s = iconSprite(icons, item, 52);
  if (s) c.addChild(s);
  return c;
}

/** An ended fair's late prize in a few words: its first dye when it gave one, else its first thing. */
export function carriedName(h: Haul): string {
  return h.dyes?.length ? dyeName(BALANCE.dyes.list[h.dyes[0]].id) : haulName(h);
}

/** The news a run brings, as chips; the same facts the lines told (a newcomer hears of the doubling only). */
export function newsChips(r: Reward, doubled: boolean, icons: IconSheet): Chip[] {
  const icon = (id: string) => iconSprite(icons, id, 64);
  const chips: Chip[] = [];
  if (doubled) chips.push({ icon: icon('copper'), text: t('results.doubled'), rim: COLORS.copper });
  // a running event's share of the run (meta/events.ts), a newcomer's too: the lobby's card counts them
  if (r.lanterns) chips.push({ icon: lanternGlyph(60), text: `+${t('event.lanterns.points', { n: r.lanterns })}`, rim: COLORS.saffron });
  // the steps an ended fair still owed, paid as this run's lanterns went to the new one
  if (r.carried)
    chips.push({ icon: lanternGlyph(60), text: t('event.lanterns.carried', { gift: carriedName(r.carried) }), rim: COLORS.gold });
  if (r.bounty && r.bounty > 100)
    chips.push({ icon: icon('copper'), text: t('event.bounty.line', { n: r.bounty - 100 }), rim: COLORS.copper });
  if (r.newcomer) return chips;
  if (r.hardUnlocked) {
    const stars = starRow(3, 24);
    stars.scale.set(0.95);
    chips.push({ icon: stars, text: r.stage ? t('results.hardUnlockedStages', { n: BALANCE.stages.hardStars }) : t('results.hardUnlocked'),
      rim: COLORS.danger });
  }
  for (const id of r.newCodex) chips.push({ icon: icon('codex'), text: t(`evolve.${id}.name`), rim: COLORS.text });
  if (r.grit > 0) chips.push({ icon: icon('train_attack'), text: t('results.grit', { n: r.grit }), rim: COLORS.trim });
  if (r.chests.length > 0) chips.push({ icon: icon('chest'), text: t('gear.count', { n: r.chests.length }), rim: COLORS.jade });
  const gift = r.gift?.drops[0];
  if (gift) {
    chips.push({ icon: gearIcon(icons, gift.item, gift.tier), text: dropName(gift), rim: TIER_COLORS[gift.tier] });
    const stats = r.gift?.gain ? statLines(r.gift.gain) : [];
    if (stats.length > 0) chips.push({ icon: null, text: stats.join('  ·  '), rim: COLORS.dim });
  }
  const tomorrow = r.gift?.next;
  if (tomorrow) chips.push({ icon: icon('daily'), text: t('gift.tomorrow', { gift: haulName(tomorrow) }), rim: COLORS.jade });
  else if (r.tomorrow) chips.push({ icon: icon('daily'), text: tomorrowText(r.tomorrow), rim: COLORS.jade });
  return chips;
}

/** The chips in centred rows `width` wide; null with no news. */
export function newsPart(r: Reward, doubled: boolean, icons: IconSheet, width: number): Part | null {
  const chips = newsChips(r, doubled, icons).map((c) => chipView(c, width));
  if (chips.length === 0) return null;
  const c = new Container();
  const placed = flowRows(chips.map((v) => [v.width, v.height] as [number, number]), width, 18, 16);
  chips.forEach((v, i) => {
    v.position.set(placed.at[i][0], placed.at[i][1]);
    c.addChild(v);
  });
  return [c, placed.height + 10];
}
