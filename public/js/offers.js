import { api, badge, date, empty, events, html, icon, initials, money, pageHeading, percent, postmark, relativeTime, state, statuses } from './core.js';
import { badgeSnippet } from './verification.js';

function replyWindow(offer) {
  const time = html`<time datetime="${offer.expiresOn}">${date(offer.expiresOn)}</time>`;
  if (offer.status !== 'issued') return time;
  const days = daysUntil(offer.expiresOn);
  const left = days < 0 ? 'Deadline passed' : days === 0 ? 'Due today' : days + (days === 1 ? ' day left' : ' days left');
  return html`<span class="reply-window ${days <= 3 && 'soon'}">${time}
    <progress max="30" value="${Math.max(0, Math.min(30, days))}" aria-label="${left}">${left}</progress><small>${left}</small></span>`;
}

export function offerTable(offers) {
  if (!offers.length) return empty('No matching offers', 'New offers and matching search results appear here.');
  return html`<table class="offers-table">
    <caption class="sr-only">Recruitment offers</caption>
    <thead><tr><th scope="col" class="col-code">Offer code</th><th scope="col">Candidate</th><th scope="col" class="col-role">Position</th><th scope="col">Status</th><th scope="col" class="col-deadline">Reply by</th><th scope="col"><span class="sr-only">Details</span></th></tr></thead>
    <tbody>${offers.map((offer) => html`<tr>
      <td class="col-code"><span class="offer-code">${offer.code}</span></td>
      <td><a class="candidate-cell" href="/offers/${offer.code}" data-link>
        <span class="candidate-avatar" aria-hidden="true">${initials(offer.candidateName)}</span>
        <span><strong>${offer.candidateName}</strong><small>${offer.candidateEmail}</small></span>
      </a></td>
      <td class="col-role"><span class="cell-main">${offer.title}</span><small>${offer.employmentType} · ${offer.workMode}</small></td>
      <td>${badge(offer.status)}</td>
      <td class="col-deadline">${replyWindow(offer)}</td>
      <td><a class="row-arrow" href="/offers/${offer.code}" data-link aria-label="Open offer for ${offer.candidateName}">${icon('chevron', 17)}</a></td>
    </tr>`)}</tbody>
  </table>`;
}

export function nudgeList(nudges = []) {
  return html`<ul class="nudges">${nudges.map((nudge) => html`<li class="nudge ${nudge.tone}">
    <span class="nudge-tone">${nudge.tone === 'warning' ? 'Action' : nudge.tone === 'success' ? 'All clear' : 'Note'}</span>
    <span>${nudge.message}</span>
    ${nudge.code && html`<a class="text-link" href="/offers/${nudge.code}" data-link>Open</a>`}
  </li>`)}</ul>`;
}

export function insightsPage(insights) {
  const totals = insights.totals ?? {};
  const decided = (totals.accepted ?? 0) + (totals.declined ?? 0);
  const funnel = [
    ['Drafts', totals.draft ?? 0], ['Awaiting reply', totals.issued ?? 0], ['Accepted', totals.accepted ?? 0],
    ['Declined', totals.declined ?? 0], ['Expired', totals.expired ?? 0], ['Revoked', totals.revoked ?? 0],
  ];
  const max = Math.max(1, ...funnel.map(([, value]) => value));
  return html`
    ${pageHeading('Hiring insights', 'Decisions, response times, and what needs your attention next.')}
    <section class="stats" aria-label="Hiring metrics">
      <div class="stat"><span class="stat-icon mint">${icon('file', 20)}</span><div><span>All offers</span><strong>${totals.all ?? 0}</strong></div></div>
      <div class="stat"><span class="stat-icon mint">${icon('circleCheck', 20)}</span><div><span>Acceptance rate</span><strong>${percent(insights.acceptanceRate)}</strong></div></div>
      <div class="stat"><span class="stat-icon sand">${icon('clock', 20)}</span><div><span>Median reply time</span><strong>${insights.medianResponseHours === null || insights.medianResponseHours === undefined ? '—' : insights.medianResponseHours + ' h'}</strong></div></div>
      <div class="stat"><span class="stat-icon lilac">${icon('warning', 20)}</span><div><span>Expiring in 7 days</span><strong>${insights.expiringSoon?.length ?? 0}</strong></div></div>
    </section>
    <div class="insight-grid">
      <section class="panel insight-panel" aria-labelledby="next-title">
        <div class="panel-head"><div><h2 id="next-title">Next best actions</h2><p>Ranked by urgency from your live offer data.</p></div></div>
        ${nudgeList(insights.nudges)}
      </section>
      <section class="panel insight-panel" aria-labelledby="funnel-title">
        <div class="panel-head"><div><h2 id="funnel-title">Offer pipeline</h2><p>${decided} decided of ${totals.all ?? 0} offers.</p></div></div>
        <dl class="funnel">${funnel.map(([label, value]) => html`<div><dt>${label}</dt><dd><meter min="0" max="${max}" value="${value}">${value}</meter><b>${value}</b></dd></div>`)}</dl>
      </section>
    </div>
    <section class="panel insight-panel" aria-labelledby="expiring-title">
      <div class="panel-head"><div><h2 id="expiring-title">Expiring soon</h2><p>Issued offers whose reply deadline falls within a week.</p></div></div>
      ${insights.expiringSoon?.length ? html`<ul class="expiring">${insights.expiringSoon.map((item) => html`<li>
        <a class="text-link" href="/offers/${item.code}" data-link>${item.candidateName}</a><span>${item.position}</span>
        <strong>${item.daysLeft <= 0 ? 'Due today' : item.daysLeft + (item.daysLeft === 1 ? ' day left' : ' days left')}</strong></li>`)}</ul>`
        : html`<p class="muted-line">No offers expire this week.</p>`}
    </section>`;
}

