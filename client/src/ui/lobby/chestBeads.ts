// The chapter card's milestone chests strung on a cord of prayer beads (docs/art-direction.md
// section 13: "a paper slip with lacquer milestone boxes on a string of beads"). Between two chests
// sit a few beads for the waves between their milestones, lit gold up to the chapter's best wave, so
// the string reads as how far the chapter has been played. Pure, so it is tested without Pixi.

/** How many beads sit between two chests. */
export const BEADS_PER_GAP = 3;
/** The beads' diameter and the room each takes along the cord. */
export const BEAD_D = 20;
const BEAD_PITCH = 22;

/** One bead: its middle along the row (the middle chest at x 0) and whether it is lit. */
export interface ChestBead {
  x: number;
  lit: boolean;
}

/**
 * The beads between chests `spacing` apart whose milestone waves are `waves`, centred on x 0 like
 * the chests; a bead stands for a wave between its two chests' and is lit once `best` reaches it.
 */
export function chestBeads(waves: readonly number[], best: number, spacing: number): ChestBead[] {
  const beads: ChestBead[] = [];
  const first = -((waves.length - 1) / 2) * spacing;
  for (let i = 0; i + 1 < waves.length; i++) {
    const mid = first + (i + 0.5) * spacing;
    for (let j = 0; j < BEADS_PER_GAP; j++) {
      const k = (j + 1) / (BEADS_PER_GAP + 1);
      const wave = waves[i] + k * (waves[i + 1] - waves[i]);
      beads.push({ x: mid + (j - (BEADS_PER_GAP - 1) / 2) * BEAD_PITCH, lit: best >= wave });
    }
  }
  return beads;
}
