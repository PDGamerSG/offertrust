import { createHash, randomBytes } from 'node:crypto';
import { domainOf, isFreemail } from './assess.js';

export const CHANNELS = {
  email: 'Email', whatsapp: 'WhatsApp', telegram: 'Telegram', sms: 'Text message', call: 'Phone call', 'job-site': 'Job site', other: 'Other',
};

export const REASONS = {
  'upfront-fee': 'Asked for a fee or deposit',
  'identity-documents': 'Asked for ID or bank details',
  'fake-company': 'Pretended to be a real company',
  'chat-only': 'Interview only over chat',
  'unrealistic-pay': 'Unrealistic pay for the work',
  pressure: 'Pressure to decide fast',
  other: 'Something else',
};

export const MAX_REPORTS = 500;
const FLAG_THRESHOLD = 2;
const codeShape = /^OT-(PUBLIC|SAMPLE|[A-F0-9]{12})-[A-F0-9]{14}$/;

function fail(message) {
  return Object.assign(new Error(message), { status: 422 });
}

export function contactHash(address) {
  return createHash('sha256').update('offertrust-contact-v1\n' + address.trim().toLowerCase()).digest('hex');
}

export function maskAddress(address) {
  const [local, domain] = address.split('@');
  const visible = local.slice(0, Math.min(3, Math.max(1, local.length - 2)));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

// A corporate domain is stored as-is. A free email address is stored as a hash, so the report can match
// the same sender later without keeping the address itself; only a masked form is shown.
export function reportSubject({ sender, offerCode }) {
  if (typeof sender === 'string' && sender.trim()) {
    const value = sender.trim().toLowerCase();
    if (value.length > 200) throw fail('Enter a sender under 200 characters.');
    const address = value.match(/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/)?.[0];
    const domain = domainOf(value);
    if (!domain) throw fail('Enter the sender email address or website.');
    if (isFreemail(domain)) {
      if (!address) throw fail('For a free email provider, enter the full sender address.');
      return { kind: 'contact', key: contactHash(address), display: maskAddress(address) };
    }
    return { kind: 'domain', key: domain, display: domain };
  }
  if (typeof offerCode === 'string' && offerCode.trim()) {
    const code = offerCode.trim().toUpperCase();
    if (!codeShape.test(code)) throw fail('Enter a valid offer code.');
    return { kind: 'code', key: code, display: code };
  }
  throw fail('Enter the sender email, website, or an offer code to report.');
}

export function buildReport(input, { now = new Date(), source = 'public' } = {}) {
  if (!input || typeof input !== 'object') throw fail('Send the report details.');
  const subject = reportSubject(input);
  const channel = input.channel ?? 'other';
  const reason = input.reason ?? 'other';
  if (!Object.hasOwn(CHANNELS, channel)) throw fail('Pick how you were contacted.');
  if (!Object.hasOwn(REASONS, reason)) throw fail('Pick a reason for the report.');
  const note = input.note ?? '';
  if (typeof note !== 'string' || note.length > 280) throw fail('Keep the note under 280 characters.');
  return {
    id: randomBytes(6).toString('hex'),
    ...subject,
    channel,
    reason,
    note: note.trim().replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email removed]').replace(/\+?\d[\d\s-]{7,}\d/g, '[number removed]'),
    status: 'open',
    source,
    createdAt: now.toISOString(),
  };
}

export function addReport(state, report) {
  state.reports ??= {};
  const entries = Object.values(state.reports).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  while (entries.length >= MAX_REPORTS) {
    const oldest = entries.find((entry) => entry.status === 'dismissed') ?? entries[0];
    delete state.reports[oldest.id];
    entries.splice(entries.indexOf(oldest), 1);
  }
  state.reports[report.id] = report;
  return report;
}

export function reviewReport(state, id, decision, now = new Date()) {
  const report = state.reports?.[id];
  if (!report) return null;
  if (!['confirm', 'dismiss', 'reopen'].includes(decision)) throw fail('Pick confirm, dismiss, or reopen.');
  report.status = { confirm: 'confirmed', dismiss: 'dismissed', reopen: 'open' }[decision];
  report.reviewedAt = now.toISOString();
  return report;
}

export function reportKeys({ address, domain, freemail, offerCode }) {
  const keys = [];
  if (address && freemail) keys.push(contactHash(address));
  if (domain && !freemail) keys.push(domain);
  if (offerCode) keys.push(offerCode.toUpperCase());
  return keys;
}

export function reputation(reportLists, keys) {
  const matching = reportLists.flatMap((reports) => Object.values(reports ?? {}))
    .filter((report) => keys.includes(report.key) && report.status !== 'dismissed');
  const confirmed = matching.some((report) => report.status === 'confirmed');
  const reasons = Object.entries(matching.reduce((counts, report) => ({ ...counts, [report.reason]: (counts[report.reason] ?? 0) + 1 }), {}))
    .sort((a, b) => b[1] - a[1]).map(([reason]) => REASONS[reason]);
  return {
    count: matching.length,
    confirmed,
    flagged: confirmed || matching.length >= FLAG_THRESHOLD,
    reasons,
    display: matching[0]?.display ?? null,
  };
}

export function reputationSignal(found) {
  if (!found.flagged) return null;
  const summary = found.confirmed ? 'confirmed by a reviewer' : `${found.count} reports`;
  return {
    id: 'community_reports',
    label: 'Sender reported by other candidates',
    severity: 'high',
    weight: found.confirmed ? 40 : 30,
    evidence: `${found.display}: ${summary}${found.reasons[0] ? ', ' + found.reasons[0].toLowerCase() : ''}`.slice(0, 80),
  };
}

export function publicReport(report) {
  const { key, ...rest } = report;
  return { ...rest, channelLabel: CHANNELS[report.channel], reasonLabel: REASONS[report.reason] };
}

export function demoReports(now) {
  const at = (days) => new Date(+now - days * 86_400_000);
  return [
    buildReport({ sender: 'hr.recruit.team@gmail.com', channel: 'whatsapp', reason: 'upfront-fee', note: 'Asked for a refundable registration fee before any interview.' }, { now: at(3), source: 'demo' }),
    buildReport({ sender: 'hr.recruit.team@gmail.com', channel: 'email', reason: 'identity-documents', note: 'Wanted Aadhaar and bank details on day one.' }, { now: at(2), source: 'demo' }),
    buildReport({ sender: 'careers@northwind-hiring.co', channel: 'email', reason: 'fake-company', note: 'Used the logo of a real company with a look-alike domain.' }, { now: at(1), source: 'demo' }),
  ];
}
