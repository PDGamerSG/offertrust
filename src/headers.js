// Email header analysis: reads the raw headers of a recruiter email and checks who really sent it.
// It uses the receiving server's SPF, DKIM and DMARC verdicts and compares the From, Reply-To and
// Return-Path addresses. Nothing is looked up over the network.

import { isFreemail } from './assess.js';
import { BRANDS, lookalikeBrand, officialBrand, registrableDomain } from './links.js';

const MAX_LENGTH = 20000;
const ADDRESS = /[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/;
const RECRUITING_NAME = /\b(hr|human resources|recruit\w*|talent|hiring|careers?|placement|onboarding|people team)\b/i;

function fail(message) {
  return Object.assign(new Error(message), { status: 422 });
}

export function parseHeaders(raw) {
  const unfolded = raw.replace(/\r\n/g, '\n').trimStart().split(/\n[ \t]*\n/)[0].replace(/\n[ \t]+/g, ' ');
  const headers = new Map();
  for (const line of unfolded.split('\n')) {
    const match = line.match(/^([A-Za-z0-9-]{1,60}):\s*(.*)$/);
    if (!match) continue;
    const name = match[1].toLowerCase();
    headers.set(name, [...(headers.get(name) ?? []), match[2].trim()]);
  }
  return headers;
}

export function parseAddress(value) {
  if (!value) return null;
  const angle = value.match(/<([^>]+)>/);
  const address = (angle?.[1] ?? value.match(ADDRESS)?.[0] ?? '').trim().toLowerCase();
  if (!ADDRESS.test(address)) return null;
  const name = (angle ? value.slice(0, angle.index) : '').replace(/^["'\s]+|["'\s]+$/g, '').trim();
  return { name: name.slice(0, 120), address: address.slice(0, 160), domain: address.split('@')[1] };
}

function result(text, method) {
  return text.match(new RegExp(`\\b${method}\\s*=\\s*([a-z]+)`, 'i'))?.[1]?.toLowerCase() ?? null;
}

export function authResults(headers) {
  const lines = headers.get('authentication-results') ?? headers.get('arc-authentication-results') ?? [];
  const joined = lines.join(' ; ');
  const spf = result(joined, 'spf') ?? headers.get('received-spf')?.[0]?.match(/^\s*([a-z]+)/i)?.[1]?.toLowerCase() ?? null;
  const dkimAll = [...joined.matchAll(/\bdkim\s*=\s*([a-z]+)(?:[^;]*?header\.(?:d|i)\s*=\s*@?([\w.-]+))?/gi)]
    .map((match) => ({ result: match[1].toLowerCase(), domain: match[2]?.toLowerCase() ?? null }));
  const signed = (headers.get('dkim-signature') ?? [])
    .map((value) => value.match(/\bd\s*=\s*([\w.-]+)/i)?.[1]?.toLowerCase()).filter(Boolean);
  const dkim = dkimAll.some((item) => item.result === 'pass') ? 'pass' : dkimAll[0]?.result ?? (signed.length ? 'unverified' : null);
  const dkimDomains = [...new Set([...dkimAll.filter((item) => item.result === 'pass' && item.domain).map((item) => item.domain), ...signed])];
  return { spf, dkim, dmarc: result(joined, 'dmarc'), dkimDomains, present: lines.length > 0 };
}

function aligned(domain, other) {
  return Boolean(domain && other) && registrableDomain(domain) === registrableDomain(other);
}

const WEIGHTS = { high: 30, medium: 15, low: 6, good: -8 };

export function analyzeHeaders(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw fail('Send the headers as an object.');
  if (typeof input.headers !== 'string' || input.headers.trim().length < 20) throw fail('Paste the full email headers, at least 20 characters.');
  if (input.headers.length > MAX_LENGTH) throw fail(`Paste ${MAX_LENGTH} characters of headers or fewer.`);
  const headers = parseHeaders(input.headers);
  const from = parseAddress(headers.get('from')?.[0]);
  if (!from) throw fail('No From address was found. Copy the headers using "Show original" or "View source" in your email app.');
  const replyTo = parseAddress(headers.get('reply-to')?.[0]);
  const returnPath = parseAddress(headers.get('return-path')?.[0]);
  const auth = authResults(headers);
  const findings = [];
  const add = (id, label, severity, detail) => findings.push({ id, label, severity, detail });

  if (auth.spf === 'fail') add('spf_fail', 'SPF failed: the sending server is not allowed to send for this domain', 'high', `spf=${auth.spf}`);
  else if (auth.spf === 'softfail') add('spf_softfail', 'SPF soft fail: the domain does not vouch for this server', 'medium', 'spf=softfail');
  else if (auth.spf === 'pass') add('spf_pass', 'SPF passed', 'good', 'The sending server is listed by the envelope domain.');
  if (['fail', 'permerror', 'temperror'].includes(auth.dkim)) add('dkim_fail', 'DKIM signature failed: the message may have been altered or forged', 'high', `dkim=${auth.dkim}`);
  else if (auth.dkim === 'pass') {
    if (auth.dkimDomains.some((domain) => aligned(domain, from.domain))) add('dkim_aligned', `Signed by ${from.domain}`, 'good', `DKIM signature from ${auth.dkimDomains.join(', ')}`);
    else add('dkim_unaligned', 'Signed by a different domain than the From address', 'medium', `Signed by ${auth.dkimDomains.join(', ') || 'another domain'}, sent as ${from.domain}`);
  } else if (auth.present && (auth.dkim === 'none' || auth.dkim === null)) add('dkim_none', 'Not signed with DKIM', 'medium', 'Most company mail systems sign every message.');
  if (auth.dmarc === 'fail') add('dmarc_fail', 'DMARC failed: the From domain rejects this message as not its own', 'high', 'dmarc=fail');
  else if (auth.dmarc === 'pass') add('dmarc_pass', 'DMARC passed', 'good', `${from.domain} confirms the message.`);
  if (!auth.present) add('no_auth', 'No authentication results in the headers', 'low', 'Copy the full original message so the receiving server\'s checks are included.');

  const imitated = lookalikeBrand(from.domain);
  if (imitated) add('lookalike_sender', `Sender domain imitates ${imitated}`, 'high', `The real domain is ${BRANDS[imitated].join(' or ')}, not ${from.domain}.`);
  const nameAddress = from.name.match(ADDRESS)?.[0]?.toLowerCase();
  if (nameAddress && nameAddress !== from.address) add('display_spoof', 'Display name shows a different email address', 'high', `Shows ${nameAddress}, sent from ${from.address}`);
  const namedBrand = Object.keys(BRANDS).find((brand) => brand.length >= 3 && new RegExp(`\\b${brand}\\b`, 'i').test(from.name));
  if (namedBrand && officialBrand(from.domain) !== namedBrand && !imitated) add('brand_name_mismatch', `Name says ${namedBrand}, but the address is not on its domain`, isFreemail(from.domain) ? 'high' : 'medium', `${from.name} <${from.address}>`);
  else if (isFreemail(from.domain) && RECRUITING_NAME.test(from.name)) add('freemail_recruiter', 'Recruiter name on a free email account', 'medium', `${from.name} <${from.address}>`);
  const replyImitates = replyTo && lookalikeBrand(replyTo.domain);
  if (replyImitates) {
    add('reply_to_lookalike', `Replies go to a domain imitating ${replyImitates}`, 'high', `Replies go to ${replyTo.address}; the real domain is ${BRANDS[replyImitates].join(' or ')}.`);
  } else if (replyTo && !aligned(replyTo.domain, from.domain)) {
    add('reply_to_mismatch', 'Replies go to a different address', isFreemail(replyTo.domain) && !isFreemail(from.domain) ? 'high' : 'medium', `From ${from.domain}, replies to ${replyTo.address}`);
  }
  if (returnPath && !aligned(returnPath.domain, from.domain) && !auth.dkimDomains.some((domain) => aligned(domain, from.domain))) {
    add('return_path_mismatch', 'Bounces go to a different domain', 'low', `Return-Path ${returnPath.domain}`);
  }

  // Passing checks for a free mailbox prove only that the mail provider sent it, so they earn no credit.
  const freemail = isFreemail(from.domain);
  const weight = (item) => (item.severity === 'good' && freemail ? 0 : WEIGHTS[item.severity]);
  if (freemail) {
    for (const item of findings) if (item.severity === 'good') item.detail = `Proves only that ${from.domain} sent it, not which employer.`;
  }
  findings.sort((a, b) => WEIGHTS[b.severity] - WEIGHTS[a.severity]);
  const score = Math.max(0, Math.min(100, findings.reduce((sum, item) => sum + weight(item), 0)));
  const level = score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low';
  const risks = findings.filter((item) => item.severity !== 'good').length;
  const verdict = level === 'high' ? `This email shows ${risks} strong signs that it was not sent by who it claims. Do not reply or pay.`
    : level === 'medium' ? 'Some sender checks did not line up. Confirm the recruiter through the employer\'s official website before replying.'
      : risks === 0 && !freemail ? `The sending checks line up with ${from.domain}. That proves the domain, so make sure ${from.domain} belongs to the employer.`
        : freemail ? `This came from a free ${from.domain} mailbox. Confirm the recruiter through the employer's official website.`
        : 'No strong spoofing signs, but review the notes below.';
  const hops = (headers.get('received') ?? []).length;
  return {
    from, replyTo, returnPath,
    subject: headers.get('subject')?.[0]?.slice(0, 200) ?? null,
    date: headers.get('date')?.[0]?.slice(0, 80) ?? null,
    auth: { spf: auth.spf, dkim: auth.dkim, dmarc: auth.dmarc, dkimDomains: auth.dkimDomains.slice(0, 5) },
    hops, score, level, verdict, findings,
  };
}
