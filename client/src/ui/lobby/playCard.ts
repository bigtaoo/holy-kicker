import { Container, Graphics } from 'pixi.js';
import type { RelicId } from '@hk/engine';
import { t } from '../../i18n';
import { chosenForm, MASTERED, rankOf } from '../../meta/mastery';
import { unlockedRelics } from '../../meta/progress';
import type { SaveData } from '../../meta/save';
import { THEME } from '../../theme';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { formName } from '../gear/formText';
import { masteryRim } from '../gear/masteryRim';
import { COLORS, shade } from '../widgets/colors';
import { moonGateBack, moonGateLip } from '../widgets/moonGate';
import { TEMPLE } from '../widgets/palette';
import { fit, label } from '../widgets/text';

// The Play tab's pieces around the chapter card (lobbyPlayTab.ts, chapterCard.ts): its
// colours and the relic row at the monk's feet.

const RELIC_R = 60;
/** The monk's relic gates: the night inside and the lacquer ring round it, together as wide as the corgi's badge. */
const GATE_RING = 12;
const GATE_IN = RELIC_R - GATE_RING;

/**
 * The chapter card's colours: warm parchment for the monk on the bright courtyard; for the corgi
 * the lobby's dark slate with saffron, like its top bar and buttons, as a light grey card looked
 * cold on the sand. Its title is outlined white, the other words plain: `quiet` the status, `accent`
 * the lines under it; `starOff` fills a star not won yet.
 */
export const CARD = THEME === 'corgi'
  ? { fill: COLORS.panel, quiet: COLORS.dim, accent: COLORS.saffron, starOff: shade(COLORS.panel, -0.45) }
  : { fill: 0xf2e2bf, quiet: 0x7a6248, accent: 0xb4501c, starOff: undefined };
/** The round badges on the courtyard (relics, the side rails): light, greyer when out of reach. */
export const BADGE = THEME === 'corgi' ? { fill: 0xe6edf1, off: 0xb4bec6 } : { fill: CARD.fill, off: 0xc4b496 };
/** The outline that keeps a light word readable on the light card. */
export const CARD_STROKE = { stroke: { color: COLORS.outline, width: 10 } };
/**
 * The relic for the next run, top at 0: its name (and its form's, docs/mastery.md Part 2), then
 * one badge per relic the player has, each with its mastery: pips for ranks 1 and 2, a gold rim
 * once mastered. Tapping the chosen badge opens its forms (`forms`, formPanel.ts).
 */
/** `maxW`: the room between the rails' labels; a head too wide for it drops its 'Relic:' and then shrinks. */
export function relicRow(save: SaveData, icons: IconSheet, select: (id: RelicId) => void, maxW = Infinity, forms?: () => void): Container {
  const row = new Container();
  const chosen = save.relic;
  // straight on the courtyard, outlined like the HUD's words, so the picture shows between the badges
  const stroke = { stroke: { color: COLORS.outline, width: 10 } };
  const form = chosenForm(save, chosen);
  const name = form ? `${t(`relic.${chosen}.name`)} · ${formName(chosen, form)}` : t(`relic.${chosen}.name`);
  let head = label(`${t('lobby.relic')}: ${name}`, 48, COLORS.text, stroke);
  if (head.width > maxW) head = fit(label(name, 48, COLORS.text, stroke), maxW);
  head.y = 48;
  const open = unlockedRelics(save);
  row.addChild(head);
  // only the relics the player has: the locked ones wait for the results screen that opens them
  open.forEach((id, i) => {
    const c = new Container();
    c.position.set((i - (open.length - 1) / 2) * (RELIC_R * 2 + 40), 160);
    const rank = rankOf(save, id);
    const icon = iconSprite(icons, id, RELIC_R * 1.5);
    if (THEME !== 'corgi') {
      // a moon gate each (docs/art-direction.md section 6): the chosen one in moonlight with a
      // gold-leaf lip, the others bronze; a mastered relic's ring is gold
      const on = id === chosen;
      const look = { ring: GATE_RING, glow: on ? 10 : 0, glowAlpha: 0.6, lip: on ? TEMPLE.goldLeaf : TEMPLE.bronze };
      c.addChild(moonGateBack(GATE_IN, look));
      if (rank >= MASTERED) c.addChild(masteryRim(GATE_IN + GATE_RING / 2 + 1, 8));
      if (icon) c.addChild(icon);
      c.addChild(moonGateLip(GATE_IN, look));
    } else {
      if (rank >= MASTERED) c.addChild(masteryRim(RELIC_R + 8, 8));
      c.addChild(new Graphics().circle(0, 0, RELIC_R).fill(BADGE.fill)
        .stroke({ color: id === chosen ? COLORS.saffron : COLORS.outline, width: id === chosen ? 10 : 6 }));
      if (icon) c.addChild(icon);
    }
    if (rank > 0 && rank < MASTERED) c.addChild(rankPips(rank));
    c.label = `relic_${id}`; // tests find the badge by it
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.on('pointertap', () => {
      if (id !== chosen) select(id);
      else forms?.();
    });
    row.addChild(c);
  });
  return row;
}

/** A relic's rank as gold pips at its badge's foot, out of the two that open forms. */
function rankPips(rank: number): Graphics {
  const g = new Graphics();
  for (let k = 0; k < MASTERED - 1; k++) {
    g.circle((k - 0.5) * 30, RELIC_R + 4, 11).fill(k < rank ? COLORS.gold : BADGE.off).stroke({ color: COLORS.outline, width: 4 });
  }
  return g;
}
