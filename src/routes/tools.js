import { AppError, LIVE, fail } from '../domain.js';
import { assessOffer, senderOf, withExtraSignals } from '../assess.js';
import { compareOffers } from '../compare.js';
import { LOCATIONS, benchmarkOffer } from '../benchmark.js';
import { ASKS, templateDraft, validateNegotiation } from '../negotiate.js';
import { inspectLinks } from '../links.js';
import { analyzeHeaders } from '../headers.js';
import { scamTrends } from '../trends.js';
import {
  CHANNELS, REASONS, addReport, buildReport, publicReport, reportKeys, reputation, reputationSignal, reviewReport,
} from '../reports.js';

// Candidate tools and community reports: scam check, advisor, reports, link and email header checks,
// pay check, negotiation coach and comparison.
export function registerToolRoutes(api, {
  store, clock, receiptFor, requireRole, advisor, negotiator, limits: { assessLimit, adviseLimit, reportLimit },
}) {
  // Live reports apply to everyone; a demo visitor also sees their own demo workspace's reports.
  async function reportLists(actor) {
    const workspaces = [LIVE, ...(actor?.playground ? [actor.workspace] : [])];
    return Promise.all(workspaces.map(async (workspace) => (await store.read(workspace)).reports));
  }

  async function communitySignal(actor, input, offerCode) {
    const keys = reportKeys({ ...senderOf(input), offerCode });
    if (keys.length === 0) return null;
    return reputationSignal(reputation(await reportLists(actor), keys));
  }

  async function assessWithReports(actor, input, offerCode, receipt = null) {
    const verified = receipt?.result === 'verified';
    let assessment;
    try {
      assessment = assessOffer({
        ...input, verified, verifiedOffer: verified ? { company: receipt.company, demo: receipt.demo === true, domain: receipt.issuerDomain ?? null } : null,
      });
    } catch (error) {
      if (error.status === 422) fail(422, error.message);
      throw error;
    }
    const signal = await communitySignal(actor, input, offerCode);
    return signal ? withExtraSignals(assessment, [signal]) : assessment;
  }

  api.get('/reports/options', (req, res) => {
    res.json({
      channels: Object.entries(CHANNELS).map(([id, label]) => ({ id, label })),
      reasons: Object.entries(REASONS).map(([id, label]) => ({ id, label })),
    });
  });

  api.get('/reports/trends', assessLimit, async (req, res) => {
    const trends = scamTrends(await reportLists(req.actor), clock());
    res.set('Cache-Control', 'private, max-age=60').json({ ...trends, includesDemo: Boolean(req.actor?.playground) });
  });

  api.post('/reports', reportLimit, async (req, res) => {
    const playground = Boolean(req.actor?.playground);
    let report;
    try {
      report = buildReport(req.body ?? {}, { now: clock(), source: playground ? 'demo' : 'public' });
    } catch (error) {
      if (error.status === 422) fail(422, error.message);
      throw error;
    }
    await store.change(playground ? req.actor.workspace : LIVE, (state) => addReport(state, report));
    res.status(201).json({ report: publicReport(report) });
  });

  api.get('/reports', async (req, res) => {
    const actor = requireRole(req, 'admin');
    const reports = Object.values((await store.read(actor.workspace)).reports ?? {});
    const counts = reports.reduce((all, report) => ({ ...all, [report.key]: (all[report.key] ?? 0) + (report.status === 'dismissed' ? 0 : 1) }), {});
    res.json({
      reports: reports.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((report) => ({ ...publicReport(report), matching: counts[report.key] ?? 0 })),
    });
  });

  api.post('/reports/:id/review', async (req, res) => {
    const actor = requireRole(req, 'admin');
    const id = typeof req.params.id === 'string' && /^[a-f0-9]{12}$/.test(req.params.id) ? req.params.id : fail(404, 'Report not found.');
    const report = await store.change(actor.workspace, (state) => {
      try {
        return reviewReport(state, id, req.body?.decision, clock());
      } catch (error) {
        if (error.status === 422) fail(422, error.message);
        throw error;
      }
    });
    if (!report) fail(404, 'Report not found.');
    res.json({ report: publicReport(report) });
  });

  api.post('/advise', adviseLimit, async (req, res) => {
    if (!advisor) fail(503, 'The offer advisor is not configured on this server.');
    const { text } = req.body ?? {};
    const assessment = await assessWithReports(req.actor, { text, sender: req.body?.sender, employer: req.body?.employer });
    let advice;
    try {
      advice = await advisor({ text: text.trim(), assessment });
    } catch (error) {
      console.error('Advisor request failed', error.constructor?.name ?? 'Error', error.status ?? '');
      fail(502, 'The offer advisor is unavailable right now. The rule-based check still works.');
    }
    if (!advice) fail(502, 'The offer advisor could not answer this message. The rule-based check still works.');
    res.json({ advice, assessment: { score: assessment.score, level: assessment.level } });
  });

  api.post('/assess', assessLimit, async (req, res) => {
    const { offerCode, verified: ignored, verifiedOffer: alsoIgnored, ...input } = req.body ?? {};
    let receipt = null;
    if (offerCode !== undefined && offerCode !== null && offerCode !== '') {
      if (typeof offerCode !== 'string' || offerCode.length > 48) fail(422, 'Enter a valid offer code.');
      receipt = await receiptFor(offerCode).catch((error) => {
        if (error instanceof AppError && error.status === 404) return null;
        throw error;
      });
    }
    const assessment = await assessWithReports(req.actor, input, offerCode, receipt);
    res.json({
      ...assessment,
      verification: offerCode ? { code: String(offerCode).trim().toUpperCase(), result: receipt?.result ?? 'not-found' } : null,
    });
  });

  function validated(handler) {
    return (req, res) => {
      try {
        res.json(handler(req.body ?? {}));
      } catch (error) {
        if (error.status === 422) fail(422, error.message);
        throw error;
      }
    };
  }

  api.post('/inspect/links', assessLimit, validated(inspectLinks));
  api.post('/inspect/headers', assessLimit, validated(analyzeHeaders));

  api.get('/benchmark/locations', (req, res) => {
    res.json({ locations: LOCATIONS.map(({ id, label, currency }) => ({ id, label, currency })) });
  });

  api.post('/benchmark', assessLimit, validated(benchmarkOffer));

  api.get('/negotiate/asks', (req, res) => {
    res.json({ asks: Object.entries(ASKS).map(([id, label]) => ({ id, label })) });
  });

  api.post('/negotiate', adviseLimit, async (req, res) => {
    let request;
    try {
      request = validateNegotiation(req.body ?? {});
    } catch (error) {
      if (error.status === 422) fail(422, error.message);
      throw error;
    }
    let benchmark = null;
    try {
      benchmark = benchmarkOffer({ title: request.offer.title, location: request.offer.location, annualPay: request.offer.annualPay, currency: request.offer.currency });
    } catch {
      benchmark = null;
    }
    let draft = null;
    let notice = null;
    if (negotiator) {
      try {
        draft = await negotiator(request, benchmark);
      } catch (error) {
        console.error('Negotiation draft failed', error.constructor?.name ?? 'Error', error.status ?? '');
      }
      if (!draft) notice = 'The writing assistant was unavailable, so this draft uses the built-in template.';
    }
    const result = draft
      ? { source: 'model', ...draft }
      : { source: 'template', ...templateDraft(request, benchmark), notice };
    res.json({ ...result, benchmark: benchmark && { position: benchmark.position, band: benchmark.band, location: benchmark.location } });
  });

  api.post('/compare', assessLimit, async (req, res) => {
    const { offers, priorities } = req.body ?? {};
    if (!Array.isArray(offers) || offers.length < 2 || offers.length > 4) fail(422, 'Compare between 2 and 4 offers.');
    const checked = await Promise.all(offers.map(async (offer) => {
      if (!offer || typeof offer !== 'object') fail(422, 'Each offer needs a label and annual pay.');
      const { offerCode, verified: ignored, ...terms } = offer;
      if (offerCode === undefined || offerCode === null || offerCode === '') return { ...terms, verified: false };
      if (typeof offerCode !== 'string' || offerCode.length > 48) fail(422, 'Enter a valid offer code.');
      const receipt = await receiptFor(offerCode).catch((error) => {
        if (error instanceof AppError && error.status === 404) return null;
        throw error;
      });
      return { ...terms, verified: receipt?.result === 'verified' };
    }));
    try {
      res.json(compareOffers({ offers: checked, priorities }));
    } catch (error) {
      if (error.status === 422) fail(422, error.message);
      throw error;
    }
  });

  return { assessWithReports };
}
