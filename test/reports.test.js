import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_REPORTS, addReport, buildReport, contactHash, maskAddress, reportKeys, reportSubject, reputation, reputationSignal, reviewReport,
} from '../src/reports.js';

test('free email senders are stored as a hash with a masked display', () => {
  const subject = reportSubject({ sender: 'HR.Recruit.Team@gmail.com' });
  assert.equal(subject.kind, 'contact');
  assert.equal(subject.key, contactHash('hr.recruit.team@gmail.com'));
  assert.doesNotMatch(subject.display, /recruit\.team/);
  assert.match(subject.display, /@gmail\.com$/);
  assert.equal(maskAddress('ab@x.com'), 'a**@x.com');
});

test('corporate senders and offer codes are stored by domain and code', () => {
  assert.deepEqual(reportSubject({ sender: 'careers@northwind-hiring.co' }), { kind: 'domain', key: 'northwind-hiring.co', display: 'northwind-hiring.co' });
  assert.equal(reportSubject({ sender: 'https://www.fake-jobs.example/apply' }).key, 'fake-jobs.example');
  assert.equal(reportSubject({ offerCode: 'ot-sample-d4a2194f7bc2d0' }).key, 'OT-SAMPLE-D4A2194F7BC2D0');
});

test('invalid reports are rejected with status 422', () => {
  for (const input of [null, {}, { sender: 'gmail.com' }, { sender: 'nobody' }, { offerCode: 'OT-1' },
    { sender: 'a@b.co', channel: 'pigeon' }, { sender: 'a@b.co', reason: 'bored' }, { sender: 'a@b.co', note: 'x'.repeat(281) }]) {
    assert.throws(() => buildReport(input), (error) => error.status === 422, JSON.stringify(input));
  }
});

test('notes have email addresses and phone numbers removed', () => {
  const report = buildReport({ sender: 'a@corp.example', note: 'Call +91 98765 43210 or mail x.y@gmail.com' });
  assert.doesNotMatch(report.note, /98765|x\.y@/);
  assert.match(report.note, /\[number removed\].*\[email removed\]/);
});

test('two open reports or one confirmed report flag a sender', () => {
  const state = {};
  const first = addReport(state, buildReport({ sender: 'scam@gmail.com', reason: 'upfront-fee' }));
  const keys = reportKeys({ address: 'scam@gmail.com', domain: 'gmail.com', freemail: true });
  assert.equal(reputation([state.reports], keys).flagged, false);
  addReport(state, buildReport({ sender: 'scam@gmail.com', reason: 'upfront-fee' }));
  const twice = reputation([state.reports], keys);
  assert.equal(twice.flagged, true);
  assert.equal(twice.count, 2);
  assert.match(reputationSignal(twice).evidence, /2 reports, asked for a fee/);

  reviewReport(state, first.id, 'dismiss');
  assert.equal(reputation([state.reports], keys).flagged, false);
  reviewReport(state, first.id, 'confirm');
  const confirmed = reputation([state.reports], keys);
  assert.equal(confirmed.confirmed, true);
  assert.equal(reputationSignal(confirmed).weight, 40);
  assert.throws(() => reviewReport(state, first.id, 'delete'), (error) => error.status === 422);
  assert.equal(reviewReport(state, 'missing', 'confirm'), null);
});

test('free email domains are never flagged as a whole', () => {
  const keys = reportKeys({ address: 'someone.else@gmail.com', domain: 'gmail.com', freemail: true });
  assert.ok(!keys.includes('gmail.com'));
});

test('the report store is capped, dropping dismissed reports first', () => {
  const state = {};
  const base = Date.parse('2030-01-01T00:00:00Z');
  for (let index = 0; index < MAX_REPORTS; index += 1) {
    const report = addReport(state, buildReport({ sender: `a${index}@corp.example` }, { now: new Date(base + index * 1000) }));
    if (index === 10) reviewReport(state, report.id, 'dismiss');
  }
  addReport(state, buildReport({ sender: 'new@corp.example' }, { now: new Date(base + 10_000_000) }));
  assert.equal(Object.keys(state.reports).length, MAX_REPORTS);
  assert.ok(!Object.values(state.reports).some((report) => report.status === 'dismissed'));
});
