import { Container } from 'pixi.js';
import { formatAmount, t, type Key } from '../../i18n';
import { BALANCE } from '../../meta/balance';
import { seasonDye } from '../../meta/dyes';
import type { SaveData } from '../../meta/save';
import { stagesLive } from '../../meta/stagesLive';
import { thisTrial, TRIAL_STAGES, trialChapter, trialCopper, trialMutator, trialOpen, trialReached, trialStage, trialStagesWon,
  trialWaiting } from '../../meta/trial';
import type { TasksBox } from './achievePanel';
import { iconSprite, lockIcon, type IconSheet } from '../hud/buildBar';
import { dyeDisc, dyeName } from '../panels/dyePanel';
import { stageName } from '../lobby/stagePath';
import { reachedWave } from '../shell/run/runSummary';
import { COLORS } from '../widgets/colors';
import { button } from '../widgets/button';
import { fit, label } from '../widgets/text';
import { SLIP_INK, paperSlip } from '../widgets/paperSlip';
import { moonGateBack, moonGateLip } from '../widgets/moonGate';
import { TEMPLE } from '../widgets/palette';

// The season trial page of the tasks panel (meta/trial.ts, docs/economy.md "Season trial"): this
// season's rules (the hard chapter, the mutator, no revives), the best wave this season (as yard stages:
// the stages won, and Start names the one it plays), the milestones as tiles (the wave or stage, what
// it pays), the season's dye that the clear gives, the seasons cleared, and one Claim for every
// milestone reached, or Start trial. The season's dye hangs in a
// moon gate (under the prize in portrait, beside the milestones in landscape), its lip bronze and
// a lock at its foot until chapter 20 is cleared, when the page shows what opens it. Builders
// only, like economyPanels.ts.

export interface TrialActions {
  claimTrial: () => void;
  startTrial: () => void;
}

const TILE_W = 280;
const TILE_H = 200;
/** The prize gate's radius: in portrait, where it has the page's foot to itself; beside the milestones in landscape. */
const GATE_R = 110;
const GATE_R_WIDE = 84;
const GATE_LOCK = 72;

/** The season's dye `dye` (a dye list index) in a moon gate of radius `r`; locked, its lip is bronze and a lock hangs at its foot. */
function prizeGate(dye: number, r: number, open: boolean, icons: IconSheet): Container {
  const c = new Container();
  const look = { lip: open ? TEMPLE.goldLeaf : TEMPLE.bronze, glowAlpha: open ? 0.22 : 0.08 };
  c.addChild(moonGateBack(r, look));
  const disc = dyeDisc(BALANCE.dyes.list[dye].id, r - 18);
  if (disc) c.addChild(disc);
  c.addChild(moonGateLip(r, look));
  if (!open) {
    const lock = lockIcon(icons, GATE_LOCK);
    lock.y = r + 6;
    c.addChild(lock);
  }
  return c;
}

/** One milestone on a paper slip: the wave over what it pays; lit while it waits, faded once paid. */
function stepTile(save: SaveData, season: number, i: number, reached: boolean, claimed: boolean, icons: IconSheet): Container {
  const s = BALANCE.trial.steps[i];
  const lit = reached && !claimed;
  const tile = new Container();
  tile.addChild(paperSlip(TILE_W, TILE_H, lit ? 'lit' : 'unlit', 20, lit ? COLORS.saffron : COLORS.panelLocked));
  const wave = fit(
    label(stagesLive() ? t('results.stage', { n: s.stage }) : t('trial.step', { n: s.wave }), 48, lit ? SLIP_INK.text : SLIP_INK.dim),
    TILE_W - 20,
  );
  wave.y = -60;
  tile.addChild(wave);
  const [icon, amount] = s.jade ? ['jade', formatAmount(s.jade)] : ['copper', formatAmount(trialCopper(save, i))];
  const sprite = iconSprite(icons, icon, 60);
  const prize = s.dye ? seasonDye(season) : -1;
  const disc = prize >= 0 ? dyeDisc(BALANCE.dyes.list[prize].id, 28) : null;
  if (sprite) {
    sprite.position.set(disc ? -36 : 0, 4);
    tile.addChild(sprite);
  }
  if (disc) {
    disc.position.set(36, 4);
    tile.addChild(disc);
  }
  const pays = fit(label(amount, 48, lit ? SLIP_INK.text : icon === 'jade' ? SLIP_INK.jade : SLIP_INK.copper), TILE_W - 20);
  pays.y = 62;
  tile.addChild(pays);
  if (claimed) tile.alpha = 0.4;
  return tile;
}

