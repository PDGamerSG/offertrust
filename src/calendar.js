const CRLF = '\r\n';
const MAX_OCTETS = 75;

export function escapeText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

export function fold(line) {
  const parts = [];
  let current = '';
  let size = 0;
  let limit = MAX_OCTETS;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
      limit = MAX_OCTETS - 1;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

function parseDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof value === 'string' ? value : '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function dateValue(date) {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

function stampValue(date) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
}

export function deadlineEvent(offer, { now = new Date(), origin = 'https://offertrust.example' } = {}) {
  const start = parseDay(offer?.expiresOn);
  if (!start) {
    const error = new Error('The offer needs a valid reply deadline.');
    error.status = 422;
    throw error;
  }
  const end = new Date(start.getTime() + 86_400_000);
  const link = `${String(origin).replace(/\/+$/, '')}/verify?code=${encodeURIComponent(offer.code)}`;
  const description = [
    `Offer code: ${offer.code}`,
    `Status: ${offer.status}`,
    `Verify this offer: ${link}`,
  ].join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OfferTrust//Offer deadlines//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${offer.code}-deadline@offertrust`,
    `DTSTAMP:${stampValue(now)}`,
    `DTSTART;VALUE=DATE:${dateValue(start)}`,
    `DTEND;VALUE=DATE:${dateValue(end)}`,
    `SUMMARY:${escapeText(`Reply due: ${offer.title} at ${offer.company}`)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${link}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    'DESCRIPTION:Offer reply due tomorrow',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT2H',
    `DESCRIPTION:${escapeText('Offer reply due in 2 hours')}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join(CRLF) + CRLF;
}
