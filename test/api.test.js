import assert from 'node:assert/strict';
import { createPublicKey, verify } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/server-app.js';
import { createBlobStore, createStore } from '../src/store.js';

const secret = 'a-test-secret-at-least-thirty-two-characters';
const email = 'operator@example.com';
const password = 'tests-only-admin-password';
const tomorrow = '2030-04-06';
const dayAfter = '2030-04-07';
const terms = {
  candidateName: 'Riley Chang', candidateEmail: 'riley@example.com',
  title: 'Design Engineer', location: 'Bengaluru, India', workMode: 'Hybrid',
  employmentType: 'Full-time', amount: 2100000, currency: 'INR',
  startDate: dayAfter, expiresOn: tomorrow, notes: 'Includes a six-week onboarding plan.',
};

async function harness(t, options = {}) {
  const store = options.store ?? createStore();
  const app = createApp({
    store, secret, demoEnabled: true, adminEmail: email, adminPassword: password,
    clock: () => new Date('2030-04-05T10:00:00Z'), ...options,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  return { base, store, client: () => client(base) };
}

function client(base) {
  let cookie;
  return async (url, method = 'GET', body, headers = {}) => {
    const response = await fetch(base + url, {
      method,
      headers: { ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json' }), ...headers },
      body: body && JSON.stringify(body),
    });
    const session = response.headers.get('set-cookie');
    if (session) cookie = session.split(';')[0];
    return { status: response.status, body: await response.json(), headers: response.headers };
  };
}

async function demo(recruiter) {
  assert.equal((await recruiter('/api/demo', 'POST', { role: 'recruiter' })).status, 200);
}

async function createAndIssue(recruiter, input = terms) {
  const draft = await recruiter('/api/offers', 'POST', input);
  assert.equal(draft.status, 201);
  const { code } = draft.body.offer;
  const issue = await recruiter('/api/offers/' + code + '/actions', 'POST', { action: 'issue' });
  assert.equal(issue.status, 200);
  return { code, ...issue.body };
}

test('an issued offer has a private invite and a public receipt with no candidate or pay data', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  const publicClient = h.client();
  await demo(recruiter);
  const { code, invite, offer } = await createAndIssue(recruiter);
  assert.equal(offer.status, 'issued');
  assert.ok(invite);
  const locked = await publicClient('/api/offers/' + code);
  assert.equal(locked.status, 401);
  const receipt = await publicClient('/api/verify/' + code);
  assert.equal(receipt.status, 200);
  assert.equal(receipt.body.receipt.result, 'verified');
  assert.match(receipt.body.receipt.fingerprint, /^[a-f0-9]{64}$/);
  assert.equal(receipt.headers.get('cache-control'), 'no-store');
  const data = JSON.stringify(receipt.body);
  for (const privateValue of [terms.candidateName, terms.candidateEmail, terms.amount, terms.notes, invite]) {
    assert.ok(!data.includes(privateValue), String(privateValue));
  }
});

test('an invited candidate can decide once and the recruiter sees the audit trail', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  const candidate = h.client();
  await demo(recruiter);
  const { code, invite } = await createAndIssue(recruiter);
  const endpoint = '/api/offers/' + code + '/actions';
  assert.equal((await candidate('/api/invite', 'POST', { code, token: 'A'.repeat(43) })).status, 404);
  assert.equal((await candidate('/api/invite', 'POST', { code: { toString: 0 }, token: invite })).status, 404);
  assert.equal((await candidate('/api/invite', 'POST', { code: [code], token: invite })).status, 404);
  assert.equal((await candidate('/api/invite', 'POST', { code, token: invite })).status, 200);
  assert.equal((await candidate('/api/offers/' + code)).body.offer.amount, terms.amount);
  assert.equal((await candidate(endpoint, 'POST', { action: 'revoke' })).status, 403);
  const outcomes = await Promise.all([
    candidate(endpoint, 'POST', { action: 'accept' }),
    candidate(endpoint, 'POST', { action: 'decline' }),
  ]);
  assert.deepEqual(outcomes.map((r) => r.status).sort(), [200, 409]);
  const record = (await recruiter('/api/offers/' + code)).body.offer;
  assert.ok(['accepted', 'declined'].includes(record.status));
  assert.deepEqual(record.events.map((event) => event.type), ['created', 'issued', record.status]);
});

test('a recruiter cannot see another workspace, edit issued terms, or expose a revoked invite', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  const other = h.client();
  await demo(recruiter);
  await demo(other);
  const { code, invite } = await createAndIssue(recruiter);
  const path = '/api/offers/' + code;
  assert.equal((await other(path)).status, 404);
  assert.equal((await recruiter(path, 'PUT', terms)).status, 409);
  assert.equal((await recruiter(path + '/actions', 'POST', { action: 'revoke' })).status, 200);
  assert.equal((await other('/api/verify/' + code)).body.receipt.result, 'revoked');
  assert.equal((await h.client()('/api/invite', 'POST', { code, token: invite })).status, 404);
});

