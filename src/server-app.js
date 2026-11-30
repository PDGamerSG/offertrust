import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { resolveTxt as dnsResolveTxt } from 'node:dns/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AppError, DEMO_CANDIDATE, LIVE, SAMPLE, SAMPLE_LETTER_HASH, appendEvent, checkPassword, codePattern, displayStatus,
  emailField, emailId, equal, fail, fingerprint, hashPassword, inviteFor, parseTerms, publicMember,
  publicReceipt, randomId, roles, sampleReceipt, seedDemo, sign, textField,
} from './domain.js';
import { offerInsights } from './insights.js';
import { auditReport } from './audit.js';
import { createReceiptSigner } from './receipt-proof.js';
import { addReport, demoReports } from './reports.js';
import { registerToolRoutes } from './routes/tools.js';
import { registerVerificationRoutes } from './routes/verification.js';
import { registerAssistantRoutes } from './routes/assistant.js';
import { openApiDocument } from './openapi.js';
import { checkDomain, domainChallenge } from './domain-verify.js';

const web = fileURLToPath(new URL('../public/', import.meta.url));
const sessionName = 'offertrust_session';
const permittedWorkspaces = /^(PUBLIC|[A-F0-9]{12})$/;
const sessionMs = 12 * 60 * 60 * 1000;
const views = ['/app', '/offers', '/offers/new', '/candidate', '/review', '/verify', '/login', '/register', '/offer', '/check', '/insights', '/compare', '/benchmark', '/negotiate', '/developers', '/assistant', '/inspect', '/trends'];

const assets = ['app.js', 'styles.css', 'features.css', 'landing.js', 'landing.css', 'favicon.svg',
  ...readdirSync(new URL('../public/js/', import.meta.url)).filter((file) => file.endsWith('.js')).sort().map((file) => 'js/' + file)];

function versionedPages() {
  const hash = createHash('sha256');
  for (const asset of assets) hash.update(readFileSync(web + asset));
  const version = hash.digest('hex').slice(0, 12);
  return Object.fromEntries(['index.html', 'app.html']
    .map((page) => [page, readFileSync(web + page, 'utf8').replace(/\?v=[\w-]+/g, '?v=' + version)]));
}

function limited(limit, windowMs) {
  return rateLimit({
    limit, windowMs, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many requests. Try again in a few minutes.' },
  });
}

function readSession(req, secret, now) {
  const entry = (req.headers.cookie ?? '').split(/; */).find((part) => part.startsWith(sessionName + '='));
  if (!entry) return null;
  const [payload, mac, extra] = entry.slice(sessionName.length + 1).split('.');
  if (extra || !equal(mac, sign(secret, 'session-v1', payload))) return null;
  try {
    const actor = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (actor.exp <= +now || !permittedWorkspaces.test(actor.workspace) || !roles.includes(actor.role)) return null;
    return actor;
  } catch {
    return null;
  }
}

function requireRole(req, ...allowed) {
  if (!req.actor) fail(401, 'Sign in to continue.');
  if (!allowed.includes(req.actor.role)) fail(403, 'Your role cannot perform this action.');
  return req.actor;
}

function codeParam(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!codePattern.test(code)) fail(404, 'No offer found for that code.');
  return code;
}

function recruiterMember(state, actor) {
  const member = state.members[actor.id];
  if (member?.status !== 'verified') fail(403, 'The employer needs an approved issuer account.');
  return member;
}

function canView(offer, actor, state) {
  if (!offer) return false;
  if (actor.role === 'recruiter') return offer.issuerId === actor.id;
  return !['draft', 'revoked'].includes(offer.status)
    && state.members[offer.issuerId]?.status === 'verified'
    && ((actor.offerCode === offer.code && (actor.inviteVersion ?? 0) === (offer.inviteVersion ?? 0))
      || (actor.playground && offer.candidateEmail === DEMO_CANDIDATE));
}

function offerView(offer, now) {
  return { ...offer, status: displayStatus(offer, now) };
}

