import { Markup, empty, html, icon, money2, ordinal, pageHeading, postmark, state } from './core.js';

export const scamExample = {
  text: 'Congratulations!! You have been SELECTED for the Work From Home Data Entry role at Northwind Labs. No interview needed. Earn Rs 45,000 per week. To confirm your seat pay a refundable registration fee of Rs 2,500 via UPI and share your Aadhaar and bank account details. HR will contact you on WhatsApp only. Reply within 24 hours, limited slots! Keep this confidential. Apply: bit.ly/nw-jobs',
  sender: 'hr.recruit.team@gmail.com', employer: 'Northwind Labs', salary: '',
};

export function suggestedReason(result) {
  const ids = result.signals.map((signal) => signal.id);
  if (ids.includes('upfront_fee') || ids.includes('untraceable_payment')) return 'upfront-fee';
  if (ids.includes('sensitive_data')) return 'identity-documents';
  if (ids.includes('chat_only')) return 'chat-only';
  if (ids.includes('unrealistic_pay')) return 'unrealistic-pay';
  if (ids.includes('urgency')) return 'pressure';
  if (ids.includes('domain_mismatch') || ids.includes('freemail_sender')) return 'fake-company';
  return 'other';
}

export function assessmentView(result) {
  const tone = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }[result.level] ?? result.level;
  return html`<section class="panel assessment ${result.level}" aria-labelledby="assessment-title">
    <div class="assessment-head">
      <div class="risk-score"><strong>${result.score}</strong><span>/100</span></div>
      <div><span class="risk-chip ${result.level}">${tone}</span><h2 id="assessment-title">${result.verdict}</h2></div>
      ${postmark({ high: 'HIGH RISK', medium: 'CAUTION', low: 'LOW RISK' }[result.level] ?? 'CHECKED', new Date(), { high: 'bad', medium: 'warn', low: 'good' }[result.level] ?? 'ok')}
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

export function adviceView(advice) {
  return html`<div class="advisor-result">
    <h3>Explanation</h3>${advice.explanation.split(/\n+/).map((line) => html`<p>${line}</p>`)}
    ${advice.reply && html`<h3>Suggested reply</h3><pre class="advisor-reply">${advice.reply}</pre>
      <button class="button secondary compact" type="button" data-action="copy" data-copy="${advice.reply}">${icon('link', 16)} Copy reply</button>`}
    <p class="advisor-note">Generated by ${advice.model}. Check it before you send it.</p>
  </div>`;
}

export const currencies = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED'];

export function compareRow(index) {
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

export function comparePage() {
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

export function comparisonView(result) {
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

export const benchmarkCurrencies = ['INR', 'USD', 'GBP', 'EUR', 'SGD', 'AED'];

export function benchmarkPage(prefill = {}, locations = []) {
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

export const positionLabels = {
  'well-below': 'Well below range', below: 'Below range', within: 'Within range', above: 'Above range', 'well-above': 'Far above range', unknown: 'Not comparable',
};

export function benchmarkView(result, pay) {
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

export function placeBand(root) {
  for (const element of root.querySelectorAll('[data-left]')) {
    element.style.left = element.dataset.left + '%';
    if (element.dataset.width) element.style.width = element.dataset.width + '%';
  }
}

export function askLabel(label) {
  const text = label.replace(/^an? /, '');
  return text[0].toUpperCase() + text.slice(1);
}

export function negotiatePage(prefill = {}, asks = []) {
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

export function negotiationView(result) {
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

export function checkPage(prefill = {}) {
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
