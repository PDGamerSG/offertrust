import assert from 'node:assert/strict';
import { test } from 'node:test';
import { benchmarkOffer, matchLocation, matchRole } from '../src/benchmark.js';

test('job titles map to role families', () => {
  assert.equal(matchRole('Senior Frontend Engineer').id, 'frontend');
  assert.equal(matchRole('Backend Developer (Node.js)').id, 'backend');
  assert.equal(matchRole('Data Entry Operator').id, 'admin');
  assert.equal(matchRole('Data Analyst').id, 'data');
  assert.equal(matchRole('Product Designer').id, 'design');
  assert.equal(matchRole('Software Engineer II').id, 'software');
  assert.equal(matchRole('Chief Happiness Officer'), null);
});

test('locations match common spellings and fall back to the rest of India', () => {
  assert.equal(matchLocation('Bangalore').id, 'bengaluru');
  assert.equal(matchLocation('Bengaluru, India').id, 'bengaluru');
  assert.equal(matchLocation('Gurugram').id, 'delhi-ncr');
  assert.equal(matchLocation('Remote (US)').id, 'us-other');
  assert.equal(matchLocation('Remote').id, 'remote-india');
  assert.equal(matchLocation('Indore').id, 'india-other');
  assert.equal(matchLocation('').id, 'india-other');
});

test('pay is placed below, within, or above the band', () => {
  const base = { title: 'Software Engineer', location: 'Bengaluru', experienceYears: 3 };
  const within = benchmarkOffer({ ...base, annualPay: 1_200_000 });
  assert.equal(within.position, 'within');
  assert.ok(within.percentile >= 25 && within.percentile <= 75);
  assert.equal(within.band.currency, 'INR');
  assert.equal(benchmarkOffer({ ...base, annualPay: 500_000 }).position, 'well-below');
  assert.equal(benchmarkOffer({ ...base, annualPay: 2_200_000 }).position, 'above');
  const low = benchmarkOffer({ ...base, annualPay: 700_000 });
  assert.ok(low.tips.some((tip) => /midpoint/.test(tip)));
});

test('very high pay for simple work warns about scams', () => {
  const result = benchmarkOffer({ title: 'Data Entry Executive', location: 'Remote', annualPay: 2_400_000, experienceYears: 0 });
  assert.equal(result.position, 'well-above');
  assert.match(result.tips[0], /scam/i);
});

test('experience raises the band', () => {
  const junior = benchmarkOffer({ title: 'Product Manager', location: 'Pune', annualPay: 1_500_000, experienceYears: 1 });
  const senior = benchmarkOffer({ title: 'Product Manager', location: 'Pune', annualPay: 1_500_000, experienceYears: 10 });
  assert.ok(senior.band.p50 > junior.band.p50);
  assert.ok(senior.percentile < junior.percentile);
});

test('a currency that does not match the location is not placed', () => {
  const result = benchmarkOffer({ title: 'Software Engineer', location: 'London', annualPay: 900_000, currency: 'INR' });
  assert.equal(result.currencyMismatch, true);
  assert.equal(result.position, 'unknown');
  assert.equal(result.percentile, null);
  assert.equal(result.band.currency, 'GBP');
});

test('percentiles stay within 1 and 99', () => {
  for (const annualPay of [0, 1, 50_000, 1e9]) {
    const { percentile } = benchmarkOffer({ title: 'Designer', annualPay });
    assert.ok(percentile >= 1 && percentile <= 99, String(annualPay));
  }
});

test('invalid input is rejected with status 422', () => {
  for (const input of [null, {}, { title: 'X', annualPay: 1 }, { title: 'Engineer', annualPay: -5 }, { title: 'Engineer', annualPay: '10' },
    { title: 'Engineer', annualPay: 10, currency: 'RUPEES' }, { title: 'Engineer', annualPay: 10, experienceYears: 60 }]) {
    assert.throws(() => benchmarkOffer(input), (error) => error.status === 422);
  }
});
