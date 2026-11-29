import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offerInsights } from '../src/insights.js';

const now = new Date('2030-04-10T10:00:00.000Z');

function offer(overrides = {}) {
  const base = {
    code: 'OT-ABCDEF123456-' + String(Math.random()).slice(2, 16).padEnd(14, '0'),
    issuerId: 'demo', company: 'Northline Studio', title: 'Frontend Engineer',
    candidateName: 'Dev Sharma', candidateEmail: 'dev@example.test', location: 'Pune, India',
    workMode: 'Remote', employmentType: 'Full-time', amount: 1850000, currency: 'INR',
    startDate: '2030-05-20', expiresOn: '2030-04-30', notes: '',
    status: 'draft', createdAt: '2030-04-09T10:00:00.000Z',
    events: [{ type: 'created', by: 'Recruiter', at: '2030-04-09T10:00:00.000Z' }],
  };
  return { ...base, ...overrides };
}

function decided(status, issuedAt, decidedAt, extra = {}) {
  return offer({
    status, issuedAt, ...extra,
    events: [
      { type: 'created', by: 'Recruiter', at: issuedAt },
      { type: 'issued', by: 'Recruiter', at: issuedAt },
      { type: status, by: 'Candidate', at: decidedAt },
    ],
  });
}

test('empty list yields zero totals and a single all-clear nudge', () => {
  const result = offerInsights([], now);
  assert.deepEqual(result.totals, { all: 0, draft: 0, issued: 0, accepted: 0, declined: 0, expired: 0, revoked: 0 });
  assert.equal(result.acceptanceRate, null);
  assert.equal(result.medianResponseHours, null);
  assert.deepEqual(result.expiringSoon, []);
  assert.equal(result.nudges.length, 1);
  assert.equal(result.nudges[0].kind, 'all-clear');
  assert.equal(result.nudges[0].tone, 'success');
  assert.equal(result.generatedAt, now.toISOString());
});

test('tolerates missing input and malformed entries', () => {
  const result = offerInsights(undefined, now);
  assert.equal(result.totals.all, 0);
  const messy = offerInsights([null, { status: 'issued' }, { status: 'mystery' }], now);
  assert.equal(messy.totals.all, 2);
  assert.equal(messy.totals.issued, 1);
  assert.deepEqual(messy.expiringSoon, []);
});

test('counts every status and computes acceptance rate and median response time', () => {
  const offers = [
    offer({ status: 'draft' }),
    offer({ status: 'issued', issuedAt: '2030-04-09T10:00:00.000Z' }),
    decided('accepted', '2030-04-01T00:00:00.000Z', '2030-04-01T10:00:00.000Z'),
    decided('accepted', '2030-04-02T00:00:00.000Z', '2030-04-03T00:00:00.000Z'),
    decided('declined', '2030-04-03T00:00:00.000Z', '2030-04-03T05:00:00.000Z'),
    offer({ status: 'expired', issuedAt: '2030-03-01T00:00:00.000Z', expiresOn: '2030-03-08' }),
    offer({ status: 'revoked', issuedAt: '2030-04-05T00:00:00.000Z' }),
  ];
  const result = offerInsights(offers, now);
  assert.deepEqual(result.totals, { all: 7, draft: 1, issued: 1, accepted: 2, declined: 1, expired: 1, revoked: 1 });
  assert.equal(result.acceptanceRate, 0.67);
  assert.equal(result.medianResponseHours, 10);
});

test('median response time averages the middle pair and skips unknown decisions', () => {
  const offers = [
    decided('accepted', '2030-04-01T00:00:00.000Z', '2030-04-01T01:00:00.000Z'),
    decided('accepted', '2030-04-01T00:00:00.000Z', '2030-04-01T02:30:00.000Z'),
    offer({ status: 'accepted' }),
  ];
  const result = offerInsights(offers, now);
  assert.equal(result.acceptanceRate, 1);
  assert.equal(result.medianResponseHours, 1.8);
});