export function activityFeed(activity = []) {
  if (!activity.length) return null;
  return html`<section class="panel activity-panel" aria-labelledby="activity-title">
    <div class="panel-head"><div><h2 id="activity-title">Recent activity</h2><p>Latest changes across your offers.</p></div></div>
    <ol class="activity-list">${activity.map((item) => html`<li>
      <span class="activity-dot ${item.type}" aria-hidden="true"></span>
      <div><a class="text-link" href="/offers/${item.code}" data-link>${item.candidateName}</a> · ${events[item.type] ?? item.type}
        <small>${item.title} · ${item.by} · <time datetime="${item.at}" title="${date(item.at, true)} UTC">${relativeTime(item.at)}</time></small></div>
    </li>`)}</ol>
  </section>`;
}

export function domainPanel(domain) {
  if (!domain) return null;
  if (domain.verifiedAt) {
    return html`<div class="notice domain-ok" role="status">${icon('shield')} <div><strong>${domain.domain} is verified</strong>
      <p>Your receipts show this domain, and the scam check trusts messages sent from it for your offer codes.</p></div></div>`;
  }
  if (!domain.eligible) {
    return html`<div class="notice" role="status">${icon('building')} <div><strong>Domain verification unavailable</strong>
      <p>Register with a work email on your company domain to prove you control it.</p></div></div>`;
  }
  return html`<section class="panel domain-panel" aria-labelledby="domain-title">
    <div class="panel-head"><div><h2 id="domain-title">${icon('link', 19)} Verify ${domain.domain}</h2>
      <p>Add this DNS TXT record at your domain provider, then check it. Candidates will see the verified domain on every receipt.</p></div></div>
    <dl class="dns-record">
      <div><dt>Type</dt><dd><code>${domain.type}</code></dd></div>
      <div><dt>Name</dt><dd><code>${domain.name}</code> <button class="button ghost compact" type="button" data-action="copy" data-copy="${domain.name}">Copy</button></dd></div>
      <div><dt>Value</dt><dd><code>${domain.value}</code> <button class="button ghost compact" type="button" data-action="copy" data-copy="${domain.value}">Copy</button></dd></div>
    </dl>
    <div class="form-actions start"><button class="button primary compact" type="button" data-action="domain-check">${icon('search', 16)} Check DNS now</button></div>
    <p class="help" id="domain-status" role="status"></p>
  </section>`;
}

