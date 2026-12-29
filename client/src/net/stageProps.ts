import type { SimEvent, SimState } from '@hk/engine';
import { stageRun } from '@hk/engine/stage';
import type { DoorSign, PropValue } from '@hk/protocol';

// What a stage run (docs/yard-design.md: four walled yards and a hall) says of itself on the wire
// (server/src/stageWire.ts, docs/events.md "Stage runs"), read from the run's own state, so whatever
// starts one need not say. Every one of these is empty for an open-field run, whose events and board
// entry stay as they were: the server refuses a whole batch for a stage field on one of those.

/** The run's stage of its chapter, for every event of a run; nothing for a run in the open field, the arena or a prototype yard. */
export function stageProps(s: Pick<SimState, 'config'>): { stage?: number } {
  return stageRun(s.config) ? { stage: s.config.stage } : {};
}

/** What the run adds to its board entry: its stage, the yards cleared and the signs of the doors taken, in order. */
export function stageFields(s: Pick<SimState, 'config' | 'yard'>): { stage?: number; yards?: number; doors?: DoorSign[] } {
  const run = s.yard?.stage;
  return run && stageRun(s.config) ? { stage: s.config.stage, yards: run.cleared, doors: [...run.taken] } : {};
}

/** The same for `run_end`, whose fields are plain values: the doors joined by commas, '' for none. */
export function stageEndProps(s: Pick<SimState, 'config' | 'yard'>): Record<string, PropValue> {
  const { doors, ...rest } = stageFields(s);
  return doors ? { ...rest, doors: doors.join(',') } : {};
}

/**
 * The `door` event for the door the hero just went through: the yard it leads out of, the signs its
 * doors offered and the one he took. Null for the door to the hall, which offers no choice, and for
 * any other event.
 */
export function doorProps(s: Pick<SimState, 'config' | 'yard'>, e: SimEvent): Record<string, PropValue> | null {
  if (e.type !== 'doorTaken' || e.sign === 'hall' || !stageRun(s.config)) return null;
  // by the event's yard, not the state's: the state stands in the next one already
  const signs = s.yard?.stage?.offers[e.yard - 1];
  if (!signs) return null;
  return { chapter: s.config.chapter, hard: s.config.hard, stage: s.config.stage!, yard: e.yard, signs: signs.join(','), took: e.sign };
}
