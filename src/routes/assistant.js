import { AppError, fail } from '../domain.js';
import { benchmarkOffer } from '../benchmark.js';
import { offerInsights } from '../insights.js';
import { actionsFor, normalizeConversation, publicCalls, routeIntent } from '../assistant.js';
import { inspectLinks } from '../links.js';
import { analyzeHeaders } from '../headers.js';

function optionalText(value, max) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;
}

// Ask OfferTrust: every tool runs with the caller's own session, so the assistant sees only what the caller may see.
export function registerAssistantRoutes(api, {
  clock, receiptFor, assistant, assessWithReports, visibleOffers, limits: { assistantLimit },
}) {
  async function lookup(code) {
    try {
      return await receiptFor(code);
    } catch (error) {
      if (error instanceof AppError && error.status === 404) return null;
      throw error;
    }
  }

  function toolsFor(actor) {
    return {
      async verify_offer({ code }) {
        const value = optionalText(code, 48)?.toUpperCase();
        if (!value) return { error: 'An offer code is required.' };
        const receipt = await lookup(value);
        if (!receipt) return { found: false, code: value };
        const { company, title, status, result, issuerVerified, integrityPassed, expiresOn, demo } = receipt;
        return { found: true, code: value, company, title, status, result, issuerVerified, integrityPassed, expiresOn, demo };
      },
      async scam_check({ text, sender, employer, offer_code: offerCode }) {
        const code = optionalText(offerCode, 48)?.toUpperCase();
        const receipt = code ? await lookup(code) : null;
        const input = { text: typeof text === 'string' ? text.slice(0, 6000) : text, sender: optionalText(sender, 200), employer: optionalText(employer, 200) };
        const assessment = await assessWithReports(actor, input, code, receipt);
        return {
          score: assessment.score,
          level: assessment.level,
          verdict: assessment.verdict,
          signals: assessment.signals.map(({ label, severity, evidence }) => ({ label, severity, evidence })),
          advice: assessment.advice,
          offerCode: code ? { code, result: receipt?.result ?? 'not-found' } : null,
        };
      },
      async pay_check({ title, location, annual_pay: annualPay, currency, experience_years: experienceYears }) {
        const result = benchmarkOffer({
          title, annualPay,
          ...(optionalText(location, 120) && { location: location.trim() }),
          ...(optionalText(currency, 3) && { currency: currency.trim() }),
          ...(typeof experienceYears === 'number' && { experienceYears }),
        });
        return { ...result, band: { ...result.band } };
      },
      check_links({ text, employer }) {
        return inspectLinks({ text: typeof text === 'string' ? text.slice(0, 6000) : text, ...(optionalText(employer, 200) && { employer: employer.trim() }) });
      },
      check_email_headers({ headers }) {
        const report = analyzeHeaders({ headers: typeof headers === 'string' ? headers.slice(0, 20000) : headers });
        return { ...report, from: report.from && { name: report.from.name, domain: report.from.domain, address: report.from.address } };
      },
      async my_offers() {
        if (!actor) return { signedIn: false };
        if (actor.role === 'admin') return { signedIn: true, role: 'admin', note: 'Administrators review issuers and scam reports on the Issuer review page.' };
        const now = clock();
        const offers = await visibleOffers(actor, now);
        if (actor.role === 'candidate') {
          return { signedIn: true, role: 'candidate', offers: offers.map(({ code, title, company, status, expiresOn }) => ({ code, title, company, status, expiresOn })) };
        }
        const insights = offerInsights(offers, now);
        return { signedIn: true, role: 'recruiter', totals: insights.totals, acceptanceRate: insights.acceptanceRate, medianResponseHours: insights.medianResponseHours, expiringSoon: insights.expiringSoon, nudges: insights.nudges };
      },
    };
  }

  api.post('/assistant', assistantLimit, async (req, res) => {
    let conversation;
    try {
      conversation = normalizeConversation(req.body?.messages);
    } catch (error) {
      if (error.status === 422) fail(422, error.message);
      throw error;
    }
    const tools = toolsFor(req.actor);
    let answer = null;
    let notice = null;
    if (assistant) {
      try {
        answer = await assistant(conversation, tools);
      } catch (error) {
        console.error('Assistant request failed', error.constructor?.name ?? 'Error', error.status ?? '');
      }
      if (!answer) notice = 'The language model was unavailable, so this answer comes from the built-in rules.';
    }
    const source = answer ? 'model' : 'rules';
    answer ??= await routeIntent(conversation, tools);
    res.json({
      reply: answer.reply,
      toolCalls: publicCalls(answer.calls),
      actions: actionsFor(answer.calls),
      source,
      ...(answer.model && { model: answer.model }),
      ...(notice && { notice }),
    });
  });
}
