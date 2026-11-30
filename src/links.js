// Link inspection: finds web addresses in a recruiter message and flags the tricks scam links rely on,
// such as lookalike employer domains, raw IP hosts, hidden destinations and app downloads.
// Nothing is fetched: every check works on the address text alone.

const MAX_LINKS = 12;

// Official domains for employers and job sites that scammers often imitate in India and abroad.
export const BRANDS = {
  tcs: ['tcs.com'],
  infosys: ['infosys.com'],
  wipro: ['wipro.com'],
  hcltech: ['hcltech.com', 'hcl.com'],
  accenture: ['accenture.com'],
  cognizant: ['cognizant.com'],
  techmahindra: ['techmahindra.com'],
  capgemini: ['capgemini.com'],
  deloitte: ['deloitte.com'],
  ibm: ['ibm.com'],
  amazon: ['amazon.com', 'amazon.in', 'amazon.jobs'],
  google: ['google.com', 'careers.google.com'],
  microsoft: ['microsoft.com'],
  flipkart: ['flipkart.com', 'flipkartcareers.com'],
  meta: ['meta.com', 'metacareers.com'],
  apple: ['apple.com'],
  zomato: ['zomato.com'],
  swiggy: ['swiggy.com', 'careers.swiggy.com'],
  paytm: ['paytm.com'],
  hdfcbank: ['hdfcbank.com'],
  icicibank: ['icicibank.com'],
  linkedin: ['linkedin.com', 'lnkd.in'],
  naukri: ['naukri.com'],
  indeed: ['indeed.com', 'indeed.co.in'],
  foundit: ['foundit.in'],
  internshala: ['internshala.com'],
  glassdoor: ['glassdoor.com', 'glassdoor.co.in'],
  offertrust: ['offertrust.pallabdas.me'],
};
const JOB_SITES = new Set(['linkedin', 'naukri', 'indeed', 'foundit', 'internshala', 'glassdoor']);
// Global brands that run country sites such as google.co.in or amazon.de.
const COUNTRY_SITES = new Set(['amazon', 'google', 'microsoft', 'apple', 'ibm', 'accenture', 'deloitte', 'capgemini', 'indeed', 'linkedin']);
const COUNTRIES = new Set(['in', 'uk', 'de', 'fr', 'jp', 'ca', 'au', 'sg', 'ae', 'nl', 'es', 'it', 'br', 'mx', 'ie', 'se', 'ch']);

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 'goo.gl', 'cutt.ly', 'rb.gy', 'is.gd', 't.ly', 'shorturl.at', 'tiny.cc', 'ow.ly',
  'buff.ly', 'rebrand.ly', 'shorte.st', 'v.gd', 'bitly.com', 's.id', 'wa.link', 'surl.li',
]);
const FREE_HOSTS = [
  'sites.google.com', 'forms.gle', 'docs.google.com', 'wixsite.com', 'weebly.com', 'blogspot.com', '000webhostapp.com',
  'netlify.app', 'vercel.app', 'github.io', 'firebaseapp.com', 'web.app', 'ngrok.io', 'ngrok-free.app', 'glitch.me',
  'carrd.co', 'jimdosite.com', 'webflow.io', 'typeform.com', 'jotform.com', 'amazonaws.com', 'azurewebsites.net',
  'herokuapp.com', 'onrender.com', 'pages.dev', 'workers.dev', 'replit.app',
];
const RISKY_TLDS = new Set([
  'zip', 'mov', 'xyz', 'top', 'click', 'work', 'rest', 'cam', 'icu', 'buzz', 'gq', 'tk', 'ml', 'cf', 'ga', 'loan',
  'country', 'stream', 'download', 'review', 'party', 'cfd', 'sbs', 'quest', 'monster', 'bond',
]);
const SECOND_LEVEL = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'nic', 'firm', 'gen', 'ind', 'res']);
const DOWNLOAD = /\.(?:apk|exe|msi|scr|bat|cmd|jar|vbs|ps1|dmg|zip|rar|7z)$/i;
const HOMOGLYPHS = [[/rn/g, 'm'], [/vv/g, 'w'], [/0/g, 'o'], [/1/g, 'l'], [/3/g, 'e'], [/5/g, 's'], [/7/g, 't'], [/4/g, 'a'], [/@/g, 'a']];
const URL_PATTERN = /\b(?:https?:\/\/[^\s<>"'()]+|www\.[^\s<>"'()]+|(?:[a-z0-9-]+\.)+(?:com|in|net|org|co|io|me|app|xyz|top|click|work|info|biz|site|online|live|jobs|careers|link|ly|gl|gd|at|cc|li|id)(?![a-z0-9-])(?:\/[^\s<>"'()]*)?)/gi;

