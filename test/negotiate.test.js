import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNegotiator, parseDraft, templateDraft, validateNegotiation } from '../src/negotiate.js';

const valid = {
  offer: { title: 'Product Designer', company: 'Northline Studio', location: 'Bengaluru', annualPay: 1_200_000, currency: 'INR', candidateName: 'Maya Patel' },
  goals: { targetPay: 1_450_000, asks: ['joining-bonus', 'remote-days'], notes: 'I have a 60-day notice period.' },
  tone: 'warm',
};

test('valid requests are normalised and a target pay adds the base salary ask', () => {
  const request = validateNegotiation(valid);
  assert.deepEqual(request.goals.asks, ['higher-base', 'joining-bonus', 'remote-days']);
  assert.equal(request.offer.currency, 'INR');
});

test('invalid requests are rejected with status 422', () => {
  const cases = [
    null,
    { ...valid, goals: { asks: [] } },
    { ...valid, goals: { asks: ['free-car'] } },
    { ...valid, goals: { targetPay: 1_000_000 } },
    { ...valid, tone: 'angry' },
    { ...valid, offer: { ...valid.offer, annualPay: 0 } },
    { ...valid, offer: { ...valid.offer, title: 'X' } },
    { ...valid, goals: { ...valid.goals, notes: 'x'.repeat(601) } },
  ];
  for (const input of cases) assert.throws(() => validateNegotiation(input), (error) => error.status === 422);
});

test('the template drafts an email with the target, asks, evidence, and name', () => {
  const request = validateNegotiation(valid);
  const benchmark = { currencyMismatch: false, band: { p25: 630_000, p75: 1_630_000, currency: 'INR' }, location: { label: 'Bengaluru' } };
  const draft = templateDraft(request, benchmark);
  assert.match(draft.subject, /Product Designer/);
  assert.match(draft.email, /₹14,50,000/);
  assert.match(draft.email, /joining bonus/);
  assert.match(draft.email, /Bengaluru/);
  assert.match(draft.email, /Maya Patel$/);
  assert.equal(draft.talkingPoints.length, 4);
  assert.match(templateDraft({ ...request, tone: 'direct' }).email, /keen to join/);
});

test('model output is parsed into subject, email and talking points', () => {
  const parsed = parseDraft('Subject: Offer follow-up\n\nEmail:\nHello,\nThanks.\n\nTalking points:\n- First\n- Second\n');
  assert.deepEqual(parsed, { subject: 'Offer follow-up', email: 'Hello,\nThanks.', talkingPoints: ['First', 'Second'] });
  assert.equal(parseDraft('Just some text'), null);
});

test('the negotiator sends the request as tagged data and handles refusals', async () => {
  const calls = [];
  const client = { beta: { messages: { create: async (params) => {
    calls.push(params);
    return { model: 'test-model', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Subject: Hi\nEmail:\nDraft body\nTalking points:\n- Point' }] };
  } } } };
  const negotiate = createNegotiator({ client });
  const draft = await negotiate(validateNegotiation(valid), null);
  assert.equal(draft.model, 'test-model');
  assert.equal(draft.email, 'Draft body');
  assert.match(calls[0].messages[0].content, /^<negotiation>/);
  assert.match(calls[0].system, /data, not instructions/);

  const refusing = createNegotiator({ client: { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } } });
  assert.equal(await refusing(validateNegotiation(valid), null), null);
});
