import { extractLinks, inspectLink, lookalikeBrand, registrableDomain } from './links.js';

const FREEMAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'ymail.com', 'outlook.com', 'hotmail.com',
  'live.com', 'msn.com', 'proton.me', 'protonmail.com', 'icloud.com', 'me.com', 'aol.com', 'rediffmail.com',
]);
const EMPLOYER_STOPWORDS = new Set([
  'pvt', 'private', 'ltd', 'limited', 'inc', 'llc', 'llp', 'corp', 'corporation', 'company', 'co',
  'technologies', 'technology', 'tech', 'solutions', 'services', 'group', 'global', 'india', 'the', 'and',
]);
// UPI payment handles (name@bank) from the common Indian payment apps and banks.
const UPI_HANDLE = /\b[\w.-]{2,64}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|yapl|fbl|ptyes|ptaxis|pthdfc|ptsbi|kotak|icici|sbi|hdfcbank|axisbank|yesbank|yesbankltd|idfcbank|idfcfirst|jupiteraxis|freecharge|airtel|jio|waicici|wahdfcbank|wasbi|waaxis|abfspay|axisb|barodampay|cnrb|pnb|unionbank|indus|rbl|federal|kbl|dbs|timecosmos|naviaxis)\b/i;
const LITTLE_WORK = /\b(no experience|part[- ]time|from home|few hours|[12][- ]?(?:to[- ]?)?[23]? hours? (?:a|per) day|simple tasks?|data entry|typing work|like (?:videos|posts))\b/i;

function fail(message) {
  const error = new Error(message);
  error.status = 422;
  return error;
}