test('only an admin can review a new recruiter, and issuer suspension disables trust', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  const admin = h.client();
  const signup = await recruiter('/api/register', 'POST', {
    name: 'Alex Rivera', email: 'alex@northstarlabs.example', password: 'tests-only-recruiter-pass',
    company: 'Northstar Labs', evidence: 'Reviewed via the company HR team.',
  });
  assert.equal(signup.status, 201);
  const id = signup.body.actor.id;
  assert.equal((await recruiter('/api/offers', 'POST', terms)).status, 403);
  assert.equal((await recruiter('/api/recruiters/' + id + '/review', 'POST', { decision: 'approve', note: 'Checked.' })).status, 403);
  assert.equal((await admin('/api/login', 'POST', { email, password })).status, 200);
  assert.equal((await admin('/api/recruiters')).body.recruiters[0].status, 'pending');
  assert.equal((await admin('/api/recruiters/' + id + '/review', 'POST', { decision: 'approve', note: 'Checked.' })).status, 200);
  const { code, invite } = await createAndIssue(recruiter);
  assert.equal((await admin('/api/recruiters/' + id + '/review', 'POST', { decision: 'reject', note: 'Employer withdrew confirmation.' })).status, 200);
  assert.equal((await h.client()('/api/verify/' + code)).body.receipt.result, 'issuer-unverified');
  assert.equal((await h.client()('/api/invite', 'POST', { code, token: invite })).status, 404);
});

test('drafts are private, data is validated, and cross-origin mutations are rejected', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  await demo(recruiter);
  assert.equal((await recruiter('/api/offers', 'POST', { ...terms, amount: -1 })).status, 422);
  assert.equal((await recruiter('/api/offers', 'POST', { ...terms, expiresOn: '2030-02-31' })).status, 422);
  assert.equal((await recruiter('/api/offers', 'POST', terms, { Origin: 'https://other.example' })).status, 403);
  const draft = await recruiter('/api/offers', 'POST', terms);
  const { code } = draft.body.offer;
  assert.equal((await recruiter('/api/verify/' + code)).status, 404);
  const updated = await recruiter('/api/offers/' + code, 'PUT', { ...terms, title: 'New Title' });
  assert.equal(updated.body.offer.title, 'New Title');
  assert.equal(updated.body.offer.events.at(-1).type, 'updated');
});

test('expiry and tamper checks take effect before candidate decisions', async (t) => {
  let now = '2030-04-06T23:00:00Z';
  const h = await harness(t, { clock: () => new Date(now) });
  const recruiter = h.client();
  const candidate = h.client();
  await demo(recruiter);
  const { code, invite } = await createAndIssue(recruiter);
  assert.equal((await candidate('/api/invite', 'POST', { code, token: invite })).status, 200);
  now = '2030-04-07T00:00:00Z';
  assert.equal((await candidate('/api/verify/' + code)).body.receipt.result, 'expired');
  assert.equal((await candidate('/api/offers/' + code + '/actions', 'POST', { action: 'accept' })).status, 409);
  await h.store.change(code.split('-')[1], (state) => { state.offers[code].amount = 1; });
  assert.equal((await candidate('/api/verify/' + code)).body.receipt.result, 'integrity-failed');
});

test('the file store survives restart and rolls back a failed change', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'offertrust-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = createStore({ directory: dir });
  await store.change('PUBLIC', (state) => { state.members.first = { name: 'Saved' }; });
  await assert.rejects(store.change('PUBLIC', (state) => {
    state.members.first.name = 'Lost';
    throw new Error('rollback');
  }), /rollback/);
  const reloaded = createStore({ directory: dir });
  assert.equal((await reloaded.read('PUBLIC')).members.first.name, 'Saved');
});

