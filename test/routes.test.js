import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/server-app.js';
import { createStore } from '../src/store.js';

const secret = 'a-test-secret-at-least-thirty-two-characters';
const appViews = ['/app', '/offers', '/offers/new', '/candidate', '/review', '/verify', '/login', '/register', '/offer',
  '/offers/OT-SAMPLE-D4A2194F7BC2D0'];

async function harness(t) {
  const app = createApp({ store: createStore(), secret, demoEnabled: true, clock: () => new Date('2030-04-05T10:00:00Z') });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  return async (url, init = {}) => {
    const response = await fetch(base + url, init);
    return { status: response.status, headers: response.headers, text: await response.text() };
  };
}

test('the health check reports ok', async (t) => {
  const get = await harness(t);
  const health = await get('/healthz');
  assert.equal(health.status, 200);
  assert.deepEqual(JSON.parse(health.text), { status: 'ok' });
});

test('the root path serves the landing page', async (t) => {
  const get = await harness(t);
  const landing = await get('/');
  assert.equal(landing.status, 200);
  assert.match(landing.headers.get('content-type'), /text\/html/);
  assert.match(landing.text, /data-page="landing"/);
});

test('app views serve the application shell', async (t) => {
  const get = await harness(t);
  for (const view of appViews) {
    const page = await get(view);
    assert.equal(page.status, 200, view);
    assert.match(page.headers.get('content-type'), /text\/html/, view);
    assert.match(page.text, /id="app"/, view);
  }
});

test('an unknown path returns 404', async (t) => {
  const get = await harness(t);
  assert.equal((await get('/no-such-page')).status, 404);
  assert.equal((await get('/api/no-such-endpoint')).status, 404);
});

test('responses carry security headers', async (t) => {
  const get = await harness(t);
  for (const path of ['/', '/app', '/healthz']) {
    const response = await get(path);
    assert.ok(response.headers.get('content-security-policy'), path);
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/, path);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(response.headers.get('x-powered-by'), null, path);
  }
});

test('cross-origin API writes are rejected', async (t) => {
  const get = await harness(t);
  const json = { 'Content-Type': 'application/json' };
  const body = JSON.stringify({ role: 'recruiter' });
  const foreign = await get('/api/demo', { method: 'POST', headers: { ...json, Origin: 'https://attacker.example' }, body });
  assert.equal(foreign.status, 403);
  const crossSite = await get('/api/demo', { method: 'POST', headers: { ...json, 'Sec-Fetch-Site': 'cross-site' }, body });
  assert.equal(crossSite.status, 403);
  assert.ok(!foreign.headers.get('set-cookie'));
});

const json = (body, cookie) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
  body: JSON.stringify(body),
});

test('the scam check scores a risky offer message', async (t) => {
  const get = await harness(t);
  const result = await get('/api/assess', json({
    text: 'You are selected with no interview. Pay a refundable registration fee of Rs 2500 and contact HR on WhatsApp only. Reply within 24 hours.',
    sender: 'hr.team@gmail.com',
    employer: 'Northwind Labs',
  }));
  assert.equal(result.status, 200);
  const body = JSON.parse(result.text);
  assert.equal(body.level, 'high');
  assert.ok(body.signals.length >= 3);
  assert.ok(body.advice.length >= 2);
});

test('the scam check rejects input that is too short', async (t) => {
  const get = await harness(t);
  const result = await get('/api/assess', json({ text: 'too short' }));
  assert.equal(result.status, 422);
  assert.ok(JSON.parse(result.text).error);
});

test('hiring insights need a recruiter and summarise the demo workspace', async (t) => {
  const get = await harness(t);
  assert.equal((await get('/api/insights')).status, 401);
  const login = await get('/api/demo', json({ role: 'recruiter' }));
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const result = await get('/api/insights', { headers: { Cookie: cookie } });
  assert.equal(result.status, 200);
  const { insights } = JSON.parse(result.text);
  assert.ok(insights.totals.all > 0);
  assert.ok(Array.isArray(insights.nudges) && insights.nudges.length > 0);
});

