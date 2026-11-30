import QRCode from 'qrcode';

const RESULT_STYLES = {
  verified: { label: 'Verified', color: '#1b6a3d' },
  expired: { label: 'Expired', color: '#875000' },
  revoked: { label: 'Revoked', color: '#b1251c' },
  'issuer-unverified': { label: 'Issuer unapproved', color: '#875000' },
  'integrity-failed': { label: 'Tampered', color: '#b1251c' },
  'not-found': { label: 'Not found', color: '#63616d' },
};

export function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[character]);
}

function textWidth(text) {
  return Math.round([...text].length * 6.6 + 20);
}

export function verificationBadge(result) {
  const style = RESULT_STYLES[result] ?? RESULT_STYLES['not-found'];
  const left = 'OfferTrust';
  const leftWidth = textWidth(left) + 14;
  const rightWidth = textWidth(style.label);
  const width = leftWidth + rightWidth;
  const title = `${left}: ${style.label}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22" viewBox="0 0 ${width} 22" role="img" aria-label="${escapeXml(title)}">
<title>${escapeXml(title)}</title>
<rect width="${width}" height="22" rx="3" fill="${style.color}"/>
<rect width="${leftWidth}" height="22" rx="3" fill="#16151c"/>
<rect x="${leftWidth - 6}" width="6" height="22" fill="#16151c"/>
<path d="M9 5.5 14 7.2v3.6c0 3-1.8 5-5 6.5-3.2-1.5-5-3.5-5-6.5V7.2Z" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>
<g fill="#fff" font-family="Inter,Segoe UI,Helvetica,Arial,sans-serif" font-size="11" font-weight="600">
<text x="20" y="15">${escapeXml(left)}</text>
<text x="${leftWidth + rightWidth / 2}" y="15" text-anchor="middle">${escapeXml(style.label)}</text>
</g>
</svg>`;
}

export async function verificationQr(url) {
  if (typeof url !== 'string' || !/^https?:\/\//.test(url) || url.length > 300) {
    throw Object.assign(new Error('Enter a valid verification link.'), { status: 422 });
  }
  return QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#16151c', light: '#ffffff' } });
}