test('expiringSoon keeps issued offers within seven days, soonest first', () => {
  const offers = [
    offer({ code: 'A', status: 'issued', candidateName: 'Late', expiresOn: '2030-04-17', issuedAt: '2030-04-09T00:00:00.000Z' }),
    offer({ code: 'B', status: 'issued', candidateName: 'Maya Patel', title: 'Senior Product Designer', expiresOn: '2030-04-12', issuedAt: '2030-04-09T00:00:00.000Z' }),
    offer({ code: 'C', status: 'issued', candidateName: 'Too Far', expiresOn: '2030-04-18', issuedAt: '2030-04-09T00:00:00.000Z' }),
    offer({ code: 'D', status: 'issued', candidateName: 'Today', expiresOn: '2030-04-10', issuedAt: '2030-04-09T00:00:00.000Z' }),
    offer({ code: 'E', status: 'draft', expiresOn: '2030-04-11' }),
    offer({ code: 'F', status: 'accepted', expiresOn: '2030-04-11' }),
  ];
  const result = offerInsights(offers, now);
  assert.deepEqual(result.expiringSoon.map((item) => item.code), ['D', 'B', 'A']);
  assert.deepEqual(result.expiringSoon.map((item) => item.daysLeft), [0, 2, 7]);
  assert.deepEqual(result.expiringSoon[1], {
    code: 'B', candidateName: 'Maya Patel', position: 'Senior Product Designer', deadline: '2030-04-12', daysLeft: 2,
  });
  assert.equal(result.nudges[0].kind, 'expiring');
  assert.equal(result.nudges[0].code, 'D');
  assert.equal(result.nudges[1].message, "Maya Patel's offer expires in 2 days. Send a reminder.");
  assert.equal(result.nudges[1].tone, 'warning');
});

test('stale drafts older than three days get an info nudge', () => {
  const offers = [
    offer({ code: 'OLD', candidateName: 'Nisha Rao', createdAt: '2030-04-05T10:00:00.000Z' }),
    offer({ code: 'NEW', createdAt: '2030-04-08T10:00:00.000Z' }),
  ];
  const result = offerInsights(offers, now);
  assert.equal(result.nudges.length, 1);
  assert.equal(result.nudges[0].kind, 'stale-draft');
  assert.equal(result.nudges[0].tone, 'info');
  assert.equal(result.nudges[0].code, 'OLD');
  assert.match(result.nudges[0].message, /Nisha Rao/);
});

test('awaiting replies and repeated declines produce nudges, capped at five', () => {
  const offers = [
    offer({ code: 'WAIT', status: 'issued', candidateName: 'Quiet Candidate', issuedAt: '2030-04-01T10:00:00.000Z', expiresOn: '2030-04-30' }),
    decided('declined', '2030-04-01T00:00:00.000Z', '2030-04-02T00:00:00.000Z'),
    decided('declined', '2030-04-01T00:00:00.000Z', '2030-04-02T00:00:00.000Z'),
    ...['2030-04-01', '2030-04-02', '2030-04-03', '2030-04-04', '2030-04-05'].map((day, index) =>
      offer({ code: 'D' + index, createdAt: day + 'T00:00:00.000Z' })),
  ];
  const result = offerInsights(offers, now);
  assert.equal(result.nudges.length, 5);
  assert.equal(result.nudges[0].kind, 'declined-pattern');
  assert.equal(result.nudges[1].kind, 'awaiting');
  assert.equal(result.nudges[1].code, 'WAIT');
  assert.ok(result.nudges.slice(2).every((nudge) => nudge.kind === 'stale-draft'));
  assert.ok(!result.nudges.some((nudge) => nudge.kind === 'all-clear'));
});

test('is deterministic for the same input and clock', () => {
  const offers = [offer({ code: 'X', createdAt: '2030-04-01T00:00:00.000Z' })];
  assert.deepEqual(offerInsights(offers, now), offerInsights(offers, now));
});
