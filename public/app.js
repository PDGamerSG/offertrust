import { api, app, csvCell, empty, html, icon, initials, navLink, notify, pageHeading, render, roleLink, sha256File, state } from './js/core.js';
import { auditView, candidateInbox, dashboard, insightsPage, offerDetail, offerForm, offerTable, options, reviewPage } from './js/offers.js';
import { adviceView, assessmentView, benchmarkPage, benchmarkView, checkPage, comparePage, comparisonView, negotiatePage, negotiationView, placeBand, scamExample } from './js/tools.js';
import { batchView, letterResultView, verificationPage } from './js/verification.js';
import { headerExample, headersView, inspectPage, linkExample, linksView } from './js/inspect.js';
import { trendsPage } from './js/trends.js';
import { developersPage } from './js/developers.js';
import { assistantPage, clearConversation, conversationView, loadConversation, saveConversation } from './js/assistant.js';
import { initPalette, openPalette, shortcutLabel } from './js/palette.js';

function shell(path, content) {
  const actor = state.actor;
  const playground = actor?.playground;
  const candidateView = actor?.role === 'candidate' && path.startsWith('/offers/');
  const offers = (path === '/app' || path.startsWith('/offers')) && !candidateView;
  const candidate = path === '/candidate' || path === '/offer' || candidateView;
  const review = path === '/review';
  const label = path === '/trends' ? 'Scam trends' : path === '/inspect' ? 'Link and email check' : path === '/assistant' ? 'Ask OfferTrust' : path === '/developers' ? 'Developer API' : path === '/negotiate' ? 'Negotiation coach' : path === '/benchmark' ? 'Pay check' : path === '/compare' ? 'Compare offers' : path === '/check' ? 'Scam check' : path === '/insights' ? 'Hiring insights' : path === '/verify' ? 'Verify an offer' : candidate ? 'Candidate inbox' : review ? 'Issuer review' : offers ? 'Recruitment offers' : 'Account';
  return html`
    <div class="layout">
      <aside class="sidebar">
        <a class="brand" href="/"><img src="/favicon.svg?v=ink" width="38" height="38" alt=""><span>OfferTrust</span></a>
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
            ${navLink('/assistant', 'Ask OfferTrust', 'spark', path === '/assistant')}
            ${navLink('/check', 'Scam check', 'radar', path === '/check')}
            ${navLink('/inspect', 'Link and email check', 'link', path === '/inspect')}
            ${navLink('/trends', 'Scam trends', 'flag', path === '/trends')}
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
          <a class="mobile-brand" href="/" aria-label="OfferTrust home"><img src="/favicon.svg?v=ink" width="34" height="34" alt=""></a>
          <div class="breadcrumb"><span>Workspace</span> ${icon('chevron', 13)} <strong>${label}</strong></div>
          <button class="palette-open" type="button" data-action="palette" aria-label="Search or paste a code" aria-keyshortcuts="Control+K Meta+K">${icon('search', 16)}<span>Search or paste a code</span><kbd>${shortcutLabel}</kbd></button>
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
  state.assistantModel = Boolean(session.assistantModel);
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
        content = offerDetail(accepted.offer, undefined, accepted.audit, await publicReceipt(accepted.offer.code));
      } else if (path === '/offer' && state.actor?.offerCode) {
        const { offer, audit } = await api('/offers/' + state.actor.offerCode);
        content = offerDetail(offer, undefined, audit, await publicReceipt(offer.code));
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
        api('/domain').catch(() => null),
      ])) : accessPage();
    } else if (path === '/check') {
      content = checkPage({ offerCode: (new URLSearchParams(location.search).get('code') || '').slice(0, 48) });
    } else if (path === '/compare') {
      content = comparePage();
    } else if (path === '/trends') {
      content = trendsPage(await api('/reports/trends'));
    } else if (path === '/inspect') {
      content = inspectPage();
    } else if (path === '/assistant') {
      content = assistantPage();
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
        } else content = offerDetail(offer, invite, audit, state.actor.role === 'candidate' ? await publicReceipt(offer.code) : null);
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
  // A check chosen in the command box arrives with the pasted text; fill the form and run it.
  const fill = state.pendingFill;
  state.pendingFill = null;
  const form = fill && document.querySelector('[data-form="' + fill.form + '"]');
  if (form?.elements[fill.field]) {
    form.elements[fill.field].value = fill.value;
    form.requestSubmit();
  }
}

function publicReceipt(code) {
  return api('/verify/' + encodeURIComponent(code)).then((data) => data.receipt).catch(() => null);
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
  if (action === 'palette') return openPalette();
  if (action === 'assistant-suggest') {
    const form = document.querySelector('[data-form=assistant]');
    form.elements.message.value = control.dataset.text;
    form.requestSubmit();
    return;
  }
  if (action === 'inspect-example') {
    const form = document.querySelector('[data-form=' + control.dataset.kind + ']');
    if (control.dataset.kind === 'links') {
      form.elements.text.value = linkExample.text;
      form.elements.employer.value = linkExample.employer;
    } else form.elements.headers.value = headerExample;
    return form.querySelector('textarea').focus();
  }
  if (action === 'domain-check') {
    const status = document.querySelector('#domain-status');
    status.textContent = 'Looking up the TXT record…';
    const result = await api('/domain/check', 'POST', {});
    if (result.found) {
      await route({ focus: false });
      notify(result.domain + ' is verified.');
    } else {
      status.textContent = result.records
        ? 'Found ' + result.records + ' TXT ' + (result.records === 1 ? 'record' : 'records') + ', but none match. Check the value and try again.'
        : 'No TXT record yet. DNS changes can take a few minutes to appear.';
    }
    return;
  }
  if (action === 'letter-clear') {
    const form = control.closest('form');
    form.elements.letterHash.value = '';
    form.querySelector('#letter-status').textContent = 'Letter removed. Save the draft to apply.';
    control.remove();
    return;
  }
  if (action === 'assistant-reset') {
    clearConversation();
    return route({ focus: false });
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

app.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.target.matches('[data-enter-submit]')) {
    event.preventDefault();
    event.target.form.requestSubmit();
  }
});

app.addEventListener('input', (event) => {
  if (event.target.matches('[data-search]')) filteredOffers();
});

const LETTER_LIMIT = 25 * 1024 * 1024;

async function fingerprintLetter(input) {
  const status = input.form.querySelector('#letter-status');
  const file = input.files[0];
  if (!file) return;
  if (file.size > LETTER_LIMIT) {
    input.value = '';
    status.textContent = 'Choose a letter file under 25 MB.';
    return;
  }
  status.textContent = 'Fingerprinting ' + file.name + '…';
  const hash = await sha256File(file);
  input.form.elements.letterHash.value = hash;
  render(status, html`${icon('check', 14)} ${file.name}: fingerprint <code>${hash.slice(0, 16)}…</code> is signed into the offer when you issue it.`);
}

async function checkLetter(input) {
  const target = document.querySelector('#letter-result');
  const file = input.files[0];
  if (!file) return;
  if (file.size > LETTER_LIMIT) {
    render(target, html`<p class="verification-note warn" role="status">Choose a file under 25 MB.</p>`);
    return;
  }
  render(target, html`<p class="muted-line" role="status">Fingerprinting ${file.name}…</p>`);
  try {
    const result = await api('/verify/' + encodeURIComponent(input.dataset.code) + '/letter', 'POST', { sha256: await sha256File(file) });
    render(target, letterResultView(result, file.name));
  } catch (failure) {
    render(target, html`<p class="verification-note warn" role="status">${failure.message}</p>`);
  }
}

app.addEventListener('change', async (event) => {
  if (event.target.matches('[data-letter-file]')) return fingerprintLetter(event.target).catch((error) => notify(error.message));
  if (event.target.matches('[data-letter-check]')) return checkLetter(event.target);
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
    if (kind === 'assistant') {
      const text = String(body.message || '').trim();
      if (!text) return;
      const messages = loadConversation();
      messages.push({ role: 'user', content: text });
      saveConversation();
      form.reset();
      const log = document.querySelector('#chat-log');
      document.querySelector('.chat-empty')?.remove();
      render(log, conversationView(messages, true));
      log.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' });
      try {
        const answer = await api('/assistant', 'POST', { messages: messages.slice(-12).map(({ role, content }) => ({ role, content })) });
        messages.push({ role: 'assistant', content: answer.reply, toolCalls: answer.toolCalls, actions: answer.actions, source: answer.source, model: answer.model, notice: answer.notice });
      } catch (failure) {
        messages.pop();
        form.elements.message.value = text;
        throw failure;
      } finally {
        saveConversation();
        render(log, conversationView(messages));
        log.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' });
        form.elements.message.focus();
      }
    } else if (kind === 'report') {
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
    } else if (kind === 'links') {
      const payload = { text: body.text };
      if (body.employer?.trim()) payload.employer = body.employer.trim();
      const target = document.querySelector('#links-result');
      render(target, linksView(await api('/inspect/links', 'POST', payload)));
      target.querySelector('h2')?.setAttribute('tabindex', '-1');
      target.querySelector('h2')?.focus();
    } else if (kind === 'headers') {
      const target = document.querySelector('#headers-result');
      render(target, headersView(await api('/inspect/headers', 'POST', { headers: body.headers })));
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

initPalette((item) => {
  state.pendingFill = item.fill ?? null;
  return navigate(item.href);
});

window.addEventListener('popstate', () => route());
window.addEventListener('hashchange', () => { if (location.pathname === '/offer' && location.hash) route(); });

try {
  await fetchSession();
  await route({ focus: false });
} catch (error) {
  render(app, shell(location.pathname, messagePage('OfferTrust is unavailable', error.message)));
}
