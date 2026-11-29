import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditReport, chainHead, extendChain, seedHash } from '../src/audit.js';
import { appendEvent } from '../src/domain.js';

function offerWithEvents() {
  const offer = { code: 'OT-ABCDEF123456-ABCDEF12345678', events: [] };
  appendEvent(offer, 'created', 'Recruiter', new Date('2030-01-01T10:00:00Z'));
  appendEvent(offer, 'issued', 'Recruiter', new Date('2030-01-02T10:00:00Z'));
  appendEvent(offer, 'accepted', 'Candidate', new Date('2030-01-03T10:00:00Z'));
  return offer;
}

test('appending events records a chain head that verifies', () => {
  const offer = offerWithEvents();
  const report = auditReport(offer);
  assert.equal(report.recorded, true);
  assert.equal(report.intact, true);
  assert.equal(report.entries.length, 3);
  assert.equal(report.head, offer.auditHead);
  assert.equal(report.head, chainHead(offer.code, offer.events));
});

test('each hash depends on every earlier event', () => {
  const offer = offerWithEvents();
  const hashes = auditReport(offer).entries.map((entry) => entry.hash);
  assert.equal(new Set(hashes).size, 3);
  assert.notEqual(hashes[0], seedHash(offer.code));
});

test('editing, removing, or reordering events breaks the chain', () => {
  const edited = offerWithEvents();
  edited.events[1].by = 'Someone else';
  assert.equal(auditReport(edited).intact, false);

  const removed = offerWithEvents();
  removed.events.splice(1, 1);
  assert.equal(auditReport(removed).intact, false);

  const reordered = offerWithEvents();
  reordered.events.reverse();
  assert.equal(auditReport(reordered).intact, false);
});

test('offers saved before the chain existed report it as not recorded', () => {
  const legacy = { code: 'OT-ABCDEF123456-ABCDEF12345678', events: [{ type: 'created', by: 'Recruiter', at: '2030-01-01T10:00:00.000Z' }] };
  const report = auditReport(legacy);
  assert.equal(report.recorded, false);
  assert.equal(report.intact, null);
});

test('extending a legacy offer starts the chain from its existing events', () => {
  const legacy = { code: 'OT-ABCDEF123456-ABCDEF12345678', events: [{ type: 'created', by: 'Recruiter', at: '2030-01-01T10:00:00.000Z' }] };
  const event = { type: 'issued', by: 'Recruiter', at: '2030-01-02T10:00:00.000Z' };
  legacy.events.push(event);
  extendChain(legacy, event);
  assert.equal(auditReport(legacy).intact, true);
});
