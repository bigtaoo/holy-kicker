// The chapter boss's entrance, and a boss rush's next ones (ACTS.rush). waveStep.ts starts them on a
// run's last wave, hallStep.ts in a stage's hall.
import { ACTS, HARD, LADDER, type BossKind } from '../config';
import type { SimEvent } from '../events';
import { runLadder, STAGE } from '../stage';
import { body, type SimState } from '../state';
import { arm } from './affixes';
import { newBoss } from './boss';
import { spawnPoint } from './horde';
import { nightDown } from './nightBoss';
import { bossOf } from './waves';

/** The boss on the field gives way to a new one: a night boss that never fell takes its puppets and pillars with it. */
export function retire(s: SimState): void {
  if (s.boss?.night && s.boss.phase !== 'down') nightDown(s, s.boss);
}

/** A rush boss of kind `kind` comes in, `lead` with ACTS.rushLeadPercent of its health, and `pct` percent of that. */
export function rushBoss(s: SimState, kind: BossKind, lead: boolean, pct = 100): void {
  retire(s);
  const p = s.players[0];
  const at = body(0, 0);
  spawnPoint(s, p.x, p.y, at);
  const hp = Math.trunc((bossOf(kind, false).hp * runLadder(s.config, LADDER.foe, STAGE.share, HARD.foe)) / 100);
  const own = Math.trunc((hp * (lead ? ACTS.rushLeadPercent : 100)) / 100);
  s.boss = newBoss(at.x, at.y, Math.trunc((own * pct) / 100), false, kind);
  arm(s, s.boss, true);
}

/** The next boss of the rush comes (the one before has fallen ACTS.rushAfter ago). */
export function rushNext(s: SimState, events: SimEvent[], pct = 100): void {
  const kind = s.rush.shift();
  if (!kind) return;
  rushBoss(s, kind, s.rush.length > 0, pct);
  events.push({ type: 'bossNext', kind });
}
