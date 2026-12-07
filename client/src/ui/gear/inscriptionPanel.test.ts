import { Container, Text, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { INSCRIPTION_IDS, type InscriptionId } from '@hk/engine';
import { t } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import type { Tier } from '../../meta/gear';
import { newSave, type SaveData } from '../../meta/save';
import { installHeadless } from '../../testkit/headless';
import type { IconSheet } from '../hud/buildBar';
import { tierName } from './gearText';
import { inscriptionPicker, socketIndex } from './inscriptionPanel';
import { inscriptionGoalText, inscriptionLine, inscriptionName } from './inscriptionText';

/** Every icon id draws as a white square, so seals and slot pictures are placed. */
class AllIcons extends Map<string, Texture> {
  override get(): Texture {
    return Texture.WHITE;
  }
}
installHeadless();
const ICONS: IconSheet = new AllIcons();

/** A save with chapters 1 to 3 cleared (chapter 3 on one star) and the pendant at Fine. */
function midSave(): SaveData {
  const s = newSave();
  s.cleared = 3;
  s.stars = s.stars.map((_, i) => (i < 2 ? 3 : i === 2 ? 1 : 0));
  s.gear.pendant[1] = 1;
  return s;
}

function texts(root: Container): string[] {
  const out: string[] = [];
  const walk = (c: Container) => {
    if (c instanceof Text) out.push(c.text);
    c.children.forEach((k) => walk(k as Container));
  };
  walk(root);
  return out;
}

/** The tappable row whose text includes `name`, or undefined when it is not tappable. */
function rowOf(root: Container, name: string): Container | undefined {
  let found: Container | undefined;
  const walk = (c: Container) => {
    if (c.eventMode === 'static' && c.children.some((k) => k instanceof Text && k.text === name)) found = c;
    c.children.forEach((k) => walk(k as Container));
  };
  walk(root);
  return found;
}

function picker(save: SaveData, i: number, w = 1080, h = 1920) {
  const calls: (InscriptionId | null)[] = [];
  let done = 0;
  const root = inscriptionPicker(save, i, ICONS, w, h, { inscribe: (j, id) => (expect(j).toBe(i), calls.push(id)), done: () => done++ });
  return { root, calls, done: () => done };
}

describe('the inscription picker', () => {
  it('lists every inscription: open ones with their line, the rest with their goal', () => {
    const { root } = picker(midSave(), 0);
    const words = texts(root);
    for (const id of INSCRIPTION_IDS) expect(words).toContain(inscriptionName(id));
    expect(words).toContain(inscriptionLine('cymbal'));
    expect(words).toContain(inscriptionLine('bell'));
    expect(words).toContain(inscriptionGoalText('palm'));
    expect(words).toContain(inscriptionGoalText('wrath'));
    expect(words).toContain(t('inscription.none'));
  });

  it('sets an open inscription and closes; a closed one and the held one take no tap', () => {
    const save = midSave();
    save.inscriptions[0] = 'bolt';
    const p = picker(save, 0);
    expect(rowOf(p.root, inscriptionName('palm'))).toBeUndefined();
    expect(rowOf(p.root, inscriptionName('bolt'))).toBeUndefined();
    rowOf(p.root, inscriptionName('karma'))!.emit('pointertap', undefined as never);
    expect(p.calls).toEqual(['karma']);
    expect(p.done()).toBe(1);
    rowOf(p.root, t('inscription.none'))!.emit('pointertap', undefined as never);
    expect(p.calls).toEqual(['karma', null]);
  });

  it('shows an inscription set in another slot with that slot picture, still tappable', () => {
    const save = midSave();
    save.gear.robe[1] = 1;
    save.inscriptions[1] = 'cymbal';
    const p = picker(save, 0, 2560, 1440);
    const row = rowOf(p.root, inscriptionName('cymbal'))!;
    expect(row.children.length).toBeGreaterThan(4);
    row.emit('pointertap', undefined as never);
    expect(p.calls).toEqual(['cymbal']);
  });

  it('lists a shut socket without taps and names the tier that opens it', () => {
    const save = midSave();
    const shut = socketIndex('robe');
    const p = picker(save, shut);
    expect(rowOf(p.root, inscriptionName('cymbal'))).toBeUndefined();
    expect(rowOf(p.root, t('inscription.none'))).toBeUndefined();
    expect(texts(p.root)).toContain(t('inscription.shut', { tier: tierName(BALANCE.inscriptions.socketTier as Tier) }));
    expect(socketIndex('relic')).toBe(-1);
  });
});
