import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { emptyInventory } from './gear';
import { anySocketOpen, emptySockets, heldInscriptions, inscribe, inscriptionOpen, openInscriptions, parseSockets, socketed, socketOpen,
  SOCKET_SLOTS } from './inscriptions';
import { newSave, parseSave, type SaveData } from './save';
import { newUnlocks } from './unlocks';

/** A save that cleared `cleared` chapters with `stars` stars on each, wearing every socket slot's item at `tier`. */
function save(cleared: number, stars: number[] = [], tier = -1): SaveData {
  const s = newSave();
  const gear = emptyInventory();
  for (const k of Object.keys(s.gear) as (keyof typeof gear)[]) gear[k] = [...s.gear[k]];
  if (tier >= 0) { for (const slot of SOCKET_SLOTS) gear[slot][tier] = 1; }
  const all = new Array<number>(BALANCE.chapters).fill(0);
  stars.forEach((n, i) => (all[i] = n));
  return { ...s, cleared, stars: all, gear };
}

describe('inscriptions', () => {
  it('opens two per chapter, one at the first clear and one at three stars', () => {
    expect(openInscriptions(newSave())).toEqual([]);
    expect(openInscriptions(save(1, [1]))).toEqual(['cymbal']);
    expect(openInscriptions(save(1, [3]))).toEqual(['cymbal', 'incense']);
    expect(openInscriptions(save(3, [3, 1, 3]))).toEqual(['cymbal', 'incense', 'bolt', 'bell', 'palm']);
    expect(openInscriptions(save(20, new Array(20).fill(3)))).toHaveLength(10);
    // stars on a chapter not yet cleared open nothing
    expect(inscriptionOpen({ ...save(0), stars: [3] }, 'incense')).toBe(false);
  });

  it('teases what a chapter still holds', () => {
    expect(heldInscriptions(newSave(), 4)).toEqual(['talisman', 'knives']);
    expect(heldInscriptions(save(4, [3, 3, 3, 1]), 4)).toEqual(['knives']);
    expect(heldInscriptions(save(4, [3, 3, 3, 3]), 4)).toEqual([]);
    expect(heldInscriptions(newSave(), 6)).toEqual([]);
  });

  it('opens a socket once its worn item is Fine', () => {
    expect(SOCKET_SLOTS).toHaveLength(5);
    expect(anySocketOpen(save(1, [1]))).toBe(false);
    const fine = save(1, [1], BALANCE.inscriptions.socketTier);
    expect(SOCKET_SLOTS.every((_, i) => socketOpen(fine, i))).toBe(true);
    expect(socketOpen(fine, 5)).toBe(false);
    expect(anySocketOpen(fine)).toBe(true);
  });

  it('sets an open inscription in an open socket, at most once', () => {
    const s = save(3, [3, 3, 3], 1);
    const a = inscribe(s, 0, 'bolt');
    expect(a.inscriptions).toEqual(['bolt', null, null, null, null]);
    const b = inscribe(inscribe(a, 2, 'palm'), 4, 'bolt');
    expect(b.inscriptions).toEqual([null, null, 'palm', null, 'bolt']);
    expect(socketed(b)).toEqual(['palm', 'bolt']);
    expect(inscribe(b, 2, null).inscriptions).toEqual([null, null, null, null, 'bolt']);
    // an unopened inscription or a closed socket leaves the save alone
    expect(inscribe(b, 1, 'bomb')).toBe(b);
    expect(inscribe(save(3, [3, 3, 3]), 0, 'bolt').inscriptions).toEqual(emptySockets());
  });

  it('takes only what is open into a run', () => {
    const s = { ...save(3, [3, 3, 3], 1), inscriptions: ['bolt', 'wrath', null, 'palm', null] } as SaveData;
    expect(socketed(s)).toEqual(['bolt', 'palm']);
    // gear sold back below Fine closes the socket, though the save remembers what it held
    const plain = { ...s, gear: save(3, [3, 3, 3]).gear };
    expect(socketed(plain)).toEqual([]);
    expect(plain.inscriptions[0]).toBe('bolt');
  });

  it('reads stored sockets back safely', () => {
    expect(parseSockets(undefined)).toEqual(emptySockets());
    expect(parseSockets(['bolt', 'bolt', 'nope', 7, 'palm', 'extra'])).toEqual(['bolt', null, null, null, 'palm']);
    expect(parseSave(JSON.stringify({ ...newSave(), inscriptions: undefined })).inscriptions).toEqual(emptySockets());
    const round = parseSave(JSON.stringify({ ...newSave(), inscriptions: [null, 'cymbal', null, null, null] }));
    expect(round.inscriptions).toEqual([null, 'cymbal', null, null, null]);
  });

  it('names a newly opened inscription among the unlocks', () => {
    expect(newUnlocks(save(4, [3, 3, 3, 0]), save(4, [3, 3, 3, 3]))).toContainEqual({ kind: 'inscription', id: 'knives' });
    expect(newUnlocks(save(0), save(1, [1]))).toContainEqual({ kind: 'inscription', id: 'cymbal' });
  });
});
