import { AppError, equal, fail } from '../domain.js';
import { deadlineEvent } from '../calendar.js';
import { verificationBadge, verificationQr } from '../badge.js';

// Public verification: receipts, batch checks, badges, QR codes and reminders. None of these need a session.
export function registerVerificationRoutes(api, {
  clock, receiptFor, letterFor, receiptSigner, siteOrigin, codeParam, limits: { verifyLimit },
}) {
  api.get('/verify/jwks.json', (_req, res) => {
    res.json(receiptSigner.jwks);
  });

  api.get('/verify/:code', verifyLimit, async (req, res) => {
    const checkedAt = clock();
    const receipt = await receiptFor(req.params.code, checkedAt);
    res.json({ receipt, proof: receiptSigner.proof(receipt, checkedAt) });
  });

  api.post('/verify/batch', verifyLimit, async (req, res) => {
    const { codes } = req.body ?? {};
    if (!Array.isArray(codes) || codes.length === 0) fail(422, 'Enter at least one offer code.');
    const unique = [...new Set(codes.map((code) => (typeof code === 'string' ? code.trim().toUpperCase() : '')).filter(Boolean))];
    if (unique.length === 0) fail(422, 'Enter at least one offer code.');
    if (unique.length > 25) fail(422, 'Verify up to 25 offer codes at a time.');
    const results = await Promise.all(unique.map(async (code) => {
      try {
        const receipt = await receiptFor(code);
        const { company, title, status, result, issuerVerified, integrityPassed, expiresOn } = receipt;
        return { code, found: true, result, company, title, status, issuerVerified, integrityPassed, expiresOn };
      } catch (error) {
        if (error instanceof AppError && error.status === 404) return { code, found: false, result: 'not-found' };
        throw error;
      }
    }));
    const summary = results.reduce((counts, item) => ({ ...counts, [item.result]: (counts[item.result] ?? 0) + 1 }), {});
    res.json({ results, summary, checkedAt: clock().toISOString() });
  });

  // Candidates check an offer letter file by sending only its SHA-256, computed in the browser.
  api.post('/verify/:code/letter', verifyLimit, async (req, res) => {
    const { sha256 } = req.body ?? {};
    if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(sha256)) {
      fail(422, 'Send the SHA-256 fingerprint of the letter as 64 hexadecimal characters.');
    }
    const checkedAt = clock();
    const receipt = await receiptFor(req.params.code, checkedAt);
    const registered = await letterFor(req.params.code);
    res.json({
      code: receipt.code,
      result: receipt.result,
      registered: Boolean(registered),
      match: registered ? equal(registered, sha256.toLowerCase()) : null,
      checkedAt: checkedAt.toISOString(),
    });
  });

  api.get('/verify/:code/badge.svg', verifyLimit, async (req, res) => {
    const receipt = await receiptFor(req.params.code).catch((error) => {
      if (error instanceof AppError && error.status === 404) return null;
      throw error;
    });
    res.type('image/svg+xml').send(verificationBadge(receipt?.result ?? 'not-found'));
  });

  api.get('/verify/:code/qr.svg', verifyLimit, async (req, res) => {
    const code = codeParam(req.params.code);
    res.type('image/svg+xml').send(await verificationQr(siteOrigin(req) + '/verify?code=' + encodeURIComponent(code)));
  });

  api.get('/verify/:code/calendar.ics', verifyLimit, async (req, res) => {
    const receipt = await receiptFor(req.params.code);
    if (receipt.status !== 'issued') fail(409, 'Only offers awaiting a reply have a deadline to add.');
    const origin = siteOrigin(req);
    let body;
    try {
      body = deadlineEvent(receipt, { now: clock(), origin });
    } catch (error) {
      if (error.status === 422) fail(422, error.message);
      throw error;
    }
    res.set('Content-Disposition', 'attachment; filename="' + receipt.code + '-deadline.ics"')
      .type('text/calendar; charset=utf-8').send(body);
  });
}
