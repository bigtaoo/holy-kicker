import { Container, Graphics } from 'pixi.js';
import { t, type Key } from '../../i18n';
import type { UiFrame } from '../layout/uiLayout';
import { button, playTap } from '../widgets/button';
import { COLORS } from '../widgets/colors';
import { backdrop } from '../widgets/panel';
import { spot } from '../layout/spots';
import { panelKey } from '../widgets/panelKeys';
import { fit, label } from '../widgets/text';
import { CARD_H, CARD_W, type ShareWay } from './shareCard';
import type { ShareOffer } from './shareOffer';

// The results' Share button and its preview (docs/live-ops.md "Share card"): a small button on the
// card's top right corner opens the card as it will be sent, with one button per way the host has
// (the share sheet or a download, then the link) and Back. What happened shows in a line under the
// card: the link copied, the picture saved, or that it failed; a share sheet the player closed says
// nothing. A results screen keeps one ShareSpot and asks it for the button, the open preview and
// the keys; the spot calls `redraw` when either changes.

type Note = 'none' | 'busy' | 'copied' | 'saved' | 'failed';

const BADGE = 120;
const WAY_TEXT: Record<ShareWay, Key> = { system: 'shareCard.send', download: 'shareCard.save', link: 'shareCard.copy' };

export class ShareSpot {
  private open = false;
  private note: Note = 'none';

  constructor(private readonly offer: ShareOffer | null | undefined, private readonly redraw: () => void) {}

  /** The preview is up: the screen under it takes no keys. */
  get shown(): boolean {
    return this.open && !!this.offer;
  }

  /**
   * The Share button for a card whose top right corner is at `x`, `y`, sitting just inside it; null with
   * nothing to offer. `onEdge` sets it on the card's top edge instead, as a card's tabs sit, for a card
   * whose top right holds a column's heads (the landscape results' build page), kept on the frame.
   */
  badge(x: number, y: number, k = 1, onEdge = false): Container | null {
    if (!this.offer) return null;
    const b = button('', BADGE, BADGE, () => this.show(), { fill: COLORS.saffron, icon: shareGlyph(54) });
    b.scale.set(k);
    const half = k * (BADGE / 2 + 18);
    b.position.set(x - half, onEdge ? Math.max(y, (k * BADGE) / 2 + 8) : y + half);
    b.label = 'share';
    return spot('share', b);
  }

  /** Adds the preview over the frame `f` to `parent` while it is open. */
  addTo(parent: Container, f: UiFrame): void {
    if (this.shown && this.offer) parent.addChild(this.panel(this.offer, f));
  }

  /** Escape closes the open preview, Enter takes its first way; true when the preview had the key. */
  key(code: string, repeat: boolean): boolean {
    if (!this.shown || !this.offer) return false;
    const k = panelKey(code, repeat);
    if (k === 'back') {
      playTap();
      this.close();
    } else if (k === 'ok' && this.note !== 'busy') {
      playTap();
      void this.send(this.offer.ways[0]);
    }
    return true;
  }

  private show(): void {
    this.open = true;
    this.note = 'none';
    // drawn now, so the share sheet opens within the tap that asks for it
    this.offer?.prepare();
    this.redraw();
  }

  private close(): void {
    this.open = false;
    this.redraw();
  }

  private async send(way: ShareWay): Promise<void> {
    if (!this.offer || this.note === 'busy') return;
    this.note = 'busy';
    this.redraw();
    const ok = await this.offer.send(way);
    // a share sheet closed unsent is no failure worth a word
    this.note = !ok ? (way === 'system' ? 'none' : 'failed') : way === 'link' ? 'copied' : way === 'download' ? 'saved' : 'none';
    if (this.open) this.redraw();
  }

  private panel(offer: ShareOffer, f: UiFrame): Container {
    const c = new Container();
    // nearly opaque: the results' own heading and key hints would read through a lighter one
    c.addChild(backdrop(f.w, f.h, 0.92));
    const head = fit(label(t('shareCard.heading'), 64, COLORS.saffron, {}, true), f.w - 120);
    // the card as large as the frame allows above the note and the buttons
    const k = Math.min((f.h - 520) / CARD_H, (f.w - 120) / CARD_W, 1);
    const cardH = k * CARD_H;
    const top = Math.max(40, (f.h - (cardH + 470)) / 2);
    head.position.set(f.w / 2, top + 40);
    const card = offer.view();
    card.scale.set(k);
    card.position.set(f.w / 2 - (k * CARD_W) / 2, top + 110);
    // the card swallows taps too, so a tap on it does not reach the screen beneath
    card.eventMode = 'static';
    c.addChild(head, card);
    const noteY = top + 110 + cardH + 60;
    const text = this.note === 'none' ? '' : this.note === 'busy' ? '…' : t(`shareCard.${this.note}`);
    if (text) {
      const note = fit(label(text, 48, this.note === 'failed' ? COLORS.text : COLORS.gold), f.w - 120);
      note.position.set(f.w / 2, noteY);
      c.addChild(note);
    }
    const ways = offer.ways.map((way, i) => ({ text: t(WAY_TEXT[way]), act: () => void this.send(way), lead: i === 0 }));
    const all = [...ways, { text: t('common.back'), act: () => this.close(), lead: false }];
    const w = Math.min(420, (f.w - 120 - 30 * (all.length - 1)) / all.length);
    const rowW = all.length * w + (all.length - 1) * 30;
    all.forEach((b, i) => {
      const v = button(b.text, w, 130, b.act, { fill: b.lead ? COLORS.saffron : COLORS.panelLocked, size: 48 });
      v.position.set(f.w / 2 - rowW / 2 + w / 2 + i * (w + 30), noteY + 120);
      if (this.note === 'busy' && b.act !== all[all.length - 1].act) v.eventMode = 'none';
      c.addChild(v);
    });
    return c;
  }
}

/** The share mark: three dots joined by two lines, `s` across, centred. */
export function shareGlyph(s: number): Graphics {
  const r = s * 0.15;
  const a = { x: s / 2 - r, y: -s / 2 + r };
  const b = { x: -s / 2 + r, y: 0 };
  const d = { x: s / 2 - r, y: s / 2 - r };
  const g = new Graphics()
    .moveTo(a.x, a.y).lineTo(b.x, b.y).lineTo(d.x, d.y)
    .stroke({ color: COLORS.outline, width: s * 0.1, cap: 'round', join: 'round' });
  for (const p of [a, b, d]) g.circle(p.x, p.y, r);
  return g.fill(COLORS.outline);
}