export function dashboard(offers, insights, activity, domain = null) {
  state.offers = offers;
  const actor = state.actor;
  const statusesToCount = [
    ['file', 'All offers', offers.length, 'mint'],
    ['clock', 'Awaiting reply', offers.filter((o) => o.status === 'issued').length, 'sand'],
    ['circleCheck', 'Accepted', offers.filter((o) => o.status === 'accepted').length, 'mint'],
    ['pen', 'Drafts', offers.filter((o) => o.status === 'draft').length, 'lilac'],
  ];
  const create = html`<a class="button secondary" href="/api/offers/export" download>${icon('file', 18)} Export CSV</a>
    ${actor.issuerStatus === 'verified' && html`<a class="button primary" href="/offers/new" data-link>${icon('plus', 19)} New offer</a>`}`;
  return html`
    ${pageHeading('Recruitment offers', 'Manage offers and track every candidate decision.', create)}
    ${actor.issuerStatus !== 'verified' && html`<div class="notice" role="status">${icon('building')} <div><strong>${actor.issuerStatus === 'rejected' ? 'Employer verification declined' : 'Employer verification pending'}</strong><p>You can issue offers once your employer is approved.</p></div><button class="button compact secondary" type="button" data-action="refresh">Refresh</button></div>`}
    ${domainPanel(domain)}
    <section class="stats" aria-label="Offer counts">
      ${statusesToCount.map(([, label, value]) => html`<div class="stat"><div><span>${label}</span><strong>${value}</strong></div></div>`)}
    </section>
    <div class="dashboard-pair">
    ${insights?.nudges?.length > 0 && html`<section class="panel nudge-panel" aria-labelledby="nudge-title"><div class="panel-head"><div><h2 id="nudge-title">Next best actions</h2><p>From your live offers. <a class="text-link" href="/insights" data-link>See all insights</a></p></div></div>${nudgeList(insights.nudges.slice(0, 3))}</section>`}
    ${activityFeed(activity)}
    </div>
    <section class="panel offer-panel" aria-labelledby="recent-title">
      <div class="panel-head"><div><h2 id="recent-title">Recent offers</h2><p>Search by candidate name, email, or position.</p></div>
        <div class="list-controls" data-offer-filters>
          <label class="search-field"><span class="sr-only">Search offers</span>${icon('search', 17)}<input type="search" placeholder="Search offers" data-search></label>
          <label><span class="sr-only">Filter offers by status</span><select data-status><option value="">All statuses</option>
            ${['draft', 'issued', 'accepted', 'declined', 'expired', 'revoked'].map((status) => html`<option value="${status}">${statuses[status]}</option>`)}
          </select></label>
        </div>
      </div>
      <p class="sr-only" role="status" id="offer-count"></p>
      <div id="offer-table" class="table-wrap">${offerTable(offers)}</div>
    </section>`;
}

export function options(values, selected) {
  return values.map((value) => html`<option ${value === selected && html`selected`}>${value}</option>`);
}

export function offerForm(offer) {
  const back = offer ? '/offers/' + offer.code : '/offers';
  return html`<a class="back-link" data-link href="${back}">${icon('back', 17)} ${offer ? 'Offer details' : 'Recruitment offers'}</a>
    ${pageHeading(offer ? 'Edit draft' : 'Create an offer', 'Add the terms your candidate will review.')}
    <form class="panel form-panel" data-form="offer" data-code="${offer?.code}">
      <section class="form-section"><h2>Candidate</h2><div class="form-grid">
        <label>Full name <input name="candidateName" value="${offer?.candidateName}" required minlength="2" maxlength="90" autocomplete="off"></label>
        <label>Email address <input name="candidateEmail" value="${offer?.candidateEmail}" type="email" required maxlength="160" autocomplete="off"></label>
      </div></section>
      <section class="form-section"><h2>Offer terms</h2><div class="form-grid">
        <label>Job title <input name="title" value="${offer?.title}" required minlength="2" maxlength="90"></label>
        <label>Work location <input name="location" value="${offer?.location}" placeholder="City, country" required minlength="2" maxlength="90"></label>
        <label>Work mode <select name="workMode">${options(['Hybrid', 'On-site', 'Remote'], offer?.workMode)}</select></label>
        <label>Employment type <select name="employmentType">${options(['Full-time', 'Part-time', 'Contract', 'Internship'], offer?.employmentType)}</select></label>
        <label>Annual salary <input name="amount" type="number" min="1" max="100000000" value="${offer?.amount}" required></label>
        <label>Currency <select name="currency">${options(['INR', 'USD', 'EUR', 'GBP', 'CAD'], offer?.currency)}</select></label>
        <label>Start date <input name="startDate" type="date" value="${offer?.startDate}" required></label>
        <label>Reply deadline <input name="expiresOn" type="date" value="${offer?.expiresOn}" required aria-describedby="deadline-help"></label>
      </div><p class="help" id="deadline-help">The offer stays open through 23:59 UTC on the reply deadline.</p>
      <label class="notes-label">Offer notes <span class="muted">(optional)</span><textarea name="notes" rows="4" maxlength="1000">${offer?.notes}</textarea></label></section>
      <section class="form-section"><h2>Offer letter <span class="muted">(optional)</span></h2>
        <p class="help" id="letter-help">Choose the letter file you will send. Only its SHA-256 fingerprint is stored and signed into the offer when you issue it, so candidates can prove their copy is unaltered.</p>
        <input type="hidden" name="letterHash" value="${offer?.letterHash}">
        <div class="letter-pick">
          <label class="file-pick">Letter file <input type="file" data-letter-file aria-describedby="letter-help letter-status"></label>
          ${offer?.letterHash && html`<button class="button ghost compact" type="button" data-action="letter-clear">Remove letter</button>`}
        </div>
        <p class="letter-status" id="letter-status" role="status">${offer?.letterHash ? html`Registered fingerprint <code>${offer.letterHash.slice(0, 16)}…</code>` : 'No letter attached.'}</p>
      </section>
      <p class="form-error" role="alert" hidden></p>
      <div class="form-actions"><a class="button secondary" href="${back}" data-link>Cancel</a><button class="button primary" type="submit">${offer ? 'Save changes' : 'Save draft'}</button></div>
    </form>`;
}

