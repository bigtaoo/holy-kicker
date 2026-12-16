// App Store Connect API (https://developer.apple.com/documentation/appstoreconnectapi) for the store
// scripts in this folder: a JWT signed with the team's API key, and JSON:API requests. The key's
// .p8 stays outside the repo; ASC_KEY_PATH, ASC_KEY_ID and ASC_ISSUER_ID name it (docs/store.md
// "Scripts"), defaulting to the CI key's local copy.
import { createPrivateKey, createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const KEY_ID = process.env.ASC_KEY_ID ?? 'K4Q4TH8MV2';
const ISSUER = process.env.ASC_ISSUER_ID ?? '224cc711-0aeb-4121-bc6c-ebe9d072463a';
const KEY_PATH = process.env.ASC_KEY_PATH ?? `D:/cloud/ios/material/AuthKey_${KEY_ID}.p8`;
export const APP_ID = process.env.ASC_APP_ID ?? '6820657515';
const BASE = 'https://api.appstoreconnect.apple.com';

const b64 = (b) => Buffer.from(b).toString('base64url');

let cached = { token: '', until: 0 };

function token() {
  const now = Math.floor(Date.now() / 1000);
  if (cached.until > now + 60) return cached.token;
  const head = b64(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }));
  const body = b64(JSON.stringify({ iss: ISSUER, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' }));
  const sign = createSign('SHA256');
  sign.update(`${head}.${body}`);
  const sig = sign.sign({ key: createPrivateKey(readFileSync(KEY_PATH)), dsaEncoding: 'ieee-p1363' });
  cached = { token: `${head}.${body}.${b64(sig)}`, until: now + 1200 };
  return cached.token;
}

/** One request; resolves to the parsed body (null for 204), throws with Apple's errors otherwise. */
export async function asc(method, path, data) {
  const res = await fetch(path.startsWith('http') ? path : BASE + path, {
    method,
    headers: { Authorization: `Bearer ${token()}`, ...(data && { 'Content-Type': 'application/json' }) },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    // A STATE_ERROR names its causes only in meta.associatedErrors, keyed by the resource at fault.
    const linked = (e) =>
      Object.values(e.meta?.associatedErrors ?? {})
        .flat()
        .map((a) => ` [${a.code}: ${a.detail ?? a.title}]`)
        .join('');
    const why = json?.errors?.map((e) => `${e.code}: ${e.detail ?? e.title}${linked(e)}`).join('; ') ?? res.statusText;
    throw new Error(`${method} ${path} → ${res.status} ${why}`);
  }
  return json;
}

/** Every item of a paged list. */
export async function all(path) {
  const out = [];
  for (let next = path; next;) {
    const page = await asc('GET', next);
    out.push(...page.data);
    next = page.links?.next ?? null;
  }
  return out;
}

/** Uploads a file through an asset reservation's operations (screenshots, Game Center images). */
export async function uploadParts(operations, bytes) {
  for (const op of operations) {
    const part = bytes.subarray(op.offset, op.offset + op.length);
    const res = await fetch(op.url, { method: op.method, headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
      body: part });
    if (!res.ok) throw new Error(`upload part ${op.offset} → ${res.status}`);
  }
}
