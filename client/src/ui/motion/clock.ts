import { motionInstant } from './policy';

// Entrance clocks kept outside the views that get rebuilt. The lobby rebuilds a panel on every
// relayout, so a tween timed by its node would replay on each tap; timed here by a key ('panel:
// shop'), it plays once when the panel opens and stays finished while the panel is rebuilt.

const SETTLED = 1e9;

export class EntranceClock {
  private readonly started = new Map<string, number>();

  constructor(private readonly now: () => number = defaultNow) {}

  /** (Re)starts the entrance of `key`. */
  start(key: string): void {
    this.started.set(key, motionInstant() ? -SETTLED : this.now());
  }

  /** Starts `key` only if it has not started yet; true when this call started it. */
  begin(key: string): boolean {
    if (this.started.has(key)) return false;
    this.start(key);
    return true;
  }

  /** Seconds since `key` started; a key never started counts as long settled. */
  age(key: string): number {
    const at = this.started.get(key);
    return at === undefined ? SETTLED : (this.now() - at) / 1000;
  }

  /** 0..1 through an entrance of `dur` seconds, after an optional `delay`. */
  progress(key: string, dur: number, delay = 0): number {
    if (dur <= 0) return 1;
    const t = (this.age(key) - delay) / dur;
    return t <= 0 ? 0 : t >= 1 ? 1 : t;
  }

  settled(key: string, dur: number): boolean {
    return this.progress(key, dur) >= 1;
  }

  /** Forgets `key`, so its next `begin` plays the entrance again. */
  end(key: string): void {
    this.started.delete(key);
  }

  clear(): void {
    this.started.clear();
  }
}

function defaultNow(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** The UI's shared clock, for screens that rebuild their views. */
export const entrances = new EntranceClock();
