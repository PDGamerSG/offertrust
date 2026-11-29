const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const state = { actor: null, demoEnabled: false, sampleCode: null, epoch: 0, offers: [] };
const statuses = {
  draft: 'Draft', issued: 'Awaiting reply', accepted: 'Accepted', declined: 'Declined',
  expired: 'Expired', revoked: 'Revoked', pending: 'Pending review', verified: 'Verified', rejected: 'Rejected',
};
const events = {
  created: 'Draft created', updated: 'Draft updated', issued: 'Offer issued',
  accepted: 'Offer accepted', declined: 'Offer declined', revoked: 'Offer revoked',
};
const icons = {
  shield: '<path d="m12 2 8 3.5v5.8c0 5.1-3 8.4-8 10.7-5-2.3-8-5.6-8-10.7V5.5L12 2Z"/><path d="m8.5 11.8 2.2 2.3 4.8-4.8"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  file: '<path d="M14 2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9Z"/><path d="M14 2v7h7M8 13h8m-8 4h6"/>',
  user: '<circle cx="12" cy="8" r="3.3"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h2m4 0h2m-8 4h2m4 0h2m-6 10v-5h4v5"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  circleCheck: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pen: '<path d="m15.5 5.5 3 3M4 20l4.3-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z"/>',
  search: '<circle cx="10.8" cy="10.8" r="5.8"/><path d="m15 15 4.2 4.2"/>',
  link: '<path d="m10 14 4-4m-6 6-1 1a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m0 10a3.5 3.5 0 0 0 5 0l5-5a3.5 3.5 0 0 0-5-5l-1 1"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  logout: '<path d="M10 4H4v16h6m4-4 4-4-4-4m-6 4h10"/>',
  warning: '<path d="M10.3 4.7a2 2 0 0 1 3.4 0l7.1 12.6a2 2 0 0 1-1.7 3H4.9a2 2 0 0 1-1.7-3Z"/><path d="M12 9v4m0 3v.1"/>',
  lab: '<path d="M9 3h6m-5 0v6l-5.4 8.2A2.4 2.4 0 0 0 6.6 21h10.8a2.4 2.4 0 0 0 2-3.8L14 9V3M8 15h8"/>',
  fingerprint: '<path d="M6 10a6 6 0 0 1 12 0v2m-8 8c2-3 2-6 2-8m5 7c1-2.5 1-4.5 1-5m-3 7c1.4-3 1-6.4 1-10a4 4 0 1 0-8 0c0 2.4-.6 4.4-1.7 6.4M3 11a9 9 0 0 1 18 0v4"/>',
  chart: '<path d="M4 20V4m0 16h16"/><path d="m8 15 4-4 3 3 5-6"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18 6"/>',
  scale: '<path d="M12 3v18M5 7h14M7 7l-3 7a3.5 3.5 0 0 0 6 0Zm10 0-3 7a3.5 3.5 0 0 0 6 0ZM8 21h8"/>',
  code: '<path d="m8 8-5 4 5 4m8-8 5 4-5 4M14 4l-4 16"/>',
  flag: '<path d="M5 21V4m0 0h11l-1.5 4L16 12H5"/>',
  message: '<path d="M4 5h16v11H8l-4 4Z"/><path d="M8 9h8M8 12h5"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 11v4c0 1.7 2.7 3 6 3 1 0 2-.1 2.8-.4"/><circle cx="17" cy="16" r="4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  print: '<path d="M7 8V3h10v5M7 17H4V9h16v8h-3m-10-3h10v7H7z"/>',
};

class Markup {
  constructor(value) { this.value = value; }
}

function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function serialize(value) {
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(serialize).join('');
  return escapeText(value === false ? '' : value);
}

function html(strings, ...values) {
  return new Markup(strings.reduce((out, part, index) => out + part + serialize(values[index]), ''));
}

function render(element, content) {
  const range = document.createRange();
  range.selectNodeContents(element);
  element.replaceChildren(range.createContextualFragment(content.value));
}

function icon(name, size = 20) {
  return html`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${new Markup(icons[name])}</svg>`;
}

async function api(path, method = 'GET', body) {
  const response = await fetch('/api' + path, {
    method, ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.error || 'Try again in a moment.'), { status: response.status });
  return payload;
}

function notify(message) {
  toast.textContent = '';
  toast.hidden = false;
  requestAnimationFrame(() => { toast.textContent = message; });
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { toast.hidden = true; }, 4600);
}

function date(value, time = false) {
  if (!value) return '—';
  const options = { dateStyle: 'medium', timeZone: 'UTC', ...(time && { timeStyle: 'short' }) };
  return new Intl.DateTimeFormat('en-IN', options).format(new Date(value));
}

function money(offer) {
  return new Intl.NumberFormat(offer.currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency: offer.currency, maximumFractionDigits: 0,
  }).format(offer.amount);
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function badge(status) {
  return html`<span class="badge badge-${status}"><span></span>${statuses[status] || 'Unavailable'}</span>`;
}

function navLink(href, label, symbol, active) {
  return html`<a class="nav-link ${active && 'active'}" data-link href="${href}" ${active && html`aria-current="page"`}>${icon(symbol, 19)} ${label}</a>`;
}

function roleLink(role, label, symbol, active) {
  return html`<button type="button" class="nav-link ${active && 'active'}" data-action="role" data-role="${role}" ${active && html`aria-current="page"`}>${icon(symbol, 19)} ${label}</button>`;
}

function shell(path, content) {
  const actor = state.actor;
  const playground = actor?.playground;
  const offers = path === '/app' || path.startsWith('/offers');
  const candidate = path === '/candidate' || path === '/offer';
  const review = path === '/review';
  const label = path === '/developers' ? 'Developer API' : path === '/negotiate' ? 'Negotiation coach' : path === '/benchmark' ? 'Pay check' : path === '/compare' ? 'Compare offers' : path === '/check' ? 'Scam check' : path === '/insights' ? 'Hiring insights' : path === '/verify' ? 'Verify an offer' : candidate ? 'Candidate inbox' : review ? 'Issuer review' : offers ? 'Recruitment offers' : 'Account';
  return html`
    <div class="layout">
      <aside class="sidebar">
        <a class="brand" href="/"><img src="/favicon.svg" width="38" height="38" alt=""><span>OfferTrust</span></a>
        <nav class="nav" aria-label="Main navigation">
          <div class="nav-group">
            <p>Workspace</p>
            ${playground && actor.role !== 'recruiter' ? roleLink('recruiter', 'Recruitment offers', 'grid', false)
              : (!actor || actor.role === 'recruiter') && navLink('/offers', 'Recruitment offers', 'grid', offers)}
            ${playground ? roleLink('candidate', 'Candidate inbox', 'user', candidate && actor.role === 'candidate')
              : navLink('/candidate', 'Candidate inbox', 'user', candidate)}
            ${playground ? roleLink('admin', 'Issuer review', 'building', review && actor.role === 'admin')
              : actor?.role === 'admin' && navLink('/review', 'Issuer review', 'building', review)}
          </div>
          <div class="nav-group">
            <p>Verification</p>
            ${navLink('/verify', 'Verify an offer', 'shield', path === '/verify')}
            ${navLink('/developers', 'Developer API', 'code', path === '/developers')}
          </div>
          <div class="nav-group">
            <p>Assistant</p>
            ${navLink('/check', 'Scam check', 'radar', path === '/check')}
            ${navLink('/compare', 'Compare offers', 'scale', path === '/compare')}
            ${navLink('/benchmark', 'Pay check', 'coins', path === '/benchmark')}
            ${navLink('/negotiate', 'Negotiation coach', 'message', path === '/negotiate')}
            ${(!actor || actor.role === 'recruiter') && navLink('/insights', 'Hiring insights', 'chart', path === '/insights')}
          </div>
        </nav>
        <div class="sidebar-footer">
          ${playground ? html`<div class="demo-note"><span class="demo-icon">${icon('lab', 17)}</span><div><strong>Demo workspace</strong><span>Fictional people and offers</span></div></div>
            <a class="nav-link aside-signin" href="/login" data-link>${icon('logout', 17)} Live workspace</a>`
            : actor ? html`<button class="nav-link" type="button" data-action="logout">${icon('logout', 17)} Sign out</button>`
            : html`<a class="nav-link" href="/login" data-link>${icon('user', 17)} Recruiter sign in</a>`}
        </div>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <a class="mobile-brand" href="/" aria-label="OfferTrust home"><img src="/favicon.svg" width="34" height="34" alt=""></a>
          <div class="breadcrumb"><span>Workspace</span> ${icon('chevron', 13)} <strong>${label}</strong></div>
          <div class="top-actions">
            ${playground ? html`<label class="role-select"><span class="sr-only">Switch demo role</span>${icon('lab', 16)}
              <select data-role-select aria-label="Switch demo role">
                ${['recruiter', 'candidate', 'admin'].map((role) => html`<option value="${role}" ${actor.role === role && html`selected`}>${role[0].toUpperCase() + role.slice(1)} demo</option>`)}
              </select></label>` : !actor && state.demoEnabled && path !== '/offer' && html`<button class="button ghost compact" type="button" data-action="role" data-role="recruiter">Try the demo</button>`}
            ${actor && html`<span class="profile"><span class="avatar" aria-hidden="true">${initials(actor.name)}</span><span class="profile-name">${actor.name}</span></span>`}
            ${actor && !playground && html`<button class="mobile-signout button ghost compact" type="button" data-action="logout" aria-label="Sign out">${icon('logout', 18)}</button>`}
          </div>
        </header>
        <main id="main" tabindex="-1" class="content">${content}</main>
      </div>
    </div>
    <dialog id="confirm-dialog" class="dialog" aria-labelledby="confirm-title">
      <form method="dialog">
        <h2 id="confirm-title"></h2><p></p>
        <div class="dialog-actions"><button class="button secondary" value="cancel" autofocus>Cancel</button><button class="button primary" value="confirm"></button></div>
      </form>
    </dialog>`;
}

