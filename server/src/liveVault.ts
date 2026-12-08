import type { CodeReward, Game, LiveEvent } from './protocol';

// Where gift codes, their redemptions and the operator's event schedule live (codes.ts, live.ts).
// The routes only see LiveVault and do the rules themselves on its small steps, so both vaults
// behave the same by construction: MongoLiveVault (mongoLiveVault.ts) is the real one, on its own
// connection like the cloud save's, MemoryLiveVault serves the tests and a local run.
// liveVaultContract.ts holds both to the same behaviour (storeParity.test.ts).

/** One code as kept: its HMAC (never its text), its group (its own id, or its batch's) and its terms. */
export interface CodeDoc {
  id: string;
  hash: string;
  group: string;
  hint: string;
  reward: CodeReward;
  /** How many installs may take it, and how many did. */
  uses: number;
  used: number;
  from?: number;
  to?: number;
  game?: Game;
  note?: string;
  stopped?: true;
  at: number;
}

export interface LiveVault {
  /** Keeps all of `docs`, or none when an id or a hash is taken already (an older code then stays as it was). */
  addCodes(docs: CodeDoc[]): Promise<boolean>;
  codeByHash(hash: string): Promise<CodeDoc | null>;
  codes(): Promise<CodeDoc[]>;
  /** Stops every code of a group; false when there is none. */
  stopGroup(group: string): Promise<boolean>;
  /** Notes that `tag` took the group; false when it had already. */
  claim(group: string, tag: string, now: number): Promise<boolean>;
  /** When `tag` claimed `group` (the `now` claim was given); null when it has not. */
  claimedAt(group: string, tag: string): Promise<number | null>;
  unclaim(group: string, tag: string): Promise<void>;
  /** Takes one use of the code: false when all are taken. */
  use(id: string): Promise<boolean>;
  /** Deletes what `tag` took (the forget route); how many. */
  forgetTag(tag: string): Promise<number>;
  /** The events by first day, then id. */
  liveEvents(): Promise<LiveEvent[]>;
  /** Adds the event, or replaces the one with its id: false when the list is full. */
  putLive(e: LiveEvent, max: number): Promise<boolean>;
  removeLive(id: string): Promise<boolean>;
  close(): Promise<void>;
}

export class MemoryLiveVault implements LiveVault {
  readonly docs = new Map<string, CodeDoc>();
  readonly claims = new Map<string, number>();
  private events: LiveEvent[] = [];

  async addCodes(docs: CodeDoc[]): Promise<boolean> {
    const hashes = new Set([...this.docs.values()].map((d) => d.hash));
    if (docs.some((d) => hashes.has(d.hash) || this.docs.has(d.id))) return false;
    if (new Set(docs.map((d) => d.hash)).size !== docs.length || new Set(docs.map((d) => d.id)).size !== docs.length) return false;
    for (const d of docs) this.docs.set(d.id, { ...d });
    return true;
  }

  async codeByHash(hash: string): Promise<CodeDoc | null> {
    for (const d of this.docs.values()) if (d.hash === hash) return { ...d };
    return null;
  }

  async codes(): Promise<CodeDoc[]> {
    return [...this.docs.values()].map((d) => ({ ...d }));
  }

  async stopGroup(group: string): Promise<boolean> {
    let any = false;
    for (const d of this.docs.values())
      if (d.group === group) {
        d.stopped = true;
        any = true;
      }
    return any;
  }

  async claim(group: string, tag: string, now: number): Promise<boolean> {
    const k = `${group}:${tag}`;
    if (this.claims.has(k)) return false;
    this.claims.set(k, now);
    return true;
  }

  async claimedAt(group: string, tag: string): Promise<number | null> {
    return this.claims.get(`${group}:${tag}`) ?? null;
  }

  async unclaim(group: string, tag: string): Promise<void> {
    this.claims.delete(`${group}:${tag}`);
  }

  async use(id: string): Promise<boolean> {
    const d = this.docs.get(id);
    if (!d || d.used >= d.uses) return false;
    d.used++;
    return true;
  }

  async forgetTag(tag: string): Promise<number> {
    let n = 0;
    for (const k of [...this.claims.keys()])
      if (k.endsWith(`:${tag}`)) {
        this.claims.delete(k);
        n++;
      }
    return n;
  }

  async liveEvents(): Promise<LiveEvent[]> {
    return this.events.map((e) => ({ ...e })).sort((a, b) => a.from - b.from || (a.id < b.id ? -1 : 1));
  }

  async putLive(e: LiveEvent, max: number): Promise<boolean> {
    const i = this.events.findIndex((x) => x.id === e.id);
    if (i >= 0) this.events[i] = { ...e };
    else if (this.events.length >= max) return false;
    else this.events.push({ ...e });
    return true;
  }

  async removeLive(id: string): Promise<boolean> {
    const before = this.events.length;
    this.events = this.events.filter((e) => e.id !== id);
    return this.events.length < before;
  }

  async close(): Promise<void> {}
}
