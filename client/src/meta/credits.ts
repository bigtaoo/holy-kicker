import data from './credits.json';

// The credits page's data (docs/design.md "Credits"): who made the game, its sounds, music, fonts
// and libraries, with each licence. Names and titles stay as their makers wrote them; only the
// headings are translated. Each theme credits its own sounds (a build ships one art set).

export type CreditKind = 'game' | 'sound' | 'music' | 'fonts' | 'code';
export const CREDIT_KINDS: readonly CreditKind[] = ['game', 'sound', 'music', 'fonts', 'code'];

export interface Credit {
  who: string;
  what: string;
  licence?: string;
  theme?: 'monk' | 'corgi';
  /** The folders under art/audio/source/ the credit covers (credits.test.ts checks every pick has one). */
  src?: string[];
}

export const CREDITS = data as Record<CreditKind, Credit[]>;

/** A line of the page: a heading, or one credit. */
export type CreditLine = { kind: CreditKind; credit: null } | { kind: CreditKind; credit: Credit };

/** Every line for `theme`, a heading before each kind. */
export function creditLines(theme: 'monk' | 'corgi'): CreditLine[] {
  const out: CreditLine[] = [];
  for (const kind of CREDIT_KINDS) {
    const own = CREDITS[kind].filter((c) => !c.theme || c.theme === theme);
    if (!own.length) continue;
    out.push({ kind, credit: null });
    for (const credit of own) out.push({ kind, credit });
  }
  return out;
}

/** The lines cut into pages of at most `per`; a page never ends on a heading, and a page that starts mid-kind repeats its heading. */
export function creditPages(lines: readonly CreditLine[], per: number): CreditLine[][] {
  const pages: CreditLine[][] = [];
  let page: CreditLine[] = [];
  for (const line of lines) {
    if (page.length >= per || (line.credit === null && page.length >= per - 1)) {
      pages.push(page);
      page = [];
    }
    if (!page.length && line.credit !== null) page.push({ kind: line.kind, credit: null });
    page.push(line);
  }
  if (page.length) pages.push(page);
  return pages;
}

/** The credit covering an audio pick's path (`source/...`), if any. */
export function creditFor(path: string, theme: 'monk' | 'corgi'): Credit | undefined {
  const rel = path.replace(/^source\//, '');
  for (const kind of CREDIT_KINDS) {
    for (const c of CREDITS[kind]) {
      if (c.theme && c.theme !== theme) continue;
      if (c.src?.some((s) => rel.startsWith(s))) return c;
    }
  }
  return undefined;
}