function pageHeading(title, subtitle, actions = null) {
  return html`<div class="page-heading"><div><h1>${title}</h1>${subtitle && html`<p>${subtitle}</p>`}</div>${actions && html`<div class="heading-actions">${actions}</div>`}</div>`;
}

function empty(title, description, symbol = 'file', actions = null) {
  return html`<div class="empty"><span class="empty-icon">${icon(symbol, 24)}</span><h2>${title}</h2><p>${description}</p>${actions}</div>`;
}

function offerTable(offers) {
  if (!offers.length) return empty('No matching offers', 'New offers and matching search results appear here.');
  return html`<table class="offers-table">
    <caption class="sr-only">Recruitment offers</caption>
    <thead><tr><th scope="col">Candidate</th><th scope="col">Position</th><th scope="col">Status</th><th scope="col">Reply deadline</th><th scope="col"><span class="sr-only">Details</span></th></tr></thead>
    <tbody>${offers.map((offer) => html`<tr>
      <td><a class="candidate-cell" href="/offers/${offer.code}" data-link>
        <span class="candidate-avatar ${['avatar-mint', 'avatar-lilac', 'avatar-sand', 'avatar-blue'][offer.candidateName.charCodeAt(0) % 4]}" aria-hidden="true">${initials(offer.candidateName)}</span>
        <span><strong>${offer.candidateName}</strong><small>${offer.candidateEmail}</small></span>
      </a></td>
      <td><span class="cell-main">${offer.title}</span><small>${offer.employmentType} · ${offer.workMode}</small></td>
      <td>${badge(offer.status)}</td>
      <td><time datetime="${offer.expiresOn}">${date(offer.expiresOn)}</time></td>
      <td><a class="row-arrow" href="/offers/${offer.code}" data-link aria-label="Open offer for ${offer.candidateName}">${icon('chevron', 17)}</a></td>
    </tr>`)}</tbody>
  </table>`;
}

function nudgeList(nudges = []) {
  return html`<ul class="nudges">${nudges.map((nudge) => html`<li class="nudge ${nudge.tone}">
    <span class="nudge-tone">${nudge.tone === 'warning' ? 'Action' : nudge.tone === 'success' ? 'All clear' : 'Note'}</span>
    <span>${nudge.message}</span>
    ${nudge.code && html`<a class="text-link" href="/offers/${nudge.code}" data-link>Open</a>`}
  </li>`)}</ul>`;
}

function percent(value) {
  return value === null || value === undefined ? '—' : Math.round(value * 100) + '%';
}

function insightsPage(insights) {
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

const scamExample = {
  text: 'Congratulations!! You have been SELECTED for the Work From Home Data Entry role at Northwind Labs. No interview needed. Earn Rs 45,000 per week. To confirm your seat pay a refundable registration fee of Rs 2,500 via UPI and share your Aadhaar and bank account details. HR will contact you on WhatsApp only. Reply within 24 hours, limited slots! Keep this confidential. Apply: bit.ly/nw-jobs',
  sender: 'hr.recruit.team@gmail.com', employer: 'Northwind Labs', salary: '',
};

function suggestedReason(result) {
  const ids = result.signals.map((signal) => signal.id);
  if (ids.includes('upfront_fee') || ids.includes('untraceable_payment')) return 'upfront-fee';
  if (ids.includes('sensitive_data')) return 'identity-documents';
  if (ids.includes('chat_only')) return 'chat-only';
  if (ids.includes('unrealistic_pay')) return 'unrealistic-pay';
  if (ids.includes('urgency')) return 'pressure';
  if (ids.includes('domain_mismatch') || ids.includes('freemail_sender')) return 'fake-company';
  return 'other';
}

function assessmentView(result) {
  const tone = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }[result.level] ?? result.level;
  return html`<section class="panel assessment ${result.level}" aria-labelledby="assessment-title">
    <div class="assessment-head">
      <div class="risk-score"><strong>${result.score}</strong><span>/100</span></div>
      <div><span class="risk-chip ${result.level}">${tone}</span><h2 id="assessment-title">${result.verdict}</h2></div>
    </div>
    ${result.verification && html`<p class="verification-note ${result.verification.result === 'verified' ? 'ok' : 'warn'}">${result.verification.result === 'verified'
      ? html`Offer code ${result.verification.code} passed OfferTrust verification.`
      : html`Offer code ${result.verification.code} did not pass verification (${result.verification.result}).`}</p>`}
    <meter class="risk-meter ${result.level}" min="0" max="100" low="30" high="60" optimum="0" value="${result.score}">${result.score} out of 100</meter>
    <div class="assessment-body">
      <div><h3>Signals found</h3>
        ${result.signals?.length ? html`<ul class="signals">${result.signals.map((signal) => html`<li class="signal ${signal.severity}">
          <span class="signal-tag">${signal.severity === 'good' ? 'Reassuring' : signal.severity + ' risk'}</span>
          <div><strong>${signal.label}</strong>${signal.evidence && html`<q>${signal.evidence}</q>`}</div></li>`)}</ul>`
          : html`<p class="muted-line">No warning signs matched.</p>`}
      </div>
      <div><h3>What to do next</h3><ol class="advice">${(result.advice ?? []).map((line) => html`<li>${line}</li>`)}</ol></div>
    </div>
    <details class="report-box"><summary>${icon('flag', 16)} Report this sender to protect other candidates</summary>
      <form data-form="report" class="report-form">
        <label>Sender email, website, or offer code <input name="subject" maxlength="200" required value="${state.lastAssess?.sender || state.lastAssess?.offerCode || ''}" placeholder="hr.team@example.com"></label>
        <div class="form-grid">
          <label>How they contacted you <select name="channel">${(state.reportOptions?.channels ?? []).map((item) => html`<option value="${item.id}">${item.label}</option>`)}</select></label>
          <label>Reason <select name="reason">${(state.reportOptions?.reasons ?? []).map((item) => html`<option value="${item.id}" ${item.id === suggestedReason(result) ? new Markup('selected') : ''}>${item.label}</option>`)}</select></label>
        </div>
        <label>Short note (optional) <input name="note" maxlength="280" placeholder="What happened? Emails and phone numbers are removed."></label>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions start"><button class="button secondary compact" type="submit">${icon('flag', 15)} Send report</button></div>
      </form>
    </details>
    ${state.advisorEnabled && html`<div class="advisor-box" id="advisor-box">
      <div><h3>Offer advisor</h3><p>Get a plain-English explanation and a ready-to-send reply that asks the recruiter for proof. Powered by Claude.</p></div>
      <button class="button secondary" type="button" data-action="advise">${icon('lab', 17)} Explain and draft a reply</button>
    </div>`}
  </section>`;
}