test('assistant views serve the application shell', async (t) => {
  const get = await harness(t);
  for (const view of ['/check', '/insights', '/compare', '/benchmark', '/negotiate', '/developers', '/assistant']) {
    const page = await get(view);
    assert.equal(page.status, 200, view);
    assert.match(page.text, /id="app"/, view);
  }
});

test('recruiters can export offers as CSV with formula cells neutralised', async (t) => {
  const get = await harness(t);
  assert.equal((await get('/api/offers/export')).status, 401);
  const login = await get('/api/demo', json({ role: 'recruiter' }));
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const exported = await get('/api/offers/export', { headers: { Cookie: cookie } });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get('content-type'), /text\/csv/);
  assert.match(exported.headers.get('content-disposition'), /attachment/);
  const lines = exported.text.trim().split('\r\n');
  assert.match(lines[0], /^code,candidateName,/);
  assert.ok(lines.length > 1);
  assert.ok(lines.slice(1).every((line) => !/(^|,)"[=+\-@]/.test(line)));
});

test('the scam check verifies offer codes on the server instead of trusting the client', async (t) => {
  const get = await harness(t);
  const text = 'Thank you for interviewing with us. Please find the official offer letter attached for the designer role. HR will call to confirm the joining date.';
  const forged = JSON.parse((await get('/api/assess', json({ text, verified: true }))).text);
  const plain = JSON.parse((await get('/api/assess', json({ text }))).text);
  assert.equal(forged.score, plain.score);
  assert.ok(!forged.signals.some((signal) => signal.id === 'verified'));
  const session = JSON.parse((await get('/api/session')).text);
  const checked = JSON.parse((await get('/api/assess', json({ text, offerCode: session.sampleCode }))).text);
  assert.equal(checked.verification.result, 'verified');
  assert.ok(checked.signals.some((signal) => signal.id === 'demo_code'), 'the public sample is a demo record, not a real offer');
  assert.ok(!checked.signals.some((signal) => signal.id === 'verified'));
  const smuggled = JSON.parse((await get('/api/assess', json({ text, verified: true, verifiedOffer: { company: 'Anything' } }))).text);
  assert.equal(smuggled.score, plain.score);
  const missing = JSON.parse((await get('/api/assess', json({ text, offerCode: 'OT-ABCDEF123456-ZZZZZZ' }))).text);
  assert.equal(missing.verification.result, 'not-found');
  assert.ok(!missing.signals.some((signal) => signal.id === 'verified'));
});

test('candidates can compare offers and codes are verified on the server', async (t) => {
  const get = await harness(t);
  const session = JSON.parse((await get('/api/session')).text);
  const result = await get('/api/compare', json({
    offers: [
      { label: 'Northline', annualPay: 1800000, workMode: 'hybrid', offerCode: session.sampleCode, verified: false },
      { label: 'Atlas', annualPay: 2000000, workMode: 'onsite', verified: true },
    ],
    priorities: { pay: 1, flexibility: 3, growth: 3, trust: 5, commute: 3 },
  }));
  assert.equal(result.status, 200);
  const body = JSON.parse(result.text);
  assert.equal(body.ranking.length, 2);
  assert.equal(body.ranking[0].label, 'Northline');
  assert.ok(body.warnings.some((line) => /Atlas/.test(line)));
  assert.equal((await get('/api/compare', json({ offers: [{ label: 'Solo', annualPay: 1 }] }))).status, 422);
});

test('issued offers export a reply deadline calendar event', async (t) => {
  const get = await harness(t);
  const session = JSON.parse((await get('/api/session')).text);
  const event = await get('/api/verify/' + session.sampleCode + '/calendar.ics');
  assert.equal(event.status, 200);
  assert.match(event.headers.get('content-type'), /text\/calendar/);
  assert.match(event.text, /BEGIN:VCALENDAR\r\n/);
  assert.match(event.text, /DTSTART;VALUE=DATE:\d{8}/);
});

test('the advisor reports when it is not configured', async (t) => {
  const get = await harness(t);
  const session = JSON.parse((await get('/api/session')).text);
  assert.equal(session.advisorEnabled, false);
  const result = await get('/api/advise', json({ text: 'Pay a refundable registration fee of Rs 2500 to confirm your seat today.' }));
  assert.equal(result.status, 503);
});

test('the advisor returns a structured explanation from the configured model', async (t) => {
  const calls = [];
  const advisor = async (input) => { calls.push(input); return { explanation: 'Looks risky.', reply: 'Please share an official email.', model: 'test-model' }; };
  const app = createApp({ store: createStore(), secret, demoEnabled: true, advisor });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(base + '/api/advise', json({ text: 'Pay a refundable registration fee of Rs 2500 to confirm your seat today.' }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.advice.reply, 'Please share an official email.');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].assessment.signals.length > 0);
  assert.equal((await fetch(base + '/api/advise', json({ text: 'short' }))).status, 422);
});

