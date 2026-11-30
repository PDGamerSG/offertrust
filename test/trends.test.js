import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TREND_WEEKS, scamTrends } from '../src/trends.js';

const now = new Date('2030-04-10T12:00:00Z');
const report = (days, fields) => ({
  id: Math.random().toString(16).slice(2), kind: 'domain', key: 'scam.example', display: 'scam.example',
  channel: 'email', reason: 'upfront-fee', status: 'open', createdAt: new Date(+now - days * 86_400_000).toISOString(), ...fields,
});

test('scam trends count recent reports by reason, channel and week', () => {
  const live = {
    a: report(1, { status: 'confirmed' }),
    b: report(8, { channel: 'whatsapp' }),
    c: report(2, { kind: 'contact', key: 'hash-1', display: 'hr***@gmail.com', reason: 'identity-documents' }),
    d: report(3, { status: 'dismissed' }),
    e: report(200),
  };
  const demo = { f: report(0, { kind: 'domain', key: 'other.example', display: 'other.example', reason: 'pressure', channel: 'telegram' }) };
  const trends = scamTrends([live, demo, undefined], now);
  assert.deepEqual(trends.totals, { reports: 4, confirmed: 1, senders: 3, flagged: 1 });
  assert.equal(trends.reasons[0].id, 'upfront-fee');
  assert.equal(trends.reasons[0].label, 'Asked for a fee or deposit');
  assert.deepEqual(trends.channels.map((item) => item.id), ['email', 'telegram', 'whatsapp']);
  assert.equal(trends.weeks.length, TREND_WEEKS);
  assert.equal(trends.weeks.reduce((sum, week) => sum + week.count, 0), 4);
  assert.equal(trends.weeks.at(-1).weekOf, '2030-04-08');
  assert.deepEqual(trends.confirmedDomains, [{ domain: 'scam.example', reports: 2 }]);
  assert.ok(!JSON.stringify(trends).includes('gmail'), 'contacts on free mail are never named');
});

test('scam trends are empty when there are no reports', () => {
  const trends = scamTrends([], now);
  assert.equal(trends.totals.reports, 0);
  assert.deepEqual(trends.reasons, []);
  assert.equal(trends.since, '2030-01-21');
});
