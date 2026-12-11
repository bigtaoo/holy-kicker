import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../meta/saveStore';
import { FORGET_SETTLE_MS, forgetMe, PLAYER_KEYS, type ForgetHost } from './forgetMe';

// The player's "Delete my data": the cloud sync stops, the server deletes, then the device forgets
// and the game restarts; a server that does not answer leaves everything as it was.

function host(answer: boolean, log: string[], cloud = true): ForgetHost & { kv: MemoryStore } {
  const kv = new MemoryStore();
  for (const key of [...PLAYER_KEYS, 'hk.settings']) kv.setItem(key, 'kept');
  return {
    net: { forget: async (code) => (log.push(`forget ${code}`), answer) },
    cloud: cloud ? { halt: async (on = true) => void log.push(`halt ${on}`), code: () => 'ABCDEFGHJKLM' } : null,
    store: { forget: () => void log.push('store') },
    kv,
    restart: () => log.push('restart'),
    later: (fn, ms) => (log.push(`wait ${ms}`), fn()),
  };
}

describe('forgetMe', () => {
  it('stops the sync, has the server delete the install and its slot, then blanks the device and restarts', async () => {
    const log: string[] = [];
    const h = host(true, log);
    expect(await forgetMe(h)).toBe(true);
    expect(log).toEqual(['halt true', 'forget ABCDEFGHJKLM', 'store', `wait ${FORGET_SETTLE_MS}`, 'restart']);
    for (const key of PLAYER_KEYS) expect(h.kv.getItem(key), key).toBe('');
    // the settings are the device's: language, sound and the privacy answer stay
    expect(h.kv.getItem('hk.settings')).toBe('kept');
  });

  it('deletes nothing and syncs again when the server did not answer', async () => {
    const log: string[] = [];
    const h = host(false, log);
    expect(await forgetMe(h)).toBe(false);
    expect(log).toEqual(['halt true', 'forget ABCDEFGHJKLM', 'halt false']);
    for (const key of PLAYER_KEYS) expect(h.kv.getItem(key)).toBe('kept');
  });

  it('sends no code where the host keeps no cloud save', async () => {
    const log: string[] = [];
    expect(await forgetMe(host(true, log, false))).toBe(true);
    expect(log[0]).toBe('forget null');
  });
});
