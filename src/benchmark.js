// Illustrative reference ranges. They give candidates a rough sense of scale; they are not live market data.

function fail(message) {
  return Object.assign(new Error(message), { status: 422 });
}

const LAKH = 100_000;

// Annual pay in INR for a candidate with 3 years of experience outside the major Indian metros.
export const ROLE_FAMILIES = [
  { id: 'admin', label: 'Data entry or administration', keywords: ['data entry', 'typist', 'back office', 'clerk', 'office assistant', 'administrative', 'admin assistant', 'receptionist'], base: [2 * LAKH, 2.8 * LAKH, 3.8 * LAKH] },
  { id: 'frontend', label: 'Frontend engineering', keywords: ['frontend', 'front-end', 'front end', 'react', 'angular', 'ui engineer', 'web developer'], base: [5.5 * LAKH, 8.5 * LAKH, 13 * LAKH] },
  { id: 'backend', label: 'Backend and platform engineering', keywords: ['backend', 'back-end', 'back end', 'platform engineer', 'devops', 'site reliability', 'sre', 'cloud engineer', 'api engineer'], base: [6.5 * LAKH, 10 * LAKH, 15 * LAKH] },
  { id: 'data', label: 'Data and machine learning', keywords: ['data scientist', 'data analyst', 'data engineer', 'analytics', 'machine learning', 'ml engineer', 'business intelligence'], base: [6 * LAKH, 9.5 * LAKH, 15 * LAKH] },
  { id: 'software', label: 'Software engineering', keywords: ['software', 'developer', 'sde', 'programmer', 'full stack', 'fullstack', 'engineer', 'mobile', 'android', 'ios'], base: [6 * LAKH, 9 * LAKH, 14 * LAKH] },
  { id: 'product', label: 'Product management', keywords: ['product manager', 'product owner', 'program manager', 'project manager'], base: [10 * LAKH, 16 * LAKH, 24 * LAKH] },
  { id: 'design', label: 'Design', keywords: ['designer', 'ux', 'ui/ux', 'user experience', 'visual design', 'graphic'], base: [5 * LAKH, 8 * LAKH, 13 * LAKH] },
  { id: 'marketing', label: 'Marketing', keywords: ['marketing', 'seo', 'content', 'growth', 'brand', 'social media', 'copywriter'], base: [4 * LAKH, 6.5 * LAKH, 10 * LAKH] },
  { id: 'sales', label: 'Sales and business development', keywords: ['sales', 'business development', 'account executive', 'account manager', 'bde', 'inside sales'], base: [4 * LAKH, 6 * LAKH, 10 * LAKH] },
  { id: 'hr', label: 'HR and recruiting', keywords: ['recruiter', 'talent', 'human resources', 'hr ', 'hr executive', 'people partner', 'people operations'], base: [3.5 * LAKH, 5.5 * LAKH, 9 * LAKH] },
  { id: 'finance', label: 'Finance and accounting', keywords: ['finance', 'accountant', 'accounting', 'chartered accountant', 'auditor', 'financial analyst'], base: [4.5 * LAKH, 7 * LAKH, 11 * LAKH] },
  { id: 'operations', label: 'Operations', keywords: ['operations', 'supply chain', 'logistics', 'procurement', 'ops'], base: [4 * LAKH, 6 * LAKH, 9 * LAKH] },
  { id: 'support', label: 'Customer support and success', keywords: ['customer support', 'customer success', 'customer service', 'support', 'help desk', 'service desk', 'call centre', 'call center'], base: [3 * LAKH, 4.2 * LAKH, 6 * LAKH] },
];

const GENERAL = { id: 'general', label: 'General role', base: [3.5 * LAKH, 6 * LAKH, 10 * LAKH] };

