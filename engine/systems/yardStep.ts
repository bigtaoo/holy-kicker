// The yard prototype's rules (its numbers, field and state: yard.ts).
import type { SimState } from '../state';
import { YARD, YARD_SIDES, type Yard } from '../yard';

/** Another side than `side`, picked at random. */
function otherSide(s: SimState, side: number): number {
  return (side + 1 + s.ai.int(YARD_SIDES.length - 1)) % YARD_SIDES.length;
}

/** The state of yard `n` as it opens: a side at random and the next one. */
export function newYard(s: SimState, n: number): Yard {
  const side = s.ai.int(YARD_SIDES.length);
  return { n, side, next: otherSide(s, side), sideT: YARD.sideTicks, pause: 0, quota: 0 };
}
