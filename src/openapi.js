const json = (schema, description = 'Success') => ({ description, content: { 'application/json': { schema } } });
const body = (schema) => ({ required: true, content: { 'application/json': { schema } } });
const errors = { '4XX': json({ $ref: '#/components/schemas/Error' }, 'Request rejected, with a plain-English message') };
const code = [{ name: 'code', in: 'path', required: true, schema: { type: 'string', pattern: '^OT-(PUBLIC|SAMPLE|[A-F0-9]{12})-[A-F0-9]{14}$' } }];
const id = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }];
const open = { type: 'object', additionalProperties: true };
const session = [{ session: [] }];

function operation(tag, summary, { auth = false, limit, params, request, response = open, produces } = {}) {
  return {
    tags: [tag],
    summary,
    ...(limit && { description: `Rate limited to ${limit}.` }),
    ...(auth && { security: session }),
    ...(params && { parameters: params }),
    ...(request && { requestBody: body(request) }),
    responses: {
      200: produces ? { description: 'Success', content: { [produces]: { schema: { type: 'string' } } } } : json(response),
      ...errors,
    },
  };
}

const Offer = {
  type: 'object',
  properties: {
    code: { type: 'string' }, status: { enum: ['draft', 'issued', 'accepted', 'declined', 'expired', 'revoked'] },
    title: { type: 'string' }, company: { type: 'string' }, candidateName: { type: 'string' }, candidateEmail: { type: 'string', format: 'email' },
    location: { type: 'string' }, workMode: { enum: ['On-site', 'Hybrid', 'Remote'] }, employmentType: { type: 'string' },
    amount: { type: 'integer' }, currency: { type: 'string' }, startDate: { type: 'string', format: 'date' }, expiresOn: { type: 'string', format: 'date' },
    events: { type: 'array', items: { type: 'object', properties: { type: { type: 'string' }, by: { type: 'string' }, at: { type: 'string', format: 'date-time' } } } },
  },
};

const Terms = {
  type: 'object',
  required: ['candidateName', 'candidateEmail', 'title', 'location', 'workMode', 'employmentType', 'amount', 'currency', 'startDate', 'expiresOn'],
  properties: {
    candidateName: { type: 'string' }, candidateEmail: { type: 'string', format: 'email' }, title: { type: 'string' }, location: { type: 'string' },
    workMode: { enum: ['On-site', 'Hybrid', 'Remote'] }, employmentType: { enum: ['Full-time', 'Part-time', 'Contract', 'Internship'] },
    amount: { type: 'integer', minimum: 1 }, currency: { enum: ['INR', 'USD', 'EUR', 'GBP', 'CAD'] },
    startDate: { type: 'string', format: 'date' }, expiresOn: { type: 'string', format: 'date' }, notes: { type: 'string', maxLength: 1000 },
    letterHash: { type: 'string', pattern: '^[a-f0-9]{64}$', description: 'Optional SHA-256 of the offer letter file, signed into the offer when it is issued.' },
  },
};

const Receipt = {
  type: 'object',
  properties: {
    code: { type: 'string' }, company: { type: 'string' }, title: { type: 'string' }, status: { type: 'string' },
    result: { enum: ['verified', 'expired', 'revoked', 'issuer-unverified', 'integrity-failed'] },
    issuerVerified: { type: 'boolean' }, integrityPassed: { type: 'boolean' }, fingerprint: { type: 'string' },
    letterRegistered: { type: 'boolean', description: 'True when the issuer registered an offer letter file fingerprint.' },
    issuerDomain: { type: ['string', 'null'], description: 'Company domain the issuer proved control of with a DNS TXT record, or null.' },
  },
};