// factor converts the INR baseline into the local market in the local currency.
export const LOCATIONS = [
  { id: 'bengaluru', label: 'Bengaluru', currency: 'INR', factor: 1.25, keywords: ['bengaluru', 'bangalore', 'blr'] },
  { id: 'mumbai', label: 'Mumbai', currency: 'INR', factor: 1.2, keywords: ['mumbai', 'bombay', 'navi mumbai', 'thane'] },
  { id: 'delhi-ncr', label: 'Delhi NCR', currency: 'INR', factor: 1.15, keywords: ['delhi', 'new delhi', 'gurgaon', 'gurugram', 'noida', 'ncr'] },
  { id: 'hyderabad', label: 'Hyderabad', currency: 'INR', factor: 1.15, keywords: ['hyderabad', 'secunderabad'] },
  { id: 'pune', label: 'Pune', currency: 'INR', factor: 1.1, keywords: ['pune'] },
  { id: 'chennai', label: 'Chennai', currency: 'INR', factor: 1.05, keywords: ['chennai', 'madras'] },
  { id: 'san-francisco', label: 'San Francisco Bay Area', currency: 'USD', factor: 0.175, keywords: ['san francisco', 'bay area', 'silicon valley', 'palo alto', 'mountain view', 'san jose'] },
  { id: 'new-york', label: 'New York', currency: 'USD', factor: 0.16, keywords: ['new york', 'nyc', 'manhattan', 'brooklyn'] },
  { id: 'us-other', label: 'United States (other)', currency: 'USD', factor: 0.12, keywords: ['united states', 'usa', 'us', 'seattle', 'austin', 'boston', 'chicago', 'los angeles'] },
  { id: 'london', label: 'London', currency: 'GBP', factor: 0.075, keywords: ['london', 'united kingdom', 'uk'] },
  { id: 'berlin', label: 'Berlin', currency: 'EUR', factor: 0.075, keywords: ['berlin', 'germany', 'munich'] },
  { id: 'singapore', label: 'Singapore', currency: 'SGD', factor: 0.12, keywords: ['singapore'] },
  { id: 'dubai', label: 'Dubai', currency: 'AED', factor: 0.3, keywords: ['dubai', 'abu dhabi', 'uae'] },
  { id: 'remote-india', label: 'Remote (India)', currency: 'INR', factor: 1.05, keywords: ['remote', 'work from home', 'wfh'] },
  { id: 'india-other', label: 'India (other cities)', currency: 'INR', factor: 1, keywords: ['india'] },
];

const DEFAULT_LOCATION = LOCATIONS.find((location) => location.id === 'india-other');
const DISCLAIMER = 'Illustrative reference ranges for comparison only, not live market data.';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mentions(text, keyword) {
  return new RegExp('(^|[^a-z])' + escapeRegExp(keyword.trim()) + '([^a-z]|$)').test(text);
}

export function matchRole(title) {
  const text = ' ' + title.toLowerCase() + ' ';
  return ROLE_FAMILIES.find((family) => family.keywords.some((keyword) => mentions(text, keyword))) ?? null;
}

export function matchLocation(value) {
  if (!value) return DEFAULT_LOCATION;
  const text = value.toLowerCase().trim();
  const byId = LOCATIONS.find((location) => location.id === text);
  if (byId) return byId;
  return LOCATIONS.find((location) => location.keywords.some((keyword) => mentions(text, keyword))) ?? DEFAULT_LOCATION;
}

function roundPay(value, currency) {
  const step = currency === 'INR' ? 10_000 : 1_000;
  return Math.max(step, Math.round(value / step) * step);
}

function experienceFactor(years) {
  return Math.max(0.75, 1 + 0.08 * (Math.min(years, 15) - 3));
}

function interpolate(points, value) {
  if (value <= points[0][0]) return Math.max(1, Math.round((value / points[0][0]) * points[0][1]));
  for (let index = 1; index < points.length; index += 1) {
    const [x1, y1] = points[index];
    const [x0, y0] = points[index - 1];
    if (value <= x1) return Math.round(y0 + ((value - x0) / (x1 - x0)) * (y1 - y0));
  }
  return 99;
}

function positionFor(pay, [p25, , p75]) {
  if (pay < 0.7 * p25) return 'well-below';
  if (pay < p25) return 'below';
  if (pay <= p75) return 'within';
  if (pay <= 1.6 * p75) return 'above';
  return 'well-above';
}

const POSITION_TEXT = {
  'well-below': 'well below the typical range',
  below: 'below the typical range',
  within: 'within the typical range',
  above: 'above the typical range',
  'well-above': 'far above the typical range',
};

