import { CODE_LIMITS, NO_CODE_HOSTS, readGiftCode, type RedeemError } from '@hk/protocol';
import { t } from '../../i18n';
import { payCode } from '../../meta/codes';
import { payHaul, type Haul } from '../../meta/haul';
import type { SaveData } from '../../meta/save';
import type { Backend } from '../../net/backend';
import type { Platform } from '../../platform/types';

// A gift code typed in Settings → Account & data (docs/live-ops.md "Live ops"): the host's text box,
// the code read as the server reads it, the server's answer, and the save paid once per code
// (meta/codes.ts). Offered only online and on hosts the server takes codes from: not iOS (App
// Store 3.1.1) or WeChat (NO_CODE_HOSTS), and not where there is no backend (GameDistribution,
// the Playgama sandbox).

/** What a code paid: the save to keep and the haul to show; or a line for a toast; null when the player cancelled. */
export type CodeOutcome = { save: SaveData; haul: Haul; id: string } | string | null;

const ERRORS: Readonly<Record<RedeemError, 'codes.unknown' | 'codes.expired' | 'codes.usedUp' | 'codes.host'>> = {
  unknown: 'codes.unknown',
  expired: 'codes.expired',
  'used up': 'codes.usedUp',
  host: 'codes.host',
};

/** Whether the account page offers a code row. */
export function codesOffered(platform: Pick<Platform, 'host'>, net: Pick<Backend, 'online'>): boolean {
  return net.online && !NO_CODE_HOSTS.includes(platform.host);
}

/** Asks for a code and redeems it; `save` is read once the server answered, so nothing earned meanwhile is lost. */
export async function redeemCode(platform: Pick<Platform, 'askText'>, net: Pick<Backend, 'redeem'>,
  save: () => SaveData): Promise<CodeOutcome> {
  const typed = await platform.askText({
    title: t('codes.title'),
    prompt: t('codes.prompt'),
    placeholder: t('codes.placeholder'),
    send: t('codes.send'),
    cancel: t('report.cancel'),
    max: CODE_LIMITS.max * 2,
    line: true,
  });
  if (typed === null || !typed.trim()) return null;
  const code = readGiftCode(typed);
  if (!code) return t('codes.unknown');
  const answer = await net.redeem(code);
  if (answer === null) return t('codes.offline');
  if (typeof answer === 'string') return t(ERRORS[answer]);
  const s = save();
  const paid = payCode(s, s.codes, answer);
  if (!paid) return t('codes.again');
  return { save: { ...payHaul(s, paid.haul), codes: paid.codes }, haul: paid.haul, id: answer.id };
}
