import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deadlineEvent, escapeText, fold } from '../src/calendar.js';

const now = new Date('2026-11-29T08:15:30.000Z');
const offer = {
  code: 'OT-ABC1234',
  title: 'Backend Engineer',
  company: 'Acme Labs',
  expiresOn: '2026-12-10',
  status: 'issued',
  candidateName: 'Priya Raman',
  candidateEmail: 'priya.secret@example.com',
  amount: 98765432,
  currency: 'INR',
};

function unfold(text) {
  return text.replace(/\r\n /g, '');
}

test('uses CRLF line endings everywhere', () => {
  const ics = deadlineEvent(offer, { now });
  assert.ok(ics.endsWith('\r\n'));
  assert.equal(ics.replace(/\r\n/g, '').includes('\n'), false);
  assert.equal(ics.replace(/\r\n/g, '').includes('\r'), false);
});

test('includes the required calendar, event and alarm properties', () => {
  const ics = unfold(deadlineEvent(offer, { now, origin: 'https://trust.test/' }));
  const lines = ics.split('\r\n');
  for (const line of [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OfferTrust//Offer deadlines//EN',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:OT-ABC1234-deadline@offertrust', 'DTSTAMP:20261129T081530Z',
    'DTSTART;VALUE=DATE:20261210', 'DTEND;VALUE=DATE:20261211',
    'SUMMARY:Reply due: Backend Engineer at Acme Labs',
    'URL:https://trust.test/verify?code=OT-ABC1234',
    'ACTION:DISPLAY', 'TRIGGER:-P1D', 'TRIGGER:-PT2H',
    'DESCRIPTION:Offer reply due tomorrow', 'END:VEVENT', 'END:VCALENDAR',
  ]) assert.ok(lines.includes(line), `missing ${line}`);
  assert.equal(lines.filter((line) => line === 'BEGIN:VEVENT').length, 1);
  assert.equal(lines.filter((line) => line === 'BEGIN:VALARM').length, 2);
  const description = lines.find((line) => line.startsWith('DESCRIPTION:Offer code'));
  assert.ok(description.includes('OT-ABC1234'));
  assert.ok(description.includes('Status: issued'));
  assert.ok(description.includes('https://trust.test/verify?code=OT-ABC1234'));
});

test('ends the all-day event on the next day across month and year boundaries', () => {
  const yearEnd = unfold(deadlineEvent({ ...offer, expiresOn: '2026-12-31' }, { now }));
  assert.match(yearEnd, /\r\nDTSTART;VALUE=DATE:20261231\r\n/);
  assert.match(yearEnd, /\r\nDTEND;VALUE=DATE:20270101\r\n/);
  const monthEnd = unfold(deadlineEvent({ ...offer, expiresOn: '2028-02-29' }, { now }));
  assert.match(monthEnd, /\r\nDTEND;VALUE=DATE:20280301\r\n/);
});

test('escapes backslashes, semicolons, commas and newlines in text', () => {
  assert.equal(escapeText('a\\b;c,d\ne\r\nf'), 'a\\\\b\;c\\,d\\ne\\nf');
  const ics = unfold(deadlineEvent({ ...offer, title: 'Lead; Platform, Infra\nTeam', company: 'A\\B' }, { now }));
  assert.ok(ics.includes('SUMMARY:Reply due: Lead\; Platform\\, Infra\\nTeam at A\\\\B\r\n'));
});

test('folds long lines so none exceeds 75 octets, including multibyte text', () => {
  const longOffer = {
    ...offer,
    title: 'Principal Distributed Systems Engineer for Global Payments Reliability and Scale',
    company: 'Zürich Café Systèmes — 東京データ株式会社 😀😀😀😀😀😀😀😀',
  };
  const ics = deadlineEvent(longOffer, { now });
  const lines = ics.split('\r\n').filter(Boolean);
  for (const line of lines) assert.ok(Buffer.byteLength(line) <= 75, `too long: ${line}`);
  assert.ok(lines.some((line) => line.startsWith(' ')));
  assert.ok(unfold(ics).includes(`SUMMARY:Reply due: ${longOffer.title} at ${longOffer.company}\r\n`));
  assert.ok(!ics.includes('�'));

  const folded = fold(`SUMMARY:${'é'.repeat(100)}`);
  for (const line of folded.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  assert.equal(folded.replace(/\r\n /g, ''), `SUMMARY:${'é'.repeat(100)}`);
  assert.equal(fold('SHORT:line'), 'SHORT:line');
});

test('does not leak candidate email or pay', () => {
  const ics = unfold(deadlineEvent(offer, { now }));
  assert.ok(!ics.includes('priya.secret'));
  assert.ok(!ics.includes('98765432'));
  assert.ok(!ics.includes('INR'));
});

test('rejects a missing or invalid reply deadline with 422', () => {
  for (const expiresOn of [undefined, '', '2026-02-30', '2026-13-01', '12/31/2026', 20261231]) {
    assert.throws(() => deadlineEvent({ ...offer, expiresOn }, { now }), (error) => {
      assert.ok(error instanceof Error);
      assert.equal(error.status, 422);
      return true;
    });
  }
});