export function auditChip(audit) {
  if (!audit) return null;
  if (!audit.recorded) return html`<span class="audit-chip neutral">${icon('fingerprint', 14)} Chain not recorded</span>`;
  return audit.intact
    ? html`<span class="audit-chip ok">${icon('fingerprint', 14)} Timeline intact</span>`
    : html`<span class="audit-chip bad">${icon('warning', 14)} Timeline altered</span>`;
}

export function auditView(report) {
  return html`<ol class="audit-chain">${report.entries.map((entry) => html`<li>
    <span class="audit-index">${entry.index + 1}</span>
    <div><strong>${events[entry.type] ?? entry.type}</strong><code title="${entry.hash}">${entry.hash.slice(0, 16)}…</code></div>
  </li>`)}</ol>
  <p class="audit-head">Chain head <code>${report.head.slice(0, 24)}…</code>${report.recorded ? html` · ${report.intact ? 'matches the stored head' : 'does not match the stored head'}` : ''}</p>`;
}

export function timeline(offer, audit) {
  return html`<section class="panel timeline-panel"><div class="timeline-head"><h2>Offer activity</h2>${auditChip(audit)}</div>
  ${audit?.recorded && html`<details class="audit-details" data-audit="${offer.code}"><summary>How this timeline is protected</summary>
    <p>Each event is chained to the previous one with SHA-256. Editing, removing, or reordering any event changes every hash after it, so the stored chain head no longer matches.</p>
    <div class="audit-body"><button class="button secondary compact" type="button" data-action="audit" data-code="${offer.code}">${icon('fingerprint', 16)} Show hash chain</button></div>
  </details>`}
  <ol class="timeline">
    ${offer.events.map((event) => html`<li><span class="timeline-icon">${icon(event.type === 'created' || event.type === 'updated' ? 'pen' : 'check', 15)}</span>
      <div><strong>${events[event.type]}</strong><p>${event.by} · <time datetime="${event.at}">${date(event.at, true)} UTC</time></p></div></li>`)}
    ${offer.status === 'expired' && html`<li><span class="timeline-icon">${icon('clock', 15)}</span><div><strong>Reply deadline passed</strong><p>${date(offer.expiresOn)} · 23:59 UTC</p></div></li>`}
  </ol></section>`;
}

function daysUntil(day) {
  const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
  return Math.round((new Date(day + 'T00:00:00Z') - today) / 86_400_000);
}

