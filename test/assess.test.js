import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assessOffer, RULES } from '../src/assess.js';

const scam = {
  text: 'CONGRATULATIONS!!! You have been selected for a WORK FROM HOME data entry job. Earn ₹5,000 per day. '
    + 'Pay a refundable registration fee of ₹1,999 to confirm your slot. Interview on WhatsApp only. '
    + 'Limited slots, reply within 24 hours. Keep this offer confidential. Details: bit.ly/job-now',
  sender: 'hr.infosys.careers@gmail.com',
  employer: 'Infosys',
  salary: 150000,
};

const legit = {
  text: 'Dear Riley, following your technical interview and HR round, we are pleased to share your official offer letter '
    + 'for the position of Design Engineer. Your responsibilities include building design systems with the platform team. '
    + 'Your joining date is 7 April 2030. Please reach the HR team at hr@acmecorp.com with any questions.',
  sender: 'talent@acmecorp.com',
  employer: 'Acme Corp Pvt Ltd',
  role: 'Design Engineer',
  salary: 2100000,
  verified: true,
};

test('flags an obvious scam as high risk with fee and chat-only signals', () => {
  const result = assessOffer(scam);
  assert.equal(result.level, 'high');
  assert.ok(result.score >= 60);
  const ids = result.signals.map((signal) => signal.id);
  assert.ok(ids.includes('upfront_fee'));
  assert.ok(ids.includes('chat_only'));
  assert.ok(ids.includes('freemail_sender'));
  assert.ok(result.advice.length >= 2 && result.advice.length <= 5);
  assert.equal(typeof result.verdict, 'string');
  assert.ok(!Number.isNaN(Date.parse(result.checkedAt)));
  for (const signal of result.signals) assert.ok(signal.evidence.length > 0 && signal.evidence.length <= 80);
});

test('rates a verified offer from the employer domain as low risk', () => {
  const result = assessOffer(legit);
  assert.equal(result.level, 'low');
  assert.ok(result.score < 30);
  const ids = result.signals.map((signal) => signal.id);
  assert.ok(ids.includes('verified'));
  assert.ok(ids.includes('corporate_domain'));
  assert.ok(!ids.includes('upfront_fee'));
  assert.ok(result.advice.length >= 2 && result.advice.length <= 5);
});

test('rejects invalid input with status 422', () => {
  const cases = [
    undefined,
    {},
    { text: 'too short' },
    { text: 'x'.repeat(6001) },
    { text: scam.text, salary: '50000' },
    { text: scam.text, sender: 42 },
    { text: scam.text, employer: 'a'.repeat(201) },
    { text: scam.text, verified: 'yes' },
  ];
  for (const input of cases) {
    assert.throws(() => assessOffer(input), (error) => error.status === 422 && error.message.length > 0);
  }
});

test('keeps the score within 0..100 and signals sorted by weight', () => {
  const extreme = {
    text: `${scam.text} Share your bank account number, OTP and Aadhaar card. Pay in bitcoin or gift cards. Act now, no interview needed.`,
    sender: 'boss@gmail.com', employer: 'Acme', salary: 999999,
  };
  for (const input of [scam, legit, extreme, { text: 'A short but valid offer message.' }]) {
    const result = assessOffer(input);
    assert.ok(Number.isInteger(result.score) && result.score >= 0 && result.score <= 100);
    assert.equal(result.level, result.score >= 60 ? 'high' : result.score >= 30 ? 'medium' : 'low');
    for (let i = 1; i < result.signals.length; i += 1) {
      assert.ok(result.signals[i - 1].weight >= result.signals[i].weight);
    }
  }
  assert.equal(assessOffer(extreme).score, 100);
});

test('exposes rules with the documented shape', () => {
  assert.ok(RULES.length >= 10);
  for (const rule of RULES) {
    assert.equal(typeof rule.id, 'string');
    assert.ok(['high', 'medium', 'low', 'good'].includes(rule.severity));
    assert.equal(typeof rule.test, 'function');
    if (rule.severity === 'good') assert.ok(rule.weight < 0);
  }
});
