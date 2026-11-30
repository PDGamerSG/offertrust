import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkDomain, domainChallenge, memberDomain } from '../src/domain-verify.js';

const secret = 'a-test-secret-at-least-thirty-two-characters';
const member = { id: 'abc123', email: 'alex@hr.northstarlabs.example' };

test('the TXT challenge is tied to the member and the registrable domain', () => {
  assert.equal(memberDomain(member), 'northstarlabs.example');
  assert.equal(memberDomain({}), '');
  const challenge = domainChallenge(secret, member);
  assert.equal(challenge.eligible, true);
  assert.equal(challenge.name, '_offertrust.northstarlabs.example');
  assert.match(challenge.value, /^offertrust-verify=[a-f0-9]{32}$/);
  assert.equal(domainChallenge(secret, member).value, challenge.value);
  assert.notEqual(domainChallenge(secret, { ...member, id: 'other' }).value, challenge.value);
  assert.deepEqual(domainChallenge(secret, { id: 'x', email: 'someone@gmail.com' }), { domain: 'gmail.com', eligible: false });
});

test('checkDomain matches split TXT chunks and explains failures', async () => {
  const challenge = domainChallenge(secret, member);
  const half = challenge.value.length / 2;
  const names = [];
  const found = await checkDomain(async (name) => { names.push(name); return [['v=spf1 -all'], [challenge.value.slice(0, half), challenge.value.slice(half)]]; }, challenge);
  assert.deepEqual(found, { found: true, records: 2 });
  assert.deepEqual(names, ['_offertrust.northstarlabs.example']);
  assert.deepEqual(await checkDomain(async () => [['offertrust-verify=wrong']], challenge), { found: false, records: 1 });
  assert.deepEqual(await checkDomain(async () => { throw Object.assign(new Error('none'), { code: 'ENOTFOUND' }); }, challenge), { found: false, records: 0 });
  await assert.rejects(checkDomain(async () => { throw Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }); }, challenge), { status: 503 });
  await assert.rejects(checkDomain(() => new Promise(() => {}), challenge, 20), { status: 503 });
  await assert.rejects(checkDomain(async () => [], domainChallenge(secret, { id: 'x', email: 'a@gmail.com' })), { status: 422 });
});
