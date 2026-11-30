import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { extendChain } from './audit.js';

const derive = promisify(scrypt);
const textEncoder = new TextEncoder();
export const LIVE = 'PUBLIC';
export const SAMPLE = 'OT-SAMPLE-D4A2194F7BC2D0';
export const DEMO_CANDIDATE = 'maya.patel@example.test';
// SHA-256 of public/samples/northline-offer-letter.txt, the fictional letter attached to the sample offer.
export const SAMPLE_LETTER_HASH = 'f388c7e03f56a05af4b046445a2d9d0685ba631c8327feca1fe02bbd7fd588ce';
export const codePattern = /^OT-(PUBLIC|SAMPLE|[A-F0-9]{12})-[A-F0-9]{14}$/;
export const roles = ['recruiter', 'candidate', 'admin'];

export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function fail(status, message) {
  throw new AppError(status, message);
}

export function textField(value, label, min, max) {
  if (typeof value !== 'string') fail(422, label + ' is required.');
  const cleaned = value.trim();
  if (cleaned.length < min || cleaned.length > max) {
    fail(422, label + ' must have ' + min + '–' + max + ' characters.');
  }
  return cleaned;
}

export function emailField(value, label = 'Email address') {
  const email = textField(value, label, 5, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) fail(422, 'Enter a valid ' + label.toLowerCase() + '.');
  return email;
}

function pick(value, label, choices) {
  if (!choices.includes(value)) fail(422, 'Select a valid ' + label + '.');
  return value;
}

function letterHashField(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/i.test(value)) fail(422, 'The offer letter fingerprint must be a SHA-256 value of 64 hexadecimal characters.');
  return value.toLowerCase();
}

function dateField(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(422, 'Enter a valid ' + label + '.');
  const date = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) fail(422, 'Enter a valid ' + label + '.');
  return value;
}

export function parseTerms(body, now) {
  const amount = body.amount;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) {
    fail(422, 'Enter an annual salary between 1 and 100,000,000.');
  }
  const startDate = dateField(body.startDate, 'start date');
  const expiresOn = dateField(body.expiresOn, 'reply deadline');
  if (expiresOn < isoDay(now)) fail(422, 'The reply deadline must be today or later.');
  if (startDate < expiresOn) fail(422, 'The start date must be on or after the reply deadline.');
  return {
    candidateName: textField(body.candidateName, 'Candidate name', 2, 90),
    candidateEmail: emailField(body.candidateEmail, 'Candidate email'),
    title: textField(body.title, 'Job title', 2, 90),
    location: textField(body.location, 'Work location', 2, 90),
    workMode: pick(body.workMode, 'work mode', ['On-site', 'Hybrid', 'Remote']),
    employmentType: pick(body.employmentType, 'employment type', ['Full-time', 'Part-time', 'Contract', 'Internship']),
    amount,
    currency: pick(body.currency, 'currency', ['INR', 'USD', 'EUR', 'GBP', 'CAD']),
    startDate,
    expiresOn,
    notes: textField(body.notes ?? '', 'Offer notes', 0, 1000),
    letterHash: letterHashField(body.letterHash),
  };
}

