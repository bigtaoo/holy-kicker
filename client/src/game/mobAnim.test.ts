import { describe, expect, it } from 'vitest';
import { RECOIL, recoilTilt, swayTilt, CORPSE_LIFE, corpseAlpha, corpseRise, corpseScale, frameAt, knockDown, stepCorpse, type SheetMeta,
  holdsStill, SETTLE, stepPace, depthShade, greyTint, DEPTH_SHADE, settleWalk, stepClock, swaysOnFeet } from './mobAnim';
import fox from '../../public/art/mobs/fox.json';
import jiangshi from '../../public/art/mobs/jiangshi.json';

const meta: SheetMeta = { frames: 10, flash: 10, cols: 4, frameW: 1, frameH: 1, fps: 20, anchor: [0, 0], height: 1, lift: [] };

describe('frameAt', () => {
  it('loops at the sheet fps and offsets by phase', () => {
    expect(frameAt(meta, 0, 0)).toBe(0);
    expect(frameAt(meta, 0.26, 0)).toBe(5);
    expect(frameAt(meta, 0.5, 0)).toBe(0);
    expect(frameAt(meta, 0, 0.3)).toBe(3);
    expect(frameAt(meta, 0.45, 0.3)).toBe(2);
  });
});

describe('corpse', () => {
  it('flies back, lands tipped over and fades out', () => {
    const c = knockDown(0, 0, 1, 0, 400);
    let alive = true;
    let maxZ = 0;
    let t = 0;
    while (alive && t < 2) {
      alive = stepCorpse(c, 1 / 60);
      maxZ = Math.max(maxZ, c.z);
      t += 1 / 60;
    }
    expect(t).toBeCloseTo(CORPSE_LIFE, 1);
    expect(maxZ).toBeGreaterThan(30);
    expect(c.z).toBe(0);
    expect(c.x).toBeGreaterThan(50);
    expect(c.tilt).toBeCloseTo(Math.PI / 2);
    expect(corpseAlpha(c)).toBe(0);
  });

  it('stretches on the blow, squashes flat on landing, shrinks and rises as it fades', () => {
    const c = knockDown(0, 0, 1, 0, 400);
    const s = { x: 1, y: 1 };
    corpseScale(c, s);
    expect(s.x).toBeLessThan(1);
    expect(s.y).toBeGreaterThan(1);
    let flattest = 1;
    while (stepCorpse(c, 1 / 60)) {
      corpseScale(c, s);
      if (c.landed >= 0 && c.age - c.landed < 0.16) flattest = Math.min(flattest, s.x);
      if (c.age < CORPSE_LIFE - 0.22) expect(corpseRise(c)).toBe(0);
    }
    expect(c.landed).toBeGreaterThan(0);
    expect(flattest).toBeLessThan(0.8);
    corpseScale(c, s);
    expect(s.x).toBeLessThan(0.5);
    expect(corpseRise(c)).toBeGreaterThan(20);
  });
});

describe('jammed mobs', () => {
  const hop: SheetMeta = { ...meta, frames: 4, lift: [0, 20, 30, 0.5] };

  it('eases the pace toward the real speed', () => {
    let pace = 1;
    for (let i = 0; i < 60; i++) pace = stepPace(pace, 0.2, 110, 1 / 60);
    expect(pace).toBeLessThan(SETTLE);
    for (let i = 0; i < 60; i++) pace = stepPace(pace, 110 / 60, 110, 1 / 60);
    expect(pace).toBeGreaterThan(0.95);
  });

  it('stands only on a ground frame and only when slow', () => {
    expect(holdsStill(hop, 0, 0.1)).toBe(true);
    expect(holdsStill(hop, 3, 0.1)).toBe(true);
    expect(holdsStill(hop, 2, 0.1)).toBe(false);
    expect(holdsStill(hop, 0, 0.9)).toBe(false);
  });

  it('lets the jiangshi and the fox settle, at their own walking speeds', () => {
    expect(settleWalk('runner')).toBeCloseTo(185, 0);
    expect(settleWalk('chaser')).toBeGreaterThan(0);
    expect(settleWalk('runner')).toBeGreaterThan(settleWalk('chaser'));
    expect(settleWalk('wolf')).toBe(0);
  });

  it('lands a settling fox even when each step spans 1.5 frames', () => {
    const sheet = fox as SheetMeta;
    const step = 1.5 / sheet.fps;
    for (let p = 0; p < 20; p++) {
      const phase = p / 20;
      let time = 0;
      let landed = false;
      for (let i = 0; i < 12 && !landed; i++) {
        time = stepClock(sheet, time, phase, step, true);
        landed = holdsStill(sheet, frameAt(sheet, time, phase), 0);
      }
      expect(landed).toBe(true);
    }
  });

  it('runs the clock straight through while not settling', () => {
    expect(stepClock(fox as SheetMeta, 1, 0.3, 0.05, false)).toBeCloseTo(1.05, 9);
    expect(stepClock(fox as SheetMeta, 1, 0.3, 0, true)).toBe(1);
  });

  it('sways only the upright jiangshi on its feet', () => {
    expect(swaysOnFeet('chaser')).toBe(true);
    expect(swaysOnFeet('runner')).toBe(false);
  });

  it('gives each settling sheet a frame to stand on', () => {
    for (const sheet of [fox, jiangshi] as SheetMeta[]) {
      expect(sheet.lift.slice(0, sheet.frames).some((_, f) => holdsStill(sheet, f, 0))).toBe(true);
    }
  });
});

describe('depth shade', () => {
  it('keeps the front ring bright and dims the crowd behind it', () => {
    expect(depthShade(100)).toBe(1);
    expect(depthShade(DEPTH_SHADE.near)).toBe(1);
    expect(depthShade(2000)).toBeCloseTo(DEPTH_SHADE.min);
    expect(depthShade(500)).toBeLessThan(1);
    expect(depthShade(500)).toBeGreaterThan(depthShade(700));
  });

  it('makes a grey tint', () => {
    expect(greyTint(1)).toBe(0xffffff);
    expect(greyTint(0)).toBe(0);
    expect(greyTint(0.5, 0xff0080)).toBe(0x800040);
    expect(greyTint(0.5)).toBe(0x808080);
  });
});

describe('recoilTilt', () => {
  it('snaps back, overshoots a little and comes to rest', () => {
    const at = (u: number) => recoilTilt((1 - u) * 0.2, 0.2);
    expect(recoilTilt(0, 0.2)).toBe(0);
    expect(recoilTilt(0.1, 0)).toBe(0);
    const peak = Math.max(...[0.1, 0.2, 0.3, 0.4].map(at));
    expect(peak).toBeGreaterThan(RECOIL * 0.6);
    expect(peak).toBeLessThanOrEqual(RECOIL * 1.2);
    expect(at(0.15)).toBeGreaterThan(0);
    expect(at(0.92)).toBeLessThan(0);
    expect(Math.abs(at(0.92))).toBeLessThan(peak * 0.2);
  });
});

describe('swayTilt', () => {
  it('leans only as far as the mob stands still', () => {
    expect(swayTilt(0.55, 0, 0)).toBe(0);
    expect(Math.abs(swayTilt(0.55, 0, 1))).toBeGreaterThan(0.03);
    expect(Math.abs(swayTilt(0.55, 0, 0.5))).toBeCloseTo(Math.abs(swayTilt(0.55, 0, 1)) / 2);
  });
});