// A candidate's pre-acceptance checklist, built from the public receipt and the timeline audit.
export function readinessPanel(offer, receipt, audit) {
  const days = daysUntil(offer.expiresOn);
  const items = [
    [receipt?.integrityPassed ? 'ok' : 'warn', 'Signed terms match', receipt?.integrityPassed ? 'The terms on this page are the ones the employer signed.' : 'The public receipt could not confirm the signed terms. Ask the employer before you reply.'],
    [receipt?.issuerVerified ? 'ok' : 'warn', 'Employer approved', receipt?.issuerVerified ? receipt.company + ' is an approved issuer on OfferTrust.' : 'The employer does not have active issuer approval.'],
    receipt?.issuerDomain
      ? ['ok', 'Company domain verified', html`Emails about this offer should come from <strong>@${receipt.issuerDomain}</strong>. Treat any other address with suspicion.`]
      : ['info', 'Company domain not verified', 'Confirm the recruiter\'s email address through the company\'s official website.'],
    receipt?.letterRegistered
      ? ['info', 'Offer letter registered', html`<a class="text-link" data-link href="/verify?code=${encodeURIComponent(offer.code)}">Check your letter file on the receipt</a> to make sure it was not edited.`]
      : ['info', 'No letter file registered', 'The terms on this page are the signed terms. Compare any letter you received against them.'],
    [audit?.intact === false ? 'warn' : 'ok', 'Timeline intact', audit?.intact === false ? 'The offer history does not match its hash chain.' : 'No event in this offer\'s history has been changed.'],
    [days <= 2 ? 'warn' : 'info', 'Reply deadline', days < 0 ? 'The deadline has passed.' : days === 0 ? 'Reply today, before 23:59 UTC.' : `${days} ${days === 1 ? 'day' : 'days'} left to decide. Take the time you need.`],
    ['info', 'No payment is ever needed', html`Genuine employers never charge fees to join. If anyone asks you to pay, <a class="text-link" data-link href="/check">run a scam check</a> and report them.`],
  ];
  return html`<section class="panel readiness-panel" aria-labelledby="readiness-title"><h2 id="readiness-title">Before you accept</h2>
    <ul class="readiness">${items.map(([tone, title, text]) => html`<li class="${tone}"><span class="readiness-icon">${icon(tone === 'ok' ? 'check' : tone === 'warn' ? 'warning' : 'clock', 14)}</span>
      <div><strong>${title}</strong><p>${text}</p></div></li>`)}</ul></section>`;
}

const offerStamps = { issued: ['ISSUED', 'ok'], accepted: ['ACCEPTED', 'good'], declined: ['DECLINED', 'warn'], revoked: ['REVOKED', 'bad'], expired: ['EXPIRED', 'warn'] };

function stampFor(offer) {
  const stamp = offerStamps[offer.status];
  if (!stamp) return null;
  const last = [...(offer.events ?? [])].reverse().find((event) => event.type !== 'created' && event.type !== 'updated');
  return postmark(stamp[0], offer.status === 'expired' ? offer.expiresOn : last?.at ?? offer.issuedAt ?? new Date(), stamp[1], { lands: false });
}

