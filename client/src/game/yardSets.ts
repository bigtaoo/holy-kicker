import { ARCH, GATE, LAMP, WINDOW, YARD_ART } from './yardPlan';

// Each map's enclosure (docs/yard-design.md section 12): where its pictures lie and what the light has to
// fit in them, in world units, without Pixi. tools/yard_walls.py makes the pictures and prints these sizes.
// Where the walls, gates and posts stand is one plan for every map (yardPlan.ts), so a set keeps its sizes near map 1's.

/** World units a texel of a gatehouse: it is drawn a little larger than the walls. */
const GATE_SCALE = YARD_ART * 1.15;

export interface YardSet {
  /** Its folder of client/public, and the art pack that brings it on WeChat (map 1's is in the main package). */
  dir: string;
  pack?: string;
  gate: { w: number; h: number };
  /** The gatehouse's opening as shares of its picture, from the foot's middle, and whether its top is an arch or a beam. */
  arch: { x: number; half: number; h: number; round: boolean };
  /** The lantern post, and its window's middle and half size. */
  lamp: { w: number; h: number };
  window: { x: number; up: number; w: number; h: number };
}

/** A later map's folder and pack, its gatehouse and post from their widths in the picture (the heights are map 1's). */
function mapSet(map: number, gate: number, lamp: number): Pick<YardSet, 'dir' | 'pack' | 'gate' | 'lamp'> {
  return {
    dir: `art/ch${map}/yard`,
    pack: `ch${map}`,
    gate: { w: gate * GATE_SCALE, h: GATE.h },
    lamp: { w: lamp * YARD_ART, h: LAMP.h },
  };
}

/** By map: chapters 1 to 5's, and every fifth after. */
export const YARD_SETS: readonly YardSet[] = [
  {
    dir: 'art/yard',
    gate: GATE,
    arch: { ...ARCH, round: true },
    lamp: LAMP,
    window: WINDOW,
  },
  // the marsh: a log palisade under reed thatch, a gatehouse on doubled logs
  {
    ...mapSet(2, 465, 182),
    arch: { x: 0, half: 0.18, h: 0.606, round: false },
    window: { x: 0, up: 101, w: 22, h: 22 },
  },
  // the snow ridge: slate blocks under deep snow
  {
    ...mapSet(3, 490, 219),
    arch: { x: 0.01, half: 0.176, h: 0.568, round: true },
    window: { x: 0, up: 106, w: 25, h: 16 },
  },
  // the street of lanterns: plaster between posts under tiles
  {
    ...mapSet(4, 492, 183),
    arch: { x: 0.007, half: 0.198, h: 0.553, round: false },
    window: { x: 1, up: 105, w: 23, h: 25 },
  },
  // the cave: split rock under a ledge
  {
    ...mapSet(5, 460, 201),
    arch: { x: 0.005, half: 0.164, h: 0.553, round: true },
    window: { x: -6, up: 94, w: 25, h: 24 },
  },
];

export const yardSet = (map: number): YardSet => YARD_SETS[map - 1] ?? YARD_SETS[0];