function fail(message) {
  return Object.assign(new Error(message), { status: 422 });
}

export function editDistance(left, right) {
  if (left === right) return 0;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[right.length];
}

export function registrableDomain(host) {
  const labels = host.split('.').filter(Boolean);
  if (labels.length <= 2) return labels.join('.');
  const take = SECOND_LEVEL.has(labels.at(-2)) && labels.at(-1).length === 2 ? 3 : 2;
  return labels.slice(-take).join('.');
}

function onDomain(host, domain) {
  return host === domain || host.endsWith('.' + domain);
}

export function officialBrand(host) {
  for (const [brand, domains] of Object.entries(BRANDS)) {
    if (domains.some((domain) => onDomain(host, domain))) return brand;
  }
  const [label, ...suffix] = registrableDomain(host).split('.');
  if (COUNTRY_SITES.has(label) && COUNTRIES.has(suffix.at(-1)) && (suffix.length === 1 || ['co', 'com'].includes(suffix[0]))) return label;
  return null;
}

// Maps characters that look alike to one form, so "rnicrosoft" and "lnfosys" read as the brands they imitate.
function unglyph(value) {
  return HOMOGLYPHS.reduce((text, [pattern, letter]) => text.replace(pattern, letter), value).replace(/[il|]/g, 'i');
}

function isFreeHost(host) {
  return FREE_HOSTS.some((domain) => onDomain(host, domain));
}

// Returns the brand a host imitates, or null. Official hosts never count as lookalikes.
export function lookalikeBrand(host) {
  if (officialBrand(host)) return null;
  const registrable = registrableDomain(host);
  const label = registrable.split('.')[0];
  const words = label.split('-').filter(Boolean);
  const subdomains = host.slice(0, -registrable.length).split(/[.-]/).filter(Boolean);
  const hosted = isFreeHost(host);
  for (const brand of Object.keys(BRANDS)) {
    if (subdomains.includes(brand)) return brand;
    if (hosted) continue;
    if (label === brand) return brand;
    if (brand.length >= 5 && unglyph(label) === unglyph(brand)) return brand;
    const close = label[0] === brand[0] ? editDistance(label, brand) : Infinity;
    if ((brand.length >= 7 && close <= 2) || (brand.length >= 5 && close === 1)) return brand;
    if (words.length > 1 && words.includes(brand)) return brand;
    if (brand.length >= 5 && label.length > brand.length && label.includes(brand)) return brand;
  }
  return null;
}

function parse(raw) {
  const trimmed = raw.replace(/[.,;:!?)\]]+$/, '');
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : 'http://' + trimmed;
  let url;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  const authority = candidate.replace(/^https?:\/\//i, '').split(/[/?#]/)[0];
  return { text: trimmed, url, explicitScheme: /^https?:\/\//i.test(trimmed), userinfo: authority.includes('@') };
}

export function extractLinks(text) {
  const found = [];
  for (const match of String(text).matchAll(URL_PATTERN)) {
    if (/@/.test(text.slice(Math.max(0, match.index - 1), match.index))) continue;
    const parsed = parse(match[0]);
    if (parsed && !found.some((item) => item.text === parsed.text)) found.push(parsed);
    if (found.length >= MAX_LINKS) break;
  }
  return found;
}

function employerTokens(employer) {
  return String(employer ?? '').toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 3
    && !['pvt', 'ltd', 'limited', 'private', 'inc', 'llc', 'technologies', 'solutions', 'services', 'india', 'group', 'the'].includes(token));
}

