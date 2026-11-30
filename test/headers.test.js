import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeHeaders, authResults, parseAddress, parseHeaders } from '../src/headers.js';

const spoofed = `Received: from unknown (HELO vps) ([198.51.100.9])
Authentication-Results: mx.example.test;
       spf=fail smtp.mailfrom=wipro.com;
       dkim=none;
       dmarc=fail header.from=wipro.com
From: "careers@wipro.com" <noreply@wipro-hr.top>
Reply-To: wiprojobs2026@gmail.com
Subject: URGENT joining fee`;

const genuine = `Received: from mail.northline.example (mail.northline.example [203.0.113.5])
Authentication-Results: mx.example.test; spf=pass smtp.mailfrom=northline.example; dkim=pass header.d=northline.example; dmarc=pass header.from=northline.example
From: Arjun Mehta <arjun@northline.example>
Return-Path: <bounce@northline.example>
Subject: Interview schedule`;

const freemail = `Authentication-Results: mx.google.com;
       dkim=pass header.i=@gmail.com header.s=20230601;
       spf=pass smtp.mailfrom=tcs.hr.desk@gmail.com;
       dmarc=pass header.from=gmail.com
From: "TCS HR Team" <tcs.hr.desk@gmail.com>
Reply-To: onboarding@tcs-careers.co
Subject: Offer letter`;

const ids = (result) => result.findings.map((finding) => finding.id);

test('headers are unfolded and addresses parsed', () => {
  const headers = parseHeaders('Subject: Hello\n  world\nFrom: A <a@example.com>\n\nBody: ignored');
  assert.deepEqual(headers.get('subject'), ['Hello world']);
  assert.equal(headers.has('body'), false);
  assert.deepEqual(parseHeaders('\r\n\nFrom: a@example.com\r\n \r\nBody: ignored').get('from'), ['a@example.com']);
  assert.deepEqual(parseAddress('"Priya N" <Priya@Example.com>'), { name: 'Priya N', address: 'priya@example.com', domain: 'example.com' });
  assert.equal(parseAddress('nobody'), null);
  assert.equal(parseAddress(undefined), null);
  const fallback = authResults(parseHeaders('Received-SPF: SoftFail (domain does not designate)\nDKIM-Signature: v=1; d=example.com; s=a\nFrom: a@example.com'));
  assert.deepEqual(fallback, { spf: 'softfail', dkim: 'unverified', dmarc: null, dkimDomains: ['example.com'], present: false });
});

test('a spoofed employer email is high risk with every trick named', () => {
  const result = analyzeHeaders({ headers: spoofed });
  assert.equal(result.level, 'high');
  assert.equal(result.score, 100);
  for (const id of ['spf_fail', 'dmarc_fail', 'lookalike_sender', 'display_spoof', 'reply_to_mismatch', 'dkim_none']) assert.ok(ids(result).includes(id), id);
  assert.equal(result.replyTo.address, 'wiprojobs2026@gmail.com');
  assert.equal(result.hops, 1);
});

test('a genuine corporate email passes with aligned checks', () => {
  const result = analyzeHeaders({ headers: genuine });
  assert.equal(result.level, 'low');
  assert.equal(result.score, 0);
  assert.deepEqual(ids(result).sort(), ['dkim_aligned', 'dmarc_pass', 'spf_pass']);
  assert.match(result.verdict, /line up with northline\.example/);
});

test('passing checks on a free mailbox earn no credit', () => {
  const result = analyzeHeaders({ headers: freemail });
  assert.equal(result.level, 'high');
  assert.ok(ids(result).includes('brand_name_mismatch'));
  assert.ok(ids(result).includes('reply_to_lookalike'));
  assert.ok(result.findings.filter((finding) => finding.severity === 'good').every((finding) => /Proves only/.test(finding.detail)));
  assert.deepEqual(result.auth.dkimDomains, ['gmail.com']);
});

test('missing authentication, soft fails and unaligned signatures are explained', () => {
  const bare = analyzeHeaders({ headers: 'From: "Recruitment Desk" <jobs.desk@yahoo.com>\nSubject: Offer' });
  assert.ok(ids(bare).includes('no_auth'));
  assert.ok(ids(bare).includes('freemail_recruiter'));
  const mixed = analyzeHeaders({ headers: 'Authentication-Results: mx; spf=softfail; dkim=pass header.d=mailer.example; dmarc=none\nFrom: hr@northline.example\nReturn-Path: <x@mailer.example>\nReply-To: hr@other.example' });
  for (const id of ['spf_softfail', 'dkim_unaligned', 'return_path_mismatch', 'reply_to_mismatch']) assert.ok(ids(mixed).includes(id), id);
  const broken = analyzeHeaders({ headers: 'Authentication-Results: mx; spf=neutral; dkim=fail header.d=northline.example\nFrom: hr@northline.example' });
  assert.ok(ids(broken).includes('dkim_fail'));
  const unsigned = analyzeHeaders({ headers: 'Authentication-Results: mx; spf=pass; dmarc=pass\nFrom: hr@northline.example' });
  assert.ok(ids(unsigned).includes('dkim_none'));
});

test('header input is validated', () => {
  assert.throws(() => analyzeHeaders([]), /object/);
  assert.throws(() => analyzeHeaders({ headers: 'short' }), /at least 20/);
  assert.throws(() => analyzeHeaders({ headers: 'x'.repeat(20001) }), /20000/);
  assert.throws(() => analyzeHeaders({ headers: 'Subject: no sender here at all\nDate: today' }), /No From address/);
});
