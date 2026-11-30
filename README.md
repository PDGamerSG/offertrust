# OfferTrust

**Solo project**

- Aditya Arnav

Live link: [offertrust.pallabdas.me](https://offertrust.pallabdas.me/)

<p align="center">
  <img src="docs/images/hero.png" width="760"
       alt="OfferTrust landing page with the headline 'Every job offer, with a receipt.' beside a sample offer receipt: the offer code, employer and role, a hidden name and pay field, a three-line timeline, a perforated counterfoil and a violet VERIFIED postmark">
</p>

OfferTrust is a transparent recruitment offer portal. Approved recruiters issue signed offer records, candidates review the terms and respond through private invitations, and anyone can check an offer code on a public receipt without seeing the candidate's identity or salary. Job seekers get a toolkit around the offer: a scam check that learns from other candidates' reports, a link and email header check that catches lookalike employer domains, a way to prove an offer letter file is unaltered, a pay check against typical ranges, offer comparison, and a negotiation coach. Recruiters get hiring insights, an activity feed, QR codes and live verification badges, and every offer timeline is chained so edits cannot go unnoticed. Background-check teams can verify offers in bulk or through a documented API. It was built for **PromptWars**, for the challenge **OfferTrust – A Transparent and Verified Recruitment Offer Portal**, in the recruitment and HR trust vertical.

This repository holds the Node.js and Express server, the offer rules and signing logic, the candidate and recruiter tools, three storage backends (local JSON files, Google Cloud Firestore, Vercel Blob), the landing page and the single-page workspace, the test suite, and the deployment files for Render, Cloud Run and Vercel.

- Repository: https://github.com/PDGamerSG/offertrust

## Problem

Job offers usually travel as email attachments and chat messages. A candidate cannot easily confirm who issued an offer, whether the terms were changed after sending, or whether it is still open. Fake offers from impersonated employers are a common recruitment scam. Hiring teams have no shared record of what was offered and how the candidate answered.

## Features

| Feature | What it does |
| --- | --- |
| Issuer review | An admin approves, rejects or suspends recruiters based on their employer claim and evidence. Offers from an issuer that is not approved stop verifying. |
| Employer domain verification | A recruiter proves control of their work email domain by publishing a TXT record at `_offertrust.<domain>`. Receipts then show the verified domain, and the scam check treats mail from any other domain about that offer code as a high-risk mismatch. |
| Signed offers | Issuing an offer locks its terms and stores an HMAC-SHA256 fingerprint of them. |
| Private candidate decisions | A candidate opens a private invitation link that signs them into that one offer, where they accept or decline. |
| Before you accept | Next to an open offer, the candidate sees a checklist built from the public receipt: signed terms, issuer approval, the verified company domain to expect emails from, whether a letter file is registered, the timeline check, days left to reply, and a reminder that genuine employers never charge fees. |
| Public verifier | Anyone enters an offer code and sees the employer, issuer approval, offer status and fingerprint. Name, email, pay and notes stay hidden. |
| Scam check | Anyone pastes an offer message and gets a risk score from 0 to 100, a verdict, the warning signs found with the text that triggered them, and advice. Nothing is stored. |
| Hiring insights | A recruiter sees offer totals, acceptance rate, median reply time, offers expiring within 7 days, and ranked next steps. |
| Offer advisor | After a scam check, Claude (`claude-opus-5-5`) explains the risk in plain English and drafts a reply that asks the recruiter for proof. Runs only when `ANTHROPIC_API_KEY` is set. |
| Compare offers | A candidate ranks 2 to 4 offers by their own priorities (pay, flexibility, growth, verified employer, commute). Offer codes are verified on the server. |
| Deadline reminders | Any issued offer's public receipt can be added to a calendar as an `.ics` event with alerts one day and two hours before the reply deadline. |
| CSV export | Recruiters download their offers as CSV with spreadsheet formula prefixes neutralised. |
| Ask OfferTrust | A chat assistant that reads the question and runs the right checks: it verifies offer codes, scam-checks pasted messages, checks links and email headers, places pay in a range, and summarises the caller's own offers. Claude drives a tool-use loop when a key is set; a rule-based router answers otherwise. Every tool runs with the caller's own session. |
| Tamper-evident timeline | Every change to an offer is recorded with who made it and when, and chained with SHA-256. The offer page shows whether the chain is intact and can list every hash. |
| Verification badges and QR codes | Each receipt has a QR code that opens it and an embeddable SVG badge that always shows the live result. Both print with the offer. |
| Batch verification | Background-check and HR teams verify up to 25 offer codes at once and download the results as CSV. |
| Link check | Finds every link in a message and flags lookalike employer domains (`infosys-careers.top`, `lnfosys.com`), raw IP hosts, look-alike international characters, destinations hidden after an `@`, short links, free site builders, risky domain endings and app downloads. Nothing is opened. |
| Email header check | Reads the raw headers of a recruiter email and shows the provider's SPF, DKIM and DMARC results, whether replies or bounces go elsewhere, display names that show a different address, and lookalike sender domains. Passing checks on a free mailbox earn no credit. |
| Offer letter fingerprint | A recruiter attaches the letter file to a draft. The browser computes its SHA-256, which is signed into the offer when it is issued. A candidate picks their copy on the public receipt and learns whether it matches; the file never leaves their device. |
| Scam trends | A public page shows what candidates reported over the last 12 weeks: reports per week, what scammers asked for, where they made contact, and company domains a reviewer has confirmed. Counts only; no report text or personal addresses. |
| Community scam reports | Anyone can report a scam sender, website or offer code. Two open reports, or one confirmed by the admin, add a high-risk signal to every later scam check for that sender. |
| Pay check | A candidate sees where an offer sits against illustrative pay ranges for the role family, city and experience, with negotiation tips and a scam warning for unrealistic pay. |
| Negotiation coach | A candidate picks what to ask for and gets a ready-to-send counter-offer email with talking points. Claude writes it when a key is set; a built-in template writes it otherwise. |
| Recruiter activity feed | The dashboard lists the latest events across all offers, next to ranked next steps. |
| Command box | Press Ctrl+K or Cmd+K (or /) anywhere in the workspace to jump to any page. Paste an offer code, a link, raw email headers or a recruiter message instead, and it opens the matching check and runs it. Pasted line breaks are kept. |
| Developer API | Every route is described in an OpenAPI 3.1 document at `/api/openapi.json`, and `/developers` lists them with copyable examples. |
| Design system | Offers are treated like registered post: each result gets a dated postmark, receipts have a perforated counterfoil, and codes are set in a highly legible monospace. Light and dark themes follow the system setting, and forced-colors mode is supported. See [DESIGN.md](DESIGN.md). |
| Demo workspaces | A visitor can start an isolated, fictional workspace as recruiter, candidate or admin, with up to 100 offers. |

## How it works

Each decision is tied to a role and checked on the server.

```mermaid
flowchart TB
  visitor["Visitor<br/>browser"]
  subgraph web["Web app · Node.js and Express 5"]
    direction LR
    pages["Pages<br/>public/index.html, public/app.html"] --> api["JSON API<br/>src/server-app.js"]
    api --> rules["Offer rules and signing<br/>src/domain.js"]
    api --> assess["Scam check<br/>src/assess.js"]
    api --> insights["Hiring insights<br/>src/insights.js"]
    api --> advisor["Offer advisor<br/>src/advisor.js"]
    api --> tools["Candidate tools<br/>benchmark.js, compare.js, negotiate.js"]
    api --> trust["Trust layer<br/>audit.js, badge.js, reports.js"]
  end
  store[("Store<br/>src/store.js<br/>members and offers per workspace")]
  files["Local JSON files<br/>data/"]
  fs["Google Cloud Firestore"]
  blob["Vercel Blob"]
  claude["Claude API<br/>only with ANTHROPIC_API_KEY"]

  visitor --> pages
  rules --> store
  advisor -.-> claude
  tools -.-> claude
  trust --> store
  store -.-> files
  store -.-> fs
  store -.-> blob
```

The browser loads the landing page or the workspace, and the workspace calls the JSON API under `/api`. The API checks the session cookie, the role and ownership, then applies the offer rules, which compute and recheck the HMAC fingerprint. The scam check scores pasted text in memory and saves nothing. When an offer code is given, it reads that offer to verify it. Hiring insights read the recruiter's offers and summarize them. When an API key is set, the offer advisor sends the pasted text and the scam check findings to the Claude API, drawn dashed because it is optional. State is read and written per workspace through one store interface. The store saves to local JSON files by default, to Firestore when `OFFERTRUST_STORE=firestore`, and to Vercel Blob when the app runs on Vercel. [The architecture notes](docs/ARCHITECTURE.md) have the request flow, the data model and the deployment targets.

### Roles

- **Recruiter** registers with an employer claim and evidence. Once approved, the recruiter drafts an offer, edits it while it is a draft, and issues it. Issuing locks the terms and signs them. The recruiter can revoke an open offer.
- **Candidate** opens a private invitation link from the recruiter. The link signs them into that one offer only, where they can accept or decline.
- **Admin** reviews employer claims and approves, rejects, or suspends issuers. Offers from an issuer that is not approved no longer verify.

### Offer state machine

```text
draft -> issued -> accepted
                -> declined
                -> expired   (issued and past its response date)
                -> revoked   (withdrawn by the recruiter)
```

Only a draft can be edited or issued. Only an open issued offer can be accepted, declined, or revoked. Every change is recorded in the offer's activity timeline.

When an offer is issued, the server computes an HMAC-SHA256 fingerprint of the terms with the app's signing key. Every later action and every verification recomputes it, so a record changed outside the app fails its integrity check. Private invitations are also HMAC-derived from the signed offer.

The public verifier shows only the employer, issuer approval, offer status, and fingerprint. Candidate name, email, pay, and notes stay private.

### Scam check

`src/assess.js` runs its rules over the pasted text and the optional sender, role, employer and pay. Rules that add risk include upfront fees, requests for bank or ID details, crypto or gift card payment, payment to a UPI ID (`name@ybl`, `name@okaxis` and other bank handles), chat-only interviews, pressure to act fast, a free email sender for a named employer, a sender domain that does not match the employer, unrealistic pay, selection without an interview, a vague role, shouty formatting, requests for secrecy, shortened links, a sender or link domain that imitates a well-known employer, and links that hide their destination or install an app. Three rules lower risk: an offer code that passes OfferTrust verification, a sender on the employer's own domain, and a described formal hiring process. The server checks the offer code with the same logic as the public verifier, and the response says whether the code was verified, not found, expired, revoked, from an unapproved issuer, or failed its integrity check. The score is clamped to 0 to 100. A score of 60 or more is high risk, 30 or more is medium, and lower is low.

### Independently verifiable receipts

`GET /api/verify/:code` returns the live public receipt and a compact JWS in `proof`. Verify the signature with the matching Ed25519 key by `kid` from `GET /api/verify/jwks.json` on the trusted deployment. The signed payload holds `version`, `checkedAt`, and the public receipt. Each signature attests to the result at `checkedAt`. Look up the code again for current status. Deployments with different signing secrets publish different keys.

### Tamper-evident timeline

`src/audit.js` chains every offer event: each hash is SHA-256 of the previous hash and the event, starting from a seed derived from the offer code. `appendEvent` in `src/domain.js` updates the stored chain head. Reading an offer recomputes the chain, so editing, removing, or reordering any event shows as an altered timeline. Offers saved before the chain existed report it as not recorded and start a chain on their next event.

### Employer domain verification

`src/domain-verify.js` derives a TXT value for each recruiter: `offertrust-verify=` followed by 32 hex characters of an HMAC over the recruiter's id and the registrable domain of their work email. It cannot be guessed, and it cannot be reused by another account. `POST /api/domain/check` looks up `_offertrust.<domain>` with a 4-second timeout and records `domainVerifiedAt` when one of the records matches; TXT values split into chunks are joined first. Free email domains are not eligible. A receipt names the domain only while the issuer is approved. When a scam check includes a verified offer code, a sender on that domain earns a reassuring signal and a sender on any other company domain is a code mismatch. The admin's issuer review shows each recruiter's domain status. The demo employer is seeded as verified for `northline.example`.

### Link and email header checks

`src/links.js` extracts up to 12 web addresses from a message and checks each one as text. A domain imitates an employer when its main label is the brand on the wrong domain, matches it after swapping look-alike characters (`rn` for `m`, `1` or `l` for `i`, `0` for `o`), is one or two edits away from it with the same first letter, joins it with other words (`tcs-careers`), or puts the brand in a subdomain of an unrelated or free host (`tcs.jobs-portal.netlify.app`). Official domains for 28 employers and job sites never count. The same check feeds the scam check, so a lookalike sender or link raises its score.

`src/headers.js` unfolds the header block and reads `Authentication-Results` (or `Received-SPF` and `DKIM-Signature` when that is missing). It does no DNS lookups: it trusts the receiving provider's verdicts and checks alignment itself, comparing the DKIM signing domain, Reply-To and Return-Path with the From domain by registrable domain. SPF, DKIM and DMARC passes lower the score only when the sender is not a free mailbox, because a pass on `gmail.com` proves only that Gmail sent it.

### Offer letter fingerprint

Drafts accept an optional `letterHash`, the SHA-256 of the letter file computed in the recruiter's browser. When present it is added to the fields covered by the offer's HMAC fingerprint, so changing it after issue fails the integrity check. Offers without a letter keep their original signature. The public receipt says only whether a letter is registered. `POST /api/verify/:code/letter` takes the hash of the candidate's file and answers `match: true` or `false` with a constant-time comparison; the registered hash itself is never returned. The sample receipt has a fictional letter at `/samples/northline-offer-letter.txt` to try it with.

### Community scam reports

`src/reports.js` stores reports per workspace. A company domain is stored as-is. A free email address (Gmail, Outlook and similar) is stored only as a SHA-256 hash with a masked display, so the system can match the same sender later without keeping the address. Notes have email addresses and phone numbers removed. Each workspace keeps at most 500 reports and drops dismissed ones first. When two open reports match a sender, or the admin confirms one, the scam check adds a high-risk "Sender reported by other candidates" signal. Free email domains as a whole are never flagged. Demo workspaces have their own reports, seeded with examples, so demo activity never affects the live workspace.

`src/trends.js` turns the same reports into the public trends page. It leaves out dismissed reports, counts the rest by week (weeks start on Monday), reason and channel, and names a domain only after a reviewer confirms a report about it. Personal email senders are counted but never named, not even in masked form.

### Ask OfferTrust

`src/assistant.js` defines six tools (`verify_offer`, `scam_check`, `pay_check`, `check_links`, `check_email_headers`, `my_offers`) and a manual tool-use loop capped at four rounds. `src/routes/assistant.js` binds each tool to the caller's session, so a candidate's assistant sees only that candidate's offer and an anonymous visitor sees no private data. Pasted messages and tool results are marked as untrusted data in the system prompt. If the model is unavailable, refuses, or fails, `routeIntent` picks tools from the message itself: offer codes trigger verification, fee or ID requests trigger the scam check, pasted header blocks trigger the email header check, links with a question about them trigger the link check, pay questions with a title and amount (including LPA and monthly figures) trigger the pay check, and questions about "my offers" trigger the summary. Each answer lists the checks that ran and links to the matching page.

The scam check also guards against code reuse: a verified code that belongs to a different employer, or to a demo record, adds a high-risk signal instead of lowering the score, and a verified code lowers the score only slightly while the message still asks for fees or ID details.

### Pay check and negotiation coach

`src/benchmark.js` maps a job title to one of 13 role families and a location to one of 16 markets, then scales an illustrative pay band by experience. It returns the band, the position (well below to far above), an estimated percentile and tips. Pay far above the band for simple or entry-level work triggers a scam warning. When pay is below the midpoint, the page offers a counter-offer draft with the midpoint as the target.

`src/negotiate.js` validates the offer and the asks, then either sends them to Claude as tagged data with instructions to treat the candidate's notes as data, or fills a built-in template. If the model fails or refuses, the server falls back to the template and says so.

### Hiring insights

`src/insights.js` counts the recruiter's offers by status and works out the acceptance rate and the median hours to a reply. It lists offers that expire within 7 days and ranks nudges: offers about to expire, two or more declines, issued offers with no reply after 5 days, and drafts older than 3 days.

### Pages

- `/` landing page, with a live scam check widget (`#scam-check`).
- `/app` the application (offers, new offer, candidate view, issuer review, sign in, register).
- `/verify` public offer verifier. Accepts a receipt link or an offer code.
- `/check` scam check for any offer message.
- `/inspect` link and email header check.
- `/trends` public scam trends from community reports.
- `/insights` hiring insights for recruiters. The offers dashboard also shows the top nudges.
- `/compare` compare 2 to 4 offers by your own priorities.
- `/benchmark` pay check against illustrative ranges.
- `/negotiate` negotiation coach for counter-offers.
- `/assistant` Ask OfferTrust chat assistant.
- `/developers` API reference with examples. The machine-readable version is `/api/openapi.json`.

### API

JSON, under `/api`. The full, machine-readable description is the OpenAPI 3.1 document at `/api/openapi.json`; a test fails if any route is missing from it.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/api/session` | anyone | Current user and demo settings |
| POST | `/api/demo` | anyone | Start a fictional demo workspace as a role |
| POST | `/api/register` | anyone | Register a recruiter (pending review) |
| POST | `/api/login` | anyone | Sign in as recruiter or admin |
| POST | `/api/logout` | anyone | Sign out |
| GET | `/api/recruiters` | admin | List issuer accounts |
| GET | `/api/domain` | recruiter | The TXT record that proves control of the work email domain |
| POST | `/api/domain/check` | recruiter | Look up the TXT record and mark the domain verified when it matches (24 requests per 15 minutes) |
| POST | `/api/recruiters/:id/review` | admin | Approve or reject an issuer |
| GET | `/api/offers` | recruiter, candidate | List visible offers |
| POST | `/api/offers` | approved recruiter | Create a draft |
| GET | `/api/offers/export` | recruiter | Download visible offers as CSV |
| GET | `/api/offers/:code` | recruiter, candidate | Read one offer |
| PUT | `/api/offers/:code` | approved recruiter | Edit a draft |
| POST | `/api/offers/:code/actions` | recruiter, candidate | `issue`, `revoke`, `accept`, or `decline` |
| POST | `/api/invite` | candidate | Exchange a private invitation for a session |
| POST | `/api/offers/:code/invite/rotate` | owning, approved recruiter | Replace a private invitation and invalidate sessions opened with a previous link |
| GET | `/api/verify/:code` | anyone | Public receipt for an offer code |
| POST | `/api/verify/:code/letter` | anyone | Compare the SHA-256 of an offer letter file with the one the issuer registered |
| POST | `/api/inspect/links` | anyone | Flag lookalike domains, hidden destinations and downloads in a message's links (60 requests per 5 minutes) |
| POST | `/api/inspect/headers` | anyone | Check SPF, DKIM, DMARC, Reply-To and lookalike senders in raw email headers (60 requests per 5 minutes) |
| POST | `/api/assess` | anyone | Score pasted offer text for scam signs, with an optional offer code to verify (60 requests per 5 minutes) |
| GET | `/api/insights` | recruiter | Offer totals, rates, expiring offers and nudges |
| POST | `/api/advise` | anyone | Claude explanation and draft reply for a pasted offer (10 requests per 5 minutes, 503 when no API key) |
| POST | `/api/compare` | anyone | Rank 2 to 4 offers by priorities; optional offer codes verified on the server |
| GET | `/api/verify/:code/calendar.ics` | anyone | Reply deadline as an iCalendar event (issued offers only) |
| POST | `/api/verify/batch` | anyone | Verify up to 25 offer codes at once |
| GET | `/api/verify/:code/badge.svg` | anyone | Live verification badge for embedding |
| GET | `/api/verify/:code/qr.svg` | anyone | QR code that opens the receipt |
| GET | `/api/offers/:code/audit` | recruiter, candidate | Full hash chain of the offer timeline |
| GET | `/api/activity` | recruiter | Recent events across the recruiter's offers |
| GET | `/api/reports/trends` | anyone | Report counts for the last 12 weeks by week, reason and channel, plus reviewer-confirmed domains |
| GET | `/api/reports/options` | anyone | Channels and reasons for scam reports |
| POST | `/api/reports` | anyone | Report a scam sender, website or offer code (10 requests per 15 minutes) |
| GET | `/api/reports` | admin | Scam report queue |
| POST | `/api/reports/:id/review` | admin | Confirm, dismiss or reopen a report |
| GET | `/api/benchmark/locations` | anyone | Markets covered by the pay check |
| POST | `/api/benchmark` | anyone | Place pay in an illustrative band |
| GET | `/api/negotiate/asks` | anyone | Requests the negotiation coach supports |
| POST | `/api/negotiate` | anyone | Counter-offer email and talking points (10 requests per 5 minutes) |
| POST | `/api/assistant` | anyone | Ask OfferTrust conversation turn, with checks run as the caller (30 requests per 5 minutes) |
| GET | `/api/openapi.json` | anyone | OpenAPI 3.1 document |
| GET | `/healthz` | anyone | Health check that also confirms storage is reachable |

## Screenshots

Taken from the Render mirror at 1440 × 900 in headless Chromium.

<p align="center">
  <img src="docs/images/verify.png" width="860"
       alt="The Verify an offer page: the sample offer code on the left, and on the right a receipt that reads Verification passed with a VERIFIED postmark, the employer, and checks for issuer approval, offer integrity, employer domain and offer letter">
  <br><em>The public verifier. Anyone can check an offer code here before acting on an offer.</em>
</p>

## Security

- Role and ownership checks run on the server for every offer and review action.
- Sessions are HMAC-signed, HTTP-only, SameSite=Lax cookies that expire after 12 hours.
- Passwords are hashed with scrypt. Comparisons use constant-time checks.
- API writes reject cross-origin requests and non-JSON bodies. Request bodies are capped at 16 KB.
- Rate limits apply to sign-in, demo, verification, the scam check, and the API as a whole.
- Helmet sets a strict Content Security Policy (self only, no framing), `nosniff`, and `no-referrer`.
- Private invitation secrets travel in the URL fragment, so they are not sent to the server in request logs.
- Store writes are conditional, so two competing decisions cannot both commit.
- Offer timelines are chained with SHA-256, so an edited, removed, or reordered event is visible on the offer page.
- Scam reports keep free email addresses only as hashes, and strip email addresses and phone numbers from notes. Admins confirm or dismiss reports before a single report can raise a warning.
- Text sent to Claude is wrapped in tags and the system prompt treats it as untrusted data. The API key stays on the server and is read from the environment only.
- QR codes encode only http and https links built from a validated offer code.
- Asset URLs carry a content hash computed at startup, so browsers never mix a new page with an old script after a deploy.
- The CSV export prefixes cells that start with `=`, `+`, `-`, `@`, tab or carriage return with a quote, so a spreadsheet does not run them as formulas.

## Accessibility

- Semantic landmarks and headings, with labeled form fields and clear error messages.
- Full keyboard navigation with visible focus styles. The command box is an ARIA combobox: arrow keys move through results, Enter opens one, and Escape closes it.
- Layouts adapt to small screens. Issued terms can be printed, with the receipt QR code.
- Results from the scam check, link and header checks, letter check, pay check, comparison and negotiation coach are announced through `aria-live` regions, and focus moves to the result heading.
- The workspace follows the system dark setting, honours reduced-motion preferences, and adds borders to status chips in forced-colors mode.
- Charts and bands carry text alternatives (the weekly scam trends chart also has a hidden data table), and every status has a text label as well as a color.
- Audited with axe-core 4.14 (WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practices) on 18 pages, in both light and dark themes, with no violations. Earlier audits caught a definition-list structure error and two dark-theme button contrast failures, all fixed.
- Text is set in Atkinson Hyperlegible, a typeface designed for low-vision readers. Offer codes use its monospace companion, so 0 and O, and 1, I and l, stay distinct.

## Tech stack

| Component | Purpose | License |
| --- | --- | --- |
| Node.js 22 or newer | Runtime | MIT |
| Express 5 | HTTP server and routing | MIT |
| express-rate-limit | Rate limits on sign-in, demo, verification and the API | MIT |
| Helmet | Security headers and Content Security Policy | MIT |
| @anthropic-ai/sdk | Claude API client for the optional offer advisor and negotiation coach | MIT |
| qrcode | QR codes for public receipts | MIT |
| @google-cloud/firestore | Optional store for Cloud Run | Apache-2.0 |
| @vercel/blob | Store when deployed on Vercel | Apache-2.0 |
| Atkinson Hyperlegible Next and Mono | Interface and code fonts, bundled in `public/fonts/` | SIL Open Font License 1.1 |

## Quick start

You need Node.js 22 or newer.

```bash
git clone https://github.com/PDGamerSG/offertrust.git
cd offertrust
npm ci
npm start               # http://localhost:8080
```

Records and a generated signing key are saved in the gitignored `data/` directory. Use `npm run dev` to restart on file changes with demo workspaces turned on.

Environment variables:

- `APP_SECRET` signing key of at least 32 characters. Required in hosted environments.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters) enable the live admin account.
- `DEMO_ENABLED=false` turns off demo workspaces.
- `DATA_DIR` folder for local JSON records. Defaults to `data`.
- `OFFERTRUST_STORE=firestore` stores records in Firestore. `FIRESTORE_DATABASE` picks a named database.
- `PORT` listening port. Defaults to 8080.

### Checks

```bash
npm test         # 138 node:test cases: workflows, roles, receipts, every engine, every route, OpenAPI coverage, security headers, command box routing
npm run check    # syntax check of every server, route and client script
npm run coverage # same suite with coverage: about 97% of lines and 98% of functions in src/
npm audit --omit=dev --audit-level=moderate
```

Tests start the app on a random local port with an in-memory store and a fixed clock. GitHub Actions runs all three commands on every push to `main` and on pull requests (`.github/workflows/checks.yml`).

### Deploy

Live: https://offertrust.pallabdas.me (Vercel, custom domain). Render mirror: https://offertrust-promptwars.onrender.com

The `render.yaml` Blueprint deploys a web service from `main` with a persistent disk for `data/`. Render generates `APP_SECRET` and the admin password. Read the admin password from the service environment when you need the live review workspace. The service uses `/healthz` for health checks. To turn on the offer advisor, add `ANTHROPIC_API_KEY` to the environment of each deployment (Vercel project settings for the custom domain, Render service settings for the mirror). The Blueprint declares it with `sync: false`, so the key never lives in the repository.

The Vercel deployment serves the app through the default export in `index.js` and stores records in Vercel Blob. A Dockerfile (Cloud Run with Firestore) is also included as an alternative target.

## Repository map

| Path | What it holds |
| --- | --- |
| `index.js` | Entry point. Picks the store, reads environment variables, starts the server |
| `src/server-app.js` | Express app: security headers, rate limits, sessions, API routes, pages, health check |
| `src/routes/verification.js` | Public verification routes: receipts, batch checks, badges, QR codes, reminders |
| `src/routes/tools.js` | Candidate tool routes: scam check, advisor, reports, link and header checks, pay check, negotiation coach, comparison |
| `src/domain.js` | Roles, offer states, fingerprints, public receipts and demo data |
| `src/assess.js` | Scam check rules, scoring, verdict and advice |
| `src/domain-verify.js` | Employer domain TXT challenge and DNS check |
| `src/links.js` | Link extraction, lookalike employer domains and link tricks |
| `src/headers.js` | Email header parsing, SPF, DKIM and DMARC alignment, sender checks |
| `src/insights.js` | Hiring insights and nudges |
| `src/audit.js` | SHA-256 hash chain for offer timelines |
| `src/badge.js` | Verification badge and QR code SVGs |
| `src/reports.js` | Community scam reports, privacy handling and reputation |
| `src/trends.js` | Aggregate scam trends from community reports |
| `src/benchmark.js` | Pay check role families, markets and bands |
| `src/compare.js` | Offer comparison by candidate priorities |
| `src/negotiate.js` | Negotiation coach validation, template and Claude drafts |
| `src/assistant.js` | Ask OfferTrust tools, Claude tool-use loop and rule-based router |
| `src/routes/assistant.js` | Assistant route with tools bound to the caller's session |
| `src/advisor.js` | Claude offer advisor |
| `src/calendar.js` | iCalendar reply deadline events |
| `src/openapi.js` | OpenAPI 3.1 document |
| `src/store.js` | Store backends: local JSON files or memory, Firestore, Vercel Blob |
| `public/` | Landing page, workspace page, styles and fonts |
| `public/app.js` | Workspace shell, client routing and event handlers |
| `public/js/` | Client modules: `core.js` (state, templating, API client), `offers.js`, `tools.js`, `verification.js`, `developers.js`, `assistant.js`, `inspect.js`, `trends.js`, `palette.js` (command box) and `intents.js` (its routing rules, tested under Node) |
| `test/` | `node:test` suites for the API, each engine, and every route |
| `render.yaml` | Render Blueprint |
| `Dockerfile` | Container for Cloud Run |
| `.github/workflows/checks.yml` | CI checks |
| `SUBMISSION.md` | PromptWars submission copy |

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the parts fit together, the request flow, the data model and the deployment targets.

## Assumptions

- Employer claims are reviewed by a person (the admin) before a recruiter can issue offers.
- Recruiters send the private invitation to the candidate through their own channel.
- Candidates use the scam check, link and header checks, pay check, comparison and negotiation coach without an account.
- The email header check trusts the SPF, DKIM and DMARC results that the candidate's own email provider wrote into the headers.
- The demo uses fictional people and companies in an isolated workspace with up to 100 offers.
- Changing the signing key invalidates existing receipts and invitations.

## Known limits

- There is no email delivery. Recruiters must send each private invitation link themselves.
- Issuer approval still depends on one admin account reading the evidence by hand. DNS verification proves a recruiter controls their email domain, not that the domain belongs to the employer they named.
- Rotating `APP_SECRET` breaks every existing receipt, invitation and session.
- The local JSON store keeps one file per workspace and queues writes in memory, so it suits a single server instance, not a cluster.
- The scam check is keyword and pattern rules on English text. It can miss new scam wording and can flag honest offers.
- The link check knows 28 employer and job site brands. A lookalike of a company outside that list is caught only through the employer name the candidate enters. It also cannot see where a short link leads.
- The email header check cannot tell whether a correctly signed domain belongs to the employer; it says so in its verdict.
- The offer advisor needs an `ANTHROPIC_API_KEY` on the server. Without one, the button is hidden and `/api/advise` returns 503. Its text is generated and can be wrong, so candidates should read it before sending.
- Offer comparison does not convert currencies. Pay is compared within each currency.
- Pay check ranges are illustrative reference figures built into the app, not live market data.
- The timeline hash chain is not signed, so someone with direct write access to the store could rebuild it. It catches accidental or partial edits, and the HMAC fingerprint still protects the issued terms.
- Community reports can be gamed by people who report together. The two-report threshold and admin review limit this, but do not remove it.

## License

Apache License 2.0. See [LICENSE](LICENSE). The Atkinson Hyperlegible fonts are included under the SIL Open Font License ([Next](public/fonts/OFL-atkinson-next.txt), [Mono](public/fonts/OFL-atkinson-mono.txt)).

The server entry point and container setup were adapted from Google's Apache-licensed [Node.js Cloud Run starter](https://github.com/GoogleCloudPlatform/nodejs-docs-samples/tree/d31fbe042125fd50a0dbed5d4988ca6777988076/run/helloworld).
