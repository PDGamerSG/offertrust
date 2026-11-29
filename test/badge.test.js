import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeXml, verificationBadge, verificationQr } from '../src/badge.js';

test('badges label each verification result', () => {
  assert.match(verificationBadge('verified'), /Verified/);
  assert.match(verificationBadge('revoked'), /Revoked/);
  assert.match(verificationBadge('integrity-failed'), /Tampered/);
  assert.match(verificationBadge('something-else'), /Not found/);
  assert.match(verificationBadge('verified'), /^<svg[^>]+role="img"/);
});

test('badge text is XML escaped', () => {
  assert.equal(escapeXml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
});

test('QR codes encode only http links', async () => {
  const svg = await verificationQr('https://offertrust.example/verify?code=OT-SAMPLE-D4A2194F7BC2D0');
  assert.match(svg, /^<svg/);
  await assert.rejects(verificationQr('javascript:alert(1)'), (error) => error.status === 422);
});
