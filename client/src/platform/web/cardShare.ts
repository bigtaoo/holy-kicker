// The share card's ways out of a browser (docs/live-ops.md "Share card", ui/share/): the system's
// share sheet where the browser can hand it a file, a download where it can save one, and the link
// back to the game's own page with `?from=card`, so a player arriving by a card is counted (the
// `session` event's `via`). Like the weekly invite (inviteUrl.ts), a release reads `from` on
// purpose and without URLSearchParams, so the release-switch scan keeps it apart from the dev switches.

/** The part of `navigator` the share sheet needs. */
export interface ShareNavigator {
  canShare?(data: ShareData): boolean;
  share?(data: ShareData): Promise<void>;
}

/** Whether `nav`'s share sheet takes a PNG (phones, Safari, Chrome on Windows and ChromeOS). */
export function sharesFiles(nav: ShareNavigator | undefined, file: (name: string) => File | null = probeFile): boolean {
  if (!nav?.share || !nav.canShare) return false;
  const probe = file('card.png');
  try {
    return !!probe && nav.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

function probeFile(name: string): File | null {
  return typeof File === 'function' ? new File([new Uint8Array(0)], name, { type: 'image/png' }) : null;
}

/** Hands the card to the share sheet; false when the player closed it or the browser refused. */
export async function shareFile(nav: ShareNavigator, png: Blob, name: string, text: string): Promise<boolean> {
  try {
    await nav.share?.({ files: [new File([png], name, { type: 'image/png' })], text });
    return true;
  } catch {
    // AbortError when the sheet was closed, NotAllowedError without a fresh tap
    return false;
  }
}

/** Saves the card through a download link. */
export function downloadFile(png: Blob, name: string, doc: Document = document): boolean {
  const url = URL.createObjectURL(png);
  const a = doc.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  doc.body.appendChild(a);
  try {
    a.click();
    return true;
  } catch {
    return false;
  } finally {
    a.remove();
    // after the click has started the download
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/** `href`'s page with only `from=card` in its query. */
export function cardUrl(href: string): string {
  return `${href.replace(/[?#].*$/, '')}?from=card`;
}

/** Whether the query `search` says the page was opened from a share card. */
export function fromCard(search: string): boolean {
  return /[?&]from=card(?:[&#]|$)/.test(search);
}
