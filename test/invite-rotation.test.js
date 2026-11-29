import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/server-app.js';
import { createStore } from '../src/store.js';

const secret = 'invite-rotation-test-secret-at-least-32-chars';
const terms = {
  candidateName: 'Riley Chang', candidateEmail: 'riley@example.com', title: 'Design Engineer',
  location: 'Bengaluru, India', workMode: 'Hybrid', employmentType: 'Full-time', amount: 2100000,
  currency: 'INR', startDate: '2030-04-07', expiresOn: '2030-04-06', notes: 'Signed test offer.',
};

async function harness(t, options = {}) {
  const store = options.store ?? createStore();
  const app = createApp({ store, secret, demoEnabled: true, clock: () => new Date('2030-04-05T10:00:00Z'), ...options });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  return { store, client: () => client(base) };
}

function client(base) {
  let cookie;
  return async (path, method = 'GET', body) => {
    const response = await fetch(base + path, { method, headers: { ...(cookie && { Cookie: cookie }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    const session = response.headers.get('set-cookie');
    if (session) cookie = session.split(';')[0];
    return { status: response.status, body: await response.json() };
  };
}

async function issue(recruiter) {
  await recruiter('/api/demo', 'POST', { role: 'recruiter' });
  const draft = await recruiter('/api/offers', 'POST', terms);
  const code = draft.body.offer.code;
  const result = await recruiter('/api/offers/' + code + '/actions', 'POST', { action: 'issue' });
  return { code, invite: result.body.invite };
}

test('rotation invalidates old links and active candidate sessions while preserving the public fingerprint', async (t) => {
  const h = await harness(t);
  const recruiter = h.client();
  const candidate = h.client();
  const oldSession = h.client();
  const { code, invite: oldInvite } = await issue(recruiter);
  assert.equal((await candidate('/api/invite', 'POST', { code, token: oldInvite })).status, 200);
  assert.equal((await oldSession('/api/invite', 'POST', { code, token: oldInvite })).status, 200);
  const before = await recruiter('/api/verify/' + code);
  const rotated = await recruiter('/api/offers/' + code + '/invite/rotate', 'POST', {});
  assert.equal(rotated.status, 200);
  assert.notEqual(rotated.body.invite, oldInvite);
  assert.equal(rotated.body.offer.inviteVersion, 1);
  assert.equal(rotated.body.offer.events.at(-1).reason, 'invite-rotated');
  const audit = await recruiter('/api/offers/' + code + '/audit');
  assert.equal(audit.body.audit.intact, true);
  assert.equal(audit.body.audit.entries.at(-1).reason, 'invite-rotated');
  assert.equal((await candidate('/api/offers/' + code)).status, 404);
  assert.equal((await oldSession('/api/offers/' + code + '/audit')).status, 404);
  assert.deepEqual((await oldSession('/api/offers')).body.offers, []);
  assert.equal((await oldSession('/api/offers/' + code + '/actions', 'POST', { action: 'accept' })).status, 404);
  assert.equal((await h.client()('/api/invite', 'POST', { code, token: oldInvite })).status, 404);
  const replacement = h.client();
  assert.equal((await replacement('/api/invite', 'POST', { code, token: rotated.body.invite })).status, 200);
  assert.equal((await replacement('/api/offers/' + code + '/actions', 'POST', { action: 'accept' })).status, 200);
  const after = await h.client()('/api/verify/' + code);
  assert.equal(after.body.receipt.fingerprint, before.body.receipt.fingerprint);
});

test('rotation rejects unauthenticated, candidate, tampered and expired offers', async (t) => {
  let current = '2030-04-06T23:00:00Z';
  const h = await harness(t, { clock: () => new Date(current) });
  const recruiter = h.client();
  const candidate = h.client();
  const { code, invite } = await issue(recruiter);
  assert.equal((await h.client()('/api/offers/' + code + '/invite/rotate', 'POST', {})).status, 401);
  const outsider = h.client();
  await outsider('/api/demo', 'POST', { role: 'recruiter' });
  assert.equal((await outsider('/api/offers/' + code + '/invite/rotate', 'POST', {})).status, 404);
  assert.equal((await candidate('/api/invite', 'POST', { code, token: invite })).status, 200);
  assert.equal((await candidate('/api/offers/' + code + '/invite/rotate', 'POST', {})).status, 403);
  await h.store.change(code.split('-')[1], (state) => { state.offers[code].amount = 1; });
  assert.equal((await recruiter('/api/offers/' + code + '/invite/rotate', 'POST', {})).status, 409);
  await h.store.change(code.split('-')[1], (state) => { state.offers[code].amount = terms.amount; });
  current = '2030-04-07T00:00:00Z';
  assert.equal((await recruiter('/api/offers/' + code + '/invite/rotate', 'POST', {})).status, 409);
  assert.equal((await h.client()('/api/invite', 'POST', { code, token: invite })).status, 404);
});