function optionalString(input, key) {
  const value = input[key];
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw fail(`The ${key} field must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > 200) throw fail(`The ${key} field must be 200 characters or fewer.`);
  return trimmed;
}

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw fail('Send the offer details as an object.');
  if (typeof input.text !== 'string') throw fail('Paste the offer message text to check it.');
  const text = input.text.trim();
  if (text.length < 20) throw fail('The offer text is too short to check. Paste at least 20 characters.');
  if (text.length > 6000) throw fail('The offer text is too long. Paste 6000 characters or fewer.');
  const { salary, verified } = input;
  if (salary !== undefined && salary !== null && (typeof salary !== 'number' || !Number.isFinite(salary) || salary < 0)) {
    throw fail('Salary must be a positive number.');
  }
  if (verified !== undefined && verified !== null && typeof verified !== 'boolean') {
    throw fail('The verified field must be true or false.');
  }
  return {
    text,
    sender: optionalString(input, 'sender'),
    role: optionalString(input, 'role'),
    employer: optionalString(input, 'employer'),
    salary: typeof salary === 'number' ? salary : null,
    verified: verified === true,
    verifiedOffer: verified === true && input.verifiedOffer && typeof input.verifiedOffer === 'object'
      ? {
        company: typeof input.verifiedOffer.company === 'string' ? input.verifiedOffer.company : '',
        demo: input.verifiedOffer.demo === true,
        domain: typeof input.verifiedOffer.domain === 'string' ? input.verifiedOffer.domain.toLowerCase() : null,
      }
      : null,
  };
}

export function isFreemail(domain) {
  return FREEMAIL.has(domain);
}

export function domainOf(value) {
  const email = value.match(/@([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i);
  if (email) return email[1].toLowerCase();
  const url = value.match(/\b(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})\b/i);
  return url ? url[1].toLowerCase() : '';
}

function namesMatch(left, right) {
  const a = employerTokens(left);
  const b = new Set(employerTokens(right));
  return a.length > 0 && a.some((token) => b.has(token));
}

function fromIssuerDomain(ctx) {
  return Boolean(ctx.verifiedOffer?.domain && ctx.senderDomain && registrableDomain(ctx.senderDomain) === ctx.verifiedOffer.domain);
}

function codeBelongsElsewhere(ctx) {
  const company = ctx.verifiedOffer?.company;
  if (!company) return null;
  if (ctx.employer && !namesMatch(ctx.employer, company)) return `Code is for ${company}, message names ${ctx.employer}`.slice(0, 80);
  if (ctx.senderDomain && !ctx.freemail) {
    // A DNS-verified issuer domain is decisive; otherwise fall back to comparing the domain with the company name.
    const elsewhere = ctx.verifiedOffer.domain ? !fromIssuerDomain(ctx) : !domainMatchesEmployer(ctx.senderDomain, company);
    if (elsewhere) return `Code is for ${ctx.verifiedOffer.domain ?? company}, sender is ${ctx.senderDomain}`.slice(0, 80);
  }
  return null;
}

function employerTokens(employer) {
  return employer.toLowerCase().split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !EMPLOYER_STOPWORDS.has(token));
}

function domainMatchesEmployer(domain, employer) {
  const tokens = employerTokens(employer);
  if (!domain || tokens.length === 0) return false;
  const compactDomain = domain.replace(/[^a-z0-9]/g, '');
  const compactEmployer = tokens.join('');
  const label = domain.split('.').slice(0, -1).sort((a, b) => b.length - a.length)[0] ?? '';
  return tokens.some((token) => compactDomain.includes(token))
    || compactDomain.includes(compactEmployer)
    || (label.length >= 3 && compactEmployer.includes(label.replace(/[^a-z0-9]/g, '')));
}

function buildContext(fields) {
  const senderDomain = domainOf(fields.sender) || domainOf(fields.text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] ?? '');
  const all = [fields.text, fields.sender, fields.role, fields.employer].filter(Boolean).join('\n');
  return {
    ...fields,
    all,
    senderDomain,
    freemail: FREEMAIL.has(senderDomain),
    links: extractLinks(all).map((link) => inspectLink(link, { employer: fields.employer })),
  };
}

export function snippet(source, pattern) {
  const match = pattern.exec(source);
  if (!match) return null;
  let start = Math.max(0, match.index - 15);
  let end = Math.min(source.length, match.index + match[0].length + 15);
  while (start > 0 && start < match.index && !/\s/.test(source[start - 1])) start += 1;
  while (end < source.length && end > match.index + match[0].length && !/\s/.test(source[end])) end -= 1;
  return source.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 80);
}

export const RULES = [
  {
    id: 'upfront_fee', label: 'Asks for an upfront payment', severity: 'high', weight: 30,
    test: (ctx) => snippet(ctx.text, /\b(?:registration|training|processing|joining|security|equipment|onboarding|application|kit|laptop|visa|verification)\s+(?:fee|charge|deposit|cost|amount)s?\b|\b(?:pay|deposit)\b[^.\n]{0,40}\b(?:fee|deposit|charges?)\b|\brefundable\b|\bupfront (?:payment|fee|deposit)\b/i),
  },
  {
    id: 'sensitive_data', label: 'Requests bank, card or identity details', severity: 'high', weight: 25,
    test: (ctx) => snippet(ctx.text, /\b(?:bank account|account number|card (?:number|details)|credit card|debit card|cvv|otp|one[- ]time password|aadh?aar|pan card|pan number|ssn|social security|passport (?:copy|number|details))\b/i),
  },
  {
    id: 'upi_payment', label: 'Asks for money through a UPI ID', severity: 'high', weight: 25,
    test: (ctx) => {
      const handle = ctx.text.match(UPI_HANDLE)?.[0];
      return handle ? `Pay to ${handle}` : snippet(ctx.text, /\b(?:pay|send|transfer)\b[^.\n]{0,30}\b(?:upi|gpay|google pay|phonepe|paytm)\b|\b(?:upi|gpay|google pay|phonepe|paytm)\b[^.\n]{0,30}\b(?:payment|transfer|pay)\b/i);
    },
  },
  {
    id: 'untraceable_payment', label: 'Mentions untraceable payment methods', severity: 'high', weight: 25,
    test: (ctx) => snippet(ctx.text, /\b(?:crypto(?:currency)?|bitcoin|btc|usdt|ethereum|gift ?cards?|wire transfer|western union|moneygram)\b/i),
  },
  {
    id: 'chat_only', label: 'Interview or contact only over chat apps', severity: 'medium', weight: 15,
    test: (ctx) => snippet(ctx.all, /\b(?:whatsapp|telegram|signal)\b[^.\n]{0,40}\b(?:interview|only|chat|contact|message)\b|\b(?:interview|contact|message)\b[^.\n]{0,30}\b(?:on|via|over|through)\s+(?:whatsapp|telegram|signal)\b|\binterview (?:on|via|over) chat\b|\bchat interview\b/i),
  },
  {
    id: 'urgency', label: 'Pressures you to act fast', severity: 'medium', weight: 12,
    test: (ctx) => snippet(ctx.text, /\bwithin \d+ ?(?:hours?|hrs?|minutes?)\b|\bimmediately\b|\blimited (?:slots?|seats?|positions?|openings?)\b|\bact (?:now|fast)\b|\burgent(?:ly)?\b|\btoday only\b|\blast chance\b|\boffer expires? (?:today|tonight)\b/i),
  },
  {
    id: 'freemail_sender', label: 'Employer uses a free email account', severity: 'medium', weight: 15,
    test: (ctx) => (ctx.employer && ctx.freemail ? `${ctx.senderDomain} used for ${ctx.employer}`.slice(0, 80) : null),
  },
  {
    id: 'domain_mismatch', label: 'Sender domain does not match the employer', severity: 'medium', weight: 12,
    test: (ctx) => (ctx.employer && ctx.senderDomain && !ctx.freemail && !domainMatchesEmployer(ctx.senderDomain, ctx.employer)
      ? `${ctx.senderDomain} vs ${ctx.employer}`.slice(0, 80) : null),
  },
  {
    id: 'unrealistic_pay', label: 'Pay looks unrealistic for the work', severity: 'medium', weight: 15,
    test: (ctx) => snippet(ctx.text, /\bearn\b[^.\n]{0,30}(?:₹|\$|rs\.?|inr|usd|£|€)\s?[\d,]+[^.\n]{0,25}\b(?:per|a|each|every)\s(?:day|hour|week)\b/i)
      ?? snippet(ctx.text, /(?:₹|\$|rs\.?|inr|usd|£|€)\s?[\d,]+(?:k)?\s*(?:\/|per|a)\s*(?:day|hour)\b[^.\n]{0,40}\bfrom home\b/i)
      ?? (ctx.salary !== null && ctx.salary >= 50000 ? snippet(ctx.text, LITTLE_WORK) : null),
  },
  {
    id: 'no_interview', label: 'Selected without any interview', severity: 'medium', weight: 15,
    test: (ctx) => snippet(ctx.text, /\bno interview\b|\bwithout (?:an? )?interview\b|\b(?:instant|direct|on[- ]the[- ]spot) (?:selection|joining|hiring|offer)\b/i)
      ?? (/\binterview/i.test(ctx.text) ? null : snippet(ctx.text, /\byou (?:have been|are|'ve been|were) (?:selected|shortlisted|hired)\b/i)),
  },
  {
    id: 'vague_description', label: 'Role and responsibilities are vague', severity: 'low', weight: 8,
    test: (ctx) => {
      if (ctx.text.length < 120) return `Only ${ctx.text.length} characters of detail`;
      if (!ctx.role && !/\b(?:responsibilit|role|position|duties|designation|job description|reporting to)\w*/i.test(ctx.text)) {
        return 'No role or responsibilities described';
      }
      return null;
    },
  },
  {
    id: 'poor_formatting', label: 'Shouty formatting or excessive punctuation', severity: 'low', weight: 6,
    test: (ctx) => {
      const bangs = snippet(ctx.text, /!{3,}/);
      if (bangs) return bangs;
      const words = ctx.text.match(/\b[A-Za-z]{3,}\b/g) ?? [];
      const caps = words.filter((word) => word === word.toUpperCase());
      if (caps.length >= 5 && caps.length / words.length > 0.3) return caps.slice(0, 6).join(' ').slice(0, 80);
      if ((ctx.text.match(/!/g) ?? []).length >= 5) return 'Five or more exclamation marks';
      return null;
    },
  },
  {
    id: 'confidential', label: 'Asks you to keep it secret', severity: 'medium', weight: 10,
    test: (ctx) => snippet(ctx.text, /\bkeep (?:this|it|the offer)\b[^.\n]{0,20}\b(?:confidential|secret|private|between us)\b|\b(?:do not|don't|dont) (?:tell|share|discuss|inform)\b[^.\n]{0,30}\b(?:anyone|family|friends|others)\b/i),
  },
  {
    id: 'url_shortener', label: 'Uses shortened links that hide the destination', severity: 'medium', weight: 10,
    test: (ctx) => snippet(ctx.all, /\b(?:bit\.ly|tinyurl\.com|goo\.gl|cutt\.ly|rb\.gy|is\.gd|t\.ly|shorturl\.at|tiny\.cc|ow\.ly)\/\S*/i),
  },
  {
    id: 'lookalike_domain', label: 'Uses a domain that imitates a well-known employer', severity: 'high', weight: 30,
    test: (ctx) => {
      const brand = ctx.senderDomain && lookalikeBrand(ctx.senderDomain);
      if (brand) return `${ctx.senderDomain} imitates ${brand}`;
      const link = ctx.links.find((item) => item.findings.some((finding) => finding.id === 'lookalike'));
      return link ? `${link.domain}: ${link.findings.find((finding) => finding.id === 'lookalike').label.toLowerCase()}` : null;
    },
  },
  {
    id: 'dangerous_link', label: 'Contains a link that hides where it leads or installs an app', severity: 'high', weight: 25,
    test: (ctx) => {
      const link = ctx.links.find((item) => item.findings.some((finding) => ['userinfo', 'ip_host', 'punycode', 'download'].includes(finding.id)));
      if (!link) return null;
      const finding = link.findings.find((item) => ['userinfo', 'ip_host', 'punycode', 'download'].includes(item.id));
      return `${link.host}: ${finding.label.toLowerCase()}`;
    },
  },
  {
    id: 'code_mismatch', label: 'Offer code belongs to a different employer', severity: 'high', weight: 35,
    test: (ctx) => codeBelongsElsewhere(ctx),
  },
  {
    id: 'demo_code', label: 'Offer code is a demo record, not a real offer', severity: 'high', weight: 30,
    test: (ctx) => (ctx.verifiedOffer?.demo ? 'Fictional record from the OfferTrust demo' : null),
  },
  {
    id: 'verified', label: 'Offer code verified on OfferTrust', severity: 'good', weight: -40,
    test: (ctx) => (ctx.verified && !ctx.verifiedOffer?.demo && !codeBelongsElsewhere(ctx) ? 'Verified offer code' : null),
  },
  {
    id: 'issuer_domain', label: 'Sender uses the issuer\'s verified domain', severity: 'good', weight: -15,
    test: (ctx) => (ctx.verified && !ctx.verifiedOffer?.demo && fromIssuerDomain(ctx) ? `${ctx.senderDomain} is verified for ${ctx.verifiedOffer.company}`.slice(0, 80) : null),
  },
  {
    id: 'corporate_domain', label: 'Sender uses the employer\'s own domain', severity: 'good', weight: -15,
    test: (ctx) => (ctx.employer && ctx.senderDomain && !ctx.freemail && domainMatchesEmployer(ctx.senderDomain, ctx.employer)
      ? `${ctx.senderDomain} matches ${ctx.employer}`.slice(0, 80) : null),
  },
  {
    id: 'formal_process', label: 'Describes a formal hiring process', severity: 'good', weight: -10,
    test: (ctx) => snippet(ctx.text, /\b(?:interview rounds?|(?:technical|hr|final|panel) (?:interview|round)|hr (?:team|contact|manager|department)|joining date|date of joining|offer letter|letterhead|background verification)\b/i),
  },
];

const ADVICE = {
  upfront_fee: 'Do not pay any fee or deposit. Genuine employers never charge candidates to join.',
  sensitive_data: 'Do not share bank, card, OTP or ID numbers until you have a signed offer and an official HR onboarding portal.',
  untraceable_payment: 'Refuse crypto, gift card or wire transfer requests. They cannot be reversed.',
  upi_payment: 'Never send money by UPI to get a job. UPI payments are instant and almost impossible to reverse. Report the UPI ID at cybercrime.gov.in or by calling 1930.',
  chat_only: 'Ask for a video or in-person interview and an official company email before going further.',
  urgency: 'Take your time. Real offers allow a reasonable window to review and ask questions.',
  freemail_sender: 'Contact the employer through the phone number or careers page on its official website to confirm the offer.',
  domain_mismatch: 'Check that the sender domain belongs to the employer by visiting the company website directly.',
  unrealistic_pay: 'Compare the pay with similar roles on trusted job boards before accepting.',
  no_interview: 'Ask who interviewed you and when. Legitimate employers assess candidates before selecting them.',
  vague_description: 'Ask for a written job description with responsibilities, reporting line and location.',
  poor_formatting: 'Treat sloppy, shouty messages with extra caution and verify the sender independently.',
  confidential: 'Talk it over with someone you trust. Scammers ask for secrecy to stop you checking.',
  url_shortener: 'Do not open shortened links. Type the company website address yourself.',
  lookalike_domain: 'The address imitates a real employer. Find the company\'s official careers page yourself and contact HR from there.',
  dangerous_link: 'Do not open the link or install anything it offers. Apps sent by recruiters can read your OTPs and messages.',
  code_mismatch: 'The offer code belongs to another company. Scammers reuse real codes, so ask the employer for its own code and verify it.',
  demo_code: 'This code is a fictional demo record. A real employer sends a code that names it on the receipt.',
  community_reports: 'Other candidates have reported this sender. Stop contact and report it to the job site and your national cybercrime portal.',
};
const FALLBACK_ADVICE = [
  'Ask the employer for an OfferTrust verification code and check it before accepting.',
  'Keep copies of every message and the offer letter for your records.',
];

function levelFor(score) {
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

function verdictFor(level, risks) {
  if (level === 'high') return `This offer shows ${risks} strong warning signs of a recruitment scam, so do not pay or share personal details.`;
  if (level === 'medium') return `This offer has ${risks} warning ${risks === 1 ? 'sign' : 'signs'}, so verify the employer independently before you respond.`;
  return risks === 0
    ? 'No common scam patterns were found in this offer.'
    : 'This offer looks mostly safe, but confirm the details flagged below before you accept.';
}

function adviceFor(signals) {
  const tips = signals.filter((signal) => ADVICE[signal.id]).map((signal) => ADVICE[signal.id]);
  for (const tip of FALLBACK_ADVICE) if (tips.length < 2) tips.push(tip);
  return [...new Set(tips)].slice(0, 5);
}

export function senderOf(input) {
  const text = typeof input?.text === 'string' ? input.text : '';
  const sender = typeof input?.sender === 'string' ? input.sender : '';
  const address = (sender.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) ?? text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/))?.[0]?.toLowerCase() ?? '';
  const domain = domainOf(sender) || domainOf(address);
  return { address, domain, freemail: FREEMAIL.has(domain) };
}

export function withExtraSignals(assessment, extra = []) {
  if (extra.length === 0) return assessment;
  const signals = [...assessment.signals, ...extra].sort((a, b) => b.weight - a.weight);
  const score = Math.round(Math.min(100, Math.max(0, signals.reduce((sum, signal) => sum + signal.weight, 0))));
  const level = levelFor(score);
  const risks = signals.filter((signal) => signal.severity !== 'good').length;
  return { ...assessment, score, level, verdict: verdictFor(level, risks), signals, advice: adviceFor(signals) };
}

// A verified code proves the offer record exists, not that this message is safe. When the message still makes
// high-risk requests (fees, ID details), the code earns only a small reduction.
function weighVerification(signals) {
  if (!signals.some((signal) => signal.severity === 'high')) return signals;
  return signals.map((signal) => (signal.id === 'verified'
    ? { ...signal, weight: -10, evidence: 'Verified code, but high-risk requests remain' }
    : signal));
}

export function assessOffer(input) {
  const ctx = buildContext(validate(input));
  const signals = weighVerification(RULES.flatMap((rule) => {
    const evidence = rule.test(ctx);
    return evidence ? [{ id: rule.id, label: rule.label, severity: rule.severity, weight: rule.weight, evidence: String(evidence).slice(0, 80) }] : [];
  })).sort((a, b) => b.weight - a.weight);
  const raw = signals.reduce((sum, signal) => sum + signal.weight, 0);
  const score = Math.round(Math.min(100, Math.max(0, raw)));
  const level = levelFor(score);
  const risks = signals.filter((signal) => signal.severity !== 'good').length;
  return { score, level, verdict: verdictFor(level, risks), signals, advice: adviceFor(signals), checkedAt: new Date().toISOString() };
}
