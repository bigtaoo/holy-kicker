import { MongoBulkWriteError, MongoClient, MongoServerError, type Collection } from 'mongodb';
import type { CodeDoc, LiveVault } from './liveVault';
import type { LiveEvent } from './protocol';

// The real LiveVault (liveVault.ts): collections `codes` (one per code, unique by hash),
// `redemptions` (one per group and tag, unique) and `live` (the operator's events, by id), on a
// connection of their own. A use is one conditional $inc, so two players racing for the last use
// of a code cannot both get it; a claim is one insert, so one install cannot take a group twice.

type CodeRecord = Omit<CodeDoc, 'id'> & { _id: string };
interface ClaimRecord {
  group: string;
  tag: string;
  at: Date;
}
type LiveRecord = Omit<LiveEvent, 'id'> & { _id: string };

const isDup = (err: unknown) => err instanceof MongoServerError && err.code === 11000;

/**
 * The codes a refused ordered insert may have kept, to take back so a batch goes in all or none:
 * the first `insertedCount` when the driver says (a bulk write error), every one otherwise (a
 * plain duplicate error says nothing of how far it got). Each goes by id and hash, so an older
 * code that clashed on either stays untouched.
 */
export function keptBefore(docs: readonly CodeDoc[], err: unknown): readonly CodeDoc[] {
  return err instanceof MongoBulkWriteError ? docs.slice(0, err.insertedCount) : docs;
}

export class MongoLiveVault implements LiveVault {
  private constructor(
    private readonly client: MongoClient,
    private readonly codesOf: Collection<CodeRecord>,
    private readonly claims: Collection<ClaimRecord>,
    private readonly live: Collection<LiveRecord>,
  ) {}

  static async open(uri: string, dbName: string): Promise<MongoLiveVault> {
    const client = new MongoClient(uri, { maxPoolSize: 3, appName: 'holykicker-live' });
    await client.connect();
    const db = client.db(dbName);
    const codes = db.collection<CodeRecord>('codes');
    const claims = db.collection<ClaimRecord>('redemptions');
    await Promise.all([
      codes.createIndex({ hash: 1 }, { unique: true }),
      codes.createIndex({ group: 1 }),
      claims.createIndex({ group: 1, tag: 1 }, { unique: true }),
      claims.createIndex({ tag: 1 }),
    ]);
    return new MongoLiveVault(client, codes, claims, db.collection<LiveRecord>('live'));
  }

  async addCodes(docs: CodeDoc[]): Promise<boolean> {
    if (!docs.length) return true;
    try {
      await this.codesOf.insertMany(docs.map(({ id, ...d }) => ({ _id: id, ...d })), { ordered: true });
      return true;
    } catch (err) {
      if (!isDup(err)) throw err;
      const kept = keptBefore(docs, err);
      if (kept.length) await this.codesOf.deleteMany({ $or: kept.map((d) => ({ _id: d.id, hash: d.hash })) });
      return false;
    }
  }

  async codeByHash(hash: string): Promise<CodeDoc | null> {
    const d = await this.codesOf.findOne({ hash });
    return d && toDoc(d);
  }

  async codes(): Promise<CodeDoc[]> {
    return (await this.codesOf.find({}).toArray()).map(toDoc);
  }

  async stopGroup(group: string): Promise<boolean> {
    return (await this.codesOf.updateMany({ group }, { $set: { stopped: true } })).matchedCount > 0;
  }

  async claim(group: string, tag: string, now: number): Promise<boolean> {
    try {
      await this.claims.insertOne({ group, tag, at: new Date(now) });
      return true;
    } catch (err) {
      if (isDup(err)) return false;
      throw err;
    }
  }

  async claimedAt(group: string, tag: string): Promise<number | null> {
    const c = await this.claims.findOne({ group, tag });
    return c ? c.at.getTime() : null;
  }

  async unclaim(group: string, tag: string): Promise<void> {
    await this.claims.deleteOne({ group, tag });
  }

  async use(id: string): Promise<boolean> {
    const r = await this.codesOf.updateOne({ _id: id, $expr: { $lt: ['$used', '$uses'] } }, { $inc: { used: 1 } });
    return r.modifiedCount === 1;
  }

  async forgetTag(tag: string): Promise<number> {
    return (await this.claims.deleteMany({ tag })).deletedCount;
  }

  async liveEvents(): Promise<LiveEvent[]> {
    return (await this.live.find({}).sort({ from: 1, _id: 1 }).toArray()).map(({ _id, ...e }) => ({ id: _id, ...e }));
  }

  async putLive(e: LiveEvent, max: number): Promise<boolean> {
    const { id, ...rest } = e;
    if (!(await this.live.countDocuments({ _id: id }, { limit: 1 })) && (await this.live.countDocuments()) >= max) return false;
    await this.live.replaceOne({ _id: id }, rest, { upsert: true });
    return true;
  }

  async removeLive(id: string): Promise<boolean> {
    return (await this.live.deleteOne({ _id: id })).deletedCount === 1;
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}

function toDoc({ _id, ...d }: CodeRecord): CodeDoc {
  return { id: _id, ...d };
}
