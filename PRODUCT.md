# Product

<!-- impeccable:product-schema 1 -->

Drawn from README.md, SUBMISSION.md and the code. Facts marked *(inferred)* are not yet confirmed by the owner.

## Platform

web

## Users

- **Candidates** *(inferred: mostly Indian job seekers, many of them freshers)*. They receive an offer or a recruiter message by email, WhatsApp or SMS and need to know whether it is real before they pay anything, share documents or accept. Many check on a phone, often anxious and in a hurry.
- **Recruiters** at approved employers. They issue offers, track candidate replies and expiring deadlines, and prove their company domain.
- **Issuer reviewers (admins).** They approve, reject or suspend recruiters and confirm scam reports.
- **Background-check and HR teams.** They verify up to 25 offer codes at once or through the API.

## Product Purpose

OfferTrust is a transparent recruitment offer portal. Approved recruiters issue signed offer records. Candidates review the terms and respond through private invitations. Anyone can check an offer code on a public receipt that shows the employer, issuer approval, status and fingerprint, but never the candidate's name or pay. Success means a candidate can tell a genuine offer from a scam in seconds, and an employer's offers carry proof that a forged letter cannot.

## Positioning

Every offer has a public receipt: a signed, tamper-evident record anyone can check by code, which a forged PDF or WhatsApp message cannot produce. The candidate toolkit (scam check fed by community reports, link and header checks, letter fingerprint) works even when the offer did not come through OfferTrust.

## Operating Context

- Offers and scam attempts arrive as email, WhatsApp, SMS, Telegram and job-site messages, often with PDF letters and links.
- Indian context: LPA pay figures, UPI payment requests, cybercrime.gov.in and the 1930 helpline, Indian IT employers that scammers impersonate.
- Recruiters work at a desk on a laptop; candidates often on a phone.
- Built for the PromptWars hackathon challenge "OfferTrust – A Transparent and Verified Recruitment Offer Portal". Judges try the fictional demo workspace.

## Capabilities and Constraints

- Node.js and Express 5 server; vanilla JavaScript single-page workspace (`public/app.html`, `public/app.js`, `public/js/*`) and a static landing page (`public/index.html`).
- Strict Content Security Policy: no inline scripts or inline styles. Styles live in `public/styles.css`, `public/features.css`, `public/landing.css`.
- Light and dark themes follow the system setting; forced-colors mode is supported.
- Self-hosted fonts only (`public/fonts/`, OFL). No external font or asset hosts.
- Terminology: offer, offer code (`OT-XXXX-XXXX`), receipt, issuer, fingerprint, timeline, scam check, verify.

## Brand Commitments

- Name: OfferTrust. Tagline on the landing page: "Every job offer, with a receipt."
- Voice: plain, calm, direct English. Short sentences. No hype.
- Favicon: shield mark (`public/favicon.svg`).

## Evidence on Hand

- Demo workspace with fictional people, employers and offers (Northline, Northwind Labs, Maya Patel, Arjun Mehta).
- Sample offer code and sample offer letter (`public/samples/`).
- No real customers, testimonials, press or usage numbers exist. Never invent them.

## Product Principles

1. Proof over promises: show the record, the fingerprint and the check result, not reassurance.
2. Private by default: names, pay and report text never appear on public surfaces.
3. The candidate decides: tools explain risk and next steps; they never pressure.
4. Works in the moment of doubt: every check is quick, needs no account and stores nothing it does not need.

## Accessibility & Inclusion

WCAG 2.2 AA. Every page passes an axe-core audit in light and dark themes. Keyboard and screen-reader support, visible focus, forced colors. Many users read English as a second language: keep copy simple.
