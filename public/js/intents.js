// Command box routing. Pure functions with no DOM access, so they run in the browser and under node:test.
// A query is either a search for a page, or something the visitor pasted: an offer code, a link,
// raw email headers, or a recruiter message. Pasted text is routed to the check that fits it.

export const destinations = [
  { href: '/offers', label: 'Recruitment offers', icon: 'grid', words: 'dashboard offers recruiter issue register home', roles: ['recruiter'] },
  { href: '/offers/new', label: 'Create an offer', icon: 'plus', words: 'new offer draft issue', roles: ['recruiter'] },
  { href: '/candidate', label: 'Candidate inbox', icon: 'user', words: 'inbox invitation accept decline candidate' },
  { href: '/review', label: 'Issuer review', icon: 'building', words: 'admin approve reject employer reports queue', roles: ['admin'] },
  { href: '/verify', label: 'Verify an offer', icon: 'shield', words: 'receipt code check batch qr badge letter fingerprint' },
  { href: '/developers', label: 'Developer API', icon: 'code', words: 'openapi api endpoints integration' },
  { href: '/assistant', label: 'Ask OfferTrust', icon: 'spark', words: 'chat assistant question help' },
  { href: '/check', label: 'Scam check', icon: 'radar', words: 'fraud fake risk message whatsapp fee upi' },
  { href: '/inspect', label: 'Link and email check', icon: 'link', words: 'url domain lookalike headers spf dkim dmarc sender phishing' },
  { href: '/trends', label: 'Scam trends', icon: 'flag', words: 'reports statistics weekly community' },
  { href: '/compare', label: 'Compare offers', icon: 'scale', words: 'rank priorities choose' },
  { href: '/benchmark', label: 'Pay check', icon: 'coins', words: 'salary pay range lpa ctc benchmark fair' },
  { href: '/negotiate', label: 'Negotiation coach', icon: 'message', words: 'counter offer email negotiate raise' },
  { href: '/insights', label: 'Hiring insights', icon: 'chart', words: 'acceptance rate pipeline expiring metrics', roles: ['recruiter'] },
];

// Form limits mirror the maxlength of each target field.
const LIMITS = { assess: 6000, links: 6000, headers: 20000, assistant: 4000 };
const CODE = /^OT-[A-Z0-9]{2,}(?:-[A-Z0-9]{2,}){1,3}$/;
const HEADER_LINE = /^(?:received|authentication-results|received-spf|dkim-signature|from|reply-to|return-path|to|subject|date|message-id):/gim;
const LINK = /\bhttps?:\/\/\S+|\bwww\.\S+|\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/\S*)?/i;

function shorten(text, length) {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > length ? flat.slice(0, length - 1) + '…' : flat;
}

function fill(form, field, value) {
  return { form, field, value: value.slice(0, LIMITS[form]) };
}

export function visibleDestinations(actor) {
  return destinations.filter((item) => !item.roles || actor?.playground || (actor ? item.roles.includes(actor.role) : item.href !== '/review'));
}

export function pasteIntents(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return [];
  const items = [];
  const code = text.toUpperCase();
  if (code.length <= 48 && CODE.test(code)) {
    items.push({ kind: 'check', label: 'Verify offer code ' + code, hint: 'Opens the public receipt', icon: 'shield', href: '/verify?code=' + encodeURIComponent(code) });
  }
  const headers = (text.match(HEADER_LINE) ?? []).length >= 2 && /^from:/im.test(text);
  if (headers) {
    items.push({ kind: 'check', label: 'Check who really sent this email', hint: 'Reads SPF, DKIM, DMARC and reply addresses', icon: 'message', href: '/inspect', fill: fill('headers', 'headers', text) });
  }
  const link = !items.length && LINK.test(text);
  if (link) {
    const single = !/\s/.test(text);
    items.push({ kind: 'check', label: single ? 'Check this link' : 'Check the links in this text', hint: 'Looks for lookalike domains and hidden destinations', icon: 'link', href: '/inspect', fill: fill('links', 'text', text) });
  }
  if (!headers && text.length >= 20 && /\s/.test(text)) {
    // A whole message gets the scam check first; it also scores the links inside it.
    items.unshift({ kind: 'check', label: 'Scam-check this message', hint: 'Scores fees, pressure, sender and pay signals', icon: 'radar', href: '/check', fill: fill('assess', 'text', text) });
  }
  return items;
}

export function matchDestinations(query, actor) {
  const visible = visibleDestinations(actor);
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return visible.map((item) => ({ ...item, kind: 'page' }));
  return visible
    .map((item) => {
      const label = item.label.toLowerCase();
      const haystack = (label + ' ' + item.words).split(/\s+/);
      if (!words.every((word) => haystack.some((term) => term.startsWith(word)))) return null;
      const score = words.reduce((total, word) => total + (label.split(/\s+/).some((term) => term.startsWith(word)) ? 2 : 1), 0);
      return { ...item, kind: 'page', score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}

export function commandResults(query, actor) {
  const text = String(query ?? '').trim();
  const checks = pasteIntents(text);
  const pasted = text.length > 40 || /\n/.test(text) || checks.length > 0;
  const pages = pasted ? [] : matchDestinations(text, actor);
  const ask = text.length >= 3
    ? [{ kind: 'ask', label: 'Ask OfferTrust: "' + shorten(text, 60) + '"', hint: 'Runs the right checks for you', icon: 'spark', href: '/assistant', fill: fill('assistant', 'message', text) }]
    : [];
  return text ? [...checks, ...pages, ...ask].slice(0, 9) : pages;
}
