import { Rectangle, type Container, type Renderer } from 'pixi.js';
import type { PropValue } from '@hk/protocol';
import type { Platform } from '../../platform/types';
import type { IconSheet } from '../hud/buildBar';
import { CARD_H, CARD_W, cardFile, shareWays, type ShareCard, type ShareWay } from './shareCard';
import { shareCardView } from './shareCardView';

// What the results' Share button offers (docs/live-ops.md "Share card"): the card's picture, the
// ways this host can send it, and the sending. The picture is drawn off screen at 1080 x 1350 when
// a way is taken; the preview draws its own copy. Every send is counted (`share`, from 'card'),
// none is rewarded.

export interface ShareOffer {
  readonly card: ShareCard;
  /** The ways offered, the leading one first; never empty. */
  readonly ways: readonly ShareWay[];
  /** A fresh drawing of the card, for the preview. */
  view(): Container;
  /** Draws the picture ahead of the first send (the preview opening), so a share sheet opens within the tap. */
  prepare(): void;
  /** Sends the card one way; resolves whether the host took it. */
  send(way: ShareWay): Promise<boolean>;
}

export interface ShareDeps {
  renderer: Renderer;
  icons: IconSheet;
  platform: Pick<Platform, 'shareImage' | 'downloadImage' | 'copyText'>;
  /** A phone or tablet: the share sheet leads. */
  touch: boolean;
  /** The file's name before its day ('holy-kicker'). */
  game: string;
  track(event: 'share', props: Record<string, PropValue>): void;
}

/**
 * The offer for `card`, the message `said` going with it (its link in it, if it `links`, which lets the link
 * way copy it); null where the host can send it no way at all.
 */
export function shareOffer(deps: ShareDeps, card: ShareCard, said: string, links: boolean): ShareOffer | null {
  const { platform } = deps;
  const ways = shareWays({ system: !!platform.shareImage, download: !!platform.downloadImage, link: links && !!platform.copyText },
    deps.touch);
  if (ways.length === 0) return null;
  // drawn once, kept for every send; a failed drawing is tried again next time
  let drawn: Promise<Blob | null> | null = null;
  const prepare = (): Promise<Blob | null> => {
    drawn ??= picture(deps, card).catch(() => null).then((png) => {
      if (!png) drawn = null;
      return png;
    });
    return drawn;
  };
  const send = async (way: ShareWay): Promise<boolean> => {
    if (way === 'link') return (await platform.copyText?.(said)) ?? false;
    const png = await prepare();
    if (!png) return false;
    const name = cardFile(deps.game, card.day);
    if (way === 'system') return (await platform.shareImage?.(png, name, said)) ?? false;
    return (await platform.downloadImage?.(png, name)) ?? false;
  };
  return {
    card,
    ways,
    view: () => shareCardView(card, deps.icons),
    prepare: () => void prepare(),
    send: async (way) => {
      const ok = await send(way).catch(() => false);
      deps.track('share', { from: 'card', to: way, kind: card.kind, ok });
      return ok;
    },
  };
}

/** The card as a PNG, null when the canvas would not give one. */
async function picture(deps: ShareDeps, card: ShareCard): Promise<Blob | null> {
  const view = shareCardView(card, deps.icons);
  try {
    const canvas = deps.renderer.extract.canvas({ target: view, frame: new Rectangle(0, 0, CARD_W, CARD_H), resolution: 1 });
    return await blobOf(canvas as unknown as HTMLCanvasElement | OffscreenCanvas);
  } finally {
    view.destroy({ children: true });
  }
}

function blobOf(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob | null> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/png' });
  return new Promise((done) => canvas.toBlob((b) => done(b), 'image/png'));
}