export function offerDetail(offer, invite, audit, receipt = null) {
  const candidate = state.actor.role === 'candidate';
  const isDraft = offer.status === 'draft';
  const active = offer.status === 'issued';
  const canIssue = !candidate && state.actor.issuerStatus === 'verified';
  const verificationUrl = '/verify?code=' + encodeURIComponent(offer.code);
  const privateUrl = location.origin + '/offer#' + encodeURIComponent(offer.code + '~' + invite);
  const commands = candidate
    ? active && html`<button type="button" class="button secondary" data-action="offer" data-code="${offer.code}" data-command="decline">Decline offer</button>
      <button type="button" class="button primary" data-action="offer" data-code="${offer.code}" data-command="accept">${icon('check', 18)} Accept offer</button>`
    : canIssue && (isDraft
      ? html`<a class="button secondary" data-link href="/offers/${offer.code}/edit">${icon('pen', 17)} Edit draft</a>
        <button class="button primary" type="button" data-action="offer" data-code="${offer.code}" data-command="issue">Issue offer ${icon('arrow', 17)}</button>`
      : active && html`<button type="button" class="button danger-outline" data-action="offer" data-code="${offer.code}" data-command="revoke">Revoke offer</button>`);
  return html`
    <a class="back-link" data-link href="${candidate ? '/candidate' : '/offers'}">${icon('back', 17)} ${candidate ? 'Candidate inbox' : 'Recruitment offers'}</a>
    ${pageHeading(offer.title, offer.company, commands)}
    <div class="detail-grid">
      <section class="panel terms-panel" aria-labelledby="terms-title">
        <div class="terms-head"><div><span class="eyeline">${offer.code}</span><h2 id="terms-title">Offer details</h2><p class="terms-status">${badge(offer.status)}</p></div>
          ${stampFor(offer)}</div>
        <div class="candidate-summary"><span class="candidate-avatar avatar-mint">${initials(offer.candidateName)}</span><div><strong>${offer.candidateName}</strong><small>${offer.candidateEmail}</small></div></div>
        <dl class="terms-grid">
          <div><dt>Annual salary</dt><dd>${money(offer)} <span>${offer.currency}</span></dd></div>
          <div><dt>Employment</dt><dd>${offer.employmentType}</dd></div>
          <div><dt>Work location</dt><dd>${offer.location}</dd></div>
          <div><dt>Work mode</dt><dd>${offer.workMode}</dd></div>
          <div><dt>Start date</dt><dd>${date(offer.startDate)}</dd></div>
          <div><dt>Reply deadline</dt><dd>${date(offer.expiresOn)} <span>23:59 UTC</span></dd></div>
          ${offer.letterHash && html`<div><dt>Letter fingerprint</dt><dd><code title="${offer.letterHash}">${offer.letterHash.slice(0, 16)}…</code></dd></div>`}
        </dl>
        ${offer.notes && html`<div class="offer-notes"><h3>Offer notes</h3><p>${offer.notes}</p></div>`}
        ${!isDraft && html`<div class="terms-bottom"><a class="text-link" data-link href="${verificationUrl}">${icon('shield', 18)} Check public receipt</a>
          ${candidate && active && html`<a class="text-link" data-link href="/negotiate?${new URLSearchParams({ title: offer.title, company: offer.company, location: offer.location, annualPay: String(offer.amount), currency: offer.currency, candidateName: offer.candidateName })}">${icon('message', 18)} Plan a counter-offer</a>`}
          <a class="text-link" data-link href="/benchmark?${new URLSearchParams({ title: offer.title, location: offer.location, annualPay: String(offer.amount), currency: offer.currency })}">${icon('coins', 18)} Check pay against typical range</a><button class="button ghost compact" type="button" data-action="print">${icon('print', 17)} Print offer</button></div>`}
      </section>
      <div class="detail-aside">
        ${candidate && active && readinessPanel(offer, receipt, audit)}
        ${!candidate && invite && html`<section class="panel sharing-panel"><h2>Share this offer</h2><p>Send the private link only to the intended candidate. Anyone with it can open the offer and respond.</p>
          <button type="button" class="button primary full" data-action="copy" data-copy="${privateUrl}">${icon('lock', 17)} Copy private invitation</button>
          <button type="button" class="button secondary full" data-action="copy" data-copy="${location.origin + verificationUrl}">${icon('link', 17)} Copy public receipt</button>
          <button type="button" class="button ghost full" data-action="copy" data-copy="${badgeSnippet(offer.code)}">${icon('shield', 17)} Copy verification badge</button>
        </section>`}
        ${!isDraft && html`<section class="panel qr-panel"><img src="/api/verify/${encodeURIComponent(offer.code)}/qr.svg" width="120" height="120" alt="QR code for the public receipt of this offer"><div><h2>Scan to verify</h2><p>This code opens the public receipt. It prints with the offer.</p></div></section>`}
        ${timeline(offer, audit)}
      </div>
    </div>`;
}

export function candidateInbox(offers = []) {
  return html`${pageHeading('Candidate inbox', 'Review offer terms and record your decision.')}
    ${offers.length ? html`<div class="candidate-list">${offers.map((offer) => html`
      <a class="panel inbox-card" data-link href="/offers/${offer.code}"><span class="empty-icon">${icon('file', 23)}</span>
        <div><strong>${offer.title}</strong><p>${offer.company} · Reply by ${date(offer.expiresOn)}</p></div>${badge(offer.status)}<span>${icon('chevron', 18)}</span>
      </a>`)}</div>` : html`<div class="panel">${empty('No offers in your inbox', 'Open the private invitation shared by your recruiter.', 'lock',
      state.demoEnabled && !state.actor && html`<button class="button primary" type="button" data-action="role" data-role="candidate">Open candidate demo</button>`)}</div>`}
    <section class="panel invite-panel"><h2>Open a private invitation</h2>
      <form data-form="invite"><label for="invite-link">Candidate invitation link</label><div class="inline-form"><input id="invite-link" name="invite" type="url" placeholder="Paste the link from your recruiter" required><button class="button primary" type="submit">Open offer</button></div><p class="form-error" role="alert" hidden></p></form>
    </section>`;
}

