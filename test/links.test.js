import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editDistance, extractLinks, inspectLink, inspectLinks, lookalikeBrand, officialBrand, registrableDomain } from '../src/links.js';

const ids = (text, employer) => inspectLink(extractLinks(text)[0], { employer }).findings.map((finding) => finding.id);

test('registrable domains respect two-part country suffixes', () => {
  assert.equal(registrableDomain('careers.example.co.in'), 'example.co.in');
  assert.equal(registrableDomain('jobs.example.com'), 'example.com');
  assert.equal(registrableDomain('example.com'), 'example.com');
  assert.equal(editDistance('infosys', 'infosis'), 1);
  assert.equal(editDistance('', 'abc'), 3);
});

test('lookalike employer domains are caught and official domains are not', () => {
  for (const [host, brand] of [
    ['infosys-careers.top', 'infosys'], ['lnfosys.com', 'infosys'], ['rnicrosoft.com', 'microsoft'],
    ['tcs.jobs-portal.netlify.app', 'tcs'], ['amazonhiring.in', 'amazon'], ['wipro.co', 'wipro'], ['accentrue.com', 'accenture'],
  ]) assert.equal(lookalikeBrand(host), brand, host);
  for (const host of ['careers.google.com', 'www.naukri.com', 'infosys.com', 'amazon.jobs', 'tomato.com', 'apply.workable.com', 'mybucket.s3.amazonaws.com']) {
    assert.equal(lookalikeBrand(host), null, host);
  }
  assert.equal(officialBrand('in.linkedin.com'), 'linkedin');
  assert.equal(officialBrand('www.google.co.in'), 'google');
  assert.equal(officialBrand('amazon.de'), 'amazon');
  assert.equal(lookalikeBrand('amazon.co.uk'), null);
  assert.equal(lookalikeBrand('tcs.co.in'), 'tcs', 'only global brands get country sites');
  assert.equal(lookalikeBrand('google.xyz'), 'google');
  assert.equal(officialBrand('linkedin.com.evil.top'), null);
});

test('each link trick is named', () => {
  assert.deepEqual(ids('https://infosys.com@evil.example/login'), ['userinfo']);
  assert.ok(ids('http://203.0.113.9/form').includes('ip_host'));
  assert.ok(ids('https://xn--nfosys-q9a.com/jobs').includes('punycode'));
  assert.ok(ids('https://files.example.org/offer-letter.apk').includes('download'));
  assert.deepEqual(ids('bit.ly/3abc'), ['shortener']);
  assert.ok(ids('https://northline-jobs.web.app/apply').includes('free_host'));
  assert.ok(ids('https://northline-hiring.xyz').includes('risky_tld'));
  assert.ok(ids('http://northline.example/jobs').includes('not_https'));
  assert.deepEqual(ids('https://www.naukri.com/job/123'), ['official']);
  assert.deepEqual(ids('https://jobs.lever.co/acme', 'Northline Studio'), ['employer_mismatch']);
  assert.deepEqual(ids('https://careers.northline.example/role', 'Northline Studio'), []);
});

test('links are extracted from prose without email domains or duplicates', () => {
  const links = extractLinks('Write to hr@infosys-careers.top or see www.example.com/jobs, www.example.com/jobs and https://example.org.');
  assert.deepEqual(links.map((link) => link.text), ['www.example.com/jobs', 'https://example.org']);
  assert.equal(extractLinks(Array.from({ length: 20 }, (_, index) => `https://site${index}.example.com`).join(' ')).length, 12);
});

test('inspectLinks summarises a message and validates input', () => {
  const result = inspectLinks({ text: 'Apply at https://infosys-careers.top/apply or https://www.naukri.com/job/1 and bit.ly/x1', employer: 'Infosys' });
  assert.deepEqual(result.summary, { danger: 1, caution: 1, ok: 1 });
  assert.match(result.verdict, /1 of 3 links/);
  assert.equal(inspectLinks({ text: 'No links in this message at all.' }).links.length, 0);
  assert.match(inspectLinks({ text: 'https://careers.google.com' }).verdict, /No common link tricks/);
  assert.throws(() => inspectLinks(null), /object/);
  assert.throws(() => inspectLinks({ text: '' }), /Paste/);
  assert.throws(() => inspectLinks({ text: 'x'.repeat(6001) }), /6000/);
  assert.throws(() => inspectLinks({ text: 'https://a.example', employer: 5 }), /employer/);
});
