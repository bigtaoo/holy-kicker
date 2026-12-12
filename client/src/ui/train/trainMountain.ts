import { Container, Graphics } from 'pixi.js';
import { iconSprite, type IconSheet } from '../hud/buildBar';
import { TEMPLE } from '../widgets/palette';
import { BOARD_COLS, BOARD_ROW } from './trainBoard';
import type { Pt } from './trainPath';
import { flightEnds, flightLit, landingAt, nodeScale, starsIn, type StairSpec } from './trainStair';

// The Train board's scene (docs/design.md "Training", docs/art-direction.md section 13): a night
// mountain inside the board's frame (sky and stars, a moon, two cold ridges behind, the mountain
// with one hard cel shadow down its right flank, pines at its sides, and on the line's last page
// the summit temple), then the stairway's stone steps over it, warm paper-gold as far as the
// training has come, a stone lantern on every landing (lit once its flight is trained) and the
// lacquer shrine gate on the landing where the ×2 stretch begins. Flat colours, thick outlines.

/** The scene's inset inside the board's frame, and its corner radius. */
const INSET = 16;
const RADIUS = 18;

const RIDGE = 0x232b52;
const BODY = 0x2b3462;
const BODY_SHADE = 0x222851;
const PINE = 0x1d4646;
const PINE_SHADE = 0x163636;
/** Moonlit granite, greyer than the indigo mountain so the stair stands off it. */
const STONE_TOP = 0x6e7088;
const STONE_LIT = 0x8c8ea4;
const STONE_FACE = 0x46475c;
const STONE_JOINT = 0x2e2f40;
const LIT_TOP = TEMPLE.paperAged;
const LIT_FACE = 0xb08c4c;
const LIT_JOINT = 0xc9a45c;
const LANTERN = 0x6a74a8;
const ROOF = 0x2a3160;
const LINE = TEMPLE.outline;

/** A step's top face reaches this share of the row spacing above and below its line (by the node scale), its front face this far below. */
const TOP_FACE = 0.36;
const FRONT_FACE = 0.2;
/** How far a step runs past its end nodes (by the flight's width share). */
const STEP_EXT = 50;
/** How far in from a landing's lantern place the wider gate stands, to keep inside the frame. */
const GATE_IN = 6;

/** The board the scene fills, where its flights start and what the page holds. */
export interface MountainSpec {
  w: number;
  h: number;
  /** The board y of the flights' area's top (stairPos's 0). */
  top: number;
  stair: StairSpec;
  /** How many of the page's nodes are trained. */
  lit: number;
  /** Whether the page reaches the top of the line (the summit temple stands over it). */
  summit: boolean;
  /** Whether the whole line is on this one page (its title plaque on the right; the moon goes left of the temple). */
  whole: boolean;
  /** The page rows whose landings hold a shrine gate (a stretch of bigger values starts above each). */
  gates: readonly number[];
}

/** Page row r's flight in the whole line. */
const flightOf = (m: MountainSpec, r: number) => m.stair.flight0 + r;

const onBoard = (m: MountainSpec, p: Pt): Pt => ({ x: p.x, y: m.top + p.y });

