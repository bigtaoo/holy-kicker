import type { Container, Text } from 'pixi.js';
import { formatAmount } from '../../i18n';
import { entrances } from '../motion/clock';
import { outCubic } from '../motion/ease';
import { drive } from '../motion/nodeTween';
import { badgeHop, GAIN_BUMP, ROLL, SPEND, spendFloat } from './lobbyMotionTiming';
import { COLORS } from '../widgets/colors';
import { label } from '../widgets/text';

// The top bar's purse in motion: when the copper or jade changes outside a reward flight (which
// counts its own landing, rewardFlightView.ts), the number rolls to the new amount; a spend floats
// its amount down from the counter, a gain bumps the coin. Kept across lobbies, so coming back
// from a run the counter rolls up to what the run brought in.

type Kind = 'copper' | 'jade';

export interface Purse {
  /** The top bar, with its `amount_<kind>` texts and `coin_<kind>` icons. */
  bar: Container;
  copper: number;
  jade: number;
  /** A reward flight is counting this kind already. */
  flying(kind: Kind): boolean;
}

/** The amounts the last lobby showed; null before the first. */
let last: Record<Kind, number> | null = null;
/** Each counter's roll and the last spend, as the clock keys them. */
const rolls: Partial<Record<Kind, { from: number; to: number }>> = {};
const spends: Partial<Record<Kind, number>> = {};

const rollKey = (kind: Kind) => `lobby:roll:${kind}`;
const spendKey = (kind: Kind) => `lobby:spend:${kind}`;
const gainKey = (kind: Kind) => `lobby:gain:${kind}`;

/** What `kind`'s counter shows now, mid-roll or not. */
function showing(kind: Kind, fallback: number): number {
  const r = rolls[kind];
  if (!r) return fallback;
  return Math.round(r.from + (r.to - r.from) * outCubic(entrances.progress(rollKey(kind), ROLL)));
}

/** Starts a roll where the amounts changed and puts every move under way on the rebuilt bar. */
export function purse(p: Purse): void {
  for (const kind of ['copper', 'jade'] as const) {
    const to = p[kind];
    const was = last?.[kind];
    if (was !== undefined && was !== to && !p.flying(kind)) {
      rolls[kind] = { from: showing(kind, was), to };
      entrances.start(rollKey(kind));
      if (to < was) {
        spends[kind] = was - to;
        entrances.start(spendKey(kind));
      } else entrances.start(gainKey(kind));
    } else if (p.flying(kind)) delete rolls[kind];
    move(p.bar, kind, to);
  }
  last = { copper: p.copper, jade: p.jade };
}

/** The lowest of the bar's counters' centres (`fallback` when it has none). */
function lowestAmount(bar: Container, fallback: number): number {
  const ys = (['copper', 'jade'] as const).map((k) => bar.getChildByLabel(`amount_${k}`)?.y ?? fallback);
  return Math.max(fallback, ...ys);
}

function move(bar: Container, kind: Kind, to: number): void {
  const text = bar.getChildByLabel(`amount_${kind}`) as Text | null;
  const roll = rolls[kind];
  if (text && roll && roll.to === to) {
    const step = (): boolean => {
      text.text = formatAmount(showing(kind, to));
      return entrances.progress(rollKey(kind), ROLL) >= 1;
    };
    if (!step()) drive(text, step);
  }
  const coin = bar.getChildByLabel(`coin_${kind}`);
  if (coin) {
    const s = coin.scale.x;
    const step = (): boolean => {
      const p = entrances.progress(gainKey(kind), GAIN_BUMP);
      coin.scale.set(s * badgeHop(p));
      return p >= 1;
    };
    if (!step()) drive(coin, step);
  }
  const spent = spends[kind];
  if (text && spent && entrances.progress(spendKey(kind), SPEND) < 1) {
    const float = label(`−${formatAmount(spent)}`, 48, kind === 'copper' ? COLORS.copper : COLORS.jade, {
      stroke: { color: COLORS.outline, width: 8 },
    });
    float.anchor.set(1, 0.5);
    float.eventMode = 'none';
    // under the lowest counter: the top bar stacks the two for a long name (lobbyBars.ts purse)
    const x = text.x, y = lowestAmount(bar, text.y) + 60;
    bar.addChild(float);
    const step = (): boolean => {
      const p = entrances.progress(spendKey(kind), SPEND);
      const o = spendFloat(p);
      float.position.set(x, y + o.dy);
      float.alpha = o.alpha;
      float.visible = p < 1;
      return p >= 1;
    };
    if (!step()) drive(float, step);
  }
}
