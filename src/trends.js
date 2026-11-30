// Scam trends: a public, aggregate view of community reports. It shows counts only; no report text,
// contact hashes or masked addresses leave the server, and only reviewer-confirmed company domains are named.

import { CHANNELS, REASONS } from './reports.js';

const DAY = 86_400_000;
export const TREND_WEEKS = 12;

function startOfWeek(date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  return new Date(+day - ((day.getUTCDay() + 6) % 7) * DAY);
}

function ranked(counts, labels) {
  return Object.entries(counts)
    .map(([id, count]) => ({ id, label: labels[id] ?? id, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function scamTrends(reportLists, now = new Date()) {
  const firstWeek = new Date(+startOfWeek(now) - (TREND_WEEKS - 1) * 7 * DAY);
  const reports = reportLists.flatMap((reports) => Object.values(reports ?? {}))
    .filter((report) => report.status !== 'dismissed' && new Date(report.createdAt) >= firstWeek && new Date(report.createdAt) <= now);
  const reasons = {};
  const channels = {};
  const weeks = Array.from({ length: TREND_WEEKS }, (_, index) => ({ weekOf: new Date(+firstWeek + index * 7 * DAY).toISOString().slice(0, 10), count: 0 }));
  const bySubject = new Map();
  for (const report of reports) {
    reasons[report.reason] = (reasons[report.reason] ?? 0) + 1;
    channels[report.channel] = (channels[report.channel] ?? 0) + 1;
    const index = Math.floor((new Date(report.createdAt) - firstWeek) / (7 * DAY));
    if (weeks[index]) weeks[index].count += 1;
    const subject = bySubject.get(report.key) ?? { kind: report.kind, display: report.display, count: 0, confirmed: false };
    subject.count += 1;
    subject.confirmed ||= report.status === 'confirmed';
    bySubject.set(report.key, subject);
  }
  const subjects = [...bySubject.values()];
  return {
    since: firstWeek.toISOString().slice(0, 10),
    totals: {
      reports: reports.length,
      confirmed: reports.filter((report) => report.status === 'confirmed').length,
      senders: subjects.length,
      flagged: subjects.filter((subject) => subject.confirmed || subject.count >= 2).length,
    },
    reasons: ranked(reasons, REASONS),
    channels: ranked(channels, CHANNELS),
    weeks,
    confirmedDomains: subjects.filter((subject) => subject.kind === 'domain' && subject.confirmed)
      .sort((a, b) => b.count - a.count).slice(0, 10).map(({ display, count }) => ({ domain: display, reports: count })),
  };
}
