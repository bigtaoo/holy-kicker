import { clamp01, outBack, outCubic } from '../motion/ease';
import { CEREMONY, GLOW_TIER } from '../results/resultsCeremony';
import type { UiCue } from '../widgets/uiSound';

// The opening of a chest or the daily gift before its haul shows (haulPanel.ts): the chest drops
// in, shakes harder and harder, squashes and pops its lid off in a burst of rays and sparks, then
// the box opens and what it paid bursts out of the chest one row at a time; each piece of gear
// lands on its plain back and turns over, a fine one with a glow. A patrol pays without a chest:
// its box pops at once and the rows rise in. All of it a function of the seconds since the haul
// came up, so a relayout shows the same moment and a tap can jump to the end.

export const HAUL = {
  /** Seconds the chest takes to drop in, then to shake (with this many kicks). */
  drop: 0.16,
  shake: 0.5,
  kicks: 3,
  /** Seconds the lid flies, the burst lasts, and the chest takes to dissolve once the box is up. */
  lid: 0.45,
  burst: 0.55,
  fade: 0.12,
  /** Seconds the flash at the seam lasts. */
  flash: 0.28,
  /** Seconds from the pop to the box opening, and from the box to the first row. */
  box: 0.06,
  first: 0.12,
  /** Seconds between two rows (all out within the cap) and a row's flight. */
  step: 0.09,
  cap: 0.6,
  fly: 0.3,
};

export interface HaulInput {
  /** Whether a chest opens first (a chest or the gift; not a patrol). */
  chest: boolean;
  /** The rows top to bottom: the currency lines first, then the gear with its tier. */
  lines: number;
  tiers: readonly number[];
}

export interface HaulPlan {
  chest: boolean;
  /** When the lid pops (null without a chest), the box opens, each row starts out, each tile turns. */
  pop: number | null;
  box: number;
  rows: number[];
  flips: number[];
  tiers: readonly number[];
  lines: number;
  end: number;
}

export function haulPlan(o: HaulInput): HaulPlan {
  const pop = o.chest ? HAUL.drop + HAUL.shake : null;
  const box = pop === null ? 0 : pop + HAUL.box;
  const n = o.lines + o.tiers.length;
  const rows = Array.from({ length: n }, (_, i) => box + HAUL.first + Math.min(HAUL.cap, i * HAUL.step));
  const flips = o.tiers.map((_, i) => rows[o.lines + i]! + HAUL.fly * 0.7);
  const end = Math.max(box + HAUL.first, ...rows.map((r) => r + HAUL.fly), ...flips.map((f) => f + CEREMONY.flip),
    pop === null ? 0 : pop + HAUL.burst);
  return { chest: o.chest, pop, box, rows, flips, tiers: o.tiers, lines: o.lines, end };
}

export interface ChestPose {
  sx: number;
  sy: number;
  rot: number;
  /** Logical units up from its place. */
  lift: number;
  alpha: number;
}

/** The chest body at `age`: drop, the growing shake with a squash at its end, the stretch of the pop, then dissolving. */
export function chestPose(age: number, plan: HaulPlan): ChestPose {
  const pop = plan.pop ?? 0;
  if (age < HAUL.drop) {
    const s = 0.4 + 0.6 * outBack(clamp01(age / HAUL.drop), 2);
    return { sx: s, sy: s, rot: 0, lift: 0, alpha: clamp01(age / HAUL.drop * 3) };
  }
  if (age < pop) {
    const u = (age - HAUL.drop) / HAUL.shake;
    const amp = 0.04 + 0.12 * u;
    const squash = clamp01((u - 0.8) / 0.2);
    return { sx: 1 + 0.1 * squash, sy: 1 - 0.18 * squash, rot: amp * Math.sin(u * HAUL.kicks * 2 * Math.PI) * (1 - squash), lift: 0,
      alpha: 1 };
  }
  const p = clamp01((age - pop) / 0.16);
  const stretch = 0.2 * (1 - outCubic(p));
  const out = clamp01((age - plan.box) / HAUL.fade);
  const grow = 1 + 0.3 * outCubic(out);
  return { sx: (1 - stretch * 0.4) * grow, sy: (1 + stretch) * grow, rot: 0, lift: 40 * Math.sin(Math.PI * p), alpha: 1 - out };
}

export interface LidPose {
  dx: number;
  dy: number;
  rot: number;
  alpha: number;
}

/** The lid: on the chest until the pop, then flung up and to the side, spinning, fading as it falls. Null once gone. */
export function lidPose(age: number, plan: HaulPlan): LidPose | null {
  if (plan.pop === null || age < plan.pop) return { dx: 0, dy: 0, rot: 0, alpha: 1 };
  const q = (age - plan.pop) / HAUL.lid;
  if (q >= 1) return null;
  return { dx: 220 * q, dy: -760 * q + 560 * q * q, rot: 1.6 * q, alpha: q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45 };
}

/** The burst's progress 0..1 while it runs from the pop, else null. */
export function haulBurstAt(age: number, plan: HaulPlan): number | null {
  if (plan.pop === null || age < plan.pop || age >= plan.pop + HAUL.burst) return null;
  return (age - plan.pop) / HAUL.burst;
}

/** A row on its way out: how far along (past 1 for a moment as it overshoots), its size and opacity. */
export function rowPose(age: number, at: number): { k: number; scale: number; alpha: number } {
  const p = clamp01((age - at) / HAUL.fly);
  return { k: outBack(p, 1.3), scale: 0.35 + 0.65 * outCubic(p), alpha: clamp01(p * 4) };
}

/** The UI sounds of the beats crossed going from `from` to `to`. */
export function haulCuesBetween(plan: HaulPlan, from: number, to: number): UiCue[] {
  const hit = (t: number | null | undefined) => t !== null && t !== undefined && t >= from && t < to;
  const cues: UiCue[] = [];
  if (hit(plan.pop)) cues.push('chest');
  if (!plan.chest && hit(plan.box)) cues.push('uiOpen');
  if (plan.lines > 0 && hit((plan.rows[0] ?? 0) + HAUL.fly * 0.8)) cues.push('coin');
  if (hit(plan.flips[0])) cues.push('deal');
  // the best piece (the first, as the tiles come best first) rings out when it is fine
  if ((plan.tiers[0] ?? 0) >= GLOW_TIER + 1 && hit((plan.flips[0] ?? 0) + CEREMONY.flip / 2)) cues.push('levelUp');
  return cues;
}

/** A chest waiting to be opened jiggles now and then: its tilt and hop `t` seconds in, still between jiggles. */
export function jiggleAt(t: number, period = 2.6): { rot: number; hop: number } {
  const u = ((t % period) + period) % period;
  const q = u / 0.5;
  if (q >= 1) return { rot: 0, hop: 0 };
  return { rot: 0.12 * Math.sin(q * 3 * 2 * Math.PI) * (1 - q), hop: 16 * Math.sin(Math.PI * q) };
}

/** The chest icon an opened haul came out of, from what the lobby reported, or null (a patrol). */
export function haulChest(p: Readonly<Record<string, unknown>>): string | null {
  if (p.item === 'chest') return p.kind === 'copper' ? 'chest' : `chest_${String(p.kind)}`;
  if (p.what === 'gift') return 'chest_free';
  if (p.what === 'progressChest') return 'chest';
  return null;
}
