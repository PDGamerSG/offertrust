const DAY = 86_400_000;
const HOUR = 3_600_000;
const STATUSES = ['draft', 'issued', 'accepted', 'declined', 'expired', 'revoked'];

function time(value) {
  if (typeof value !== 'string' || !value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function dayStart(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return time(value + 'T00:00:00.000Z');
}

function nameOf(offer) {
  return typeof offer.candidateName === 'string' && offer.candidateName.trim() ? offer.candidateName.trim() : 'A candidate';
}

function decisionTime(offer) {
  const events = Array.isArray(offer.events) ? offer.events : [];
  const match = events.find((event) => event && event.type === offer.status);
  return time(match?.at);
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function round(value, places) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

function whenText(daysLeft) {
  if (daysLeft <= 0) return 'today';
  if (daysLeft === 1) return 'tomorrow';
  return 'in ' + daysLeft + ' days';
}

export function offerInsights(offers, now = new Date()) {
  const list = Array.isArray(offers) ? offers.filter((offer) => offer && typeof offer === 'object') : [];
  const nowMs = +now;
  const today = dayStart(now.toISOString().slice(0, 10));

  const totals = { all: list.length };
  for (const status of STATUSES) totals[status] = 0;
  for (const offer of list) if (Object.hasOwn(totals, offer.status) && offer.status !== 'all') totals[offer.status] += 1;

  const decisions = totals.accepted + totals.declined;
  const acceptanceRate = decisions ? round(totals.accepted / decisions, 2) : null;

  const responseHours = [];
  for (const offer of list) {
    if (offer.status !== 'accepted' && offer.status !== 'declined') continue;
    const issued = time(offer.issuedAt);
    const decided = decisionTime(offer);
    if (issued !== null && decided !== null && decided >= issued) responseHours.push((decided - issued) / HOUR);
  }
  const middle = median(responseHours);
  const medianResponseHours = middle === null ? null : round(middle, 1);

  const expiringSoon = list
    .filter((offer) => offer.status === 'issued')
    .map((offer) => {
      const deadline = dayStart(offer.expiresOn);
      if (deadline === null) return null;
      const daysLeft = Math.round((deadline - today) / DAY);
      if (daysLeft < 0 || daysLeft > 7) return null;
      return {
        code: offer.code ?? null,
        candidateName: nameOf(offer),
        position: typeof offer.title === 'string' ? offer.title : '',
        deadline: offer.expiresOn,
        daysLeft,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.daysLeft - b.daysLeft || String(a.code).localeCompare(String(b.code)));

  const nudges = [];
  const nudged = new Set();
  for (const item of expiringSoon) {
    nudged.add(item.code);
    nudges.push({
      kind: 'expiring', tone: 'warning', code: item.code,
      message: item.candidateName + "'s offer expires " + whenText(item.daysLeft) + '. Send a reminder.',
    });
  }

  if (totals.declined >= 2) {
    nudges.push({
      kind: 'declined-pattern', tone: 'warning',
      message: plural(totals.declined, 'offer') + ' declined so far. Review compensation against the market.',
    });
  }

  const awaiting = list
    .filter((offer) => offer.status === 'issued' && !nudged.has(offer.code))
    .map((offer) => ({ offer, issued: time(offer.issuedAt) }))
    .filter(({ issued }) => issued !== null && nowMs - issued > 5 * DAY)
    .sort((a, b) => a.issued - b.issued);
  for (const { offer, issued } of awaiting) {
    nudges.push({
      kind: 'awaiting', tone: 'info', code: offer.code,
      message: nameOf(offer) + ' has not replied in ' + plural(Math.floor((nowMs - issued) / DAY), 'day') + '. Follow up.',
    });
  }

  const staleDrafts = list
    .filter((offer) => offer.status === 'draft')
    .map((offer) => ({ offer, created: time(offer.createdAt) }))
    .filter(({ created }) => created !== null && nowMs - created > 3 * DAY)
    .sort((a, b) => a.created - b.created);
  for (const { offer, created } of staleDrafts) {
    nudges.push({
      kind: 'stale-draft', tone: 'info', code: offer.code,
      message: 'The draft for ' + nameOf(offer) + ' has waited ' + plural(Math.floor((nowMs - created) / DAY), 'day') + '. Issue it or remove it.',
    });
  }

  if (!nudges.length) {
    nudges.push({ kind: 'all-clear', tone: 'success', message: 'All clear. No offers need attention right now.' });
  }

  return {
    totals,
    acceptanceRate,
    medianResponseHours,
    expiringSoon,
    nudges: nudges.slice(0, 5),
    generatedAt: now.toISOString(),
  };
}
