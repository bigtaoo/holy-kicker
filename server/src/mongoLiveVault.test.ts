import { MongoServerError } from 'mongodb';
import { describe, expect, it } from 'vitest';
import type { CodeDoc } from './liveVault';
import { keptBefore } from './mongoLiveVault';

// What a refused batch of codes takes back (mongoLiveVault.ts addCodes), without a Mongo: the
// contract (liveVaultContract.ts) runs the whole insert against one when HK_TEST_MONGO_URL is set.

const docs = ['a', 'b', 'c'].map((id) => ({ id, hash: `h-${id}` }) as CodeDoc);

describe('keptBefore', () => {
  it('takes back the whole batch when a duplicate error does not say how far the insert got', () => {
    expect(keptBefore(docs, new MongoServerError({ message: 'E11000 duplicate key', code: 11000 }))).toEqual(docs);
  });
});
