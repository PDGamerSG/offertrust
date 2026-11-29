import { api, badge, html, icon, pageHeading, state } from './core.js';

export function developersPage(spec) {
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