/** The sky, the mountain and its temple, masked to the inside of the board's frame. */
export function mountainBack(icons: IconSheet, m: MountainSpec): Container {
  const c = new Container();
  c.eventMode = 'none';
  const iw = m.w - 2 * INSET;
  const ih = m.h - 2 * INSET;
  const it = -m.h / 2 + INSET;
  const ib = m.h / 2 - INSET;
  const mask = new Graphics().roundRect(-iw / 2, it, iw, ih, RADIUS).fill(0xffffff);
  const g = new Graphics().roundRect(-iw / 2, it, iw, ih, RADIUS).fill(TEMPLE.night);
  for (const [i, p] of starsIn(iw, ih * 0.7, 46).entries()) {
    g.circle(p.x, it + ih * 0.35 + p.y, i % 5 === 0 ? 3.5 : 2.2).fill({ color: TEMPLE.paperLit, alpha: i % 3 === 0 ? 0.75 : 0.45 });
  }
  const moon = moonAt(m);
  const mr = m.whole ? 36 : 42;
  g.circle(moon.x, moon.y, mr + 28).fill({ color: TEMPLE.paperLit, alpha: 0.08 });
  g.circle(moon.x, moon.y, mr).fill(TEMPLE.paperLit).stroke({ color: LINE, width: 5 });
  g.circle(moon.x + 12, moon.y + 8, 9).fill({ color: TEMPLE.paperAged, alpha: 0.7 });
  // two cold ridges behind the mountain
  g.poly([-iw / 2, it + ih * 0.42, -330, it + ih * 0.22, -90, it + ih * 0.5, -90, ib, -iw / 2, ib]).fill(RIDGE).stroke({ color: LINE,
    width: 5, join: 'round' });
  g.poly([iw / 2, it + ih * 0.5, 320, it + ih * 0.3, 80, it + ih * 0.56, 80, ib, iw / 2, ib]).fill(RIDGE).stroke({ color: LINE, width: 5,
    join: 'round' });
  // the mountain: its flat crown under the temple (over the stair's end), or running on up past the foot page's top
  const tx = templeX(m);
  const peakY = m.summit ? m.top - 18 : it - 60;
  const [cl, cr] = m.summit ? [tx - CROWN, tx + CROWN] : [-FOOT_CROWN, FOOT_CROWN];
  const footW = 470;
  const footY = ib + 20;
  g.poly([cl, peakY, cr, peakY, footW, footY, -footW, footY]).fill(BODY).stroke({ color: LINE, width: 6, join: 'round' });
  // one hard cel shadow down the right flank
  g.poly([cl + (cr - cl) * 0.72, peakY, cr, peakY, footW, footY, footW * 0.42, footY]).fill(BODY_SHADE);
  g.moveTo(cr, peakY).lineTo(footW, footY).stroke({ color: LINE, width: 6 });
  const flank = (side: number, y: number) => {
    const e = side < 0 ? -cl : cr;
    return e + ((footW - e) * (y - peakY)) / (footY - peakY);
  };
  for (const [side, f, k] of PINES) {
    const y = it + ih * f;
    if (y > peakY + 40) pine(g, side * (flank(side, y) + 8), y, k);
  }
  c.addChild(g);
  if (m.summit) {
    const t = c.addChild(temple(icons));
    t.position.set(tx, m.top - 6);
    t.scale.set(templeScale(m));
  }
  c.addChild(mask);
  c.mask = mask;
  return c;
}

/** How high the temple stands over its base, eaves included. */
const TEMPLE_H = 122;

/** How far the temple reaches left and right of its centre (the eaves; the drum on the right), before its scale. */
const TEMPLE_LEFT = 160;
const TEMPLE_RIGHT = 242;

/** A squeezed summit band: the temple a little smaller, so its roof stays under the frame's top. */
function templeScale(m: MountainSpec): number {
  return Math.min(1, (m.top + m.h / 2 - INSET - 16) / TEMPLE_H);
}

/**
 * What the summit temple and its drum cover on the board (x from left to right, y from top down to its base),
 * or null off the summit page.
 */
export function templeBox(m: MountainSpec): { left: number; right: number; top: number; bottom: number } | null {
  if (!m.summit) return null;
  const k = templeScale(m);
  const x = templeX(m);
  const base = m.top - 6;
  return { left: x - TEMPLE_LEFT * k, right: x + TEMPLE_RIGHT * k, top: base - TEMPLE_H * k, bottom: base };
}

/**
 * The summit crown's half width; the foot page's mountain going on up past its top, narrower than the flights
 * so the moon has sky beside it.
 */
const CROWN = 170;
const FOOT_CROWN = 280;

/** The temple's centre: over the stair's end, pulled in toward the middle so its eaves stay inside the frame. */
function templeX(m: MountainSpec): number {
  return 0.6 * flightEnds(m.stair.rows - 1, m.stair)[1].x;
}

/**
 * The moon: on one page, high in the title band's free corner beyond the temple; on the summit
 * page, under the page tabs; on the foot page, on the side away from the top landing's gate.
 */
function moonAt(m: MountainSpec): Pt {
  const side = Math.sign(flightEnds(m.stair.rows - 1, m.stair)[1].x) || 1;
  if (m.whole) return { x: side * (m.w / 2 - INSET - 70), y: -m.h / 2 + INSET + 62 };
  if (m.summit) return { x: m.w / 2 - 120, y: m.top - 60 };
  return { x: -side * (m.w / 2 - 84), y: m.top - 60 };
}

/** The pines along the flanks: which side, how far down the board, how big. */
const PINES: [1 | -1, number, number][] = [
  [-1, 0.42, 0.9],
  [-1, 0.66, 1.1],
  [-1, 0.9, 1.25],
  [1, 0.52, 1],
  [1, 0.78, 1.2],
  [1, 0.97, 1],
];

