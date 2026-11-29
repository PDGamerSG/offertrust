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
