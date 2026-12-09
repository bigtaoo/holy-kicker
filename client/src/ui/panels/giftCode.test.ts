import { describe, expect, it } from 'vitest';
import type { RedeemAnswer, RedeemError } from '@hk/protocol';
import { t } from '../../i18n';
import { CODES_KEPT } from '../../meta/codes';
import { newSave } from '../../meta/save';
import type { TextAsk } from '../../platform/types';
import { codesOffered, redeemCode } from './giftCode';

// The account page's gift code row: where it shows, and what each answer of the box and the server does.

function ask(answer: string | null) {
  const asked: TextAsk[] = [];
  return { asked, askText: async (o: TextAsk) => (asked.push(o), answer) };
}

function server(answer: RedeemAnswer | RedeemError | null) {
  const sent: string[] = [];
  return { sent, redeem: async (code: string) => (sent.push(code), answer) };
}

describe('the gift code row', () => {
  it('shows online on hosts the server takes codes from, never on iOS or WeChat', () => {
    expect(codesOffered({ host: 'web' }, { online: true })).toBe(true);
    expect(codesOffered({ host: 'playgama' }, { online: true })).toBe(true);
    expect(codesOffered({ host: 'web' }, { online: false })).toBe(false);
    expect(codesOffered({ host: 'ios' }, { online: true })).toBe(false);
    expect(codesOffered({ host: 'wechat' }, { online: true })).toBe(false);
  });

  it('sends nothing for a cancelled, empty or misspelt code', async () => {
    const net = server(null);
    expect(await redeemCode(ask(null), net, newSave)).toBeNull();
    expect(await redeemCode(ask('   '), net, newSave)).toBeNull();
    expect(await redeemCode(ask('ab'), net, newSave)).toBe(t('codes.unknown'));
    expect(await redeemCode(ask('no way!'), net, newSave)).toBe(t('codes.unknown'));
    expect(net.sent).toEqual([]);
  });

  it('says why the server refused, or that it could not be reached', async () => {
    expect(await redeemCode(ask('lantern'), server(null), newSave)).toBe(t('codes.offline'));
    const lines: Record<RedeemError, string> = {
      unknown: t('codes.unknown'),
      expired: t('codes.expired'),
      'used up': t('codes.usedUp'),
      host: t('codes.host'),
    };
    for (const [e, line] of Object.entries(lines)) expect(await redeemCode(ask('lantern'), server(e as RedeemError), newSave)).toBe(line);
  });

  it('pays a code once, into the save read after the answer', async () => {
    const box = ask(' lan-tern 26 ');
    const net = server({ id: 'a1b2c3d4', reward: { copper: 300, jade: 20 } });
    const save = { ...newSave(), copper: 100 };
    const out = await redeemCode(box, net, () => save);
    expect(net.sent).toEqual(['LANTERN26']);
    expect(box.asked[0].title).toBe(t('codes.title'));
    if (out === null || typeof out === 'string') throw new Error('not paid');
    expect(out.id).toBe('a1b2c3d4');
    expect([out.haul.copper, out.haul.jade]).toEqual([300, 20]);
    expect(out.save.copper).toBe(400);
    expect(out.save.codes).toEqual(['a1b2c3d4']);
    // the same code again, on a save that has it: nothing more
    expect(await redeemCode(ask('LANTERN26'), server({ id: 'a1b2c3d4', reward: { jade: 20 }, again: true }), () => out.save)).toBe(
      t('codes.again'),
    );
  });

  it('never pays an "already redeemed" answer, though the save forgot the code', async () => {
    // more codes since than the save keeps: the old id fell off the list
    const ids = Array.from({ length: CODES_KEPT }, (_, i) => (i + 1).toString(16).padStart(8, '0'));
    const save = { ...newSave(), copper: 100, codes: ids };
    expect(save.codes).not.toContain('a1b2c3d4');
    const out = await redeemCode(ask('LANTERN26'), server({ id: 'a1b2c3d4', reward: { copper: 300, jade: 20 }, again: true }), () => save);
    expect(out).toBe(t('codes.again'));
    expect(save.copper).toBe(100);
  });
});