/** A pine standing on (x, y): three stacked tiers and a stub of trunk, its right side in shadow. */
function pine(g: Graphics, x: number, y: number, k: number): void {
  g.rect(x - 6 * k, y - 14 * k, 12 * k, 16 * k).fill(0x3a2a24).stroke({ color: LINE, width: 4 });
  for (let i = 0; i < 3; i++) {
    const w = (46 - i * 9) * k;
    const b = y - (12 + i * 26) * k;
    const t = b - 44 * k;
    g.poly([x - w, b, x + w, b, x, t]).fill(PINE).stroke({ color: LINE, width: 4, join: 'round' });
    g.poly([x, t + 6 * k, x + w - 6 * k, b - 3 * k, x + 4 * k, b - 3 * k]).fill(PINE_SHADE);
  }
}

/**
 * The summit temple standing on (0, 0): a stone platform, red lacquer walls, a lit door, a dark roof with a
 * gold-leaf ridge; the training drum beside it.
 */
function temple(icons: IconSheet): Container {
  const c = new Container();
  const g = new Graphics();
  g.circle(0, -50, 130).fill({ color: TEMPLE.goldLeaf, alpha: 0.07 });
  g.roundRect(-150, -18, 300, 18, 6).fill(LANTERN).stroke({ color: LINE, width: 5 });
  g.rect(-100, -76, 200, 58).fill(TEMPLE.lacquer).stroke({ color: LINE, width: 5 });
  g.circle(0, -44, 44).fill({ color: TEMPLE.goldLeaf, alpha: 0.18 });
  g.rect(-24, -66, 48, 48).fill(TEMPLE.paperLit).stroke({ color: LINE, width: 4 });
  g.circle(-64, -46, 11).fill(TEMPLE.goldLeaf).stroke({ color: LINE, width: 3 });
  g.circle(64, -46, 11).fill(TEMPLE.goldLeaf).stroke({ color: LINE, width: 3 });
  // the roof, its eaves curling up at the ends
  g.poly([-146, -74, 146, -74, 104, -116, -104, -116]).fill(ROOF).stroke({ color: LINE, width: 5, join: 'round' });
  for (const s of [-1, 1]) g.poly([s * 146, -74, s * 160, -90, s * 126, -80]).fill(ROOF).stroke({ color: LINE, width: 4, join: 'round' });
  g.moveTo(-104, -116).lineTo(104, -116).stroke({ color: TEMPLE.goldLeaf, width: 7, cap: 'round' });
  g.moveTo(-138, -76).lineTo(138, -76).stroke({ color: TEMPLE.goldLeaf, width: 4, cap: 'round' });
  c.addChild(g);
  const drum = iconSprite(icons, 'tab_train', 92);
  if (drum) {
    drum.position.set(196, -46);
    c.addChild(drum);
  }
  return c;
}

/**
 * The stone steps of every flight (the top one first, so each lower flight's top face lies over the face of
 * the one above), the lanterns and the gate.
 */
export function mountainSteps(m: MountainSpec): Container {
  const c = new Container();
  c.eventMode = 'none';
  const g = new Graphics();
  for (let r = m.stair.rows - 1; r >= 0; r--) step(g, m, r);
  c.addChild(g);
  for (let r = 0; r < m.stair.rows; r++) {
    if (flightOf(m, r) + 1 >= m.stair.flights) continue;
    const p = onBoard(m, landingAt(r, m.stair));
    c.addChild(m.gates.includes(r) ? gate(p, Math.sign(p.x)) : lantern(p, m.lit >= (r + 1) * BOARD_COLS));
  }
  return c;
}

/** Where the shrine gate over page row `row` has its beam centred on the board (its ×2 hangs over it). */
export function gateAt(m: MountainSpec, row: number): Pt {
  const p = onBoard(m, landingAt(row, m.stair));
  return { x: p.x - Math.sign(p.x) * GATE_IN, y: p.y };
}

