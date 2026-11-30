import { options } from './offers.js';

export const app = document.querySelector('#app');

export const toast = document.querySelector('#toast');

export const state = { actor: null, demoEnabled: false, sampleCode: null, epoch: 0, offers: [] };

export const statuses = {
  draft: 'Draft', issued: 'Awaiting reply', accepted: 'Accepted', declined: 'Declined',
  expired: 'Expired', revoked: 'Revoked', pending: 'Pending review', verified: 'Verified', rejected: 'Rejected',
};

export const events = {
  created: 'Draft created', updated: 'Draft updated', issued: 'Offer issued',
  accepted: 'Offer accepted', declined: 'Offer declined', revoked: 'Offer revoked',
};

export const icons = {
  spark: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M6.3 6.3l2.1 2.1m7.2 7.2 2.1 2.1m0-11.4-2.1 2.1m-7.2 7.2-2.1 2.1"/><circle cx="12" cy="12" r="2.5"/>',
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

export class Markup {
  constructor(value) { this.value = value; }
}

export function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function serialize(value) {
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(serialize).join('');
  return escapeText(value === false ? '' : value);
}

export function html(strings, ...values) {
  return new Markup(strings.reduce((out, part, index) => out + part + serialize(values[index]), ''));
}

export function render(element, content) {
  const range = document.createRange();
  range.selectNodeContents(element);
  element.replaceChildren(range.createContextualFragment(content.value));
}

export async function sha256File(file) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function icon(name, size = 20) {
  return html`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${new Markup(icons[name])}</svg>`;
}

let stampCount = 0;

// A round date stamp in the style of a post office postmark. Each one needs its own path ids for the curved text.
export function postmark(label, when = new Date(), tone = 'ok', { lands = true, small = false } = {}) {
  const id = 'postmark-' + (++stampCount);
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(when)).toUpperCase();
  return html`<svg class="postmark ${tone} ${lands && 'lands'} ${small && 'small'}" viewBox="0 0 120 120" role="img" aria-label="Stamp: ${label}, ${day}">
    <defs><path id="${id}-top" d="M 14 60 A 46 46 0 0 1 106 60"/><path id="${id}-bottom" d="M 7 60 A 53 53 0 0 0 113 60"/></defs>
    <circle class="ring" cx="60" cy="60" r="56"/><circle class="ring thin" cx="60" cy="60" r="43"/>
    <line class="bar" x1="19" y1="45" x2="101" y2="45"/><line class="bar" x1="19" y1="80" x2="101" y2="80"/>
    <text class="arc"><textPath href="#${id}-top" startOffset="50%">OFFERTRUST</textPath></text>
    <text class="arc"><textPath href="#${id}-bottom" startOffset="50%">RECEIPT CHECK</textPath></text>
    <text class="label" x="60" y="64" ${label.length > 8 && html`textLength="76" lengthAdjust="spacingAndGlyphs"`}>${label}</text><text class="date" x="60" y="75">${day}</text>
  </svg>`;
}

export async function api(path, method = 'GET', body) {
  const response = await fetch('/api' + path, {
    method, ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.error || 'Try again in a moment.'), { status: response.status });
  return payload;
}

export function notify(message) {
  toast.textContent = '';
  toast.hidden = false;
  requestAnimationFrame(() => { toast.textContent = message; });
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => { toast.hidden = true; }, 4600);
}

export function date(value, time = false) {
  if (!value) return '—';
  const options = { dateStyle: 'medium', timeZone: 'UTC', ...(time && { timeStyle: 'short' }) };
  return new Intl.DateTimeFormat('en-IN', options).format(new Date(value));
}

export function money(offer) {
  return new Intl.NumberFormat(offer.currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency: offer.currency, maximumFractionDigits: 0,
  }).format(offer.amount);
}

export function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

export function badge(status) {
  return html`<span class="badge badge-${status}"><span></span>${statuses[status] || 'Unavailable'}</span>`;
}

export function navLink(href, label, symbol, active) {
  return html`<a class="nav-link ${active && 'active'}" data-link href="${href}" ${active && html`aria-current="page"`}>${icon(symbol, 19)} ${label}</a>`;
}

export function roleLink(role, label, symbol, active) {
  return html`<button type="button" class="nav-link ${active && 'active'}" data-action="role" data-role="${role}" ${active && html`aria-current="page"`}>${icon(symbol, 19)} ${label}</button>`;
}

export function pageHeading(title, subtitle, actions = null) {
  return html`<div class="page-heading"><div><h1>${title}</h1>${subtitle && html`<p>${subtitle}</p>`}</div>${actions && html`<div class="heading-actions">${actions}</div>`}</div>`;
}

export function empty(title, description, symbol = 'file', actions = null) {
  return html`<div class="empty"><span class="empty-icon">${icon(symbol, 24)}</span><h2>${title}</h2><p>${description}</p>${actions}</div>`;
}

export function percent(value) {
  return value === null || value === undefined ? '—' : Math.round(value * 100) + '%';
}

export function money2(amount, currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function ordinal(value) {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return 'th';
  return ({ 1: 'st', 2: 'nd', 3: 'rd' })[value % 10] ?? 'th';
}

export function relativeTime(value) {
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes + ' min ago';
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.round(hours / 24);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