export function inspectLink(parsed, { employer } = {}) {
  const { url } = parsed;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const registrable = registrableDomain(host);
  const tld = host.split('.').at(-1);
  const findings = [];
  const add = (id, label, severity, detail) => findings.push({ id, label, severity, detail });
  const brand = officialBrand(host);
  const imitated = lookalikeBrand(host);

  if (parsed.userinfo) add('userinfo', 'Hides the real site after an @ sign', 'high', `The browser opens ${host}, not the text before the @.`);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) add('ip_host', 'Uses a raw IP address instead of a name', 'high', 'Real employers link to a named website.');
  if (host.split('.').some((label) => label.startsWith('xn--'))) add('punycode', 'Uses look-alike international characters', 'high', 'The address can imitate another site letter for letter.');
  if (imitated) {
    const official = BRANDS[imitated].join(' or ');
    add('lookalike', `Imitates ${imitated}`, 'high', `The official site is ${official}, not ${registrable}.`);
  }
  if (DOWNLOAD.test(url.pathname)) add('download', 'Downloads an app or file', 'high', 'Do not install apps or files sent by recruiters; they can read your messages and OTPs.');
  if (SHORTENERS.has(host)) add('shortener', 'Short link hides the destination', 'medium', 'You cannot see where it leads until you open it.');
  if (isFreeHost(host)) add('free_host', 'Hosted on a free website or form builder', 'medium', 'Large employers host job pages on their own domain.');
  if (RISKY_TLDS.has(tld)) add('risky_tld', `Ends in .${tld}, common in scam campaigns`, 'medium', 'Cheap domain endings are favoured by short-lived scam sites.');
  if (parsed.explicitScheme && url.protocol === 'http:' && !imitated) add('not_https', 'Not encrypted (http)', 'low', 'Anything you type on this page can be read in transit.');
  if (host.split('.').length >= 5) add('deep_subdomain', 'Unusually long chain of subdomains', 'low', 'Long chains are used to push the real domain out of view.');
  const tokens = employerTokens(employer);
  if (tokens.length > 0 && !brand && !findings.some((item) => item.severity === 'high' || item.id === 'shortener')
      && !tokens.some((token) => registrable.replace(/[^a-z0-9]/g, '').includes(token))) {
    add('employer_mismatch', `Not on ${employer}'s own domain`, 'low', `${registrable} does not contain the employer name.`);
  }
  if (brand && !imitated) add('official', JOB_SITES.has(brand) ? `Official ${brand} job site` : `Official ${brand} domain`, 'good', `${registrable} belongs to ${brand}.`);

  const verdict = findings.some((item) => item.severity === 'high') ? 'danger'
    : findings.some((item) => item.severity === 'medium') ? 'caution'
      : 'ok';
  return { link: parsed.text.slice(0, 200), host, domain: registrable, verdict, findings };
}

export function inspectLinks(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw fail('Send the links as an object.');
  if (typeof input.text !== 'string' || !input.text.trim()) throw fail('Paste a message or at least one link to check.');
  if (input.text.length > 6000) throw fail('Paste 6000 characters or fewer.');
  if (input.employer !== undefined && (typeof input.employer !== 'string' || input.employer.length > 200)) throw fail('The employer field must be text of 200 characters or fewer.');
  const links = extractLinks(input.text).map((parsed) => inspectLink(parsed, { employer: input.employer?.trim() }));
  const summary = { danger: 0, caution: 0, ok: 0 };
  for (const link of links) summary[link.verdict] += 1;
  const verdict = links.length === 0 ? 'No web addresses were found in the text.'
    : summary.danger > 0 ? `${summary.danger} of ${links.length} ${links.length === 1 ? 'link shows' : 'links show'} strong signs of a scam. Do not open ${summary.danger === 1 ? 'it' : 'them'}.`
      : summary.caution > 0 ? `${summary.caution} of ${links.length} ${links.length === 1 ? 'link needs' : 'links need'} caution. Type the employer's address yourself instead.`
        : `No common link tricks found in ${links.length === 1 ? 'this link' : `these ${links.length} links`}. Still check the domain belongs to the employer.`;
  return { links, summary, verdict };
}
