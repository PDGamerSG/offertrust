const DIMENSIONS = ['pay', 'flexibility', 'growth', 'trust', 'commute'];
const DIMENSION_NAMES = {
  pay: 'pay', flexibility: 'work flexibility', growth: 'career growth', trust: 'trust', commute: 'commute',
};
const WORK_MODES = { remote: 100, hybrid: 65, onsite: 30 };
const RISK_CAP_THRESHOLD = 60;
const RISK_CAP_SCORE = 35;

function fail(message) {
  const error = new Error(message);
  error.status = 422;
  return error;
}

function isMissing(value) {
  return value === undefined || value === null;
}

function clamp(value) {
  return Math.min(100, Math.max(0, value));
}

function numberInRange(value, name, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw fail(`${name} must be a number from ${min} to ${max}.`);
  }
  return value;
}

function integerInRange(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw fail(`${name} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

function validateLabel(value, position) {
  if (typeof value !== 'string' || !value.trim()) throw fail(`Offer ${position} needs a label.`);
  const label = value.trim();
  if (label.length > 80) throw fail(`Offer ${position} label must be 80 characters or fewer.`);
  return label;
}

function validateOffer(offer, index) {
  const position = index + 1;
  if (!offer || typeof offer !== 'object' || Array.isArray(offer)) throw fail(`Offer ${position} must be an object.`);
  const label = validateLabel(offer.label, position);
  const { annualPay } = offer;
  if (typeof annualPay !== 'number' || !Number.isFinite(annualPay) || annualPay < 0) {
    throw fail(`${label} annual pay must be a number of 0 or more.`);
  }
  let currency = 'INR';
  if (!isMissing(offer.currency)) {
    if (typeof offer.currency !== 'string' || !/^[A-Z]{3}$/.test(offer.currency.trim().toUpperCase())) {
      throw fail(`${label} currency must be a 3-letter code such as INR or USD.`);
    }
    currency = offer.currency.trim().toUpperCase();
  }
  const workMode = isMissing(offer.workMode) ? 'onsite' : offer.workMode;
  if (!Object.hasOwn(WORK_MODES, workMode)) throw fail(`${label} work mode must be remote, hybrid or onsite.`);
  const growth = isMissing(offer.growth) ? 3 : integerInRange(offer.growth, `${label} growth rating`, 1, 5);
  const commuteMinutes = isMissing(offer.commuteMinutes)
    ? 0 : numberInRange(offer.commuteMinutes, `${label} commute minutes`, 0, 300);
  if (!isMissing(offer.verified) && typeof offer.verified !== 'boolean') {
    throw fail(`${label} verified field must be true or false.`);
  }
  const riskScore = isMissing(offer.riskScore) ? null : numberInRange(offer.riskScore, `${label} risk score`, 0, 100);
  return { label, annualPay, currency, workMode, growth, commuteMinutes, verified: offer.verified === true, riskScore };
}

function validatePriorities(input) {
  if (isMissing(input)) return Object.fromEntries(DIMENSIONS.map((key) => [key, 3]));
  if (typeof input !== 'object' || Array.isArray(input)) throw fail('Priorities must be an object.');
  const priorities = Object.fromEntries(DIMENSIONS.map((key) => [
    key, isMissing(input[key]) ? 3 : integerInRange(input[key], `The ${key} priority`, 0, 5),
  ]));
  if (DIMENSIONS.every((key) => priorities[key] === 0)) DIMENSIONS.forEach((key) => { priorities[key] = 3; });
  return priorities;
}

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw fail('Send the offers to compare as an object.');
  if (!Array.isArray(input.offers)) throw fail('Add a list of offers to compare.');
  if (input.offers.length < 2 || input.offers.length > 4) throw fail('Compare between 2 and 4 offers at a time.');
  const offers = input.offers.map(validateOffer);
  const seen = new Set();
  for (const offer of offers) {
    const key = offer.label.toLowerCase();
    if (seen.has(key)) throw fail(`Each offer needs a different label. "${offer.label}" is used more than once.`);
    seen.add(key);
  }
  return { offers, priorities: validatePriorities(input.priorities) };
}

function topPayByCurrency(offers) {
  const top = new Map();
  for (const offer of offers) top.set(offer.currency, Math.max(top.get(offer.currency) ?? 0, offer.annualPay));
  return top;
}

function breakdownFor(offer, topPay) {
  const max = topPay.get(offer.currency);
  const remote = offer.workMode === 'remote';
  const trustBase = offer.verified ? 100 : 40;
  return {
    pay: Math.round(max > 0 ? (offer.annualPay / max) * 100 : 0),
    flexibility: WORK_MODES[offer.workMode],
    growth: Math.round(((offer.growth - 1) / 4) * 100),
    trust: Math.round(clamp(trustBase - (offer.riskScore ?? 0) * 0.6)),
    commute: Math.round(remote ? 100 : Math.max(0, 100 - offer.commuteMinutes * 0.8)),
  };
}

function weightedScore(breakdown, priorities) {
  const totalWeight = DIMENSIONS.reduce((sum, key) => sum + priorities[key], 0);
  const total = DIMENSIONS.reduce((sum, key) => sum + breakdown[key] * priorities[key], 0);
  return Math.round(clamp(total / totalWeight));
}

function isRisky(offer) {
  return offer.riskScore !== null && offer.riskScore >= RISK_CAP_THRESHOLD;
}

function strengthText(key, offer, breakdown) {
  if (key === 'pay') return breakdown.pay === 100 ? `Highest pay among ${offer.currency} offers` : 'Pay close to the best offer';
  if (key === 'flexibility') return 'Fully remote work';
  if (key === 'growth') return `Strong growth rating (${offer.growth}/5)`;
  if (key === 'trust') return 'Verified on OfferTrust';
  return offer.workMode === 'remote' ? 'No commute' : `Short commute (${offer.commuteMinutes} min)`;
}

function tradeoffText(key, offer) {
  if (key === 'pay') return `Pay is well below the best ${offer.currency} offer`;
  if (key === 'flexibility') return 'Onsite every working day';
  if (key === 'growth') return `Low growth rating (${offer.growth}/5)`;
  if (key === 'trust') return isRisky(offer) ? 'Shows scam warning signs' : 'Not verified on OfferTrust';
  return `Long commute (${offer.commuteMinutes} min)`;
}

function byPriority(priorities) {
  return [...DIMENSIONS].sort((a, b) => priorities[b] - priorities[a] || DIMENSIONS.indexOf(a) - DIMENSIONS.indexOf(b));
}

function notes(offer, breakdown, priorities) {
  const keys = byPriority(priorities).filter((key) => priorities[key] > 0);
  return {
    strengths: keys.filter((key) => breakdown[key] >= 70).slice(0, 3).map((key) => strengthText(key, offer, breakdown)),
    tradeoffs: keys.filter((key) => breakdown[key] < 50).slice(0, 3).map((key) => tradeoffText(key, offer)),
  };
}

function rankOffers(offers, priorities) {
  const topPay = topPayByCurrency(offers);
  const scored = offers.map((offer) => {
    const breakdown = breakdownFor(offer, topPay);
    const raw = weightedScore(breakdown, priorities);
    const score = isRisky(offer) ? Math.min(raw, RISK_CAP_SCORE) : raw;
    return { offer, entry: { label: offer.label, score, breakdown, ...notes(offer, breakdown, priorities) } };
  });
  scored.sort((a, b) => b.entry.score - a.entry.score
    || b.offer.annualPay - a.offer.annualPay
    || a.offer.label.localeCompare(b.offer.label));
  return scored.map(({ entry }, index) => ({ ...entry, rank: index + 1 }));
}

function recommend(ranking, priorities) {
  const [top] = ranking;
  const key = byPriority(priorities)[0];
  const name = DIMENSION_NAMES[key];
  const leader = ranking.reduce((best, item) => (item.breakdown[key] > best.breakdown[key] ? item : best), top);
  if (leader === top || leader.breakdown[key] === top.breakdown[key]) {
    return `${top.label} ranks first with ${top.score}/100 because it leads on ${name}, your highest priority.`;
  }
  return `${top.label} ranks first with ${top.score}/100 on balance, even though ${leader.label} scores higher on ${name}, your highest priority.`;
}

function buildWarnings(offers, ranking) {
  const warnings = [];
  const currencies = [...new Set(offers.map((offer) => offer.currency))].sort();
  if (currencies.length > 1) warnings.push(`Pay is compared without currency conversion: ${currencies.join(', ')}.`);
  for (const offer of offers) {
    if (!offer.verified) warnings.push(`${offer.label} offer is not verified on OfferTrust.`);
  }
  for (const offer of offers) {
    if (isRisky(offer)) warnings.push(`${offer.label} offer shows scam warning signs.`);
  }
  const [first, second] = ranking;
  if (first.score - second.score <= 5) {
    warnings.push(`${first.label} and ${second.label} are within 5 points of each other, so this is a close call.`);
  }
  return warnings;
}

export function compareOffers(input) {
  const { offers, priorities } = validate(input);
  const ranking = rankOffers(offers, priorities);
  return {
    ranking,
    recommendation: recommend(ranking, priorities),
    warnings: buildWarnings(offers, ranking),
    comparedAt: new Date().toISOString(),
  };
}
