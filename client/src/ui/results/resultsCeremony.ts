import { clamp01, outBack, outCubic, stagger } from '../motion/ease';
import { STAMP_DROP, STAMP_END } from '../widgets/sealTimeline';

// The results screen's ceremony (ResultsScreen.ts, drawn by resultsCeremonyView.ts): after the
// header comes in, a won run's stars stamp down one by one (from twice their size, a spray of gold
// sparks and a flash of rays as each lands), a clear or a new best is sealed in red beside the wave
// (sealStamp.ts), a new best unfurls its ribbon, coins fly from the rewards
// into the copper total (which shows once the first lands and steps up as each one does), and the gear
// found flips over from its back, the rarer pieces with a glow, its name fading in with the first face.
// Everything is a function of the screen's age, so a relayout mid-ceremony redraws the same moment, and a tap
// (age jumps to REVEALED) shows the end. Pure maths.

export const CEREMONY = {
  /** When the first star lands, and the seconds between landings. */
  starFirst: 0.32,
  starGap: 0.17,
  /** Seconds a star takes to fall from twice its size. */
  stamp: 0.16,
  /** Seconds the dust and rays of a landing last. */
  burst: 0.42,
  /** Seconds the record ribbon takes to unfurl. */
  ribbon: 0.24,
  /** Seconds after the last star (or where it would be) the seal starts to fall. */
  sealAfter: 0.1,
  /** At most this many coins fly; seconds between departures and in the air. */
  coins: 6,
  coinGap: 0.05,
  coinFly: 0.3,
  /** Seconds a coin landing swells the copper icon. */
  coinPulse: 0.14,
  /** Seconds between gear flips (capped for a long haul) and each flip's length. */
  flipGap: 0.07,
  flipCap: 0.35,
  flip: 0.26,
  /** Seconds a fine piece's glow flares once its face shows. */
  flare: 0.32,
};

/** The lowest tier whose piece glows as it turns over (TIER_COLORS: blue and up). */
export const GLOW_TIER = 2;

export interface CeremonyInput {
  /** Stars the run won (0 for a lost run). */
  stars: number;
  /** A new best wave: the ribbon unfurls. */
  record: boolean;
  /** A clear or a new best to seal (the monk's results; resultsParts.ts headerPart's seal spot). */
  seal?: boolean;
  /** When the rewards part starts coming in (resultsReveal.ts partIn). */
  rewardsAt: number;
  copper: number;
  /** Gear tiles shown. */
  gear: number;
}

export interface CeremonyPlan {
  /** When each lit star lands. */
  stars: number[];
  /** When the ribbon starts to unfurl; null without a record. */
  ribbon: number | null;
  /** When the seal starts to fall (it lands STAMP_DROP later); null without one. */
  seal: number | null;
  /** When each coin leaves; it lands CEREMONY.coinFly later. */
  coins: number[];
  /** When each gear tile starts to flip. */
  flips: number[];
  /** When the last beat is over. */
  end: number;
}

export function ceremonyPlan(o: CeremonyInput): CeremonyPlan {
  const c = CEREMONY;
  const stars = Array.from({ length: Math.max(0, Math.min(3, o.stars)) }, (_, i) => c.starFirst + i * c.starGap);
  const afterStars = stars.length > 0 ? stars[stars.length - 1] + 0.06 : c.starFirst;
  const ribbon = o.record ? afterStars : null;
  // the seal comes down once the stars are in, as the ribbon opens: the moment confirmed
  const seal = o.seal ? afterStars + CEREMONY.sealAfter : null;
  // the coins start once the rewards are coming in, overlapping the last star a little
  const coinStart = Math.max(o.rewardsAt + 0.12, afterStars - 0.1);
  const n = o.copper > 0 ? Math.min(c.coins, o.copper) : 0;
  const coins = Array.from({ length: n }, (_, i) => coinStart + i * c.coinGap);
  const flipStart = coinStart + 0.08;
  const flips = Array.from({ length: o.gear }, (_, i) => flipStart + stagger(i, c.flipGap, c.flipCap));
  const end = Math.max(
    stars.length > 0 ? afterStars + c.burst : 0,
    ribbon !== null ? ribbon + c.ribbon : 0,
    seal !== null ? seal + STAMP_END : 0,
    n > 0 ? coins[n - 1] + c.coinFly + c.coinPulse : 0,
    flips.length > 0 ? flips[flips.length - 1] + c.flip + c.flare : 0,
  );
  return { stars, ribbon, seal, coins, flips, end };
}