function adviceView(advice) {
  return html`<div class="advisor-result">
    <h3>Explanation</h3>${advice.explanation.split(/\n+/).map((line) => html`<p>${line}</p>`)}
    ${advice.reply && html`<h3>Suggested reply</h3><pre class="advisor-reply">${advice.reply}</pre>
      <button class="button secondary compact" type="button" data-action="copy" data-copy="${advice.reply}">${icon('link', 16)} Copy reply</button>`}
    <p class="advisor-note">Generated by ${advice.model}. Check it before you send it.</p>
  </div>`;
}

const currencies = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED'];

function compareRow(index) {
  const required = index < 2;
  return html`<fieldset class="compare-offer">
    <legend>Offer ${index + 1}${required ? '' : ' (optional)'}</legend>
    <div class="form-grid">
      <label>Name <input name="label-${index}" maxlength="80" ${required ? new Markup('required') : ''} placeholder="${['Northline Studio', 'Atlas Works', 'Third option', 'Fourth option'][index]}"></label>
      <label>Annual pay <input name="annualPay-${index}" type="number" min="0" step="any" ${required ? new Markup('required') : ''} placeholder="Amount per year"></label>
      <label>Currency <select name="currency-${index}">${currencies.map((code) => html`<option>${code}</option>`)}</select></label>
      <label>Work mode <select name="workMode-${index}"><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label>
      <label>Growth you expect (1-5) <select name="growth-${index}">${[1, 2, 3, 4, 5].map((value) => html`<option ${value === 3 ? new Markup('selected') : ''}>${value}</option>`)}</select></label>
      <label>Commute minutes (one way) <input name="commuteMinutes-${index}" type="number" min="0" max="300" value="0"></label>
      <label class="span-2">OfferTrust offer code (optional) <input name="offerCode-${index}" maxlength="48" placeholder="OT-XXXX-XXXX" autocomplete="off" spellcheck="false"></label>
    </div>
  </fieldset>`;
}

function comparePage() {
  const priorities = [['pay', 'Pay'], ['flexibility', 'Flexibility'], ['growth', 'Growth'], ['trust', 'Verified employer'], ['commute', 'Short commute']];
  return html`
    ${pageHeading('Compare offers', 'Rank two to four offers by what matters to you. Offer codes are verified on the server.')}
    <form class="compare-form" data-form="compare">
      <section class="panel form-panel compare-priorities" aria-labelledby="priorities-title">
        <h2 id="priorities-title">Your priorities</h2>
        <p>0 means it does not matter, 5 means it matters most.</p>
        <div class="priority-grid">${priorities.map(([key, label]) => html`<label>${label} <input type="range" name="priority-${key}" min="0" max="5" step="1" value="3"></label>`)}</div>
      </section>
      <div class="compare-grid">${[0, 1, 2, 3].map(compareRow)}</div>
      <p class="form-error" role="alert" hidden></p>
      <div class="form-actions"><button class="button primary" type="submit">${icon('scale', 18)} Compare offers</button></div>
    </form>
    <div id="compare-result" aria-live="polite"></div>`;
}

function comparisonView(result) {
  return html`<section class="panel comparison" aria-labelledby="comparison-title">
    <div class="panel-head"><div><h2 id="comparison-title">${result.recommendation}</h2><p>Scores weigh each offer by your priorities.</p></div></div>
    ${result.warnings?.length > 0 && html`<ul class="compare-warnings">${result.warnings.map((line) => html`<li>${icon('warning', 16)} ${line}</li>`)}</ul>`}
    <ol class="ranking">${result.ranking.map((item) => html`<li class="rank-card ${item.rank === 1 ? 'top' : ''}">
      <div class="rank-head"><span class="rank-number">#${item.rank}</span><h3>${item.label}</h3><strong>${item.score}<span>/100</span></strong></div>
      <dl class="rank-breakdown">${Object.entries(item.breakdown).map(([key, value]) => html`<div><dt>${key}</dt><dd><meter min="0" max="100" value="${value}">${value}</meter><b>${value}</b></dd></div>`)}</dl>
      <div class="rank-notes">
        ${item.strengths?.length > 0 && html`<div><h4>Strengths</h4><ul>${item.strengths.map((line) => html`<li>${line}</li>`)}</ul></div>`}
        ${item.tradeoffs?.length > 0 && html`<div><h4>Trade-offs</h4><ul>${item.tradeoffs.map((line) => html`<li>${line}</li>`)}</ul></div>`}
      </div>
    </li>`)}</ol>
  </section>`;
}

const benchmarkCurrencies = ['INR', 'USD', 'GBP', 'EUR', 'SGD', 'AED'];

function benchmarkPage(prefill = {}, locations = []) {
  return html`
    ${pageHeading('Pay check', 'See where an offer sits against typical pay for the role, city, and experience. The ranges are illustrative, not live market data.')}
    <div class="check-grid">
      <form class="panel form-panel" data-form="benchmark">
        <label>Job title <input name="title" required minlength="2" maxlength="120" value="${prefill.title}" placeholder="Senior Product Designer"></label>
        <div class="form-grid">
          <label>Location <input name="location" maxlength="120" list="benchmark-locations" value="${prefill.location}" placeholder="Bengaluru"></label>
          <label>Years of experience <input name="experienceYears" type="number" min="0" max="40" step="1" value="${prefill.experienceYears ?? 3}"></label>
          <label>Annual pay <input name="annualPay" type="number" min="0" step="any" required value="${prefill.annualPay}" placeholder="1200000"></label>
          <label>Currency <select name="currency">${benchmarkCurrencies.map((code) => html`<option ${code === (prefill.currency || 'INR') ? new Markup('selected') : ''}>${code}</option>`)}</select></label>
        </div>
        <datalist id="benchmark-locations">${locations.map((location) => html`<option value="${location.label}"></option>`)}</datalist>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions"><button class="button primary" type="submit">${icon('coins', 18)} Check pay</button></div>
      </form>
      <div id="benchmark-result" aria-live="polite">
        <section class="panel assessment-empty">${icon('coins', 26)}<h2>Your pay check appears here</h2><p>Use it before you accept or negotiate. Unusually high pay for simple work is also a common scam signal.</p></section>
      </div>
    </div>`;
}