export const reportStatus = { open: 'Open', confirmed: 'Confirmed scam', dismissed: 'Dismissed' };

export function reportQueue(reports = []) {
  const open = reports.filter((report) => report.status === 'open').length;
  return html`<section class="panel report-queue" aria-labelledby="reports-title">
    <div class="panel-head"><div><h2 id="reports-title">Scam reports</h2><p>${open} open. Confirmed senders raise the risk score for everyone who checks a message from them.</p></div></div>
    ${reports.length === 0 ? html`<p class="muted-line">No reports yet.</p>` : html`<ul class="report-list">${reports.map((report) => html`<li class="report-item ${report.status}">
      <div class="report-main">
        <div class="report-top"><strong>${report.display}</strong><span class="report-status ${report.status}">${reportStatus[report.status]}</span>${report.matching > 1 && html`<span class="report-count">${report.matching} reports</span>`}</div>
        <p>${report.reasonLabel} · via ${report.channelLabel} · <time datetime="${report.createdAt}">${date(report.createdAt)}</time></p>
        ${report.note && html`<q>${report.note}</q>`}
      </div>
      <div class="report-actions">
        ${report.status !== 'confirmed' && html`<button class="button compact danger-outline" type="button" data-action="report-review" data-id="${report.id}" data-decision="confirm">Confirm</button>`}
        ${report.status !== 'dismissed' && html`<button class="button compact secondary" type="button" data-action="report-review" data-id="${report.id}" data-decision="dismiss">Dismiss</button>`}
        ${report.status !== 'open' && html`<button class="button compact ghost" type="button" data-action="report-review" data-id="${report.id}" data-decision="reopen">Reopen</button>`}
      </div>
    </li>`)}</ul>`}
  </section>`;
}

export function reviewPage(recruiters, reports = []) {
  const ordered = [...recruiters].sort((left, right) => Number(right.status === 'pending') - Number(left.status === 'pending'));
  return html`${pageHeading('Issuer review', 'Review employer evidence before allowing recruiters to issue offers, and triage scam reports.')}
    ${reportQueue(reports)}
    ${!ordered.length ? html`<div class="panel">${empty('No issuer requests', 'New employer registrations appear here.', 'building')}</div>` : html`<div class="review-list">
      ${ordered.map((recruiter) => html`<article class="panel review-card"><div class="review-head">
        <span class="empty-icon">${icon('building', 22)}</span><div><h2>${recruiter.company}</h2><p>${recruiter.name} · ${recruiter.email}</p></div>${badge(recruiter.status)}</div>
        <div class="review-evidence"><h3>Employer evidence</h3><p>${recruiter.evidence}</p></div>
        <p class="domain-line ${recruiter.domainVerifiedAt ? 'ok' : ''}">${icon(recruiter.domainVerifiedAt ? 'shield' : 'link', 15)} ${recruiter.domainVerifiedAt
          ? html`Controls <strong>${recruiter.domain}</strong>, verified by DNS on ${date(recruiter.domainVerifiedAt)}`
          : html`Email domain <strong>${recruiter.email.split('@')[1]}</strong> not verified by DNS yet`}</p>
        ${recruiter.reviewNote && html`<p class="help">Latest review · ${recruiter.reviewNote}</p>`}
        <form data-form="review" data-id="${recruiter.id}">
          <label>Review note <input name="note" required minlength="4" maxlength="400" placeholder="What did you check?"></label>
          <p class="form-error" role="alert" hidden></p>
          <div class="form-actions">
            ${recruiter.status !== 'rejected' && html`<button class="button danger-outline" type="submit" name="decision" value="reject">${recruiter.status === 'verified' ? 'Suspend issuer' : 'Reject request'}</button>`}
            ${recruiter.status !== 'verified' && html`<button class="button primary" type="submit" name="decision" value="approve">Approve issuer</button>`}
          </div>
        </form>
      </article>`)}
    </div>`}`;
}