async function demoCookie(get, role = 'recruiter') {
  const login = await get('/api/demo', json({ role }));
  return login.headers.get('set-cookie').split(';')[0];
}

test('offer reads include an audit summary and the full hash chain is available', async (t) => {
  const get = await harness(t);
  const cookie = await demoCookie(get);
  const { offers } = JSON.parse((await get('/api/offers', { headers: { Cookie: cookie } })).text);
  const code = offers.find((offer) => offer.status !== 'draft').code;
  const detail = JSON.parse((await get('/api/offers/' + code, { headers: { Cookie: cookie } })).text);
  assert.equal(detail.audit.recorded, true);
  assert.equal(detail.audit.intact, true);
  const chain = JSON.parse((await get('/api/offers/' + code + '/audit', { headers: { Cookie: cookie } })).text);
  assert.equal(chain.audit.entries.length, detail.audit.events);
  assert.equal(chain.audit.head, detail.audit.head);
  assert.equal((await get('/api/offers/' + code + '/audit')).status, 401);
});

test('receipts expose a live badge and a QR code as SVG', async (t) => {
  const get = await harness(t);
  const session = JSON.parse((await get('/api/session')).text);
  const badge = await get('/api/verify/' + session.sampleCode + '/badge.svg');
  assert.equal(badge.status, 200);
  assert.match(badge.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(badge.text, /Verified/);
  const missing = await get('/api/verify/OT-ABCDEF123456-ABCDEF12345678/badge.svg');
  assert.match(missing.text, /Not found/);
  const qr = await get('/api/verify/' + session.sampleCode + '/qr.svg');
  assert.equal(qr.status, 200);
  assert.match(qr.text, /^<svg/);
  assert.equal((await get('/api/verify/not-a-code/qr.svg')).status, 404);
});

test('batch verification checks many codes, dedupes, and caps the list', async (t) => {
  const get = await harness(t);
  const session = JSON.parse((await get('/api/session')).text);
  const result = await get('/api/verify/batch', json({ codes: [session.sampleCode, session.sampleCode.toLowerCase(), 'OT-ABCDEF123456-ABCDEF12345678', 'junk'] }));
  assert.equal(result.status, 200);
  const body = JSON.parse(result.text);
  assert.equal(body.results.length, 3);
  assert.equal(body.summary.verified, 1);
  assert.equal(body.summary['not-found'], 2);
  assert.ok(body.results.every((item) => !('candidateName' in item) && !('amount' in item)));
  const tooMany = Array.from({ length: 26 }, (_, index) => 'OT-ABCDEF123456-ABCDEF123456' + String(index).padStart(2, '0'));
  assert.equal((await get('/api/verify/batch', json({ codes: tooMany }))).status, 422);
  assert.equal((await get('/api/verify/batch', json({ codes: [] }))).status, 422);
});

test('pages reference assets with a content hash version', async (t) => {
  const get = await harness(t);
  for (const page of ['/', '/app']) {
    const html = (await get(page)).text;
    assert.doesNotMatch(html, /\?v=dev/, page);
    assert.match(html, /\?v=[a-f0-9]{12}"/, page);
  }
});

test('the pay check places an offer in an illustrative band', async (t) => {
  const get = await harness(t);
  const locations = JSON.parse((await get('/api/benchmark/locations')).text).locations;
  assert.ok(locations.some((location) => location.id === 'bengaluru'));
  const result = await get('/api/benchmark', json({ title: 'Senior Product Designer', location: 'Bangalore', annualPay: 1_300_000, experienceYears: 4 }));
  assert.equal(result.status, 200);
  const body = JSON.parse(result.text);
  assert.equal(body.roleFamily.id, 'design');
  assert.equal(body.location.id, 'bengaluru');
  assert.ok(['below', 'within', 'above'].includes(body.position));
  assert.match(body.disclaimer, /Illustrative/);
  assert.equal((await get('/api/benchmark', json({ title: 'Designer', annualPay: -1 }))).status, 422);
});

const negotiation = {
  offer: { title: 'Product Designer', company: 'Northline Studio', location: 'Bengaluru', annualPay: 1_200_000, currency: 'INR' },
  goals: { targetPay: 1_450_000, asks: ['joining-bonus'] },
  tone: 'warm',
};

async function appWith(t, options) {
  const app = createApp({ store: createStore(), secret, demoEnabled: true, ...options });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port;
}

test('the negotiation coach falls back to the built-in template', async (t) => {
  const get = await harness(t);
  const asks = JSON.parse((await get('/api/negotiate/asks')).text).asks;
  assert.ok(asks.some((ask) => ask.id === 'joining-bonus'));
  const result = await get('/api/negotiate', json(negotiation));
  assert.equal(result.status, 200);
  const body = JSON.parse(result.text);
  assert.equal(body.source, 'template');
  assert.match(body.email, /joining bonus/);
  assert.equal(body.benchmark.location.id, 'bengaluru');
  assert.equal((await get('/api/negotiate', json({ ...negotiation, goals: { asks: [] } }))).status, 422);
});

test('the negotiation coach uses the model when configured and recovers from its errors', async (t) => {
  const working = await appWith(t, { negotiator: async () => ({ subject: 'S', email: 'E', talkingPoints: ['P'], model: 'test-model' }) });
  const ok = await (await fetch(working + '/api/negotiate', json(negotiation))).json();
  assert.equal(ok.source, 'model');
  assert.equal(ok.model, 'test-model');

  const broken = await appWith(t, { negotiator: async () => { throw new Error('upstream down'); } });
  const fallback = await (await fetch(broken + '/api/negotiate', json(negotiation))).json();
  assert.equal(fallback.source, 'template');
  assert.match(fallback.notice, /template/);
});

test('community reports flag a sender in the scam check and admins can review them', async (t) => {
  const get = await harness(t);
  const options = JSON.parse((await get('/api/reports/options')).text);
  assert.ok(options.channels.length > 3 && options.reasons.length > 3);
  const cookie = await demoCookie(get, 'admin');
  const headers = { Cookie: cookie };
  const message = { text: 'Hello, we would like to offer you the analyst role. Please reply to confirm your interest.', sender: 'hr.recruit.team@gmail.com' };
  const flagged = JSON.parse((await get('/api/assess', { ...json(message, cookie) })).text);
  assert.ok(flagged.signals.some((signal) => signal.id === 'community_reports'), 'seeded demo reports flag the sender');

  const anonymous = JSON.parse((await get('/api/assess', json(message))).text);
  assert.ok(!anonymous.signals.some((signal) => signal.id === 'community_reports'), 'demo reports stay in the demo workspace');

  const created = await get('/api/reports', json({ sender: 'careers@brand-new-scam.example', reason: 'fake-company', channel: 'email' }, cookie));
  assert.equal(created.status, 201);
  const { report } = JSON.parse(created.text);
  assert.equal(report.key, undefined);
  assert.equal((await get('/api/reports')).status, 401);
  const queue = JSON.parse((await get('/api/reports', { headers })).text).reports;
  assert.ok(queue.some((item) => item.id === report.id));
  const reviewed = await get('/api/reports/' + report.id + '/review', json({ decision: 'confirm' }, cookie));
  assert.equal(JSON.parse(reviewed.text).report.status, 'confirmed');
  const confirmed = JSON.parse((await get('/api/assess', json({ ...message, sender: 'jobs@brand-new-scam.example' }, cookie))).text);
  assert.ok(confirmed.signals.some((signal) => signal.id === 'community_reports' && signal.weight === 40));
  assert.equal((await get('/api/reports/ffffffffffff/review', json({ decision: 'confirm' }, cookie))).status, 404);
  assert.equal((await get('/api/reports', json({ sender: 'nobody' }))).status, 422);
});

test('recruiters see recent activity across their offers, newest first', async (t) => {
  const get = await harness(t);
  assert.equal((await get('/api/activity')).status, 401);
  const cookie = await demoCookie(get);
  const { activity } = JSON.parse((await get('/api/activity?limit=3', { headers: { Cookie: cookie } })).text);
  assert.equal(activity.length, 3);
  assert.ok(activity[0].at >= activity[1].at && activity[1].at >= activity[2].at);
  assert.ok(activity.every((item) => item.code && item.type && !('candidateEmail' in item)));
  const candidate = await demoCookie(get, 'candidate');
  assert.equal((await get('/api/activity', { headers: { Cookie: candidate } })).status, 403);
});

test('the OpenAPI document covers every API route', async (t) => {
  const app = createApp({ store: createStore(), secret, demoEnabled: true });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const spec = await (await fetch('http://127.0.0.1:' + server.address().port + '/api/openapi.json')).json();
  assert.equal(spec.openapi, '3.1.0');
  const documented = new Set(Object.entries(spec.paths).flatMap(([path, operations]) => Object.keys(operations).map((method) => method + ' ' + path)));
  const actual = app.locals.apiRoutes.map(([method, path]) => method + ' ' + path.replace(/:(\w+)/g, '{$1}'));
  assert.ok(actual.length > 30);
  const missing = actual.filter((route) => !documented.has(route));
  assert.deepEqual(missing, []);
  const stale = [...documented].filter((route) => !actual.includes(route) && route !== 'get /healthz');
  assert.deepEqual(stale, []);
});

test('scripts and styles revalidate while fonts and images stay cached', async (t) => {
  const get = await harness(t);
  for (const asset of ['/app.js', '/js/core.js', '/styles.css']) {
    const response = await get(asset);
    assert.equal(response.status, 200, asset);
    assert.equal(response.headers.get('cache-control'), 'no-cache', asset);
  }
  assert.match((await get('/favicon.svg')).headers.get('cache-control'), /max-age=3600/);
});

test('Ask OfferTrust answers with built-in rules using the caller\'s own context', async (t) => {
  const get = await harness(t);
  const session = JSON.parse((await get('/api/session')).text);
  assert.equal(session.assistantModel, false);
  const verify = JSON.parse((await get('/api/assistant', json({ messages: [{ role: 'user', content: 'Is ' + session.sampleCode + ' genuine?' }] }))).text);
  assert.equal(verify.source, 'rules');
  assert.equal(verify.toolCalls[0].name, 'verify_offer');
  assert.ok(verify.actions.some((action) => action.href.startsWith('/verify?code=')));

  const anonymous = JSON.parse((await get('/api/assistant', json({ messages: [{ role: 'user', content: 'Summarise my offers please' }] }))).text);
  assert.match(anonymous.reply, /Sign in/);
  const cookie = await demoCookie(get);
  const recruiter = JSON.parse((await get('/api/assistant', json({ messages: [{ role: 'user', content: 'Summarise my offers please' }] }, cookie))).text);
  assert.match(recruiter.reply, /4 offers/);
  assert.equal((await get('/api/assistant', json({ messages: [] }))).status, 422);
});

test('Ask OfferTrust uses the model when configured and falls back to rules when it fails', async (t) => {
  const assistant = async (conversation, tools) => ({ reply: 'Model answer', calls: [{ name: 'verify_offer', input: {}, result: await tools.verify_offer({ code: 'OT-SAMPLE-D4A2194F7BC2D0' }) }], model: 'test-model' });
  const base = await appWith(t, { assistant });
  const ok = await (await fetch(base + '/api/assistant', json({ messages: [{ role: 'user', content: 'Hi' }] }))).json();
  assert.equal(ok.source, 'model');
  assert.equal(ok.toolCalls[0].summary, 'Northline Studio: verified');
  const broken = await appWith(t, { assistant: async () => { throw new Error('down'); } });
  const fallback = await (await fetch(broken + '/api/assistant', json({ messages: [{ role: 'user', content: 'hello' }] }))).json();
  assert.equal(fallback.source, 'rules');
  assert.match(fallback.notice, /built-in rules/);
});

test('assistant tools run with the caller\'s session and validate their inputs', async (t) => {
  let captured;
  const assistant = async (conversation, tools) => {
    captured = {
      verify: await tools.verify_offer({ code: 'OT-SAMPLE-D4A2194F7BC2D0' }),
      missing: await tools.verify_offer({ code: 'OT-ABCDEF123456-ABCDEF12345678' }),
      empty: await tools.verify_offer({}),
      scam: await tools.scam_check({ text: 'Pay a refundable registration fee of Rs 2500 today to confirm your seat.', sender: 'hr.recruit.team@gmail.com', offer_code: 'OT-SAMPLE-D4A2194F7BC2D0' }),
      pay: await tools.pay_check({ title: 'Product Designer', location: 'Bengaluru', annual_pay: 700000, currency: 'INR', experience_years: 3 }),
      offers: await tools.my_offers(),
      links: await tools.check_links({ text: 'See https://lnfosys.com/jobs', employer: 'Infosys' }),
      headers: await tools.check_email_headers({ headers: 'Authentication-Results: mx; spf=fail\nFrom: "HR" <hr@wipro-hr.top>' }),
    };
    return { reply: 'ok', calls: [], model: 'test-model' };
  };
  const base = await appWith(t, { assistant });
  const ask = (cookie) => fetch(base + '/api/assistant', json({ messages: [{ role: 'user', content: 'Run everything' }] }, cookie));

  await ask();
  assert.equal(captured.verify.found, true);
  assert.equal(captured.verify.result, 'verified');
  assert.deepEqual(captured.missing, { found: false, code: 'OT-ABCDEF123456-ABCDEF12345678' });
  assert.ok(captured.empty.error);
  assert.ok(captured.scam.signals.some((signal) => signal.label.includes('demo')));
  assert.equal(captured.scam.offerCode.result, 'verified');
  assert.equal(captured.pay.location.id, 'bengaluru');
  assert.deepEqual(captured.offers, { signedIn: false });
  assert.equal(captured.links.links[0].verdict, 'danger');
  assert.equal(captured.headers.from.domain, 'wipro-hr.top');
  assert.equal(captured.headers.level, 'high');

  const login = await fetch(base + '/api/demo', json({ role: 'candidate' }));
  const candidate = login.headers.get('set-cookie').split(';')[0];
  await ask(candidate);
  assert.equal(captured.offers.role, 'candidate');
  assert.ok(captured.offers.offers.every((offer) => !('candidateEmail' in offer) && !('amount' in offer)));
  assert.ok(captured.scam.signals.some((signal) => signal.label === 'Sender reported by other candidates'), 'demo reports apply in the demo workspace');

  const admin = (await fetch(base + '/api/demo', json({ role: 'admin' }, candidate))).headers.get('set-cookie').split(';')[0];
  await ask(admin);
  assert.equal(captured.offers.role, 'admin');
});

test('the link and email check routes inspect text and validate input', async (t) => {
  const get = await harness(t);
  assert.equal((await get('/inspect')).status, 200);
  const links = await get('/api/inspect/links', json({ text: 'Onboard at https://infosys-careers.top/start today', employer: 'Infosys' }));
  assert.equal(links.status, 200);
  assert.equal(JSON.parse(links.text).links[0].verdict, 'danger');
  assert.equal((await get('/api/inspect/links', json({ text: '' }))).status, 422);
  const headers = await get('/api/inspect/headers', json({ headers: 'Authentication-Results: mx; spf=fail; dmarc=fail\nFrom: "HR" <hr@wipro-hr.top>' }));
  assert.equal(headers.status, 200);
  assert.equal(JSON.parse(headers.text).level, 'high');
  assert.equal((await get('/api/inspect/headers', json({ headers: 'Subject: nothing to read here' }))).status, 422);
});

test('the scam check flags lookalike sender domains and dangerous links', async (t) => {
  const get = await harness(t);
  const result = JSON.parse((await get('/api/assess', json({
    text: 'Your interview with HR went well. Download the onboarding app from http://203.0.113.9/offer.apk to continue.',
    sender: 'talent@lnfosys.com', employer: 'Infosys',
  }))).text);
  const found = result.signals.map((signal) => signal.id);
  assert.ok(found.includes('lookalike_domain'));
  assert.ok(found.includes('dangerous_link'));
  assert.equal(result.level, 'high');
});

test('a candidate can check the sample offer letter file without uploading it', async (t) => {
  const { readFile } = await import('node:fs/promises');
  const { createHash } = await import('node:crypto');
  const get = await harness(t);
  const code = JSON.parse((await get('/api/session')).text).sampleCode;
  assert.equal(JSON.parse((await get('/api/verify/' + code)).text).receipt.letterRegistered, true);
  const letter = await readFile(new URL('../public/samples/northline-offer-letter.txt', import.meta.url));
  const sha256 = createHash('sha256').update(letter).digest('hex');
  const match = JSON.parse((await get('/api/verify/' + code + '/letter', json({ sha256: sha256.toUpperCase() }))).text);
  assert.deepEqual({ registered: match.registered, match: match.match, result: match.result }, { registered: true, match: true, result: 'verified' });
  const edited = createHash('sha256').update(Buffer.concat([letter, Buffer.from(' ')])).digest('hex');
  assert.equal(JSON.parse((await get('/api/verify/' + code + '/letter', json({ sha256: edited }))).text).match, false);
  assert.equal((await get('/api/verify/' + code + '/letter', json({ sha256: 'not-a-hash' }))).status, 422);
  assert.equal((await get('/api/verify/OT-ABCDEF123456-ABCDEF12345678/letter', json({ sha256 }))).status, 404);
  assert.equal((await get('/samples/northline-offer-letter.txt')).status, 200);
});

test('scam trends are public and include a demo visitor\'s own reports', async (t) => {
  const get = await harness(t);
  assert.equal((await get('/trends')).status, 200);
  const anonymous = JSON.parse((await get('/api/reports/trends')).text);
  assert.equal(anonymous.totals.reports, 0);
  assert.equal(anonymous.includesDemo, false);
  const cookie = await demoCookie(get, 'candidate');
  const demo = JSON.parse((await get('/api/reports/trends', { headers: { Cookie: cookie } })).text);
  assert.equal(demo.includesDemo, true);
  assert.ok(demo.totals.reports >= 3);
  assert.ok(demo.reasons.some((reason) => reason.id === 'upfront-fee'));
});