function auditSummary(offer) {
  const report = auditReport(offer);
  return { recorded: report.recorded, intact: report.intact, head: report.head, events: report.entries.length };
}

function offerOutput(offer, actor, state, now, secret) {
  const response = { offer: offerView(offer, now), audit: auditSummary(offer) };
  if (actor.role === 'recruiter' && ['issued', 'accepted', 'declined'].includes(response.offer.status)
      && state.members[offer.issuerId]?.status === 'verified' && equal(offer.fingerprint, fingerprint(secret, offer))) {
    response.invite = inviteFor(secret, offer);
  }
  return response;
}

export function createApp({
  app = express(), store, secret, demoEnabled = false, adminEmail = '', adminPassword = '', secure = false,
  clock = () => new Date(), advisor = null, negotiator = null, assistant = null, resolveTxt = dnsResolveTxt,
}) {
  if (!store || typeof secret !== 'string' || secret.length < 32) throw new Error('Configure a store and an APP_SECRET with at least 32 characters.');
  const api = express.Router();
  const pages = versionedPages();
  const receiptSigner = createReceiptSigner(secret);
  const authLimit = limited(24, 15 * 60 * 1000);
  const demoLimit = limited(45, 5 * 60 * 1000);
  const verifyLimit = limited(120, 5 * 60 * 1000);
  const assessLimit = limited(60, 5 * 60 * 1000);
  const adviseLimit = limited(10, 5 * 60 * 1000);
  const reportLimit = limited(10, 15 * 60 * 1000);
  const assistantLimit = limited(30, 5 * 60 * 1000);
  const cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  const configuredAdmin = adminEmail.trim().toLowerCase();
  const adminReady = configuredAdmin && adminPassword.length >= 12;
  const adminHash = adminReady ? hashPassword(adminPassword) : null;

  app.disable('x-powered-by');
  if (secure) app.set('trust proxy', 1);
  app.use(helmet({
    strictTransportSecurity: secure ? undefined : false,
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'"],
        fontSrc: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
        upgradeInsecureRequests: secure ? [] : null,
      },
    },
  }));

  function setSession(res, actor) {
    const payload = Buffer.from(JSON.stringify({ ...actor, exp: +clock() + sessionMs })).toString('base64url');
    res.cookie(sessionName, payload + '.' + sign(secret, 'session-v1', payload), { ...cookie, maxAge: sessionMs });
  }

  async function identity(actor) {
    if (!actor) return null;
    const { id, role, workspace, playground, offerCode } = actor;
    if (role === 'admin') return { id, role, playground, name: playground ? 'Sam Lee' : 'Platform admin' };
    if (role === 'candidate') return { id, role, playground, offerCode: offerCode ?? null, name: playground ? 'Maya Patel' : 'Candidate' };
    const member = (await store.read(workspace)).members[id];
    return member ? { id, role, playground, name: member.name, company: member.company, issuerStatus: member.status } : null;
  }

  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PUT'].includes(req.method)) {
      const origin = req.get('origin');
      const sameOrigin = !origin || origin === 'https://' + req.get('host') || (!secure && origin === 'http://' + req.get('host'));
      if (!sameOrigin || req.get('sec-fetch-site') === 'cross-site') fail(403, 'Open this action from OfferTrust.');
      if (!req.is('application/json')) fail(415, 'Send this request as JSON.');
    }
    req.actor = readSession(req, secret, clock());
    next();
  });
  api.use(limited(450, 5 * 60 * 1000), express.json({ limit: '16kb' }));

  api.get('/session', async (req, res) => {
    res.json({ actor: await identity(req.actor), demoEnabled, sampleCode: demoEnabled ? SAMPLE : null, advisorEnabled: Boolean(advisor), negotiatorEnabled: Boolean(negotiator), assistantModel: Boolean(assistant) });
  });

  api.post('/demo', demoLimit, async (req, res) => {
    if (!demoEnabled) fail(404, 'The demo workspace is disabled.');
    const { role } = req.body ?? {};
    if (!roles.includes(role)) fail(422, 'Pick a demo role.');
    const workspace = req.actor?.playground ? req.actor.workspace : randomId(6);
    if (!req.actor?.playground) {
      await store.change(workspace, (state) => {
        seedDemo(state, workspace, secret, clock());
        for (const report of demoReports(clock())) addReport(state, report);
      });
    }
    const actor = { role, id: 'demo', workspace, playground: true };
    setSession(res, actor);
    res.json({ actor: await identity(actor) });
  });

  api.post('/register', authLimit, async (req, res) => {
    const body = req.body ?? {};
    const email = emailField(body.email, 'Work email');
    const member = {
      id: emailId(email), email,
      name: textField(body.name, 'Your name', 2, 90),
      company: textField(body.company, 'Employer name', 2, 90),
      evidence: textField(body.evidence, 'Verification evidence', 8, 600),
      status: 'pending', createdAt: clock().toISOString(),
      passwordHash: await hashPassword(textField(body.password, 'Password', 12, 128)),
    };
    if (email === configuredAdmin) fail(409, 'That email is already registered.');
    await store.change(LIVE, (state) => {
      if (Object.hasOwn(state.members, member.id)) fail(409, 'That email is already registered.');
      if (Object.keys(state.members).length >= 150) fail(409, 'Registration is full. Contact your platform operator.');
      state.members[member.id] = member;
    });
    const actor = { id: member.id, role: 'recruiter', workspace: LIVE, playground: false };
    setSession(res, actor);
    res.status(201).json({ actor: await identity(actor) });
  });

  api.post('/login', authLimit, async (req, res) => {
    const { email, password } = req.body ?? {};
    const normalized = emailField(email);
    const entered = textField(password, 'Password', 1, 128);
    let actor;
    if (adminReady && equal(normalized, configuredAdmin)) {
      if (!await checkPassword(entered, await adminHash)) fail(401, 'Email or password is incorrect.');
      actor = { id: 'admin', role: 'admin', workspace: LIVE, playground: false };
    } else {
      const member = (await store.read(LIVE)).members[emailId(normalized)];
      if (!await checkPassword(entered, member?.passwordHash)) fail(401, 'Email or password is incorrect.');
      actor = { id: member.id, role: 'recruiter', workspace: LIVE, playground: false };
    }
    setSession(res, actor);
    res.json({ actor: await identity(actor) });
  });

  api.post('/logout', (req, res) => {
    res.clearCookie(sessionName, cookie).json({ ok: true });
  });

  api.get('/recruiters', async (req, res) => {
    const actor = requireRole(req, 'admin');
    const state = await store.read(actor.workspace);
    res.json({ recruiters: Object.values(state.members).map(publicMember) });
  });

  api.post('/recruiters/:id/review', async (req, res) => {
    const actor = requireRole(req, 'admin');
    const { decision, note } = req.body ?? {};
    if (!['approve', 'reject'].includes(decision)) fail(422, 'Choose Approve or Reject.');
    const reviewNote = textField(note, 'Review note', 4, 400);
    const id = req.params.id;
    const result = await store.change(actor.workspace, (state) => {
      if (!Object.hasOwn(state.members, id)) fail(404, 'Employer request not found.');
      const member = state.members[id];
      member.status = decision === 'approve' ? 'verified' : 'rejected';
      member.reviewNote = reviewNote;
      member.reviewedAt = clock().toISOString();
      return publicMember(member);
    });
    res.json({ recruiter: result });
  });

  async function signedInMember(actor) {
    const member = (await store.read(actor.workspace)).members[actor.id];
    if (!member) fail(404, 'Employer account not found.');
    return member;
  }

  api.get('/domain', async (req, res) => {
    const member = await signedInMember(requireRole(req, 'recruiter'));
    res.json({ ...domainChallenge(secret, member), verifiedAt: member.domainVerifiedAt ?? null });
  });

  // Looks up the TXT record and, when it matches, records that this recruiter controls the domain.
  api.post('/domain/check', authLimit, async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const challenge = domainChallenge(secret, await signedInMember(actor));
    let lookup;
    try {
      lookup = await checkDomain(resolveTxt, challenge);
    } catch (error) {
      if (error.status) fail(error.status, error.message);
      throw error;
    }
    const member = !lookup.found ? await signedInMember(actor) : await store.change(actor.workspace, (state) => {
      const record = state.members[actor.id];
      if (!record) fail(404, 'Employer account not found.');
      record.domain = challenge.domain;
      record.domainVerifiedAt = clock().toISOString();
      return record;
    });
    res.json({ ...challenge, verifiedAt: member.domainVerifiedAt ?? null, found: lookup.found, records: lookup.records });
  });

  api.get('/offers', async (req, res) => {
    const actor = requireRole(req, 'recruiter', 'candidate');
    const state = await store.read(actor.workspace);
    const now = clock();
    const offers = Object.values(state.offers)
      .filter((offer) => canView(offer, actor, state)
        && (actor.role !== 'candidate' || equal(offer.fingerprint, fingerprint(secret, offer))))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((offer) => offerView(offer, now));
    res.json({ offers });
  });

  async function visibleOffers(actor, now = clock()) {
    const state = await store.read(actor.workspace);
    return Object.values(state.offers)
      .filter((offer) => canView(offer, actor, state)
        && (actor.role !== 'candidate' || equal(offer.fingerprint, fingerprint(secret, offer))))
      .map((offer) => offerView(offer, now));
  }

  api.get('/activity', async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const activity = (await visibleOffers(actor))
      .flatMap((offer) => offer.events.map((event) => ({
        code: offer.code, candidateName: offer.candidateName, title: offer.title, type: event.type, by: event.by, at: event.at,
      })))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, limit);
    res.json({ activity });
  });

  api.get('/insights', async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const now = clock();
    res.json({ insights: offerInsights(await visibleOffers(actor, now), now) });
  });

  api.get('/offers/export', async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const state = await store.read(actor.workspace);
    const now = clock();
    const columns = ['code', 'candidateName', 'candidateEmail', 'title', 'employmentType', 'workMode', 'location',
      'amount', 'currency', 'status', 'expiresOn', 'createdAt', 'issuedAt'];
    const cell = (value) => {
      let text = String(value ?? '');
      if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = Object.values(state.offers)
      .filter((offer) => canView(offer, actor, state))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((offer) => offerView(offer, now))
      .map((offer) => columns.map((column) => cell(offer[column])).join(','));
    res.set('Content-Disposition', 'attachment; filename="offertrust-offers.csv"')
      .type('text/csv; charset=utf-8')
      .send([columns.join(','), ...rows].join('\r\n') + '\r\n');
  });

  api.post('/offers', async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const now = clock();
    const terms = parseTerms(req.body ?? {}, now);
    const offer = await store.change(actor.workspace, (state) => {
      const issuer = recruiterMember(state, actor);
      if (Object.keys(state.offers).length >= 100) fail(409, 'The workspace has reached its offer limit.');
      let code;
      do { code = 'OT-' + actor.workspace + '-' + randomId(); } while (Object.hasOwn(state.offers, code));
      const created = {
        ...terms, code, issuerId: issuer.id, company: issuer.company, status: 'draft', createdAt: now.toISOString(), events: [],
      };
      appendEvent(created, 'created', 'Recruiter', now);
      state.offers[code] = created;
      return created;
    });
    res.status(201).json({ offer });
  });

  api.get('/offers/:code', async (req, res) => {
    const actor = requireRole(req, 'recruiter', 'candidate');
    const code = codeParam(req.params.code);
    const state = await store.read(actor.workspace);
    const offer = state.offers[code];
    if (!canView(offer, actor, state)) fail(404, 'This offer is unavailable.');
    if (actor.role === 'candidate' && !equal(offer.fingerprint, fingerprint(secret, offer))) fail(409, 'This offer failed its integrity check.');
    res.json(offerOutput(offer, actor, state, clock(), secret));
  });

  api.get('/offers/:code/audit', async (req, res) => {
    const actor = requireRole(req, 'recruiter', 'candidate');
    const code = codeParam(req.params.code);
    const state = await store.read(actor.workspace);
    const offer = state.offers[code];
    if (!canView(offer, actor, state)) fail(404, 'This offer is unavailable.');
    res.json({ audit: auditReport(offer) });
  });

  api.put('/offers/:code', async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const code = codeParam(req.params.code);
    const now = clock();
    const terms = parseTerms(req.body ?? {}, now);
    const offer = await store.change(actor.workspace, (state) => {
      const record = state.offers[code];
      if (!canView(record, actor, state)) fail(404, 'This offer is unavailable.');
      recruiterMember(state, actor);
      if (record.status !== 'draft') fail(409, 'Only draft offers can be edited.');
      if (record.events.length > 20) fail(409, 'This draft has reached its revision limit.');
      Object.assign(record, terms);
      appendEvent(record, 'updated', 'Recruiter', now);
      return record;
    });
    res.json({ offer });
  });

  api.post('/offers/:code/actions', async (req, res) => {
    const actor = requireRole(req, 'recruiter', 'candidate');
    const code = codeParam(req.params.code);
    const { action } = req.body ?? {};
    const allowed = actor.role === 'recruiter' ? ['issue', 'revoke'] : ['accept', 'decline'];
    if (!allowed.includes(action)) fail(403, 'Your role cannot perform this action.');
    const now = clock();
    const response = await store.change(actor.workspace, (state) => {
      const offer = state.offers[code];
      if (!canView(offer, actor, state)) fail(404, 'This offer is unavailable.');
      if (actor.role === 'recruiter') recruiterMember(state, actor);
      if (action === 'issue') {
        if (offer.status !== 'draft') fail(409, 'Only a draft can be issued.');
        parseTerms(offer, now);
        offer.status = 'issued';
        offer.issuedAt = now.toISOString();
        offer.fingerprint = fingerprint(secret, offer);
      } else {
        if (displayStatus(offer, now) !== 'issued') fail(409, 'This offer is no longer open.');
        if (!equal(offer.fingerprint, fingerprint(secret, offer))) fail(409, 'This offer failed its integrity check.');
        offer.status = { revoke: 'revoked', accept: 'accepted', decline: 'declined' }[action];
      }
      appendEvent(offer, offer.status, actor.role === 'recruiter' ? 'Recruiter' : 'Candidate', now);
      return offerOutput(offer, actor, state, now, secret);
    });
    res.json(response);
  });

  api.post('/offers/:code/invite/rotate', authLimit, async (req, res) => {
    const actor = requireRole(req, 'recruiter');
    const code = codeParam(req.params.code);
    const now = clock();
    const result = await store.change(actor.workspace, (state) => {
      const offer = state.offers[code];
      if (!canView(offer, actor, state)) fail(404, 'This offer is unavailable.');
      recruiterMember(state, actor);
      const status = displayStatus(offer, now);
      if (!['issued', 'accepted', 'declined'].includes(status)) {
        fail(409, 'Only a live offer can rotate its invitation.');
      }
      if (!equal(offer.fingerprint, fingerprint(secret, offer))) {
        fail(409, 'This offer failed its integrity check.');
      }
      offer.inviteVersion = (offer.inviteVersion ?? 0) + 1;
      offer.rotatedAt = now.toISOString();
      appendEvent(offer, 'updated', 'Recruiter', now, 'invite-rotated');
      return offerOutput(offer, actor, state, now, secret);
    });
    res.json(result);
  });

  api.post('/invite', authLimit, async (req, res) => {
    const { code: raw, token } = req.body ?? {};
    const code = codeParam(raw);
    const workspace = code.split('-')[1];
    if (workspace === 'SAMPLE' || typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) fail(404, 'This private invite is unavailable.');
    const state = await store.read(workspace);
    const offer = state.offers[code];
    const now = clock();
    if (!offer || !['issued', 'accepted', 'declined'].includes(displayStatus(offer, now))
        || state.members[offer.issuerId]?.status !== 'verified'
        || !equal(offer.fingerprint, fingerprint(secret, offer)) || !equal(token, inviteFor(secret, offer))) {
      fail(404, 'This private invite is unavailable.');
    }
    const actor = { id: 'invite', role: 'candidate', workspace, playground: false, offerCode: code, inviteVersion: offer.inviteVersion ?? 0 };
    setSession(res, actor);
    res.json({ actor: await identity(actor), offer: offerView(offer, now), audit: auditSummary(offer) });
  });

  async function receiptFor(value, now = clock()) {
    const code = codeParam(value);
    const workspace = code.split('-')[1];
    if (demoEnabled && code === SAMPLE) return sampleReceipt(secret, now);
    if (workspace === 'SAMPLE') fail(404, 'No offer found for that code.');
    const state = await store.read(workspace);
    const offer = state.offers[code];
    if (!offer || offer.status === 'draft') fail(404, 'No offer found for that code.');
    return publicReceipt(offer, state.members[offer.issuerId], secret, now, workspace !== LIVE);
  }

  // The registered letter fingerprint stays server-side; callers only learn whether their file matches.
  async function letterFor(value) {
    const code = codeParam(value);
    if (demoEnabled && code === SAMPLE) return SAMPLE_LETTER_HASH;
    const workspace = code.split('-')[1];
    if (workspace === 'SAMPLE') fail(404, 'No offer found for that code.');
    const offer = (await store.read(workspace)).offers[code];
    if (!offer || offer.status === 'draft') fail(404, 'No offer found for that code.');
    return offer.letterHash ?? null;
  }

  function siteOrigin(req) {
    return req.protocol + '://' + req.get('host');
  }

  const shared = {
    store, clock, receiptFor, letterFor, receiptSigner, siteOrigin, codeParam, requireRole, advisor, negotiator,
    limits: { verifyLimit, assessLimit, adviseLimit, reportLimit },
  };
  registerVerificationRoutes(api, shared);
  const { assessWithReports } = registerToolRoutes(api, shared);
  registerAssistantRoutes(api, { ...shared, assistant, assessWithReports, visibleOffers, limits: { ...shared.limits, assistantLimit } });

  api.get('/openapi.json', (req, res) => {
    res.set('Cache-Control', 'public, max-age=300').json(openApiDocument(siteOrigin(req)));
  });

  api.use((req, res) => res.status(404).json({ error: 'This endpoint is unavailable.' }));
  app.locals.apiRoutes = api.stack.filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route.methods).map((method) => [method, '/api' + layer.route.path]));
  app.use('/api', api);
  app.get('/healthz', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      if (store.ready) await store.ready();
      else await store.read(LIVE);
      res.json({ status: 'ok' });
    } catch (error) {
      console.warn('Storage readiness check failed', error.code ?? error.constructor.name);
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.use(express.static(web, {
    index: false,
    maxAge: '1h',
    setHeaders(res, file) {
      // Scripts and styles revalidate on every load so ES module imports never mix versions after a deploy.
      if (/\.(js|css)$/.test(file)) res.set('Cache-Control', 'no-cache');
    },
  }));
  app.get('/', (req, res) => {
    res.set('Cache-Control', 'no-cache').type('html').send(pages['index.html']);
  });
  app.get([...views, '/offers/:code', '/offers/:code/edit'], (req, res) => {
    res.set('Cache-Control', 'no-cache').type('html').send(pages['app.html']);
  });
  app.use((req, res) => res.status(404).type('text').send('Page not found.'));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof AppError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Send valid JSON.' });
    const frames = error.stack?.split('\n').slice(1, 4).map((frame) => frame.trim()).join(' ');
    const blobMessage = error.message?.startsWith('Vercel Blob:') ? error.message.slice(0, 160) : '';
    console.error('Request failed', error.constructor.name, error.code ?? '', blobMessage, frames ?? '');
    res.status(500).json({ error: 'Something went wrong. Try again shortly.' });
  });
  return app;
}