/** Page row r's flight of steps: one squared stone block under each node, its top flat and lit paper-gold once trained. */
function step(g: Graphics, m: MountainSpec, r: number): void {
  const f = flightOf(m, r);
  const [a0, b0] = flightEnds(r, m.stair);
  const a = onBoard(m, a0);
  const b = onBoard(m, b0);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ext = (STEP_EXT * nodeScale(f, m.stair.flights)) / len;
  const at = (t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  // a spread-out page keeps its steps' size, the mountain showing between them
  const row = Math.min(m.stair.row, BOARD_ROW);
  const top = TOP_FACE * row * nodeScale(f, m.stair.flights);
  const face = FRONT_FACE * row;
  const lit = flightLit(r, m.lit);
  const last = BOARD_COLS - 1;
  // the flight climbs toward its far end: the higher blocks first, each lower one's edge over the one before
  for (let i = last; i >= 0; i--) {
    const y = at(i / last).y;
    const xa = at(i === 0 ? -ext : (i - 0.5) / last).x;
    const xb = at(i === last ? 1 + ext : (i + 0.5) / last).x;
    const [x0, x1] = [Math.min(xa, xb), Math.max(xa, xb)];
    const on = lit >= 1 || (i + 0.5) / last <= lit + 1e-6;
    g.rect(x0, y - top, x1 - x0, 2 * top + face).fill(on ? LIT_FACE : STONE_FACE).stroke({ color: LINE, width: 5, join: 'round' });
    g.rect(x0 + 2.5, y - top + 2.5, x1 - x0 - 5, 2 * top - 5).fill(on ? LIT_TOP : STONE_TOP);
    // the worn back edge catches the moon; the riser's edge is the ink line
    g.moveTo(x0 + 8, y - top + 8).lineTo(x1 - 8, y - top + 8).stroke({ color: on ? TEMPLE.paperLit : STONE_LIT, width: 4, cap: 'round' });
    g.moveTo(x0, y + top).lineTo(x1, y + top).stroke({ color: LINE, width: 4 });
    // a chipped corner on every third block, the same each time
    if ((f * 7 + i * 3) % 3 === 0) {
      const cx = (f + i) % 2 === 0 ? x0 + 12 : x1 - 12;
      const d = cx < (x0 + x1) / 2 ? 1 : -1;
      g.moveTo(cx, y + top + 4).lineTo(cx + d * 8, y + top + face * 0.55).lineTo(cx + d * 3, y + top + face - 3)
        .stroke({ color: on ? LIT_JOINT : STONE_JOINT, width: 3, cap: 'round', join: 'round' });
    }
  }
}

/** A stone lantern on (p.x, p.y + 30): a foot, a post, the firebox (lit warm once its flight is trained) and a roof. */
function lantern(p: Pt, lit: boolean): Container {
  const g = new Graphics();
  const { x } = p;
  const y = p.y + 30;
  if (lit) g.circle(x, y - 44, 36).fill({ color: TEMPLE.goldLeaf, alpha: 0.22 });
  g.roundRect(x - 15, y - 8, 30, 8, 3).fill(LANTERN).stroke({ color: LINE, width: 4 });
  g.rect(x - 6, y - 30, 12, 22).fill(LANTERN).stroke({ color: LINE, width: 4 });
  g.rect(x - 14, y - 56, 28, 26).fill(LANTERN).stroke({ color: LINE, width: 4 });
  g.rect(x - 7, y - 50, 14, 14).fill(lit ? TEMPLE.paperLit : TEMPLE.nightDeep);
  g.poly([x - 22, y - 56, x + 22, y - 56, x + 8, y - 70, x - 8, y - 70]).fill(ROOF).stroke({ color: LINE, width: 4, join: 'round' });
  g.circle(x, y - 74, 5).fill(LANTERN).stroke({ color: LINE, width: 3 });
  return g;
}

/**
 * The shrine gate at a landing: two lacquer posts, a dark top beam curling up, a tie beam and a gold-leaf
 * plaque; `side` is the landing's side.
 */
function gate(p: Pt, side: number): Container {
  const g = new Graphics();
  const x = p.x - side * GATE_IN;
  const y = p.y;
  g.circle(x, y - 6, 50).fill({ color: TEMPLE.goldLeaf, alpha: 0.12 });
  for (const s of [-1, 1]) g.rect(x + s * 22 - 5, y - 30, 10, 66).fill(TEMPLE.lacquer).stroke({ color: LINE, width: 4 });
  g.rect(x - 32, y - 20, 64, 9).fill(TEMPLE.lacquer).stroke({ color: LINE, width: 4 });
  g.poly([x - 42, y - 44, x + 42, y - 44, x + 36, y - 32, x - 36, y - 32]).fill(ROOF).stroke({ color: LINE, width: 4, join: 'round' });
  g.rect(x - 9, y - 32, 18, 12).fill(TEMPLE.goldLeaf).stroke({ color: LINE, width: 3 });
  return g;
}
