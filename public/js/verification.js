import { api, badge, date, empty, html, icon, pageHeading, postmark, state } from './core.js';

export const receiptCopy = {
  verified: ['Verification passed', 'The issuer is approved and the signed offer terms match this record.'],
  expired: ['Offer expired', 'The reply deadline for this offer has passed.'],
  revoked: ['Offer revoked', 'The issuer withdrew this offer.'],
  'issuer-unverified': ['Issuer approval unavailable', 'The employer does not have active issuer approval.'],
  'integrity-failed': ['Integrity check failed', 'The saved terms do not match the signature recorded when this offer was issued.'],
};

const resultStamps = {
  verified: ['VERIFIED', 'ok'], expired: ['EXPIRED', 'warn'], revoked: ['REVOKED', 'bad'],
  'issuer-unverified': ['UNAPPROVED', 'warn'], 'integrity-failed': ['ALTERED', 'bad'],
};

function resultStamp(result) {
  const [label, tone] = resultStamps[result] ?? ['CHECKED', 'warn'];
  return postmark(label, new Date(), tone);
}

export function checkRow(symbol, title, description, passed) {
  return html`<div class="receipt-check"><span class="stat-icon ${passed ? 'mint' : 'sand'}">${icon(symbol, 19)}</span><div><strong>${title}</strong><p>${description}</p></div></div>`;
}

export function badgeSnippet(code) {
  const base = location.origin;
  const encoded = encodeURIComponent(code);
  return `<a href="${base}/verify?code=${encoded}"><img src="${base}/api/verify/${encoded}/badge.svg" alt="OfferTrust verification status" height="22"></a>`;
}

export function verificationPage(code, receipt, error) {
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
          <div><div><span class="receipt-code">${receipt.code}</span><h2 id="result-title">${copy[0]}</h2><p>${copy[1]}</p></div></div>
          ${resultStamp(receipt.result)}
        </div>
        <div class="receipt-body">
          <div class="receipt-head"><div><h3>${receipt.company}</h3><p>${receipt.title}</p></div>${badge(receipt.status)}</div>
          ${receipt.demo && html`<p class="sample-note">Fictional offer from the demo workspace.</p>`}
          <div class="receipt-checks">
            ${checkRow('building', 'Employer approval', receipt.issuerVerified ? 'Approved issuer account' : 'Issuer approval unavailable', receipt.issuerVerified)}
            ${checkRow('fingerprint', 'Offer integrity', receipt.integrityPassed ? 'Signature matches the issued terms' : 'Signature does not match the stored terms', receipt.integrityPassed)}
            ${receipt.issuerDomain && checkRow('link', 'Employer domain', 'The issuer proved control of ' + receipt.issuerDomain + ' with a DNS record. Genuine emails about this offer come from this domain.', true)}
            ${receipt.letterRegistered && checkRow('file', 'Offer letter', 'The issuer signed a fingerprint of the letter file into this offer', true)}
          </div>
          ${receipt.letterRegistered && html`<div class="letter-check">
            <h4>${icon('file', 16)} Check your offer letter file</h4>
            <p>Choose the letter you received. It is fingerprinted on this device with SHA-256 and never uploaded; only the fingerprint is compared.</p>
            <label class="file-pick">Offer letter file <input type="file" data-letter-check data-code="${receipt.code}"></label>
            ${receipt.code === state.sampleCode && html`<p class="help">Try it with the <a class="text-link" href="/samples/northline-offer-letter.txt" download>sample letter</a>, then change one character and check it again.</p>`}
            <div id="letter-result" aria-live="polite"></div>
          </div>`}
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
        </div>` : html`<div class="verify-empty">${error ? postmark('NOT FOUND', new Date(), 'bad') : html`<span class="empty-icon">${icon('fingerprint', 26)}</span>`}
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

export function letterResultView(result, fileName) {
  if (!result.registered) return html`<p class="verification-note warn" role="status">${icon('warning', 15)} The employer did not register a letter for this offer.</p>`;
  return result.match
    ? html`<p class="verification-note ok" role="status">${icon('check', 15)} ${fileName} matches the letter the employer registered. It has not been changed.</p>`
    : html`<p class="verification-note warn" role="status">${icon('warning', 15)} ${fileName} does not match the registered letter. It may have been edited, or it is a different version. Ask the employer to confirm before you sign anything.</p>`;
}

export const resultLabels = {
  verified: 'Verified', expired: 'Expired', revoked: 'Revoked', 'issuer-unverified': 'Issuer not approved',
  'integrity-failed': 'Integrity failed', 'not-found': 'Not found',
};

export function batchView(data) {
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
