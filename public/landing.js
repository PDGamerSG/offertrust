const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced && 'IntersectionObserver' in window) {
  root.classList.add('ot-motion');
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.setAttribute('data-revealed', 'true');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  document.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
}

async function showSample() {
  try {
    const response = await fetch('/api/session', { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    const { sampleCode } = await response.json();
    if (!sampleCode) return;
    document.querySelector('#sample-link').href = '/verify?code=' + encodeURIComponent(sampleCode);
    document.querySelector('#sample-hint').hidden = false;
  } catch {
    // The verifier still works without the sample link.
  }
}

showSample();

const scamForm = document.querySelector('#scam-form');

if (scamForm) {
  const submitButton = scamForm.querySelector('#scam-submit');
  const exampleButton = scamForm.querySelector('#scam-example');
  const errorRegion = scamForm.querySelector('#scam-error');
  const resultPanel = document.querySelector('#scam-result');
  const LEVELS = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' };
  const SEVERITIES = { high: 'High', medium: 'Medium', low: 'Low', good: 'Good sign' };

  const EXAMPLE = {
    text: [
      'Dear Candidate,',
      '',
      'Congratulations! You have been shortlisted for the Remote Data Entry Executive role at Northwind Labs. Salary: ₹65,000 per month. No experience needed.',
      '',
      'Your interview will be conducted on WhatsApp chat only. Please message our HR desk on WhatsApp to begin. No video or phone call is required.',
      '',
      'To confirm your seat, pay a refundable registration fee of ₹2,500 by UPI before the interview. The amount will be returned with your first salary.',
      '',
      'This offer is valid only if you reply within 24 hours. After that the position will go to the next candidate. Please do not share this message with anyone.',
      '',
      'Regards,',
      'HR Recruitment Team',
      'Northwind Labs'
    ].join('\n'),
    sender: 'hr.recruit.team@gmail.com',
    employer: 'Northwind Labs',
    salary: '65000'
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const showError = (message) => { errorRegion.textContent = message || ''; };

  exampleButton.addEventListener('click', () => {
    for (const [name, value] of Object.entries(EXAMPLE)) scamForm.elements[name].value = value;
    showError('');
    scamForm.elements.text.focus();
  });

  function buildPayload() {
    const field = (name) => String(scamForm.elements[name].value || '').trim();
    const payload = { text: field('text') };
    const sender = field('sender');
    const employer = field('employer');
    const salaryRaw = field('salary');
    if (sender) payload.sender = sender;
    if (employer) payload.employer = employer;
    if (salaryRaw) {
      const salary = Number(salaryRaw);
      if (Number.isFinite(salary)) payload.salary = salary;
    }
    return payload;
  }

  function render(data) {
    const level = Object.hasOwn(LEVELS, data.level) ? data.level : 'medium';
    const rawScore = Number(data.score);
    const score = Number.isFinite(rawScore) ? Math.round(Math.min(100, Math.max(0, rawScore))) : 0;

    const head = el('div', 'ot-scam-head');
    const scoreWrap = el('div');
    const scoreLine = el('p', 'ot-scam-score');
    scoreLine.append(el('span', 'ot-scam-number', String(score)), el('span', 'ot-scam-of', '/100'));
    scoreWrap.append(scoreLine, el('span', 'ot-scam-caption', 'Risk score'));
    head.append(scoreWrap, el('span', 'ot-chip ot-risk-' + level, LEVELS[level]));

    const meter = el('div', 'ot-scam-meter');
    meter.setAttribute('role', 'meter');
    meter.setAttribute('aria-label', 'Risk score');
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    meter.setAttribute('aria-valuenow', String(score));
    meter.setAttribute('aria-valuetext', score + ' out of 100, ' + LEVELS[level]);
    const fill = el('div', 'ot-scam-fill ot-fill-' + level);
    meter.append(fill);

    const nodes = [head, meter];
    if (typeof data.verdict === 'string' && data.verdict) nodes.push(el('p', 'ot-scam-verdict', data.verdict));

    const signals = Array.isArray(data.signals) ? data.signals : [];
    nodes.push(el('h3', '', 'Signals found'));
    if (signals.length) {
      const list = el('ul', 'ot-signals');
      for (const signal of signals) {
        if (!signal || typeof signal !== 'object') continue;
        const severity = Object.hasOwn(SEVERITIES, signal.severity) ? signal.severity : 'low';
        const item = el('li', 'ot-signal');
        const top = el('div', 'ot-signal-top');
        top.append(
          el('span', 'ot-signal-label', String(signal.label || 'Signal')),
          el('span', 'ot-sev ot-sev-' + severity, SEVERITIES[severity])
        );
        item.append(top);
        if (signal.evidence) item.append(el('q', 'ot-evidence', String(signal.evidence)));
        list.append(item);
      }
      nodes.push(list);
    } else {
      nodes.push(el('p', 'ot-scam-none', 'No warning signs matched this message.'));
    }

    const advice = Array.isArray(data.advice) ? data.advice.filter((tip) => typeof tip === 'string' && tip) : [];
    if (advice.length) {
      nodes.push(el('h3', '', 'What to do'));
      const list = el('ul', 'ot-advice');
      for (const tip of advice) list.append(el('li', '', tip));
      nodes.push(list);
    }

    resultPanel.replaceChildren(...nodes);
    requestAnimationFrame(() => { fill.style.transform = 'scaleX(' + score / 100 + ')'; });
  }

  scamForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError('');
    const payload = buildPayload();
    if (payload.text.length < 20) {
      showError('Paste at least 20 characters of the offer message.');
      scamForm.elements.text.focus();
      return;
    }

    const label = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = 'Checking…';
    resultPanel.setAttribute('aria-busy', 'true');

    try {
      const response = await fetch('/api/assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      let data = null;
      try { data = await response.json(); } catch { data = null; }
      if (!response.ok) {
        throw new Error(data && typeof data.error === 'string' && data.error ? data.error : 'The check could not run. Try again in a moment.');
      }
      if (!data || typeof data !== 'object') throw new Error('The check returned an unexpected response. Try again.');
      render(data);
    } catch (error) {
      showError(error instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : error.message);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = label;
      resultPanel.removeAttribute('aria-busy');
    }
  });
}
