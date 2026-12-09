import { ColorMatrixFilter, Container, Graphics } from 'pixi.js';
import { BALANCE } from '../../meta/balance';
import { track } from '../../meta/progress';
import { chestsWaiting } from '../../meta/progressChests';
import type { SaveData } from '../../meta/save';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { badge } from '../widgets/badges';
import { COLORS } from '../widgets/colors';
import { label } from '../widgets/text';
import { THEME } from '../../theme';
import { TEMPLE } from '../widgets/palette';
import { paperLantern } from '../widgets/paperLantern';
import { BEAD_D, chestBeads } from './chestBeads';

/**
 * The five progress chests of a chapter over their waves, on the lobby's chapter card: one a run
 * reached waits lit, with a red badge, until a tap opens it (`open` with its index); an opened one is
 * dimmed with a tick; one not reached yet is a muted red, so five of them do not outshout PLAY.
 * The monk's chests hang on a cord of prayer beads lit up to the chapter's best wave, and an opened
 * one carries a lit paper lantern instead of the tick (docs/art-direction.md sections 6 and 13).
 */
/** The chests' spacing along the row. */
const SPACING = 160;

let muted: ColorMatrixFilter | null = null;
function mute(): ColorMatrixFilter {
  if (!muted) {
    muted = new ColorMatrixFilter();
    muted.saturate(-0.65, true);
    muted.brightness(0.88, true);
  }
  return muted;
}

export function chestRow(save: SaveData, chapter: number, icons: IconSheet, open: (index: number) => void): Container {
  const row = new Container();
  const waiting = chestsWaiting(save, chapter, save.hard);
  const { chests, best } = track(save, save.hard);
  const reached = chests[chapter - 1];
  const temple = THEME !== 'corgi';
  if (temple) row.addChild(beadCord(BALANCE.chests.map((c) => c.wave), best[chapter - 1] ?? 0));
  BALANCE.chests.forEach((c, i) => {
    const x = (i - 2) * SPACING;
    const ready = (waiting & (1 << i)) !== 0;
    const got = !ready && (reached & (1 << i)) !== 0;
    if (ready)
      row.addChild(
        new Graphics().circle(x, 50, 70).fill({ color: COLORS.saffron, alpha: 0.35 }).stroke({ color: COLORS.saffron, width: 6 }),
      );
    const chest = iconSprite(icons, 'chest', ready ? 112 : 96);
    if (chest) {
      chest.position.set(x, 50);
      if (got) chest.alpha = 0.4;
      else if (!ready) chest.filters = [mute()];
      row.addChild(chest);
    }
    if (ready) {
      row.addChild(badge(x + 50, 0, 1));
      const hit = new Graphics().circle(x, 60, 80).fill({ color: 0, alpha: 0.001 });
      hit.eventMode = 'static';
      hit.cursor = 'pointer';
      hit.on('pointertap', () => open(i));
      row.addChild(hit);
    }
    if (got && temple) {
      const lantern = paperLantern(34, 44, 30, { glow: false });
      lantern.position.set(x + 44, -8);
      row.addChild(lantern);
    } else if (got) {
      row.addChild(new Graphics().moveTo(x - 22, 50).lineTo(x - 4, 68).lineTo(x + 28, 30)
        .stroke({ color: COLORS.outline, width: 22, cap: 'round', join: 'round' })
        .moveTo(x - 22, 50).lineTo(x - 4, 68).lineTo(x + 28, 30)
        .stroke({ color: COLORS.jade, width: 12, cap: 'round', join: 'round' }));
    }
    const wave = label(String(c.wave), 48, got ? COLORS.dim : COLORS.text, { stroke: { color: COLORS.outline, width: 8 } });
    wave.position.set(x, 116);
    row.addChild(wave);
  });
  return row;
}

/** The cord through the chests' middles (y 50) and the beads between them, lit gold up to `best`. */
function beadCord(waves: number[], best: number): Graphics {
  const ends = ((waves.length - 1) / 2) * SPACING + 60;
  const g = new Graphics()
    .moveTo(-ends, 50).lineTo(ends, 50).stroke({ color: COLORS.outline, width: 10, cap: 'round' })
    .moveTo(-ends, 50).lineTo(ends, 50).stroke({ color: TEMPLE.vermilion, width: 4, cap: 'round' });
  for (const b of chestBeads(waves, best, SPACING)) {
    g.circle(b.x, 50, BEAD_D / 2).fill(b.lit ? TEMPLE.goldLeaf : TEMPLE.lacquerUnlit).stroke({ color: COLORS.outline, width: 4 });
    if (b.lit) g.circle(b.x - 3, 46, 3).fill({ color: 0xffffff, alpha: 0.7 });
  }
  return g;
}
