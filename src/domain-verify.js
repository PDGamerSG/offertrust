// Employer domain verification: a recruiter proves control of the company domain in their work email
// by publishing a TXT record that only this server could have issued. The admin still reviews the
// employer, but the domain no longer rests on the recruiter's word.

import { isFreemail } from './assess.js';
import { registrableDomain } from './links.js';
import { sign } from './domain.js';

export const RECORD_PREFIX = '_offertrust';
const LOOKUP_TIMEOUT = 4000;

function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

export function memberDomain(member) {
  const domain = String(member?.email ?? '').split('@')[1]?.toLowerCase() ?? '';
  return domain ? registrableDomain(domain) : '';
}

// The TXT value is an HMAC of the member and domain, so it cannot be guessed or reused by another account.
export function domainChallenge(secret, member) {
  const domain = memberDomain(member);
  if (!domain || isFreemail(domain)) return { domain, eligible: false };
  return {
    domain,
    eligible: true,
    name: `${RECORD_PREFIX}.${domain}`,
    type: 'TXT',
    value: 'offertrust-verify=' + sign(secret, 'domain-v1', member.id + ':' + domain, 'hex').slice(0, 32),
  };
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('DNS lookup timed out'), { code: 'ETIMEOUT' })), ms); }),
  ]);
}

// resolveTxt follows node:dns/promises: it resolves to an array of records, each an array of string chunks.
export async function checkDomain(resolveTxt, challenge, timeout = LOOKUP_TIMEOUT) {
  if (!challenge.eligible) throw failure(422, 'Domain verification needs a work email on your company domain, not a free email provider.');
  let records;
  try {
    records = await withTimeout(Promise.resolve().then(() => resolveTxt(challenge.name)), timeout);
  } catch (error) {
    if (['ENOTFOUND', 'ENODATA', 'NXDOMAIN'].includes(error.code)) return { found: false, records: 0 };
    throw failure(503, 'The DNS lookup did not finish. Try again in a minute.');
  }
  const values = (Array.isArray(records) ? records : []).map((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)).trim());
  return { found: values.includes(challenge.value), records: values.length };
}