export function isoDay(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(date, days) {
  return new Date(+date + days * 86_400_000);
}

export function randomId(size = 7) {
  return randomBytes(size).toString('hex').toUpperCase();
}

export function emailId(email) {
  return createHash('sha256').update(email).digest('hex').slice(0, 32);
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
  return salt + ':' + hash.toString('hex');
}

export async function checkPassword(password, saved) {
  const [salt, expected] = (saved ?? '00000000000000000000000000000000:' + '00'.repeat(64)).split(':');
  const hash = await derive(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
  return Boolean(saved) && timingSafeEqual(hash, Buffer.from(expected, 'hex'));
}

export function equal(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = textEncoder.encode(left);
  const b = textEncoder.encode(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sign(secret, purpose, data, encoding = 'base64url') {
  return createHmac('sha256', secret).update(purpose + '\0' + data).digest(encoding);
}

export function fingerprint(secret, offer) {
  const fields = [
    offer.code, offer.issuerId, offer.company, offer.title, offer.candidateName, offer.candidateEmail,
    offer.location, offer.workMode, offer.employmentType, offer.amount, offer.currency,
    offer.startDate, offer.expiresOn, offer.notes, offer.issuedAt,
  ];
  // Offers issued before letter fingerprints existed keep their original signature.
  if (offer.letterHash) fields.push(offer.letterHash);
  return sign(secret, 'offer-v1', JSON.stringify(fields), 'hex');
}

export function inviteFor(secret, offer) {
  const version = offer.inviteVersion ?? 0;
  const material = version === 0
    ? offer.code + ':' + offer.issuedAt
    : offer.code + ':' + offer.issuedAt + ':' + version;
  return sign(secret, 'invite-v1', material);
}

export function displayStatus(offer, now) {
  if (offer.status === 'issued' && offer.expiresOn < isoDay(now)) return 'expired';
  return offer.status;
}

export function appendEvent(offer, type, actor, now, reason) {
  const event = { type, by: actor, at: now.toISOString(), ...(reason && { reason }) };
  offer.events.push(event);
  extendChain(offer, event);
}

export function publicMember(member) {
  const { passwordHash, ...safe } = member;
  return safe;
}

export function publicReceipt(offer, issuer, secret, now, demo) {
  const status = displayStatus(offer, now);
  const intact = equal(offer.fingerprint, fingerprint(secret, offer));
  let result = 'verified';
  if (issuer?.status !== 'verified') result = 'issuer-unverified';
  if (status === 'expired') result = 'expired';
  if (status === 'revoked') result = 'revoked';
  if (!intact) result = 'integrity-failed';
  return {
    code: offer.code, company: offer.company, title: offer.title, status, result,
    issuerVerified: issuer?.status === 'verified', integrityPassed: intact,
    issuedAt: offer.issuedAt, expiresOn: offer.expiresOn, fingerprint: offer.fingerprint, demo,
    letterRegistered: Boolean(offer.letterHash),
    issuerDomain: issuer?.status === 'verified' && issuer.domainVerifiedAt ? issuer.domain : null,
  };
}

export function seedDemo(state, workspace, secret, now) {
  state.members.demo = {
    id: 'demo', name: 'Arjun Mehta', email: 'arjun@northline.example', company: 'Northline Studio',
    evidence: 'Sample employer identity for the interactive demo.', status: 'verified',
    reviewedAt: addDays(now, -6).toISOString(), createdAt: addDays(now, -7).toISOString(),
    domain: 'northline.example', domainVerifiedAt: addDays(now, -7).toISOString(),
  };
  state.members.pending = {
    id: 'pending', name: 'Nadia Rao', email: 'nadia@atlas.example', company: 'Atlas Works',
    evidence: 'Sample HR contact supplied for an issuer review.', status: 'pending', createdAt: addDays(now, -1).toISOString(),
  };
  const fixtures = [
    ['Maya Patel', DEMO_CANDIDATE, 'Senior Product Designer', 'Bengaluru, India', 'Hybrid', 2400000, 'issued', 0],
    ['Dev Sharma', 'dev@example.test', 'Frontend Engineer', 'Pune, India', 'Remote', 1850000, 'accepted', 1],
    ['Nisha Rao', 'nisha@example.test', 'Product Analyst', 'Bengaluru, India', 'Hybrid', 1480000, 'draft', 2],
    ['Leo Mendes', 'leo@example.test', 'Engineering Manager', 'Mumbai, India', 'On-site', 3200000, 'declined', 3],
  ];
  for (const [name, email, title, location, workMode, amount, status, age] of fixtures) {
    const code = 'OT-' + workspace + '-' + randomId();
    const created = addDays(now, -age - 1);
    const offer = {
      code, issuerId: 'demo', company: 'Northline Studio', title, location, workMode,
      candidateName: name, candidateEmail: email, amount, currency: 'INR', employmentType: 'Full-time',
      startDate: isoDay(addDays(now, 28)), expiresOn: isoDay(addDays(now, 9)),
      notes: 'Includes a structured onboarding plan and an equipment allowance.',
      status, createdAt: created.toISOString(), events: [],
    };
    appendEvent(offer, 'created', 'Recruiter', created);
    if (status !== 'draft') {
      offer.issuedAt = addDays(now, -age).toISOString();
      offer.fingerprint = fingerprint(secret, offer);
      appendEvent(offer, 'issued', 'Recruiter', addDays(now, -age));
    }
    if (['accepted', 'declined'].includes(status)) appendEvent(offer, status, 'Candidate', addDays(now, -age + 1));
    state.offers[code] = offer;
  }
}

export function sampleReceipt(secret, now) {
  const offer = {
    code: SAMPLE, issuerId: 'sample', company: 'Northline Studio', title: 'Senior Product Designer',
    candidateName: 'Sample Candidate', candidateEmail: 'candidate@example.test', location: 'Bengaluru, India',
    workMode: 'Hybrid', employmentType: 'Full-time', amount: 2400000, currency: 'INR',
    startDate: '2032-03-20', expiresOn: '2032-03-15', notes: 'A fictional offer for the public demo.',
    issuedAt: '2026-11-29T08:00:00.000Z', status: 'issued', letterHash: SAMPLE_LETTER_HASH,
  };
  offer.fingerprint = fingerprint(secret, offer);
  return publicReceipt(offer, { status: 'verified', domain: 'northline.example', domainVerifiedAt: '2026-11-28T08:00:00.000Z' }, secret, now, true);
}
