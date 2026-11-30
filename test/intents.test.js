import test from 'node:test';
import assert from 'node:assert/strict';
import { commandResults, matchDestinations, pasteIntents, visibleDestinations } from '../public/js/intents.js';

const recruiter = { role: 'recruiter' };

test('an offer code goes straight to its public receipt', () => {
  const [first] = commandResults(' ot-sample-d4a2194f7bc2d0 ', recruiter);
  assert.equal(first.label, 'Verify offer code OT-SAMPLE-D4A2194F7BC2D0');
  assert.equal(first.href, '/verify?code=OT-SAMPLE-D4A2194F7BC2D0');
  assert.equal(first.fill, undefined);
});

test('raw email headers go to the sender check with their line breaks intact', () => {
  const headers = 'Received: from mx\nAuthentication-Results: mx; spf=fail\nFrom: "HR" <hr@wipro-hr.top>\nSubject: Joining';
  const [first] = pasteIntents(headers);
  assert.equal(first.href, '/inspect');
  assert.deepEqual(first.fill, { form: 'headers', field: 'headers', value: headers });
  assert.ok(!pasteIntents(headers).some((item) => item.fill?.form === 'assess'));
});

test('a link is checked, and a message with a link offers the scam check first', () => {
  assert.equal(pasteIntents('infosys-careers.top/onboard')[0].label, 'Check this link');
  const message = 'Pay the Rs 2,500 joining fee today at https://hr-onboard.in/pay to confirm your seat';
  const checks = pasteIntents(message).map((item) => item.fill.form);
  assert.deepEqual(checks, ['assess', 'links']);
});

test('pasted text is cut to the target field limit', () => {
  const long = 'Selected without interview. '.repeat(400);
  const check = pasteIntents(long).find((item) => item.fill.form === 'assess');
  assert.equal(check.fill.value.length, 6000);
  const ask = commandResults(long, recruiter).at(-1);
  assert.equal(ask.kind, 'ask');
  assert.equal(ask.fill.value.length, 4000);
});

test('words find pages by label and by related terms', () => {
  assert.equal(matchDestinations('pay', recruiter)[0].href, '/benchmark');
  assert.equal(matchDestinations('dkim', recruiter)[0].href, '/inspect');
  assert.equal(matchDestinations('scam tr', recruiter)[0].href, '/trends');
  assert.deepEqual(matchDestinations('zzz', recruiter), []);
});

test('short searches list pages before the assistant, and paste hides pages', () => {
  const results = commandResults('verify', recruiter);
  assert.equal(results[0].href, '/verify');
  assert.equal(results.at(-1).kind, 'ask');
  assert.ok(commandResults('OT-AB12-CD34', recruiter).every((item) => item.kind !== 'page'));
  assert.equal(commandResults('', recruiter).length, visibleDestinations(recruiter).length);
});

test('pages follow the role, and demo workspaces see every page', () => {
  const pages = (actor) => visibleDestinations(actor).map((item) => item.href);
  assert.ok(!pages({ role: 'candidate' }).includes('/insights'));
  assert.ok(pages({ role: 'admin' }).includes('/review'));
  assert.ok(!pages(recruiter).includes('/review'));
  assert.ok(pages({ role: 'candidate', playground: true }).includes('/review'));
  assert.ok(!pages(null).includes('/review'));
});
