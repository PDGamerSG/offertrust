import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareOffers } from '../src/compare.js';

const acme = {
  label: 'Acme', annualPay: 2400000, workMode: 'onsite', growth: 3, commuteMinutes: 60, verified: true,
};
const northwind = {
  label: 'Northwind', annualPay: 1600000, workMode: 'remote', growth: 3, verified: true,
};
const low = { pay: 0, flexibility: 0, growth: 0, trust: 0, commute: 0 };

function assertWellFormed(result, count) {
  assert.equal(result.ranking.length, count);
  result.ranking.forEach((item, index) => {
    assert.equal(item.rank, index + 1);
    assert.ok(Number.isInteger(item.score) && item.score >= 0 && item.score <= 100);
    for (const value of Object.values(item.breakdown)) assert.ok(value >= 0 && value <= 100);
    assert.ok(item.strengths.length <= 3);
    assert.ok(item.tradeoffs.length <= 3);
  });
  for (let i = 1; i < result.ranking.length; i += 1) {
    assert.ok(result.ranking[i - 1].score >= result.ranking[i].score);
  }
  assert.equal(typeof result.recommendation, 'string');
  assert.ok(!Number.isNaN(Date.parse(result.comparedAt)));
}

test('pay-first priorities rank the higher-paid offer first', () => {
  const result = compareOffers({ offers: [northwind, acme], priorities: { ...low, pay: 5 } });
  assertWellFormed(result, 2);
  assert.equal(result.ranking[0].label, 'Acme');
  assert.equal(result.ranking[0].breakdown.pay, 100);
  assert.match(result.recommendation, /^Acme .*pay, your highest priority\.$/);
});

test('flexibility-first priorities rank the remote offer first', () => {
  const result = compareOffers({ offers: [acme, northwind], priorities: { ...low, flexibility: 5, commute: 2 } });
  assertWellFormed(result, 2);
  assert.equal(result.ranking[0].label, 'Northwind');
  assert.equal(result.ranking[0].breakdown.flexibility, 100);
  assert.ok(result.ranking[0].strengths.includes('Fully remote work'));
  assert.match(result.recommendation, /work flexibility/);
});

test('caps a risky offer and warns about it', () => {
  const risky = { label: 'QuickJobs', annualPay: 9000000, workMode: 'remote', growth: 5, riskScore: 80 };
  const result = compareOffers({ offers: [acme, northwind, risky] });
  assertWellFormed(result, 3);
  const item = result.ranking.find((entry) => entry.label === 'QuickJobs');
  assert.ok(item.score <= 35);
  assert.equal(item.rank, 3);
  assert.ok(item.tradeoffs.includes('Shows scam warning signs'));
  assert.ok(result.warnings.includes('QuickJobs offer shows scam warning signs.'));
  assert.ok(result.warnings.includes('QuickJobs offer is not verified on OfferTrust.'));
});

test('normalises pay within each currency and warns about mixed currencies', () => {
  const usd = { label: 'Globex', annualPay: 90000, currency: 'USD', workMode: 'hybrid', verified: true };
  const result = compareOffers({ offers: [acme, northwind, usd] });
  assertWellFormed(result, 3);
  assert.ok(result.warnings.includes('Pay is compared without currency conversion: INR, USD.'));
  assert.equal(result.ranking.find((entry) => entry.label === 'Globex').breakdown.pay, 100);
});

test('applies defaults and treats all-zero priorities as equal weights', () => {
  const result = compareOffers({ offers: [{ label: 'A', annualPay: 100 }, { label: 'B', annualPay: 100 }], priorities: low });
  assertWellFormed(result, 2);
  assert.deepEqual(result.ranking[0].breakdown, { pay: 100, flexibility: 30, growth: 50, trust: 40, commute: 100 });
  assert.equal(result.ranking[0].label, 'A');
  assert.ok(result.warnings.some((warning) => warning.includes('close call')));
});

test('rejects invalid input with status 422', () => {
  const cases = [
    undefined,
    { offers: [acme] },
    { offers: [acme, northwind, { ...acme, label: 'C' }, { ...acme, label: 'D' }, { ...acme, label: 'E' }] },
    { offers: [acme, { ...northwind, label: ' acme ' }] },
    { offers: [acme, { ...northwind, annualPay: -1 }] },
    { offers: [acme, northwind], priorities: { pay: 9 } },
    { offers: [acme, { ...northwind, growth: 6 }] },
    { offers: [acme, { ...northwind, workMode: 'beach' }] },
    { offers: [acme, { ...northwind, label: '' }] },
  ];
  for (const input of cases) {
    assert.throws(() => compareOffers(input), (error) => error.status === 422 && error.message.length > 0);
  }
});
