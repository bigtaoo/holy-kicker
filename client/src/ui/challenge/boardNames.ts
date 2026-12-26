import { DICE, packDice, unpackDice, type BoardRow } from '@hk/protocol';
import { t } from '../../i18n';

// The names players go by on the boards: their own, else a dice name read in the viewer's language.

/** A dice name (server/src/boardWire.ts packDice) in the player's language: "{adj} {noun} {n}" from the string table; '' for none. */
export function diceName(dice: number): string {
  const d = unpackDice(dice);
  if (!d) return '';
  return t('board.name', { adj: t('board.adjs').split('|')[d.adj], noun: t('board.nouns').split('|')[d.noun], n: d.num });
}

/** The dice name of a row that came without a name, made from its tag (the same on every screen). */
function nameOf(tag: string): string {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) >>> 0;
  const w = DICE.words;
  return diceName(packDice(h % w, Math.floor(h / w) % w, DICE.numMin + (Math.floor(h / 1000) % (DICE.numMax - DICE.numMin + 1))));
}

/** The name a row goes by: its portal name, else its dice name, else one made from its tag. */
export function rowName(r: Pick<BoardRow, 'name' | 'dice' | 'tag'>): string {
  return r.name || diceName(r.dice) || nameOf(r.tag);
}
