import type { Application } from 'pixi.js';
import type { SimState } from '@hk/engine';
import type { PropValue } from '@hk/protocol';
import type { Art } from '../../../game/Game';
import { t } from '../../../i18n';
import { inviteCode, inviteOf } from '../../../meta/invite';
import type { Platform } from '../../../platform/types';
import { THEME } from '../../../theme';
import type { ChallengeSettled } from '../../challenge/challengeFlow';
import type { BuildReview } from '../../hud/buildReview';
import { cardDay, siteOf, topSpells, type CardKind } from '../../share/shareCard';
import { shareOffer, type ShareOffer } from '../../share/shareOffer';
import { reachedWave } from './runSummary';

// What an ended run offers to share (docs/live-ops.md "Share card"): its card, and with it the game's
// link (a share card's, counted as `via: card` when a friend opens it) or, after a weekly challenge,
// the friend invite that dares them to beat the week's best.

export interface ShareHost {
  readonly app: Application;
  readonly platform: Platform;
  readonly art: Art;
  readonly net: { track(event: 'share', props: Record<string, PropValue>): void };
  readonly device: string;
}

/** The run's part of its card. */
export interface RunFacts {
  kind: CardKind;
  chapter: number;
  hard: boolean;
  /** The wave reached, as the results show it. */
  wave: number;
  tenths: number;
  kills: number;
  stars: number;
  review: BuildReview | null;
}

/**
 * The share offer for the run that ended in `s`; `invite` the weekly dare that goes with it instead of the
 * game's link. Null where the host can send none.
 */
export function runShare(h: ShareHost, s: SimState, run: RunFacts, invite: WeeklyLink | null = null): ShareOffer | null {
  const link = invite?.url ?? h.platform.cardLink?.() ?? null;
  const said = invite ? t('weekly.shareText', { ...invite }) : `${t('shareCard.text', { wave: run.wave })}${link ? ` ${link}` : ''}`;
  const card = {
    ...run,
    won: s.outcome === 'won',
    monk: s.config.monk,
    spells: topSpells(run.review),
    day: cardDay(new Date()),
    site: siteOf(link),
  };
  const deps = {
    renderer: h.app.renderer,
    icons: h.art.icons,
    platform: h.platform,
    touch: h.device !== 'desktop',
    game: THEME === 'corgi' ? 'corgi-commando' : 'holy-kicker',
    track: (e: 'share', p: Record<string, PropValue>) => h.net.track(e, p),
  };
  return shareOffer(deps, card, said, !!link);
}

/** A weekly dare: the invite link and the week's best wave it names. */
export interface WeeklyLink {
  url: string;
  wave: number;
}

/** A weekly run's invite link and the wave it names; null for a daily or where the host makes no links. */
export function weeklyLink(platform: Pick<Platform, 'inviteLink'>, done: Pick<ChallengeSettled, 'weekly' | 'waves' | 'last'>, won: boolean,
  tenths: number): WeeklyLink | null {
  const w = done.weekly;
  const best = Math.max(w?.before ?? 0, done.waves);
  const url = w && platform.inviteLink?.(inviteCode(inviteOf(w.id, best, won && done.waves >= best ? tenths : null)));
  return url ? { url, wave: reachedWave(best, done.last) } : null;
}

/** Copies the weekly invite (the results' Challenge a friend), where the host makes links and copies. */
export function weeklyInvite(h: Pick<ShareHost, 'platform' | 'net'>, invite: WeeklyLink | null): (() => Promise<boolean>) | undefined {
  if (!invite || !h.platform.copyText) return undefined;
  const copy = h.platform.copyText.bind(h.platform);
  return async () => {
    const ok = await copy(t('weekly.shareText', { ...invite }));
    h.net.track('share', { to: 'link', from: 'weekly', ok });
    return ok;
  };
}