/** The trial page from the box top `top`. */
export function trialRows(save: SaveData, now: number, box: TasksBox, top: number, icons: IconSheet, a: TrialActions): Container {
  const c = new Container();
  const y0 = top + box.head;
  const line = (text: string, y: number, colour: number = COLORS.dim, size = 48) => {
    const l = fit(label(text, size, colour), box.w - 80);
    l.y = y;
    c.addChild(l);
    return l;
  };
  const m = trialMutator(save, now);
  line(t('trial.title'), y0 + 195, COLORS.saffron, 56);
  line(t('trial.rules', { n: trialChapter(save), mutator: t(`mutator.${m}` as Key) }), y0 + 260, COLORS.text);
  line(t('mutator.line', { name: t(`mutator.${m}` as Key), info: t(`mutator.${m}Info` as Key) }), y0 + 325);
  const open = trialOpen(save);
  const tr = thisTrial(save, now);
  const season = tr.season; // the saved one while the clock is behind it
  // the save keeps waves cleared (the milestones count those), the line the wave reached, as the chapter card
  if (open && stagesLive()) line(t('lobby.trialStages', { n: trialStagesWon(tr), total: TRIAL_STAGES }), y0 + 400, COLORS.saffron);
  else if (open && tr.best > 0) line(t('trial.best', { n: reachedWave(tr.best, BALANCE.waves) }), y0 + 400, COLORS.saffron);

  const steps = BALANCE.trial.steps;
  const pitch = TILE_W + 30;
  steps.forEach((s, i) => {
    const tile = stepTile(save, season, i, open && trialReached(tr, s), (tr.claimed & (1 << i)) !== 0, icons);
    tile.position.set((i - (steps.length - 1) / 2) * pitch, y0 + 540);
    c.addChild(tile);
  });
  const prize = seasonDye(season);
  if (prize >= 0) {
    line(t('trial.dyePrize'), y0 + 690);
    line(dyeName(BALANCE.dyes.list[prize].id), y0 + 755, COLORS.saffron);
  }
  if (tr.cleared.length) line(t('trial.marks', { n: tr.cleared.length }), y0 + 825);

  const y = top + box.h - 230;
  if (prize >= 0) {
    const wide = box.w > TILE_W * steps.length + 2 * pitch;
    const gate = prizeGate(prize, wide ? GATE_R_WIDE : GATE_R, open, icons);
    // landscape: right of the milestones, halfway to the box's edge; portrait: between the prize and the foot
    if (wide) gate.position.set((steps.length * pitch) / 2 + (box.w / 2 - (steps.length * pitch) / 2) / 2, y0 + 540);
    else gate.y = (y0 + 870 + y - 80) / 2;
    c.addChild(gate);
  }
  const waiting = open ? trialWaiting(tr).length : 0;
  if (!open) line(t('trial.locked', { n: BALANCE.chapters }), y, COLORS.dim);
  else {
    const b = waiting > 0
      ? button(t('merit.claim', { n: waiting }), 760, 120, a.claimTrial, { fill: COLORS.saffron, size: 48 })
      : stagesLive()
      ? button(`${t('trial.start')} · ${stageName(trialChapter(save), trialStage(save, now) - 1, true)}`, 760, 120, a.startTrial, {
        size: 52,
      })
      : button(t('trial.start'), 600, 120, a.startTrial, { size: 52 });
    b.y = y;
    c.addChild(b);
  }
  return c;
}