/** A star stamping down to land at `land`: hidden before, falling from 2x, a small squash after. */
export function stampAt(age: number, land: number): { scale: number; alpha: number } {
  const start = land - CEREMONY.stamp;
  if (age < start) return { scale: 2, alpha: 0 };
  if (age < land) {
    const p = (age - start) / CEREMONY.stamp;
    // accelerating down, as a stamp falls
    return { scale: 2 - p * p, alpha: clamp01(p * 3) };
  }
  const q = (age - land) / 0.12;
  return { scale: q >= 1 ? 1 : 1 - 0.1 * Math.sin(Math.PI * q), alpha: 1 };
}

/** How far a landing burst at `land` has run, 0..1, or null when it is not on screen. */
export function burstAt(age: number, land: number, life = CEREMONY.burst): number | null {
  if (age < land || age >= land + life) return null;
  return (age - land) / life;
}

/** The ribbon's unfurling, 0..1 (eased with a little overshoot), 1 without a record or once done. */
export function ribbonAt(age: number, start: number | null): number {
  if (start === null) return 1;
  return outBack(clamp01((age - start) / CEREMONY.ribbon), 2.2);
}

/** A coin leaving at `depart`: its flight 0..1, or null before it leaves and after it lands. */
export function coinAt(age: number, depart: number): number | null {
  if (age < depart || age >= depart + CEREMONY.coinFly) return null;
  return (age - depart) / CEREMONY.coinFly;
}

/** The copper shown: the total in even steps, one per coin landed (all of it once they are in, or with none flying). */
export function copperAt(age: number, plan: CeremonyPlan, total: number): number {
  const n = plan.coins.length;
  if (n === 0) return total;
  const landed = plan.coins.filter((d) => age >= d + CEREMONY.coinFly).length;
  return Math.round((total * landed) / n);
}

/** Whether the copper count shows: hidden while the first coin is still in the air (no "+0" waiting), shown with none flying. */
export function copperShownAt(age: number, plan: CeremonyPlan): boolean {
  return plan.coins.length === 0 || age >= plan.coins[0] + CEREMONY.coinFly;
}

/** The gear name's fade under the tiles, 0..1: it comes in as the first tile shows its face, 1 without gear. */
export function gearNameAt(age: number, plan: CeremonyPlan): number {
  if (plan.flips.length === 0) return 1;
  return clamp01((age - plan.flips[0] - CEREMONY.flip / 2) / 0.12);
}

/** The copper icon's swell from the latest coin landed, 1 at rest. */
export function coinPulseAt(age: number, plan: CeremonyPlan): number {
  let s = 1;
  for (const d of plan.coins) {
    const q = (age - d - CEREMONY.coinFly) / CEREMONY.coinPulse;
    if (q >= 0 && q < 1) s = 1 + 0.22 * (1 - q);
  }
  return s;
}

/** A gear tile flipping from `start`: its width share and whether its face (not its back) shows. */
export function flipAt(age: number, start: number): { sx: number; face: boolean } {
  const p = (age - start) / CEREMONY.flip;
  if (p <= 0) return { sx: 1, face: false };
  if (p < 0.5) return { sx: Math.max(0.02, 1 - outCubic(p * 2)), face: false };
  return { sx: Math.max(0.02, outBack(clamp01((p - 0.5) * 2))), face: true };
}

/** A fine piece's glow once its face shows: 0 before, a flare up to 1, settling on `rest`. */
export function glowAt(age: number, start: number, rest = 0.55): number {
  const shown = start + CEREMONY.flip / 2;
  if (age < shown) return 0;
  const q = clamp01((age - shown) / CEREMONY.flare);
  return q < 0.3 ? q / 0.3 : 1 - (1 - rest) * outCubic((q - 0.3) / 0.7);
}

export type CeremonyCue = 'stamp' | 'coin' | 'deal' | 'levelUp';

/** The sounds of the beats passed going from `from` to `to` seconds (a skip passes none: the caller jumps the age without asking). */
export function cuesBetween(plan: CeremonyPlan, from: number, to: number): CeremonyCue[] {
  const out: CeremonyCue[] = [];
  const hit = (at: number) => at >= from && at < to;
  for (const s of plan.stars) if (hit(s)) out.push('stamp');
  if (plan.ribbon !== null && hit(plan.ribbon)) out.push('levelUp');
  if (plan.seal !== null && hit(plan.seal + STAMP_DROP)) out.push('stamp');
  // every other coin: a clink, not a drum roll
  plan.coins.forEach((d, i) => {
    if (i % 2 === 0 && hit(d + CEREMONY.coinFly)) out.push('coin');
  });
  if (plan.flips.length > 0 && hit(plan.flips[0])) out.push('deal');
  return out;
}