function format(amount, currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

function tipsFor(position, family, band, years) {
  const tips = [];
  if (position === 'well-below' || position === 'below') {
    tips.push(`Ask for at least the typical midpoint of ${format(band.p50, band.currency)} and explain the value you bring.`);
    tips.push('Ask whether the base pay can move, or whether a joining bonus, earlier review, or extra leave can close the gap.');
    tips.push('Get any revised terms in a new signed offer, not only in chat or email.');
  } else if (position === 'within') {
    tips.push('The base pay looks reasonable, so compare benefits, notice period, and growth before you decide.');
    tips.push('If you have competing offers, you can still ask for a little more with evidence.');
  } else {
    tips.push('Higher pay is good news when the employer is real. Verify the offer code on OfferTrust before you share documents.');
    tips.push('Make sure the same figure appears in the signed offer, not only in messages or calls.');
    if (position === 'well-above' && (family?.id === 'admin' || family?.id === 'support' || years <= 1)) {
      tips.unshift('Unusually high pay for entry-level or simple work is a common recruitment scam pattern. Run the scam check on the message you received.');
    }
  }
  return tips.slice(0, 4);
}

function validate(input) {
  if (!input || typeof input !== 'object') throw fail('Send the job title and annual pay.');
  const { title, location, annualPay, currency, experienceYears } = input;
  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) throw fail('Enter a job title between 2 and 120 characters.');
  if (location !== undefined && location !== null && (typeof location !== 'string' || location.length > 120)) throw fail('Enter a location under 120 characters.');
  if (typeof annualPay !== 'number' || !Number.isFinite(annualPay) || annualPay < 0 || annualPay > 1e10) throw fail('Enter the annual pay as a positive number.');
  if (currency !== undefined && currency !== null && currency !== '' && (typeof currency !== 'string' || !/^[A-Za-z]{3}$/.test(currency))) throw fail('Use a three-letter currency code such as INR or USD.');
  if (experienceYears !== undefined && experienceYears !== null && (typeof experienceYears !== 'number' || !Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 40)) {
    throw fail('Enter years of experience between 0 and 40.');
  }
  return {
    title: title.trim(),
    location: typeof location === 'string' ? location.trim() : '',
    annualPay,
    currency: currency ? currency.toUpperCase() : null,
    experienceYears: experienceYears ?? 3,
  };
}

export function benchmarkOffer(input) {
  const { title, location: locationText, annualPay, currency: given, experienceYears } = validate(input);
  const family = matchRole(title);
  const location = matchLocation(locationText);
  const currency = given ?? location.currency;
  const multiplier = location.factor * experienceFactor(experienceYears);
  const [p25, p50, p75] = (family ?? GENERAL).base.map((value) => roundPay(value * multiplier, location.currency));
  const band = { p25, p50, p75, currency: location.currency, period: 'year' };
  const roleLabel = family?.label ?? 'this kind of role';
  const where = `${location.label} with ${experienceYears} ${experienceYears === 1 ? 'year' : 'years'} of experience`;
  const base = {
    roleFamily: family ? { id: family.id, label: family.label } : null,
    location: { id: location.id, label: location.label, currency: location.currency },
    band,
    disclaimer: DISCLAIMER,
  };
  if (currency !== location.currency) {
    return {
      ...base,
      position: 'unknown',
      percentile: null,
      currencyMismatch: true,
      verdict: `The pay is in ${currency} but ${location.label} ranges are in ${location.currency}, and no currency conversion is done, so it cannot be placed in the range.`,
      tips: ['Enter the pay in the local currency, or pick the location that matches the currency.'],
    };
  }
  const position = positionFor(annualPay, [p25, p50, p75]);
  const percentile = Math.min(99, Math.max(1, interpolate([[0.5 * p25, 5], [p25, 25], [p50, 50], [p75, 75], [1.6 * p75, 95]], annualPay)));
  return {
    ...base,
    position,
    percentile,
    currencyMismatch: false,
    verdict: `This pay sits ${POSITION_TEXT[position]} for ${roleLabel} in ${where}.`,
    tips: tipsFor(position, family, band, experienceYears),
  };
}