test('web routes use a restrictive content policy and expose a health probe', async (t) => {
  const h = await harness(t);
  const page = await fetch(h.base + '/verify');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(await page.text(), /OfferTrust/);
  assert.equal((await fetch(h.base + '/healthz')).status, 200);
});

test('the health probe reports unavailable storage and recovers when the directory is restored', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'offertrust-health-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'data');
  await writeFile(directory, 'simulated invalid storage mount');
  const { base } = await harness(t, { store: createStore({ directory }) });

  const failed = await fetch(base + '/healthz');
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await failed.json(), { status: 'unavailable' });

  await rm(directory);
  const ready = await fetch(base + '/healthz');
  assert.equal(ready.status, 200);
  assert.deepEqual(await ready.json(), { status: 'ok' });
});

test('blob updates preserve strong ETags and retry competing writes', async () => {
  class PreconditionFailed extends Error {}
  let version = 0;
  let contents;
  const storage = createBlobStore({
    BlobPreconditionFailedError: PreconditionFailed,
    async get(_path, { headers }) {
      if (!contents) return null;
      const etag = '"' + version + '"';
      return {
        blob: { etag: headers?.['accept-encoding'] === 'identity' ? etag : 'W/' + etag },
        stream: new Response(contents).body,
      };
    },
    async put(_path, body, options) {
      if (contents && options.ifMatch !== '"' + version + '"') throw new PreconditionFailed();
      version += 1;
      contents = body;
    },
  });
  await storage.change('PUBLIC', (state) => { state.members.count = 0; });
  await Promise.all([
    storage.change('PUBLIC', (state) => { state.members.count += 1; }),
    storage.change('PUBLIC', (state) => { state.members.count += 1; }),
  ]);
  assert.equal((await storage.read('PUBLIC')).members.count, 2);
});

test('signed public receipts can be verified independently and detect edits', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  const publicClient = h.client();
  await demo(recruiter);
  const { code, invite } = await createAndIssue(recruiter);
  const response = await publicClient('/api/verify/' + code);
  const keyResponse = await publicClient('/api/verify/jwks.json');
  assert.equal(response.status, 200);
  assert.equal(keyResponse.status, 200);
  assert.equal(keyResponse.body.keys.length, 1);

  const [header, payload, signature] = response.body.proof.split('.');
  const protectedHeader = JSON.parse(Buffer.from(header, 'base64url'));
  const key = keyResponse.body.keys[0];
  assert.equal(protectedHeader.alg, 'EdDSA');
  assert.equal(protectedHeader.typ, 'offertrust-receipt+jws');
  assert.equal(key.kid, protectedHeader.kid);
  assert.equal(key.crv, 'Ed25519');
  assert.ok(!Object.hasOwn(key, 'd'));

  const publicKey = createPublicKey({ key, format: 'jwk' });
  const signatureBytes = Buffer.from(signature, 'base64url');
  assert.equal(verify(null, Buffer.from(header + '.' + payload), publicKey, signatureBytes), true);
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.deepEqual(claims, { version: 1, checkedAt: '2030-04-05T10:00:00.000Z', receipt: response.body.receipt });
  for (const value of [terms.candidateName, terms.candidateEmail, String(terms.amount), terms.notes, invite]) {
    assert.ok(!JSON.stringify(claims).includes(value));
  }
  claims.receipt.status = 'accepted';
  const edited = Buffer.from(JSON.stringify(claims)).toString('base64url');
  assert.equal(verify(null, Buffer.from(header + '.' + edited), publicKey, signatureBytes), false);

  await recruiter('/api/offers/' + code + '/actions', 'POST', { action: 'revoke' });
  const revoked = (await publicClient('/api/verify/' + code)).body;
  assert.equal(revoked.receipt.result, 'revoked');
  assert.notEqual(revoked.proof, response.body.proof);
  const [revokedHeader, revokedPayload, revokedSignature] = revoked.proof.split('.');
  assert.equal(verify(null, Buffer.from(revokedHeader + '.' + revokedPayload), publicKey, Buffer.from(revokedSignature, 'base64url')), true);
});

