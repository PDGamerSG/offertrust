import { date, empty, html, icon, pageHeading } from './core.js';

function bars(items, total, label) {
  if (items.length === 0) return html`<p class="muted-line">No reports yet.</p>`;
  return html`<ul class="trend-bars" aria-label="${label}">${items.map((item) => html`<li>
    <div class="trend-row"><span>${item.label}</span><strong>${item.count}</strong></div>
    <progress max="${total}" value="${item.count}" aria-label="${item.label}: ${item.count} of ${total}">${item.count} of ${total}</progress>
  </li>`)}</ul>`;
}

function weekChart(weeks) {
  const peak = Math.max(1, ...weeks.map((week) => week.count));
  const width = 40;
  const gap = 12;
  const height = 150;
  const top = 16;
  const chartWidth = weeks.length * (width + gap) - gap;
  return html`<figure class="trend-chart">
    <svg viewBox="-14 0 ${chartWidth + 28} ${top + height + 22}" role="img" aria-labelledby="week-chart-title">
      <title id="week-chart-title">Reports per week, from ${date(weeks[0].weekOf)} to ${date(weeks.at(-1).weekOf)}</title>
      ${weeks.map((week, index) => {
        const barHeight = week.count === 0 ? 2 : Math.max(4, Math.round((week.count / peak) * height));
        const x = index * (width + gap);
        const y = top + height - barHeight;
        return html`<g><rect class="${week.count ? 'bar' : 'bar empty'}" x="${x}" y="${y}" width="${width}" height="${barHeight}" rx="4"></rect>
          ${week.count > 0 && html`<text class="bar-value" x="${x + width / 2}" y="${y - 5}">${week.count}</text>`}
          ${index % 3 === 0 && html`<text class="bar-label" x="${x + width / 2}" y="${top + height + 17}">${date(week.weekOf).replace(/ \d{4}$/, '')}</text>`}</g>`;
      })}
    </svg>
    <figcaption>Weeks start on Monday. Dismissed reports are left out.</figcaption>
  </figure>
  <table class="sr-only"><caption>Reports per week</caption><thead><tr><th scope="col">Week of</th><th scope="col">Reports</th></tr></thead>
    <tbody>${weeks.map((week) => html`<tr><td>${date(week.weekOf)}</td><td>${week.count}</td></tr>`)}</tbody></table>`;
}

export function trendsPage(trends) {
  const { totals } = trends;
  return html`
    ${pageHeading('Scam trends', 'What candidates have reported over the last 12 weeks. Counts only: no report text, names or personal email addresses are shown.')}
    ${trends.includesDemo && html`<p class="sample-note">Includes the fictional reports in your demo workspace.</p>`}
    <section class="stats" aria-label="Report totals">
      <article class="panel stat"><span class="stat-icon">${icon('flag', 19)}</span><div><strong>${totals.reports}</strong><span>Reports since ${date(trends.since)}</span></div></article>
      <article class="panel stat"><span class="stat-icon sand">${icon('warning', 19)}</span><div><strong>${totals.flagged}</strong><span>Senders now flagged in the scam check</span></div></article>
      <article class="panel stat"><span class="stat-icon mint">${icon('circleCheck', 19)}</span><div><strong>${totals.confirmed}</strong><span>Reports confirmed by a reviewer</span></div></article>
      <article class="panel stat"><span class="stat-icon lilac">${icon('user', 19)}</span><div><strong>${totals.senders}</strong><span>Different senders reported</span></div></article>
    </section>
    ${totals.reports === 0 ? html`<section class="panel">${empty('No reports in the last 12 weeks', 'When candidates report a scam sender from the scam check, the totals appear here.', 'flag',
      html`<a class="button primary" href="/check" data-link>${icon('radar', 17)} Open the scam check</a>`)}</section>`
    : html`<div class="trend-grid">
      <section class="panel trend-panel" aria-labelledby="weeks-title"><h2 id="weeks-title">Reports per week</h2>${weekChart(trends.weeks)}</section>
      <section class="panel trend-panel" aria-labelledby="reasons-title"><h2 id="reasons-title">What scammers asked for</h2>${bars(trends.reasons, totals.reports, 'Reports by reason')}</section>
      <section class="panel trend-panel" aria-labelledby="channels-title"><h2 id="channels-title">Where they made contact</h2>${bars(trends.channels, totals.reports, 'Reports by channel')}</section>
      <section class="panel trend-panel" aria-labelledby="domains-title"><h2 id="domains-title">Confirmed scam domains</h2>
        ${trends.confirmedDomains.length ? html`<ul class="domain-list">${trends.confirmedDomains.map((item) => html`<li><code>${item.domain}</code><span>${item.reports} ${item.reports === 1 ? 'report' : 'reports'}</span></li>`)}</ul>`
          : html`<p class="muted-line">No domains confirmed yet. A reviewer confirms a report before a domain is named here.</p>`}
        <p class="help">Got a message from one of these? Stop contact and report it at cybercrime.gov.in or by calling 1930.</p>
      </section>
    </div>`}`;
}