function money2(amount, currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

const positionLabels = {
  'well-below': 'Well below range', below: 'Below range', within: 'Within range', above: 'Above range', 'well-above': 'Far above range', unknown: 'Not comparable',
};

function benchmarkView(result, pay) {
  const { band } = result;
  const max = Math.max(band.p75 * 1.7, pay * 1.05);
  const at = (value) => Math.round(Math.min(100, (value / max) * 100));
  return html`<section class="panel assessment benchmark ${result.position}" aria-labelledby="benchmark-title">
    <div class="assessment-head">
      <div class="risk-score">${result.percentile === null ? html`<strong>—</strong>` : html`<strong>${result.percentile}</strong><span>${ordinal(result.percentile)} percentile</span>`}</div>
      <div><span class="position-chip ${result.position}">${positionLabels[result.position]}</span><h2 id="benchmark-title">${result.verdict}</h2></div>
    </div>
    <div class="band-scale" role="img" aria-label="Typical range ${money2(band.p25, band.currency)} to ${money2(band.p75, band.currency)}, midpoint ${money2(band.p50, band.currency)}${result.currencyMismatch ? '' : ', your offer ' + money2(pay, band.currency)}">
      <span class="band-range" data-left="${at(band.p25)}" data-width="${at(band.p75) - at(band.p25)}"></span>
      <span class="band-mid" data-left="${at(band.p50)}"></span>
      ${!result.currencyMismatch && html`<span class="band-you" data-left="${at(pay)}"><b>You</b></span>`}
    </div>
    <dl class="band-figures">
      <div><dt>Lower typical</dt><dd>${money2(band.p25, band.currency)}</dd></div>
      <div><dt>Midpoint</dt><dd>${money2(band.p50, band.currency)}</dd></div>
      <div><dt>Upper typical</dt><dd>${money2(band.p75, band.currency)}</dd></div>
    </dl>
    <p class="band-context">${result.roleFamily ? result.roleFamily.label : 'General role'} · ${result.location.label}</p>
    <div><h3>What to do next</h3><ol class="advice">${result.tips.map((tip) => html`<li>${tip}</li>`)}</ol></div>
    ${!result.currencyMismatch && pay < band.p50 && html`<a class="button secondary compact start" data-link href="/negotiate?${new URLSearchParams({ ...state.lastBenchmark, targetPay: String(band.p50) })}">${icon('message', 16)} Draft a counter-offer for ${money2(band.p50, band.currency)}</a>`}
    <p class="advisor-note">${result.disclaimer}</p>
  </section>`;
}

function ordinal(value) {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return 'th';
  return ({ 1: 'st', 2: 'nd', 3: 'rd' })[value % 10] ?? 'th';
}

function placeBand(root) {
  for (const element of root.querySelectorAll('[data-left]')) {
    element.style.left = element.dataset.left + '%';
    if (element.dataset.width) element.style.width = element.dataset.width + '%';
  }
}

function askLabel(label) {
  const text = label.replace(/^an? /, '');
  return text[0].toUpperCase() + text.slice(1);
}

function negotiatePage(prefill = {}, asks = []) {
  return html`
    ${pageHeading('Negotiation coach', state.negotiatorEnabled
      ? 'Describe the offer and what you want. You get a ready-to-send email and talking points, written with Claude.'
      : 'Describe the offer and what you want. You get a ready-to-send email and talking points.')}
    <div class="check-grid">
      <form class="panel form-panel" data-form="negotiate">
        <div class="form-grid">
          <label>Job title <input name="title" required minlength="2" maxlength="120" value="${prefill.title}" placeholder="Senior Product Designer"></label>
          <label>Company <input name="company" required minlength="2" maxlength="120" value="${prefill.company}" placeholder="Northline Studio"></label>
          <label>Location <input name="location" maxlength="120" value="${prefill.location}" placeholder="Bengaluru"></label>
          <label>Your name <input name="candidateName" maxlength="90" value="${prefill.candidateName}" autocomplete="name"></label>
          <label>Offered annual pay <input name="annualPay" type="number" min="1" step="any" required value="${prefill.annualPay}"></label>
          <label>Currency <select name="currency">${benchmarkCurrencies.map((code) => html`<option ${code === (prefill.currency || 'INR') ? new Markup('selected') : ''}>${code}</option>`)}</select></label>
          <label class="span-2">Target annual pay (optional) <input name="targetPay" type="number" min="1" step="any" value="${prefill.targetPay}"></label>
        </div>
        <fieldset class="ask-list"><legend>What do you want to ask for?</legend>
          ${asks.map((ask) => html`<label class="check-line"><input type="checkbox" name="asks" value="${ask.id}" ${ask.id === 'higher-base' && prefill.targetPay ? new Markup('checked') : ''}> ${askLabel(ask.label)}</label>`)}
        </fieldset>
        <label>Anything else to mention (optional) <textarea name="notes" rows="3" maxlength="600" placeholder="For example: I have a 60-day notice period."></textarea></label>
        <fieldset class="tone-list"><legend>Tone</legend>
          <label class="check-line"><input type="radio" name="tone" value="warm" checked> Warm</label>
          <label class="check-line"><input type="radio" name="tone" value="direct"> Direct</label>
        </fieldset>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions"><button class="button primary" type="submit">${icon('message', 18)} Draft my email</button></div>
      </form>
      <div id="negotiate-result" aria-live="polite">
        <section class="panel assessment-empty">${icon('message', 26)}<h2>Your draft appears here</h2><p>Ask for changes in writing, and make sure any agreed terms arrive as a revised offer you can verify.</p></section>
      </div>
    </div>`;
}

function negotiationView(result) {
  return html`<section class="panel assessment negotiation" aria-labelledby="draft-title">
    <div class="draft-head"><h2 id="draft-title">${result.subject}</h2>
      <span class="source-chip ${result.source}">${result.source === 'model' ? 'Written with ' + result.model : 'Built-in template'}</span></div>
    ${result.notice && html`<p class="verification-note warn">${result.notice}</p>`}
    <pre class="advisor-reply">${result.email}</pre>
    <div class="form-actions start">
      <button class="button secondary compact" type="button" data-action="copy" data-copy="${result.email}">${icon('link', 16)} Copy email</button>
      <button class="button ghost compact" type="button" data-action="copy" data-copy="${result.subject}">Copy subject</button>
    </div>
    <div><h3>If they call instead</h3><ul class="advice talking">${result.talkingPoints.map((point) => html`<li>${point}</li>`)}</ul></div>
    ${result.benchmark && result.benchmark.position !== 'unknown' && html`<p class="band-context">Pay check: ${positionLabels[result.benchmark.position]} for ${result.benchmark.location.label} (${money2(result.benchmark.band.p25, result.benchmark.band.currency)} to ${money2(result.benchmark.band.p75, result.benchmark.band.currency)}, illustrative).</p>`}
  </section>`;
}

function developersPage(spec) {
  const groups = spec.tags.map((tag) => ({
    ...tag,
    operations: Object.entries(spec.paths).flatMap(([path, operations]) => Object.entries(operations)
      .filter(([, operation]) => operation.tags.includes(tag.name))
      .map(([method, operation]) => ({ method, path, ...operation }))),
  }));
  const origin = location.origin;
  const sample = state.sampleCode ?? 'OT-SAMPLE-D4A2194F7BC2D0';
  const examples = [
    ['Verify an offer', `curl ${origin}/api/verify/${sample}`],
    ['Verify many offers', `curl -X POST ${origin}/api/verify/batch \\\n  -H 'Content-Type: application/json' \\\n  -d '{"codes":["${sample}"]}'`],
    ['Score a message for scam signals', `curl -X POST ${origin}/api/assess \\\n  -H 'Content-Type: application/json' \\\n  -d '{"text":"Pay a refundable registration fee to confirm your seat today.","sender":"hr.team@gmail.com"}'`],
    ['Embed a live badge', `<a href="${origin}/verify?code=${sample}"><img src="${origin}/api/verify/${sample}/badge.svg" alt="OfferTrust verification status" height="22"></a>`],
  ];
  return html`
    ${pageHeading('Developer API', 'Build OfferTrust checks into job boards, HR systems, and background-check tools. Public endpoints need no key.',
      html`<a class="button secondary" href="/api/openapi.json" download="offertrust-openapi.json">${icon('file', 17)} OpenAPI 3.1 document</a>`)}
    <section class="panel dev-examples" aria-labelledby="examples-title">
      <div class="panel-head"><div><h2 id="examples-title">Quick start</h2><p>Copy a request and run it from a terminal.</p></div></div>
      <div class="example-grid">${examples.map(([title, snippet]) => html`<div class="example">
        <div class="example-head"><h3>${title}</h3><button class="button ghost compact" type="button" data-action="copy" data-copy="${snippet}">Copy</button></div>
        <pre tabindex="0" aria-label="${title} example"><code>${snippet}</code></pre></div>`)}</div>
    </section>
    ${groups.map((group) => html`<section class="panel api-group" aria-labelledby="group-${group.name.replace(/\W+/g, '-')}">
      <div class="panel-head"><div><h2 id="group-${group.name.replace(/\W+/g, '-')}">${group.name}</h2><p>${group.description}</p></div></div>
      <ul class="endpoint-list">${group.operations.map((operation) => html`<li>
        <span class="method ${operation.method}">${operation.method.toUpperCase()}</span>
        <code>${operation.path}</code>
        <span class="endpoint-summary">${operation.summary}${operation.description ? html` <small>${operation.description}</small>` : ''}</span>
        ${operation.security ? html`<span class="endpoint-auth">${icon('lock', 13)} Session</span>` : html`<span class="endpoint-auth public">Public</span>`}
      </li>`)}</ul>
    </section>`)}`;
}

function checkPage(prefill = {}) {
  return html`
    ${pageHeading('Scam check', 'Paste an offer message or letter. The checker looks for known fraud patterns and tells you what to do next. Nothing is stored.')}
    <div class="check-grid">
      <form class="panel form-panel" data-form="assess">
        <label>Offer message or letter <textarea name="text" rows="9" required minlength="20" maxlength="6000" placeholder="Paste the full message, email, or offer letter text">${prefill.text}</textarea></label>
        <div class="form-grid">
          <label>Sender email or contact <input name="sender" maxlength="200" value="${prefill.sender}" placeholder="name@company.com"></label>
          <label>Company named in the offer <input name="employer" maxlength="200" value="${prefill.employer}" placeholder="Company name"></label>
        </div>
        <label>Offered pay (optional) <input name="salary" type="number" min="0" step="any" value="${prefill.salary}" placeholder="Amount"></label>
        <label>OfferTrust offer code (optional) <input name="offerCode" maxlength="48" value="${prefill.offerCode}" placeholder="OT-XXXX-XXXX" autocomplete="off" spellcheck="false"></label>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button class="button secondary" type="button" data-action="assess-example">Load a suspicious example</button>
          <button class="button primary" type="submit">${icon('radar', 18)} Check risk</button>
        </div>
      </form>
      <div id="assess-result" aria-live="polite">
        <section class="panel assessment-empty">${icon('radar', 26)}<h2>Your risk read appears here</h2><p>Checks cover upfront fees, chat-only interviews, pressure tactics, identity requests, sender domains, unrealistic pay, and more.</p></section>
      </div>
    </div>`;
}

function relativeTime(value) {
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes + ' min ago';
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.round(hours / 24);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

function activityFeed(activity = []) {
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

function dashboard(offers, insights, activity) {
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
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-content">
        <span class="hero-icon">${icon('shield', 22)}</span>
        <h2 id="hero-title">Verify an offer</h2>
        <p>Check who issued an offer and whether the record is still valid using its verification code.</p>
        <a class="button hero-button" href="/verify" data-link>Open verifier ${icon('arrow', 18)}</a>
      </div>
      <div class="hero-graphic" aria-hidden="true">
        <div class="orbit orbit-outer"></div><div class="orbit orbit-inner"></div><div class="orbit-dot"></div>
        <div class="hero-record">
          <div class="hero-record-top"><span>${icon('file', 17)}</span><b>Offer record</b></div>
          <div class="record-line"></div><div class="record-line short"></div>
          <div class="hero-verification">${icon('shield', 16)} Issuer verified</div>
        </div>
        <span class="graphic-seal">${icon('shield', 28)}</span>
      </div>
    </section>
    <section class="stats" aria-label="Offer counts">
      ${statusesToCount.map(([symbol, label, value, tint]) => html`<div class="stat"><span class="stat-icon ${tint}">${icon(symbol, 20)}</span><div><span>${label}</span><strong>${value}</strong></div></div>`)}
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

function options(values, selected) {
  return values.map((value) => html`<option ${value === selected && html`selected`}>${value}</option>`);
}

function offerForm(offer) {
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
      <p class="form-error" role="alert" hidden></p>
      <div class="form-actions"><a class="button secondary" href="${back}" data-link>Cancel</a><button class="button primary" type="submit">${offer ? 'Save changes' : 'Save draft'}</button></div>
    </form>`;
}

function auditChip(audit) {
  if (!audit) return null;
  if (!audit.recorded) return html`<span class="audit-chip neutral">${icon('fingerprint', 14)} Chain not recorded</span>`;
  return audit.intact
    ? html`<span class="audit-chip ok">${icon('fingerprint', 14)} Timeline intact</span>`
    : html`<span class="audit-chip bad">${icon('warning', 14)} Timeline altered</span>`;
}

function auditView(report) {
  return html`<ol class="audit-chain">${report.entries.map((entry) => html`<li>
    <span class="audit-index">${entry.index + 1}</span>
    <div><strong>${events[entry.type] ?? entry.type}</strong><code title="${entry.hash}">${entry.hash.slice(0, 16)}…</code></div>
  </li>`)}</ol>
  <p class="audit-head">Chain head <code>${report.head.slice(0, 24)}…</code>${report.recorded ? html` · ${report.intact ? 'matches the stored head' : 'does not match the stored head'}` : ''}</p>`;
}

function timeline(offer, audit) {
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

function offerDetail(offer, invite, audit) {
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
        <div class="terms-head"><div><span class="eyeline">Recruitment offer</span><h2 id="terms-title">Offer details</h2></div>${badge(offer.status)}</div>
        <div class="candidate-summary"><span class="candidate-avatar avatar-mint">${initials(offer.candidateName)}</span><div><strong>${offer.candidateName}</strong><small>${offer.candidateEmail}</small></div></div>
        <dl class="terms-grid">
          <div><dt>Annual salary</dt><dd>${money(offer)} <span>${offer.currency}</span></dd></div>
          <div><dt>Employment</dt><dd>${offer.employmentType}</dd></div>
          <div><dt>Work location</dt><dd>${offer.location}</dd></div>
          <div><dt>Work mode</dt><dd>${offer.workMode}</dd></div>
          <div><dt>Start date</dt><dd>${date(offer.startDate)}</dd></div>
          <div><dt>Reply deadline</dt><dd>${date(offer.expiresOn)} <span>23:59 UTC</span></dd></div>
        </dl>
        ${offer.notes && html`<div class="offer-notes"><h3>Offer notes</h3><p>${offer.notes}</p></div>`}
        ${!isDraft && html`<div class="terms-bottom"><a class="text-link" data-link href="${verificationUrl}">${icon('shield', 18)} Check public receipt</a>
          ${candidate && active && html`<a class="text-link" data-link href="/negotiate?${new URLSearchParams({ title: offer.title, company: offer.company, location: offer.location, annualPay: String(offer.amount), currency: offer.currency, candidateName: offer.candidateName })}">${icon('message', 18)} Plan a counter-offer</a>`}
          <a class="text-link" data-link href="/benchmark?${new URLSearchParams({ title: offer.title, location: offer.location, annualPay: String(offer.amount), currency: offer.currency })}">${icon('coins', 18)} Check pay against typical range</a><button class="button ghost compact" type="button" data-action="print">${icon('print', 17)} Print offer</button></div>`}
      </section>
      <div class="detail-aside">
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

function candidateInbox(offers = []) {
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

const reportStatus = { open: 'Open', confirmed: 'Confirmed scam', dismissed: 'Dismissed' };

function reportQueue(reports = []) {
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

function reviewPage(recruiters, reports = []) {
  const ordered = [...recruiters].sort((left, right) => Number(right.status === 'pending') - Number(left.status === 'pending'));
  return html`${pageHeading('Issuer review', 'Review employer evidence before allowing recruiters to issue offers, and triage scam reports.')}
    ${reportQueue(reports)}
    ${!ordered.length ? html`<div class="panel">${empty('No issuer requests', 'New employer registrations appear here.', 'building')}</div>` : html`<div class="review-list">
      ${ordered.map((recruiter) => html`<article class="panel review-card"><div class="review-head">
        <span class="empty-icon">${icon('building', 22)}</span><div><h2>${recruiter.company}</h2><p>${recruiter.name} · ${recruiter.email}</p></div>${badge(recruiter.status)}</div>
        <div class="review-evidence"><h3>Employer evidence</h3><p>${recruiter.evidence}</p></div>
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

const receiptCopy = {
  verified: ['Verification passed', 'The issuer is approved and the signed offer terms match this record.'],
  expired: ['Offer expired', 'The reply deadline for this offer has passed.'],
  revoked: ['Offer revoked', 'The issuer withdrew this offer.'],
  'issuer-unverified': ['Issuer approval unavailable', 'The employer does not have active issuer approval.'],
  'integrity-failed': ['Integrity check failed', 'The saved terms do not match the signature recorded when this offer was issued.'],
};

function checkRow(symbol, title, description, passed) {
  return html`<div class="receipt-check"><span class="stat-icon ${passed ? 'mint' : 'sand'}">${icon(symbol, 19)}</span><div><strong>${title}</strong><p>${description}</p></div></div>`;
}

function badgeSnippet(code) {
  const base = location.origin;
  const encoded = encodeURIComponent(code);
  return `<a href="${base}/verify?code=${encoded}"><img src="${base}/api/verify/${encoded}/badge.svg" alt="OfferTrust verification status" height="22"></a>`;
}

function verificationPage(code, receipt, error) {
  const copy = receipt && receiptCopy[receipt.result];
  return html`
    ${pageHeading('Verify an offer', 'Check a verification code before you act on an offer.')}
    <div class="verify-grid">
      <section class="panel verify-panel" aria-labelledby="code-title">
        <span class="verify-emblem">${icon('shield', 28)}</span>
        <h2 id="code-title">Enter a verification code</h2>
        <p>Copy the code from your offer or ask the recruiter for a public receipt link.</p>
        <form data-form="verify">
          <label>Offer code <input name="code" value="${code}" placeholder="OT-…" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="48" required></label>
          <button class="button primary full" type="submit">${icon('search', 18)} Verify offer</button>
        </form>
        ${state.sampleCode && html`<button type="button" class="button ghost full" data-action="sample">Try a sample code ${icon('arrow', 16)}</button>`}
      </section>
      <section class="panel receipt-panel" id="verification-result" aria-labelledby="result-title" tabindex="-1">
        ${receipt ? html`<div class="receipt-banner ${receipt.result === 'verified' ? 'valid' : 'attention'}">
          <span>${icon(receipt.result === 'verified' ? 'circleCheck' : 'warning', 25)}</span><div><h2 id="result-title">${copy[0]}</h2><p>${copy[1]}</p></div>
        </div>
        <div class="receipt-body">
          <div class="receipt-head"><div><h3>${receipt.company}</h3><p>${receipt.title}</p></div>${badge(receipt.status)}</div>
          ${receipt.demo && html`<p class="sample-note">Fictional offer from the demo workspace.</p>`}
          <div class="receipt-checks">
            ${checkRow('building', 'Employer approval', receipt.issuerVerified ? 'Approved issuer account' : 'Issuer approval unavailable', receipt.issuerVerified)}
            ${checkRow('fingerprint', 'Offer integrity', receipt.integrityPassed ? 'Signature matches the issued terms' : 'Signature does not match the stored terms', receipt.integrityPassed)}
          </div>
          <dl class="receipt-meta">
            <div><dt>Issued</dt><dd>${date(receipt.issuedAt)}</dd></div>
            <div><dt>Reply deadline</dt><dd>${date(receipt.expiresOn)}</dd></div>
            <div><dt>Offer code</dt><dd><code>${receipt.code}</code></dd></div>
            <div><dt>Record fingerprint</dt><dd><code>${receipt.fingerprint}</code></dd></div>
          </dl>
          <div class="receipt-share">
            <img class="receipt-qr" src="/api/verify/${encodeURIComponent(receipt.code)}/qr.svg" width="112" height="112" alt="QR code that opens this receipt">
            <div><h4>Share this receipt</h4><p>Scan the code to open this page, or embed the live badge in an offer letter or email signature.</p>
              <img class="receipt-badge" src="/api/verify/${encodeURIComponent(receipt.code)}/badge.svg" alt="Live OfferTrust badge for this offer" height="22">
              <button class="button ghost compact" type="button" data-action="copy" data-copy="${badgeSnippet(receipt.code)}">${icon('link', 15)} Copy badge HTML</button>
            </div>
          </div>
          <div class="receipt-actions">
            ${receipt.status === 'issued' && html`<a class="button secondary compact" href="/api/verify/${encodeURIComponent(receipt.code)}/calendar.ics" download>${icon('calendar', 16)} Add reply deadline to calendar</a>`}
            <a class="button secondary compact" href="/check?code=${encodeURIComponent(receipt.code)}" data-link>${icon('radar', 16)} Scam-check a message about this offer</a>
          </div>
        </div>` : html`<div class="verify-empty"><span class="empty-icon">${icon(error ? 'warning' : 'fingerprint', 29)}</span>
          <h2 id="result-title">${error ? 'Verification unavailable' : 'Verification result'}</h2>
          <p role="status">${error || 'Look up an offer code to see employer approval, offer status, and record integrity.'}</p>
        </div>`}
      </section>
    </div>
    <section class="panel batch-panel" aria-labelledby="batch-title">
      <div class="panel-head"><div><h2 id="batch-title">Verify many offers at once</h2><p>For background-check and HR teams. Paste up to 25 offer codes, one per line or separated by commas.</p></div></div>
      <form class="batch-form" data-form="batch">
        <label for="batch-codes" class="sr-only">Offer codes</label>
        <textarea id="batch-codes" name="codes" rows="4" required maxlength="1500" spellcheck="false" placeholder="OT-XXXX-XXXX&#10;OT-YYYY-YYYY"></textarea>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          ${state.sampleCode && html`<button class="button ghost compact" type="button" data-action="batch-sample">Use sample codes</button>`}
          <button class="button primary" type="submit">${icon('search', 17)} Verify all</button>
        </div>
      </form>
      <div id="batch-result" aria-live="polite"></div>
    </section>`;
}

const resultLabels = {
  verified: 'Verified', expired: 'Expired', revoked: 'Revoked', 'issuer-unverified': 'Issuer not approved',
  'integrity-failed': 'Integrity failed', 'not-found': 'Not found',
};

function batchView(data) {
  const order = ['verified', 'expired', 'revoked', 'issuer-unverified', 'integrity-failed', 'not-found'];
  return html`<div class="batch-summary">${order.filter((key) => data.summary[key]).map((key) => html`<span class="result-chip ${key}">${data.summary[key]} ${resultLabels[key]}</span>`)}</div>
    <div class="table-wrap"><table class="offers-table batch-table"><thead><tr><th scope="col">Offer code</th><th scope="col">Result</th><th scope="col">Employer</th><th scope="col">Role</th><th scope="col">Reply deadline</th></tr></thead>
    <tbody>${data.results.map((item) => html`<tr>
      <td><a class="text-link" href="/verify?code=${encodeURIComponent(item.code)}" data-link><code>${item.code}</code></a></td>
      <td><span class="result-chip ${item.result}">${resultLabels[item.result] ?? item.result}</span></td>
      <td>${item.company ?? '—'}</td><td>${item.title ?? '—'}</td><td>${item.expiresOn ? date(item.expiresOn) : '—'}</td>
    </tr>`)}</tbody></table></div>
    <div class="form-actions"><button class="button secondary compact" type="button" data-action="batch-csv">${icon('file', 16)} Download results as CSV</button></div>`;
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function authPage(register) {
  return html`${pageHeading(register ? 'Register as a recruiter' : 'Sign in to OfferTrust',
    register ? 'Submit your employer for review.' : 'Open your recruiter or administrator workspace.')}
    <div class="panel auth-panel">
      <form data-form="${register ? 'register' : 'login'}">
        ${register && html`<label>Your name <input name="name" required minlength="2" maxlength="90" autocomplete="name"></label>
          <label>Employer name <input name="company" required minlength="2" maxlength="90" autocomplete="organization"></label>`}
        <label>${register ? 'Work email' : 'Email address'} <input name="email" type="email" required maxlength="160" autocomplete="username"></label>
        <label>Password <input name="password" type="password" required maxlength="128" minlength="${register ? 12 : 1}" autocomplete="${register ? 'new-password' : 'current-password'}"></label>
        ${register && html`<label>Employer verification evidence <textarea name="evidence" rows="4" required minlength="8" maxlength="600" placeholder="Company site and a contact who can confirm your recruiting role"></textarea></label>`}
        <p class="form-error" role="alert" hidden></p>
        <button class="button primary full" type="submit">${register ? 'Request issuer approval' : 'Sign in'}</button>
      </form>
      <p class="auth-alternate">${register ? html`Already registered? <a class="text-link" data-link href="/login">Sign in</a>`
        : html`New recruiter? <a class="text-link" data-link href="/register">Register an employer</a>`}</p>
    </div>`;
}

function accessPage(title = 'Sign in to open this workspace') {
  return html`${pageHeading(title)}<div class="panel">${empty('Account access required', 'Sign in to continue to your workspace.', 'lock',
    html`<a class="button primary" href="/login" data-link>Sign in</a>`)}</div>`;
}

function messagePage(title, description) {
  return html`<div class="panel">${empty(title, description, 'warning',
    html`<a class="button secondary" href="/app" data-link>Back to workspace</a>`)}</div>`;
}

async function fetchSession() {
  const session = await api('/session');
  state.actor = session.actor;
  state.demoEnabled = session.demoEnabled;
  state.sampleCode = session.sampleCode;
  state.advisorEnabled = Boolean(session.advisorEnabled);
  state.negotiatorEnabled = Boolean(session.negotiatorEnabled);
}

const roleRoutes = { recruiter: '/offers', candidate: '/candidate', admin: '/review' };

async function setRole(role) {
  state.actor = (await api('/demo', 'POST', { role })).actor;
}

function updatePath(path, replace) {
  if (location.pathname + location.search === path && !location.hash) return;
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
}

async function route({ focus = true } = {}) {
  const epoch = ++state.epoch;
  let path = location.pathname;
  let outlet = document.querySelector('#main');
  if (!outlet || !document.querySelector('.layout')) {
    render(app, shell(path, html`<p class="loading" role="status">Loading…</p>`));
    outlet = document.querySelector('#main');
  } else {
    outlet.setAttribute('aria-busy', 'true');
  }

  let content;
  try {
    if (path === '/app' || path === '/offers') {
      if (!state.actor && state.demoEnabled) await setRole('recruiter');
      if (state.actor && state.actor.role !== 'recruiter') {
        path = roleRoutes[state.actor.role];
        updatePath(path, true);
      }
    }

    if (path === '/verify') {
      const code = (new URLSearchParams(location.search).get('code') || '').trim().toUpperCase().slice(0, 48);
      let receipt;
      let error;
      if (code) {
        try { ({ receipt } = await api('/verify/' + encodeURIComponent(code))); }
        catch (failure) { error = failure.message; }
      }
      content = verificationPage(code, receipt, error);
    } else if (path === '/login' || path === '/register') {
      content = authPage(path === '/register');
    } else if (path === '/candidate' || path === '/offer') {
      if (path === '/offer' && location.hash) {
        const invite = parseInvite(location.href);
        const accepted = await api('/invite', 'POST', invite);
        state.actor = accepted.actor;
        updatePath('/offer', true);
        content = offerDetail(accepted.offer, undefined, accepted.audit);
      } else if (path === '/offer' && state.actor?.offerCode) {
        const { offer, audit } = await api('/offers/' + state.actor.offerCode);
        content = offerDetail(offer, undefined, audit);
      } else {
        const offers = state.actor?.role === 'candidate' ? (await api('/offers')).offers : [];
        content = candidateInbox(offers);
      }
    } else if (path === '/review') {
      content = state.actor?.role === 'admin'
        ? reviewPage(...await Promise.all([api('/recruiters').then((data) => data.recruiters), api('/reports').then((data) => data.reports)]))
        : accessPage('Administrator access');
    } else if (path === '/app' || path === '/offers') {
      content = state.actor ? dashboard(...await Promise.all([
        api('/offers').then((data) => data.offers),
        api('/insights').then((data) => data.insights).catch(() => null),
        api('/activity?limit=6').then((data) => data.activity).catch(() => []),
      ])) : accessPage();
    } else if (path === '/check') {
      content = checkPage({ offerCode: (new URLSearchParams(location.search).get('code') || '').slice(0, 48) });
    } else if (path === '/compare') {
      content = comparePage();
    } else if (path === '/developers') {
      content = developersPage(await api('/openapi.json'));
    } else if (path === '/negotiate') {
      const query = new URLSearchParams(location.search);
      const prefill = Object.fromEntries(['title', 'company', 'location', 'annualPay', 'currency', 'targetPay', 'candidateName']
        .map((key) => [key, (query.get(key) || '').slice(0, 120) || undefined]));
      const { asks } = await api('/negotiate/asks');
      content = negotiatePage(prefill, asks);
    } else if (path === '/benchmark') {
      const query = new URLSearchParams(location.search);
      const prefill = Object.fromEntries(['title', 'location', 'annualPay', 'currency', 'experienceYears']
        .map((key) => [key, (query.get(key) || '').slice(0, 120) || undefined]));
      const { locations } = await api('/benchmark/locations').catch(() => ({ locations: [] }));
      content = benchmarkPage(prefill, locations);
    } else if (path === '/insights') {
      if (!state.actor && state.demoEnabled) await setRole('recruiter');
      content = state.actor?.role === 'recruiter' ? insightsPage((await api('/insights')).insights) : accessPage('Recruiter access');
    } else if (path === '/offers/new') {
      content = state.actor?.issuerStatus === 'verified' ? offerForm() : accessPage('Approved issuer access');
    } else if (path.startsWith('/offers/')) {
      if (!state.actor) content = accessPage('Private offer');
      else {
        const [, , code, suffix] = path.split('/');
        const { offer, invite, audit } = await api('/offers/' + encodeURIComponent(code));
        if (suffix === 'edit') {
          content = state.actor.issuerStatus === 'verified' && offer.status === 'draft' ? offerForm(offer) : accessPage('Draft editing');
        } else content = offerDetail(offer, invite, audit);
      }
    } else content = messagePage('Page unavailable', 'Open a page from the navigation menu.');
  } catch (error) {
    content = messagePage('Unable to open this page', error.message);
  }

  if (epoch !== state.epoch) return;
  render(app, shell(path, content));
  const heading = document.querySelector('#main h1') ?? document.querySelector('#main h2');
  document.title = heading ? heading.textContent + ' | OfferTrust' : 'OfferTrust';
  if (focus) {
    const target = path === '/verify' && location.search ? document.querySelector('#verification-result') : document.querySelector('#main');
    target?.focus({ preventScroll: true });
  }
}

function navigate(path, replace = false) {
  updatePath(path, replace);
  window.scrollTo(0, 0);
  return route();
}

function parseInvite(value) {
  const link = new URL(value);
  const hash = decodeURIComponent(link.hash.slice(1));
  const [code, token, extra] = hash.split('~');
  if (link.origin !== location.origin || link.pathname !== '/offer' || !code || !token || extra) {
    throw new Error('Enter the full private OfferTrust invitation link.');
  }
  return { code, token };
}

function filteredOffers() {
  const controls = document.querySelector('[data-offer-filters]');
  const search = controls.querySelector('[data-search]').value.trim().toLowerCase();
  const status = controls.querySelector('[data-status]').value;
  const matches = state.offers.filter((offer) => {
    const text = [offer.candidateName, offer.candidateEmail, offer.title].join(' ').toLowerCase();
    return (!status || offer.status === status) && text.includes(search);
  });
  render(document.querySelector('#offer-table'), offerTable(matches));
  document.querySelector('#offer-count').textContent = matches.length + (matches.length === 1 ? ' offer shown' : ' offers shown');
}

function confirmAction(title, description) {
  const dialog = document.querySelector('#confirm-dialog');
  if (dialog.open) return Promise.resolve(false);
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('p').textContent = description;
  dialog.querySelector('[value="confirm"]').textContent = title;
  dialog.returnValue = 'cancel';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }));
}

const offerCommands = {
  issue: ['Issue offer', 'This signs the offer terms and creates the private invitation and public receipt.', 'Offer issued. The invitation is ready to copy.'],
  revoke: ['Revoke offer', 'The candidate will lose access and the receipt will show that the offer was withdrawn.', 'Offer revoked.'],
  accept: ['Accept offer', 'OfferTrust will record your acceptance and show it to the recruiter.', 'Offer accepted.'],
  decline: ['Decline offer', 'OfferTrust will record your decision and show it to the recruiter.', 'Offer declined.'],
};

async function clipboard(value) {
  try {
    await navigator.clipboard.writeText(value);
    notify('Link copied to clipboard.');
  } catch {
    const dialog = document.querySelector('#confirm-dialog');
    dialog.querySelector('h2').textContent = 'Copy link';
    const field = document.createElement('textarea');
    field.readOnly = true;
    field.value = value;
    field.setAttribute('aria-label', 'Link to copy');
    const description = dialog.querySelector('p');
    description.textContent = 'Select and copy the link below.';
    description.append(field);
    const finish = dialog.querySelector('[value="confirm"]');
    finish.textContent = 'Done';
    dialog.showModal();
    field.focus();
    field.select();
  }
}

async function clickAction(control) {
  const { action, role, code, command, copy } = control.dataset;
  if (action === 'role') {
    await setRole(role);
    return navigate(roleRoutes[role]);
  }
  if (action === 'report-review') {
    const { id, decision } = control.dataset;
    if (decision === 'confirm' && !await confirmAction('Confirm scam report', 'Messages from this sender will show a high-risk warning in every scam check.')) return;
    await api('/reports/' + id + '/review', 'POST', { decision });
    await route({ focus: false });
    notify(decision === 'confirm' ? 'Report confirmed.' : decision === 'dismiss' ? 'Report dismissed.' : 'Report reopened.');
    return;
  }
  if (action === 'batch-sample') {
    const field = document.querySelector('#batch-codes');
    field.value = [state.sampleCode, 'OT-ABCDEF123456-ABCDEF12345678'].join('\n');
    return field.focus();
  }
  if (action === 'batch-csv' && state.lastBatch) {
    const rows = [['code', 'result', 'company', 'title', 'status', 'expiresOn'],
      ...state.lastBatch.results.map((item) => [item.code, item.result, item.company, item.title, item.status, item.expiresOn])];
    const blob = new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv' });
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'offertrust-verification.csv' });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return;
  }
  if (action === 'audit') {
    const { audit } = await api('/offers/' + encodeURIComponent(code) + '/audit');
    render(control.closest('.audit-body'), auditView(audit));
    return;
  }
  if (action === 'advise') {
    const box = control.closest('#advisor-box');
    control.disabled = true;
    control.textContent = 'Asking the advisor…';
    try {
      const { advice } = await api('/advise', 'POST', {
        text: state.lastAssess.text, sender: state.lastAssess.sender, employer: state.lastAssess.employer,
      });
      render(box, adviceView(advice));
    } catch (failure) {
      control.disabled = false;
      control.textContent = 'Try the advisor again';
      notify(failure.message);
    }
    return;
  }
  if (action === 'assess-example') {
    const form = control.closest('form');
    for (const [key, value] of Object.entries(scamExample)) form.elements[key].value = value;
    return form.elements.text.focus();
  }
  if (action === 'sample') return navigate('/verify?code=' + state.sampleCode);
  if (action === 'copy') return clipboard(copy);
  if (action === 'print') return window.print();
  if (action === 'logout') {
    await api('/logout', 'POST', {});
    state.actor = null;
    return navigate('/login');
  }
  if (action === 'refresh') {
    await fetchSession();
    return route();
  }
  if (action === 'offer') {
    const [title, description, completion] = offerCommands[command];
    if (!await confirmAction(title, description)) return;
    await api('/offers/' + code + '/actions', 'POST', { action: command });
    await route();
    notify(completion);
  }
}

app.addEventListener('click', async (event) => {
  const link = event.target.closest('a[data-link]');
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    return navigate(link.pathname + link.search);
  }
  const control = event.target.closest('[data-action]');
  if (!control || control.dataset.busy) return;
  control.dataset.busy = 'true';
  try { await clickAction(control); }
  catch (error) { notify(error.message); }
  finally { delete control.dataset.busy; }
});

app.addEventListener('input', (event) => {
  if (event.target.matches('[data-search]')) filteredOffers();
});

app.addEventListener('change', async (event) => {
  if (event.target.matches('[data-status]')) filteredOffers();
  if (!event.target.matches('[data-role-select]')) return;
  const picker = event.target;
  picker.disabled = true;
  try { await clickAction({ dataset: { action: 'role', role: picker.value } }); }
  catch (error) { notify(error.message); picker.value = state.actor.role; }
  finally { picker.disabled = false; }
});

app.addEventListener('submit', async (event) => {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  if (form.dataset.busy) return;
  form.dataset.busy = 'true';
  const submitter = event.submitter;
  if (submitter) submitter.disabled = true;
  const error = form.querySelector('.form-error');
  if (error) error.hidden = true;
  const body = Object.fromEntries(new FormData(form));
  const kind = form.dataset.form;
  try {
    if (kind === 'report') {
      const subject = body.subject.trim();
      const payload = { channel: body.channel, reason: body.reason };
      if (/^OT-/i.test(subject)) payload.offerCode = subject.toUpperCase();
      else payload.sender = subject;
      if (body.note?.trim()) payload.note = body.note.trim();
      await api('/reports', 'POST', payload);
      render(form.closest('.report-box'), html`<p class="verification-note ok" role="status">${icon('check', 15)} Thank you. Your report helps flag this sender for other candidates.</p>`);
    } else if (kind === 'negotiate') {
      const data = new FormData(form);
      const offer = { title: body.title, company: body.company, annualPay: Number(body.annualPay), currency: body.currency };
      if (body.location?.trim()) offer.location = body.location.trim();
      if (body.candidateName?.trim()) offer.candidateName = body.candidateName.trim();
      const goals = { asks: data.getAll('asks') };
      if (body.targetPay) goals.targetPay = Number(body.targetPay);
      if (body.notes?.trim()) goals.notes = body.notes.trim();
      const target = document.querySelector('#negotiate-result');
      render(target, html`<section class="panel assessment-empty" role="status">${icon('message', 26)}<h2>Writing your draft…</h2></section>`);
      try {
        render(target, negotiationView(await api('/negotiate', 'POST', { offer, goals, tone: body.tone })));
      } catch (failure) {
        render(target, html`<section class="panel assessment-empty">${icon('message', 26)}<h2>Your draft appears here</h2></section>`);
        throw failure;
      }
      target.querySelector('h2')?.setAttribute('tabindex', '-1');
      target.querySelector('h2')?.focus();
    } else if (kind === 'benchmark') {
      const payload = { title: body.title, annualPay: Number(body.annualPay), currency: body.currency };
      if (body.location?.trim()) payload.location = body.location.trim();
      if (body.experienceYears !== '') payload.experienceYears = Number(body.experienceYears);
      const result = await api('/benchmark', 'POST', payload);
      state.lastBenchmark = { title: payload.title, location: payload.location ?? '', annualPay: String(payload.annualPay), currency: payload.currency };
      const target = document.querySelector('#benchmark-result');
      render(target, benchmarkView(result, payload.annualPay));
      placeBand(target);
      target.querySelector('h2')?.setAttribute('tabindex', '-1');
      target.querySelector('h2')?.focus();
    } else if (kind === 'batch') {
      const codes = String(body.codes || '').split(/[\s,;]+/).map((code) => code.trim()).filter(Boolean);
      const data = await api('/verify/batch', 'POST', { codes });
      state.lastBatch = data;
      render(document.querySelector('#batch-result'), batchView(data));
    } else if (kind === 'compare') {
      const data = new FormData(form);
      const offers = [0, 1, 2, 3].map((index) => {
        const label = String(data.get('label-' + index) || '').trim();
        if (!label) return null;
        const offer = {
          label, annualPay: Number(data.get('annualPay-' + index)), currency: data.get('currency-' + index),
          workMode: data.get('workMode-' + index), growth: Number(data.get('growth-' + index)),
          commuteMinutes: Number(data.get('commuteMinutes-' + index) || 0),
        };
        const code = String(data.get('offerCode-' + index) || '').trim().toUpperCase();
        if (code) offer.offerCode = code;
        return offer;
      }).filter(Boolean);
      const priorities = Object.fromEntries(['pay', 'flexibility', 'growth', 'trust', 'commute']
        .map((key) => [key, Number(data.get('priority-' + key))]));
      const result = await api('/compare', 'POST', { offers, priorities });
      const target = document.querySelector('#compare-result');
      render(target, comparisonView(result));
      target.querySelector('h2')?.setAttribute('tabindex', '-1');
      target.querySelector('h2')?.focus();
    } else if (kind === 'assess') {
      const payload = { text: body.text };
      for (const key of ['sender', 'employer']) if (body[key]?.trim()) payload[key] = body[key].trim();
      if (body.salary !== '') payload.salary = Number(body.salary);
      if (body.offerCode?.trim()) payload.offerCode = body.offerCode.trim().toUpperCase();
      const [result, options] = await Promise.all([
        api('/assess', 'POST', payload),
        state.reportOptions ? Promise.resolve(state.reportOptions) : api('/reports/options'),
      ]);
      state.lastAssess = payload;
      state.reportOptions = options;
      const target = document.querySelector('#assess-result');
      render(target, assessmentView(result));
      target.querySelector('h2')?.setAttribute('tabindex', '-1');
      target.querySelector('h2')?.focus();
    } else if (kind === 'verify') {
      await navigate('/verify?code=' + encodeURIComponent(body.code.trim().toUpperCase()));
    } else if (kind === 'offer') {
      body.amount = Number(body.amount);
      const code = form.dataset.code;
      const { offer } = await api(code ? '/offers/' + code : '/offers', code ? 'PUT' : 'POST', body);
      await navigate('/offers/' + offer.code);
      notify(code ? 'Draft updated.' : 'Draft saved.');
    } else if (kind === 'invite') {
      const { actor } = await api('/invite', 'POST', parseInvite(body.invite));
      state.actor = actor;
      await navigate('/offer');
    } else if (kind === 'review') {
      body.decision = submitter?.value;
      if (body.decision === 'reject' && !await confirmAction('Reject issuer', 'Offers from this issuer will no longer pass employer verification.')) return;
      await api('/recruiters/' + form.dataset.id + '/review', 'POST', body);
      await route();
      notify(body.decision === 'approve' ? 'Issuer approved.' : 'Issuer rejected.');
    } else {
      state.actor = (await api('/' + kind, 'POST', body)).actor;
      await navigate(roleRoutes[state.actor.role]);
      if (kind === 'register') notify('Employer submitted for review.');
    }
  } catch (failure) {
    if (error) {
      error.hidden = false;
      error.textContent = failure.message;
    } else notify(failure.message);
  } finally {
    if (submitter) submitter.disabled = false;
    delete form.dataset.busy;
  }
});

window.addEventListener('popstate', () => route());
window.addEventListener('hashchange', () => { if (location.pathname === '/offer' && location.hash) route(); });

try {
  await fetchSession();
  await route({ focus: false });
} catch (error) {
  render(app, shell(location.pathname, messagePage('OfferTrust is unavailable', error.message)));
}
