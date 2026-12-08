import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { CODES_KEPT, isCodeId, keepCodes, payCode } from './codes';
import { newSave } from './save';

const MAX = BALANCE.codes.max;

describe('gift codes on the client', () => {
  it('pays an answer once, whatever the server says again', () => {
    const save = newSave();
    const first = payCode(save, [], { id: 'a1b2c3d4', reward: { copper: 500, jade: 50, drops: 1 } }, () => 0.5)!;
    expect(first.codes).toEqual(['a1b2c3d4']);
    expect(first.haul.copper).toBe(500);
    expect(first.haul.jade).toBe(50);
    expect(first.haul.drops).toHaveLength(1);
    expect(payCode(save, first.codes, { id: 'a1b2c3d4', reward: { jade: 50 }, again: true })).toBeNull();
    // `again` never pays, even on a save that forgot the id (it keeps only the newest CODES_KEPT)
    expect(payCode(save, [], { id: 'a1b2c3d4', reward: { jade: 50 }, again: true })).toBeNull();
    // a `recent` again (a retry after a lost reply) pays a save that lacks the id, once
    const retry = payCode(save, [], { id: 'a1b2c3d4', reward: { jade: 50 }, again: true, recent: true })!;
    expect(retry.haul.jade).toBe(50);
    expect(payCode(save, retry.codes, { id: 'a1b2c3d4', reward: { jade: 50 }, again: true, recent: true })).toBeNull();
    // and a fresh answer for an id the save paid already pays nothing either
    expect(payCode(save, first.codes, { id: 'a1b2c3d4', reward: { jade: 50 } })).toBeNull();
  });

  it('caps a reward by balance.json as the server does, and reads nothing odd', () => {
    const r = payCode(newSave(), [], { id: '00000001', reward: { copper: MAX.copper * 10, jade: -5, drops: MAX.drops + 4 } }, () => 0.1)!;
    expect(r.haul.copper).toBe(MAX.copper);
    expect(r.haul.jade).toBe(0);
    expect(r.haul.drops).toHaveLength(MAX.drops);
    expect(payCode(newSave(), [], { id: 'NOT-HEX!', reward: { jade: 1 } })).toBeNull();
  });

  it('keeps the newest ids, each once', () => {
    expect(isCodeId('deadbeef')).toBe(true);
    expect(isCodeId('DEADBEEF')).toBe(false);
    expect(isCodeId(7)).toBe(false);
    const ids = Array.from({ length: CODES_KEPT + 5 }, (_, i) => i.toString(16).padStart(8, '0'));
    const kept = keepCodes([...ids, ids[ids.length - 1], 'junk']);
    expect(kept).toHaveLength(CODES_KEPT);
    expect(kept[0]).toBe(ids[5]);
    expect(kept[kept.length - 1]).toBe(ids[ids.length - 1]);
    expect(CODES_KEPT).toBe(BALANCE.codes.kept);
  });
});
