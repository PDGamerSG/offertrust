import { html, icon, pageHeading } from './core.js';

export const linkExample = {
  text: 'Congratulations on clearing the first round! Complete onboarding at https://infosys-careers.top/onboard and install our HR app from https://hr-onboard.in/files/offer-letter.apk. Status updates: bit.ly/infy-status. Official listing: https://www.naukri.com/job-listings-12345',
  employer: 'Infosys',
};

export const headerExample = `Received: from unknown (HELO vps-21) ([198.51.100.9])
        by mx.example.test with ESMTP id 4f2a
Authentication-Results: mx.example.test;
       spf=fail smtp.mailfrom=wipro.com;
       dkim=none;
       dmarc=fail header.from=wipro.com
Return-Path: <bounce@mailer-77.top>
From: "careers@wipro.com" <noreply@wipro-hr.top>
Reply-To: wiprojobs2026@gmail.com
Subject: URGENT: complete joining formalities today
Date: Mon, 30 Nov 2026 10:12:00 +0530`;

const verdictCopy = { danger: 'Dangerous', caution: 'Caution', ok: 'No tricks found' };
const severityCopy = { high: 'High risk', medium: 'Medium risk', low: 'Low risk', good: 'Reassuring' };
const authCopy = { pass: 'Pass', fail: 'Fail', softfail: 'Soft fail', none: 'None', neutral: 'Neutral', unverified: 'Not checked', temperror: 'Error', permerror: 'Error' };

function findingList(findings) {
  return html`<ul class="signals">${findings.map((finding) => html`<li class="signal ${finding.severity}">
    <span class="signal-tag">${severityCopy[finding.severity]}</span>
    <div><strong>${finding.label}</strong>${finding.detail && html`<p>${finding.detail}</p>`}</div></li>`)}</ul>`;
}

export function linksView(result) {
  const level = result.summary.danger ? 'high' : result.summary.caution ? 'medium' : 'low';
  return html`<section class="panel assessment ${level}" aria-labelledby="links-title">
    <div class="assessment-head">
      <div class="risk-score"><strong>${result.links.length}</strong><span>${result.links.length === 1 ? 'link' : 'links'}</span></div>
      <div><span class="risk-chip ${level}">${result.summary.danger ? result.summary.danger + ' dangerous' : result.summary.caution ? result.summary.caution + ' need caution' : 'No tricks found'}</span>
        <h2 id="links-title">${result.verdict}</h2></div>
    </div>
    ${result.links.length > 0 && html`<ol class="link-list">${result.links.map((link) => html`<li class="link-item ${link.verdict}">
      <div class="link-head"><span class="result-chip ${link.verdict === 'ok' ? 'verified' : link.verdict === 'caution' ? 'expired' : 'revoked'}">${verdictCopy[link.verdict]}</span>
        <code class="link-host">${link.host}</code></div>
      <p class="link-text">${link.link}</p>
      ${link.findings.length > 0 ? findingList(link.findings) : html`<p class="muted-line">No common tricks. Confirm ${link.domain} belongs to the employer before signing in.</p>`}
    </li>`)}</ol>`}
    <p class="help">Links are read as text and never opened. To be safe, type the employer's address into your browser yourself.</p>
  </section>`;
}

function authRow(label, value, description) {
  const tone = value === 'pass' ? 'ok' : ['fail', 'softfail', 'permerror', 'temperror'].includes(value) ? 'bad' : 'neutral';
  return html`<div class="auth-cell ${tone}"><dt>${label}</dt><dd><strong>${authCopy[value] ?? 'Missing'}</strong><span>${description}</span></dd></div>`;
}

export function headersView(result) {
  const tone = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }[result.level];
  return html`<section class="panel assessment ${result.level}" aria-labelledby="headers-title">
    <div class="assessment-head">
      <div class="risk-score"><strong>${result.score}</strong><span>/100</span></div>
      <div><span class="risk-chip ${result.level}">${tone}</span><h2 id="headers-title">${result.verdict}</h2></div>
    </div>
    <dl class="sender-grid">
      <div><dt>From</dt><dd>${result.from.name && html`<span>${result.from.name}</span>`}<code>${result.from.address}</code></dd></div>
      ${result.replyTo && html`<div><dt>Replies go to</dt><dd><code>${result.replyTo.address}</code></dd></div>`}
      ${result.returnPath && html`<div><dt>Bounces go to</dt><dd><code>${result.returnPath.address}</code></dd></div>`}
      ${result.subject && html`<div><dt>Subject</dt><dd>${result.subject}</dd></div>`}
    </dl>
    <dl class="auth-grid">
      ${authRow('SPF', result.auth.spf, 'Is the sending server allowed to send for the domain?')}
      ${authRow('DKIM', result.auth.dkim, result.auth.dkimDomains.length ? 'Signed by ' + result.auth.dkimDomains.join(', ') : 'Was the message signed by the domain?')}
      ${authRow('DMARC', result.auth.dmarc, 'Does the From domain accept this message as its own?')}
    </dl>
    <h3>What the headers show</h3>
    ${result.findings.length > 0 ? findingList(result.findings) : html`<p class="muted-line">No sender problems found.</p>`}
    <p class="help">${result.hops} mail ${result.hops === 1 ? 'server' : 'servers'} handled this message. Results come from your email provider's own checks, copied in the headers.</p>
  </section>`;
}

export function inspectPage() {
  return html`
    ${pageHeading('Link and email check', 'Check the links in a recruiter message, or read an email\'s headers to see who really sent it. Nothing is opened or stored.')}
    <div class="inspect-grid">
      <section class="panel form-panel" aria-labelledby="links-form-title">
        <div class="panel-head"><div><h2 id="links-form-title">${icon('link', 19)} Check links</h2><p>Spot lookalike employer domains, hidden destinations, short links, and app downloads.</p></div></div>
        <form data-form="links">
          <label>Message or links <textarea name="text" rows="6" required maxlength="6000" placeholder="Paste the message, or one link per line" spellcheck="false"></textarea></label>
          <label>Company the links claim to be from (optional) <input name="employer" maxlength="200" placeholder="Company name"></label>
          <p class="form-error" role="alert" hidden></p>
          <div class="form-actions">
            <button class="button secondary" type="button" data-action="inspect-example" data-kind="links">Load an example</button>
            <button class="button primary" type="submit">${icon('search', 17)} Check links</button>
          </div>
        </form>
        <div id="links-result" aria-live="polite"></div>
      </section>
      <section class="panel form-panel" aria-labelledby="headers-form-title">
        <div class="panel-head"><div><h2 id="headers-form-title">${icon('message', 19)} Check email headers</h2><p>In Gmail open the message menu and choose <strong>Show original</strong>; in Outlook choose <strong>View message source</strong>. Copy the header block.</p></div></div>
        <form data-form="headers">
          <label>Raw email headers <textarea name="headers" rows="6" required minlength="20" maxlength="20000" placeholder="Received: from …&#10;Authentication-Results: …&#10;From: …" spellcheck="false"></textarea></label>
          <p class="form-error" role="alert" hidden></p>
          <div class="form-actions">
            <button class="button secondary" type="button" data-action="inspect-example" data-kind="headers">Load an example</button>
            <button class="button primary" type="submit">${icon('shield', 17)} Check sender</button>
          </div>
        </form>
        <div id="headers-result" aria-live="polite"></div>
      </section>
    </div>`;
}
