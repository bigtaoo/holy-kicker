import type { Piece, PieceKind } from './terrain';

// The plans of a stage's yards (docs/yard-design.md "Obstacles"): which stones and ponds stand where. A
// plan lists its pieces by the percent of the yard their middles lie at, so it fits the portrait and the
// landscape yard, and the seed mirrors it left to right. plans.test.ts holds every plan to the rules:
// little cover, no narrow passage, no pocket, free gates and an open south.

/** A piece of each make, by its size in cells. */
const SIZE = {
  /** A pillar, a bell on its stand, a rock. */
  pillar: ['pillar', 2, 2],
  /** The big one in the middle of a ring. */
  hall: ['wall', 5, 4],
  /** A stretch of wall across the yard, and one along it. */
  wall: ['wall', 6, 2],
  flank: ['wall', 2, 5],
  /** Ponds, small, wide and long. */
  pond: ['pond', 4, 3],
  lake: ['pond', 8, 4],
  brook: ['pond', 3, 6],
} as const satisfies Record<string, readonly [PieceKind, number, number]>;

type Make = keyof typeof SIZE;

export interface Plan {
  id: string;
  /** The maps it may stand on (1 to 5), every one if missing. */
  map?: number;
  /** The first chapter it may stand in. */
  from: number;
  pieces: readonly Piece[];
}

const at = (make: Make, x: number, y: number): Piece => {
  const [kind, w, h] = SIZE[make];
  return { kind, x, y, w, h };
};
/** The same piece on both sides of the middle line. */
const pair = (make: Make, x: number, y: number): Piece[] => [at(make, x, y), at(make, 100 - x, y)];

const plan = (id: string, from: number, map: number | undefined, ...pieces: (Piece | Piece[])[]): Plan => ({
  id,
  from,
  ...(map === undefined ? {} : { map }),
  pieces: pieces.flat(),
});

export const PLANS: readonly Plan[] = [
  // any map
  plan('gatePosts', 1, undefined, pair('pillar', 32, 38)),
  plan('fourPosts', 1, undefined, pair('pillar', 32, 26), pair('pillar', 32, 54)),
  plan('ring', 2, undefined, at('hall', 50, 40)),
  plan('avenue', 3, undefined, pair('flank', 34, 40)),
  plan('screen', 2, undefined, at('wall', 50, 30), pair('pillar', 26, 52)),
  plan('steps', 4, undefined, at('wall', 32, 28), at('wall', 66, 54)),

  // 1, the Ruined Temple: walls and pillars left standing
  plan('templeRow', 1, 1, at('pillar', 26, 40), at('pillar', 50, 40), at('pillar', 74, 40)),
  plan('templeYard', 1, 1, pair('wall', 30, 34)),
  plan('templeNave', 6, 1, pair('pillar', 34, 22), pair('pillar', 34, 56)),
  plan('templeCorner', 1, 1, at('wall', 34, 28), at('flank', 70, 46)),
  plan('templeBell', 1, 1, at('hall', 50, 36), pair('pillar', 24, 52)),
  plan('templeBasin', 6, 1, at('pond', 50, 38), pair('pillar', 26, 30)),
  plan('templeRuin', 6, 1, at('pillar', 28, 28), at('wall', 60, 34), at('pillar', 36, 56)),
  plan('templeGate', 11, 1, pair('wall', 28, 48), at('pillar', 50, 26)),

  // 2, the Misty Marsh: water to walk round and kick over
  plan('marshPool', 2, 2, at('lake', 50, 40)),
  plan('marshPair', 2, 2, pair('pond', 30, 38)),
  plan('marshBrook', 2, 2, pair('brook', 32, 42)),
  plan('marshBridge', 7, 2, pair('brook', 26, 42), at('pillar', 50, 28)),
  plan('marshStones', 2, 2, at('pond', 32, 30), at('pillar', 62, 28), at('pond', 66, 54)),
  plan('marshBend', 7, 2, at('brook', 34, 34), at('pond', 66, 50)),
  plan('marshShrine', 7, 2, at('pillar', 50, 28), pair('pond', 28, 48)),
  plan('marshThree', 12, 2, pair('pond', 30, 26), at('pillar', 50, 52)),

  // 3, the Snow Pass: rocks, and frozen ponds
  plan('snowRocks', 3, 3, at('pillar', 30, 30), at('pillar', 64, 42), at('pillar', 38, 58)),
  plan('snowPass', 3, 3, pair('flank', 28, 38)),
  plan('snowPond', 3, 3, at('pond', 50, 32), pair('pillar', 28, 50)),
  plan('snowWall', 3, 3, at('wall', 50, 44)),
  plan('snowTarn', 8, 3, at('lake', 46, 28), at('pillar', 66, 54)),
  plan('snowFork', 8, 3, at('flank', 50, 34), pair('pillar', 26, 50)),
  plan('snowRing', 8, 3, pair('pillar', 28, 40), at('pillar', 50, 24), at('pillar', 50, 56)),
  plan('snowSteps', 13, 3, at('wall', 70, 26), at('wall', 30, 40), at('pillar', 68, 56)),

  // 4, the Ghost Market: rows of stalls
  plan('marketRow', 4, 4, pair('wall', 30, 40)),
  plan('marketLanes', 4, 4, pair('wall', 30, 24), pair('pillar', 30, 52)),
  plan('marketStreet', 4, 4, pair('flank', 30, 40), at('pillar', 50, 26)),
  plan('marketWell', 4, 4, at('pond', 50, 40), pair('pillar', 28, 26), pair('pillar', 28, 54)),
  plan('marketCross', 9, 4, pair('wall', 32, 26), at('pillar', 50, 52)),
  plan('marketStalls', 9, 4, at('pillar', 26, 26), at('wall', 60, 26), at('wall', 40, 52), at('pillar', 74, 52)),
  plan('marketAlley', 9, 4, at('flank', 28, 40), at('flank', 50, 40), at('flank', 72, 40)),
  plan('marketCanal', 14, 4, pair('lake', 26, 40)),

  // 5, the Demon Peak: chasms and altars
  plan('peakAltar', 5, 5, at('hall', 50, 40), pair('pillar', 26, 26)),
  plan('peakChasm', 5, 5, at('lake', 50, 26), at('pillar', 50, 56)),
  plan('peakHorns', 5, 5, pair('flank', 32, 28), pair('pillar', 32, 60)),
  plan('peakRift', 5, 5, at('brook', 50, 40), pair('pillar', 26, 40)),
  plan('peakTeeth', 10, 5, at('pillar', 26, 26), at('pillar', 50, 26), at('pillar', 74, 26), pair('pillar', 38, 52)),
  plan('peakPits', 10, 5, at('pond', 34, 28), at('pond', 66, 46)),
  plan('peakBridge', 10, 5, pair('brook', 30, 36), at('pillar', 50, 56)),
  plan('peakMaze', 15, 5, at('wall', 32, 24), at('flank', 68, 34), at('wall', 36, 52)),
];
