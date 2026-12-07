import { describe, expect, it } from 'vitest';
import {
  badgeHop, BADGE_HOP, breatheAt, glowX, hopY, PANEL_FADE, PANEL_FROM, PANEL_POP, panelOpen, rowIn, rowsEnd, spendFloat, TAB_DX, tabOut, tabSlide, toastLook, TOAST_IN, TOAST_OUT,
} from './lobbyMotionTiming';

describe('lobby motion timing', () => {
  it('slides a tab in from the side of travel and lands it in place', () => {
    expect(tabSlide(0, 1)).toEqual({ dx: TAB_DX, alpha: 0 });
    expect(tabSlide(0, -1).dx).toBe(-TAB_DX);
    expect(tabSlide(1, 1)).toEqual({ dx: 0, alpha: 1 });
    const mid = tabSlide(0.5, 1);
    expect(mid.dx).toBeGreaterThan(0);
    expect(mid.dx).toBeLessThan(TAB_DX / 2);
  });

  it('sends the tab left off the other way, mostly gone before the new one is half in', () => {
    expect(tabOut(0, 1)).toEqual({ dx: -0, alpha: 1 });
    expect(tabOut(1, 1)).toEqual({ dx: -TAB_DX / 2, alpha: 0 });
    expect(tabOut(1, -1).dx).toBe(TAB_DX / 2);
    expect(tabOut(0.5, 1).alpha).toBeLessThan(tabSlide(0.5, 1).alpha / 2);
  });

  it('springs the highlight past the new tab and back, hopping the icon up and down', () => {
    expect(glowX(100, 500, 0)).toBeCloseTo(100);
    expect(glowX(100, 500, 1)).toBeCloseTo(500);
    const over = Math.max(...[0.6, 0.7, 0.8, 0.9].map((p) => glowX(100, 500, p)));
    expect(over).toBeGreaterThan(500);
    expect(hopY(0)).toBeCloseTo(0);
    expect(hopY(1)).toBeCloseTo(0);
    expect(hopY(0.5)).toBeLessThan(-20);
  });

  it('opens a panel: the backdrop fades in, the box grows from a little smaller just past full size and settles', () => {
    const start = panelOpen(0);
    expect(start).toEqual({ back: 0, scale: PANEL_FROM, alpha: 0 });
    const end = panelOpen(Math.max(PANEL_POP, PANEL_FADE));
    expect(end.back).toBe(1);
    expect(end.scale).toBeCloseTo(1);
    expect(end.alpha).toBe(1);
    const peak = Math.max(...[0.5, 0.6, 0.7, 0.8].map((k) => panelOpen(k * PANEL_POP).scale));
    expect(peak).toBeGreaterThan(1);
  });

  it('deals rows 40 ms apart, each from below its place', () => {
    expect(rowIn(0, 0)).toEqual({ alpha: 0, dy: 24 });
    expect(rowIn(1, 0.04).alpha).toBe(0);
    expect(rowIn(1, 0.05).alpha).toBeGreaterThan(0);
    expect(rowIn(3, rowsEnd(4))).toEqual({ alpha: 1, dy: 0 });
    // a long list waits no more than its cap for its last rows
    expect(rowsEnd(40)).toBeLessThan(0.6);
  });

  it('breathes on a shared clock, so a rebuilt node keeps the phase', () => {
    expect(breatheAt(0, 1.6, 0.08)).toBe(1);
    expect(breatheAt(0.8, 1.6, 0.08)).toBeCloseTo(1.08);
    expect(breatheAt(1.6 + 0.3, 1.6, 0.08)).toBeCloseTo(breatheAt(0.3, 1.6, 0.08));
    expect(breatheAt(-0.3, 1.6, 0.08)).toBeCloseTo(breatheAt(1.3, 1.6, 0.08));
  });

  it('hops a badge and floats a spend down and away', () => {
    expect(badgeHop(0)).toBe(1);
    expect(badgeHop(1)).toBeCloseTo(1);
    expect(badgeHop(0.5)).toBeGreaterThan(1.2);
    expect(BADGE_HOP).toBeGreaterThan(0);
    expect(spendFloat(0)).toEqual({ dy: 0, alpha: 1 });
    expect(spendFloat(1).alpha).toBe(0);
    expect(spendFloat(1).dy).toBeGreaterThan(spendFloat(0.5).dy);
  });

  it('slides a toast up into place, holds it, and slides it down out of sight at its end', () => {
    const life = 1800;
    expect(toastLook(0, life)).toMatchObject({ alpha: 0, done: false });
    expect(toastLook(0, life).dy).toBeGreaterThan(0);
    expect(toastLook(TOAST_IN * 1000, life)).toEqual({ dy: 0, alpha: 1, done: false });
    expect(toastLook(life - TOAST_OUT * 1000, life)).toEqual({ dy: 0, alpha: 1, done: false });
    const gone = toastLook(life, life);
    expect(gone.alpha).toBe(0);
    expect(gone.dy).toBeGreaterThan(0);
    expect(gone.done).toBe(true);
  });
});