test('an offer letter fingerprint is signed into the offer and checked on the receipt', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  await demo(recruiter);
  const letterHash = 'ab'.repeat(32);
  assert.equal((await recruiter('/api/offers', 'POST', { ...terms, letterHash: 'xyz' })).status, 422);
  const { code } = await createAndIssue(recruiter, { ...terms, letterHash: letterHash.toUpperCase() });
  const visitor = h.client();
  assert.equal((await visitor('/api/verify/' + code)).body.receipt.letterRegistered, true);
  assert.equal((await visitor('/api/verify/' + code + '/letter', 'POST', { sha256: letterHash })).body.match, true);
  assert.equal((await visitor('/api/verify/' + code + '/letter', 'POST', { sha256: 'cd'.repeat(32) })).body.match, false);

  const plain = await createAndIssue(recruiter);
  assert.equal((await visitor('/api/verify/' + plain.code)).body.receipt.letterRegistered, false);
  assert.deepEqual((await visitor('/api/verify/' + plain.code + '/letter', 'POST', { sha256: letterHash })).body.match, null);

  await h.store.change(code.split('-')[1], (state) => { state.offers[code].letterHash = 'cd'.repeat(32); });
  assert.equal((await visitor('/api/verify/' + code)).body.receipt.result, 'integrity-failed');
});

test('editing a draft can attach and remove the letter fingerprint', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  await demo(recruiter);
  const draft = await recruiter('/api/offers', 'POST', { ...terms, letterHash: 'ef'.repeat(32) });
  assert.equal(draft.body.offer.letterHash, 'ef'.repeat(32));
  const cleared = await recruiter('/api/offers/' + draft.body.offer.code, 'PUT', { ...terms, letterHash: '' });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.offer.letterHash, undefined);
});

test('a recruiter proves their domain by DNS and receipts and scam checks use it', async (t) => {
  const published = new Map();
  const resolveTxt = async (name) => {
    if (!published.has(name)) throw Object.assign(new Error('not found'), { code: 'ENOTFOUND' });
    return [[published.get(name)]];
  };
  const h = await harness(t, { resolveTxt });
  const recruiter = h.client();
  const admin = h.client();
  const visitor = h.client();
  const signup = await recruiter('/api/register', 'POST', {
    name: 'Alex Rivera', email: 'alex@northstarlabs.example', password: 'tests-only-recruiter-pass',
    company: 'Northstar Labs', evidence: 'Reviewed via the company HR team.',
  });
  assert.equal(signup.status, 201);
  const challenge = (await recruiter('/api/domain')).body;
  assert.equal(challenge.name, '_offertrust.northstarlabs.example');
  assert.equal(challenge.verifiedAt, null);
  const missing = await recruiter('/api/domain/check', 'POST', {});
  assert.deepEqual([missing.body.found, missing.body.verifiedAt], [false, null]);
  published.set(challenge.name, challenge.value);
  const verified = await recruiter('/api/domain/check', 'POST', {});
  assert.equal(verified.body.found, true);
  assert.equal(verified.body.verifiedAt, '2030-04-05T10:00:00.000Z');
  assert.equal((await visitor('/api/domain')).status, 401);

  await admin('/api/login', 'POST', { email, password });
  const listed = (await admin('/api/recruiters')).body.recruiters.find((item) => item.id === signup.body.actor.id);
  assert.equal(listed.domain, 'northstarlabs.example');
  await admin('/api/recruiters/' + signup.body.actor.id + '/review', 'POST', { decision: 'approve', note: 'Checked.' });
  const { code } = await createAndIssue(recruiter);
  assert.equal((await visitor('/api/verify/' + code)).body.receipt.issuerDomain, 'northstarlabs.example');

  const text = 'Hello Riley, following your interview rounds we are happy to confirm your offer letter. Your joining date is in April.';
  const genuine = (await visitor('/api/assess', 'POST', { text, sender: 'talent@northstarlabs.example', offerCode: code })).body;
  assert.ok(genuine.signals.some((signal) => signal.id === 'issuer_domain'));
  assert.equal(genuine.level, 'low');
  const spoofed = (await visitor('/api/assess', 'POST', { text, sender: 'talent@northstar-labs-hr.example', offerCode: code })).body;
  assert.ok(spoofed.signals.some((signal) => signal.id === 'code_mismatch'));

  const freemail = h.client();
  await freemail('/api/register', 'POST', {
    name: 'Sam Free', email: 'sam.recruits@gmail.com', password: 'tests-only-recruiter-pass', company: 'Free Co', evidence: 'Personal mailbox only.',
  });
  assert.equal((await freemail('/api/domain')).body.eligible, false);
  assert.equal((await freemail('/api/domain/check', 'POST', {})).status, 422);
});
