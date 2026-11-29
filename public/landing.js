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