const Finding = { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' }, severity: { enum: ['high', 'medium', 'low', 'good'] }, detail: { type: 'string' } } };

const Assessment = {
  type: 'object',
  properties: {
    score: { type: 'integer', minimum: 0, maximum: 100 }, level: { enum: ['low', 'medium', 'high'] }, verdict: { type: 'string' },
    signals: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' }, severity: { type: 'string' }, weight: { type: 'number' }, evidence: { type: 'string' } } } },
    advice: { type: 'array', items: { type: 'string' } },
  },
};

export function openApiDocument(serverUrl = '/') {
  return {
    openapi: '3.1.0',
    info: {
      title: 'OfferTrust API',
      version: '1.0.0',
      description: 'Issue signed recruitment offers, record candidate decisions, verify offers publicly, and help candidates spot recruitment scams. All bodies are JSON. State-changing requests must come from the same origin.',
      license: { name: 'Apache-2.0' },
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'offertrust_session', description: 'HTTP-only session cookie set by sign-in, demo, or invitation exchange.' } },
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'string' } }, required: ['error'] },
        Offer, Terms, Receipt, Assessment,
      },
    },
    tags: [
      { name: 'Session', description: 'Sign-in, demo workspaces, and invitations' },
      { name: 'Offers', description: 'Recruiter and candidate offer workflow' },
      { name: 'Verification', description: 'Public receipts, badges, QR codes, and reminders' },
      { name: 'Candidate tools', description: 'Scam check, reports, pay check, comparison, and negotiation' },
      { name: 'Administration', description: 'Issuer review and scam report triage' },
    ],
    paths: {
      '/api/session': { get: operation('Session', 'Current user, demo settings, and optional feature flags') },
      '/api/demo': { post: operation('Session', 'Start or switch a fictional demo workspace role', { limit: '45 requests per 5 minutes', request: { type: 'object', required: ['role'], properties: { role: { enum: ['recruiter', 'candidate', 'admin'] } } } }) },
      '/api/register': { post: operation('Session', 'Register a recruiter; issuing waits for admin approval', { limit: '24 requests per 15 minutes', request: open }) },
      '/api/login': { post: operation('Session', 'Sign in as a recruiter or the administrator', { limit: '24 requests per 15 minutes', request: { type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } } }) },
      '/api/logout': { post: operation('Session', 'Clear the session cookie') },
      '/api/invite': { post: operation('Session', 'Exchange a private invitation for a candidate session', { limit: '24 requests per 15 minutes', request: { type: 'object', properties: { code: { type: 'string' }, token: { type: 'string' } } } }) },
      '/api/domain': { get: operation('Session', 'The TXT record that proves the recruiter controls their work email domain, and when it was verified', { auth: true,
        response: { type: 'object', properties: { domain: { type: 'string' }, eligible: { type: 'boolean' }, name: { type: 'string' }, type: { const: 'TXT' }, value: { type: 'string' }, verifiedAt: { type: ['string', 'null'], format: 'date-time' } } },
      }) },
      '/api/domain/check': { post: operation('Session', 'Look up the TXT record now and mark the domain verified when it matches', {
        auth: true, limit: '24 requests per 15 minutes', request: { type: 'object', maxProperties: 0 },
        response: { type: 'object', properties: { found: { type: 'boolean' }, records: { type: 'integer' }, verifiedAt: { type: ['string', 'null'], format: 'date-time' } } },
      }) },
      '/api/offers': {
        get: operation('Offers', 'List offers visible to the signed-in recruiter or candidate', { auth: true, response: { type: 'object', properties: { offers: { type: 'array', items: { $ref: '#/components/schemas/Offer' } } } } }),
        post: operation('Offers', 'Create a draft offer (approved recruiters)', { auth: true, request: { $ref: '#/components/schemas/Terms' } }),
      },
      '/api/offers/export': { get: operation('Offers', 'Download visible offers as CSV, with formula cells neutralised', { auth: true, produces: 'text/csv' }) },
      '/api/offers/{code}': {
        get: operation('Offers', 'Read one offer with its audit summary and, for recruiters, the private invitation', { auth: true, params: code }),
        put: operation('Offers', 'Edit a draft offer', { auth: true, params: code, request: { $ref: '#/components/schemas/Terms' } }),
      },
      '/api/offers/{code}/invite/rotate': { post: operation('Offers', 'Replace the private invitation and end sessions opened with the previous link', {
        auth: true, params: code, limit: '24 requests per 15 minutes', request: { type: 'object', maxProperties: 0 },
        response: { type: 'object', required: ['offer', 'audit', 'invite'], properties: {
          offer: { $ref: '#/components/schemas/Offer' }, audit: open, invite: { type: 'string' },
        } },
      }) },
      '/api/offers/{code}/audit': { get: operation('Offers', 'Full SHA-256 hash chain of the offer timeline', { auth: true, params: code }) },
      '/api/offers/{code}/actions': { post: operation('Offers', 'Issue, revoke, accept, or decline an offer', { auth: true, params: code, request: { type: 'object', required: ['action'], properties: { action: { enum: ['issue', 'revoke', 'accept', 'decline'] } } } }) },
      '/api/activity': { get: operation('Offers', 'Recent events across the recruiter\'s offers', { auth: true, params: [{ name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } }] }) },
      '/api/insights': { get: operation('Offers', 'Totals, acceptance rate, reply time, expiring offers, and ranked nudges', { auth: true }) },
      '/api/verify/jwks.json': { get: operation('Verification', 'Public Ed25519 keys for verifying receipt signatures', {
        response: { type: 'object', required: ['keys'], properties: { keys: { type: 'array', items: open } } },
      }) },
      '/api/verify/{code}': { get: operation('Verification', 'Public receipt with an Ed25519-signed snapshot', {
        limit: '120 requests per 5 minutes', params: code,
        response: { type: 'object', required: ['receipt', 'proof'], properties: {
          receipt: { $ref: '#/components/schemas/Receipt' }, proof: { type: 'string', description: 'Compact JWS over the receipt and its verification timestamp.' },
        } },
      }) },
      '/api/verify/batch': { post: operation('Verification', 'Verify up to 25 offer codes at once', { limit: '120 requests per 5 minutes', request: { type: 'object', required: ['codes'], properties: { codes: { type: 'array', maxItems: 25, items: { type: 'string' } } } } }) },
      '/api/verify/{code}/letter': { post: operation('Verification', 'Check an offer letter file by its SHA-256; the file itself never leaves the device', {
        limit: '120 requests per 5 minutes', params: code,
        request: { type: 'object', required: ['sha256'], properties: { sha256: { type: 'string', pattern: '^[a-fA-F0-9]{64}$' } } },
        response: { type: 'object', properties: { code: { type: 'string' }, result: { type: 'string' }, registered: { type: 'boolean' }, match: { type: ['boolean', 'null'] }, checkedAt: { type: 'string', format: 'date-time' } } },
      }) },
      '/api/verify/{code}/badge.svg': { get: operation('Verification', 'Embeddable SVG badge that reflects the live verification result', { params: code, produces: 'image/svg+xml' }) },
      '/api/verify/{code}/qr.svg': { get: operation('Verification', 'QR code that opens the public receipt', { params: code, produces: 'image/svg+xml' }) },
      '/api/verify/{code}/calendar.ics': { get: operation('Verification', 'Reply deadline as an iCalendar event with reminders', { params: code, produces: 'text/calendar' }) },
      '/api/assess': { post: operation('Candidate tools', 'Score a pasted offer message for scam signals', { limit: '60 requests per 5 minutes', request: { type: 'object', required: ['text'], properties: { text: { type: 'string', minLength: 20, maxLength: 6000 }, sender: { type: 'string' }, employer: { type: 'string' }, salary: { type: 'number' }, offerCode: { type: 'string' } } }, response: { $ref: '#/components/schemas/Assessment' } }) },
      '/api/advise': { post: operation('Candidate tools', 'Plain-English explanation and draft reply from Claude (503 when not configured)', { limit: '10 requests per 5 minutes', request: { type: 'object', required: ['text'], properties: { text: { type: 'string' }, sender: { type: 'string' }, employer: { type: 'string' } } } }) },
      '/api/assistant': { post: operation('Candidate tools', 'Ask OfferTrust: a conversational assistant that runs the verifier, scam check, pay check, and offer summary as needed (Claude when configured, otherwise built-in rules)', { limit: '30 requests per 5 minutes', request: { type: 'object', required: ['messages'], properties: { messages: { type: 'array', maxItems: 12, items: { type: 'object', required: ['role', 'content'], properties: { role: { enum: ['user', 'assistant'] }, content: { type: 'string', maxLength: 4000 } } } } } } }) },
      '/api/inspect/links': { post: operation('Candidate tools', 'Find links in a message and flag lookalike domains, hidden destinations, and app downloads', {
        limit: '60 requests per 5 minutes',
        request: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 6000 }, employer: { type: 'string', maxLength: 200 } } },
        response: { type: 'object', properties: { verdict: { type: 'string' }, summary: open, links: { type: 'array', items: { type: 'object', properties: { link: { type: 'string' }, host: { type: 'string' }, domain: { type: 'string' }, verdict: { enum: ['danger', 'caution', 'ok'] }, findings: { type: 'array', items: Finding } } } } } },
      }) },
      '/api/inspect/headers': { post: operation('Candidate tools', 'Read raw email headers and check SPF, DKIM, DMARC, Reply-To, and lookalike sender domains', {
        limit: '60 requests per 5 minutes',
        request: { type: 'object', required: ['headers'], properties: { headers: { type: 'string', minLength: 20, maxLength: 20000 } } },
        response: { type: 'object', properties: { from: open, replyTo: open, auth: open, score: { type: 'integer' }, level: { enum: ['low', 'medium', 'high'] }, verdict: { type: 'string' }, findings: { type: 'array', items: Finding } } },
      }) },
      '/api/reports/trends': { get: operation('Candidate tools', 'Aggregate scam report counts for the last 12 weeks by reason, channel and week, with reviewer-confirmed domains', {
        limit: '60 requests per 5 minutes',
        response: { type: 'object', properties: { since: { type: 'string', format: 'date' }, totals: open, reasons: { type: 'array', items: open }, channels: { type: 'array', items: open }, weeks: { type: 'array', items: open }, confirmedDomains: { type: 'array', items: open }, includesDemo: { type: 'boolean' } } },
      }) },
      '/api/reports/options': { get: operation('Candidate tools', 'Channels and reasons accepted by scam reports') },
      '/api/reports': {
        post: operation('Candidate tools', 'Report a scam sender, website, or offer code', { limit: '10 requests per 15 minutes', request: { type: 'object', properties: { sender: { type: 'string' }, offerCode: { type: 'string' }, channel: { type: 'string' }, reason: { type: 'string' }, note: { type: 'string', maxLength: 280 } } } }),
        get: operation('Administration', 'Scam report queue', { auth: true }),
      },
      '/api/reports/{id}/review': { post: operation('Administration', 'Confirm, dismiss, or reopen a scam report', { auth: true, params: id, request: { type: 'object', required: ['decision'], properties: { decision: { enum: ['confirm', 'dismiss', 'reopen'] } } } }) },
      '/api/benchmark/locations': { get: operation('Candidate tools', 'Locations covered by the pay check') },
      '/api/benchmark': { post: operation('Candidate tools', 'Place annual pay in an illustrative range for the role, city, and experience', { limit: '60 requests per 5 minutes', request: { type: 'object', required: ['title', 'annualPay'], properties: { title: { type: 'string' }, location: { type: 'string' }, annualPay: { type: 'number' }, currency: { type: 'string' }, experienceYears: { type: 'number' } } } }) },
      '/api/compare': { post: operation('Candidate tools', 'Rank 2 to 4 offers by the candidate\'s priorities; offer codes are verified on the server', { limit: '60 requests per 5 minutes', request: { type: 'object', required: ['offers'], properties: { offers: { type: 'array', minItems: 2, maxItems: 4, items: open }, priorities: open } } }) },
      '/api/negotiate/asks': { get: operation('Candidate tools', 'Requests the negotiation coach can include') },
      '/api/negotiate': { post: operation('Candidate tools', 'Draft a counter-offer email and talking points (Claude when configured, otherwise a template)', { limit: '10 requests per 5 minutes', request: { type: 'object', required: ['offer', 'goals'], properties: { offer: open, goals: open, tone: { enum: ['warm', 'direct'] } } } }) },
      '/api/recruiters': { get: operation('Administration', 'Issuer accounts awaiting or past review', { auth: true }) },
      '/api/recruiters/{id}/review': { post: operation('Administration', 'Approve or reject an issuer', { auth: true, params: id, request: { type: 'object', properties: { decision: { enum: ['approve', 'reject'] }, note: { type: 'string' } } } }) },
      '/api/openapi.json': { get: operation('Session', 'This document') },
      '/healthz': { get: operation('Session', 'Health check that also confirms storage is reachable') },
    },
  };
}
