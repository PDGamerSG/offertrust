import { createHash } from 'node:crypto';

const GENESIS = 'offertrust-audit-v1';

function digest(previous, event) {
  const fields = [event.type, event.by, event.at];
  if (event.reason !== undefined) fields.push(event.reason);
  return createHash('sha256')
    .update(previous)
    .update('\n')
    .update(JSON.stringify(fields))
    .digest('hex');
}

export function seedHash(code) {
  return createHash('sha256').update(GENESIS).update('\n').update(String(code)).digest('hex');
}

export function chainHead(code, events = []) {
  return events.reduce((previous, event) => digest(previous, event), seedHash(code));
}

export function extendChain(offer, event) {
  const previous = offer.auditHead ?? chainHead(offer.code, offer.events.slice(0, -1));
  offer.auditHead = digest(previous, event);
  return offer.auditHead;
}

export function auditReport(offer) {
  let previous = seedHash(offer.code);
  const entries = (offer.events ?? []).map((event, index) => {
    previous = digest(previous, event);
    return {
      index, type: event.type, by: event.by, at: event.at,
      ...(event.reason !== undefined && { reason: event.reason }), hash: previous,
    };
  });
  const recorded = typeof offer.auditHead === 'string';
  return {
    code: offer.code,
    entries,
    head: previous,
    recorded,
    intact: recorded ? offer.auditHead === previous : null,
  };
}
