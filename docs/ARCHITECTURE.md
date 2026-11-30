# Architecture

OfferTrust is one Node.js process. It serves two static pages and a JSON API, applies the offer rules on the server, and keeps state in one of three storage backends. The optional offer advisor calls the Claude API.

## Parts

```mermaid
flowchart LR
  entry["Entry point<br/>index.js"]
  app["Express app<br/>src/server-app.js"]
  domain["Offer rules and signing<br/>src/domain.js"]
  assess["Scam check<br/>src/assess.js"]
  insights["Hiring insights<br/>src/insights.js"]
  advisor["Offer advisor<br/>src/advisor.js"]
  compare["Compare offers<br/>src/compare.js"]
  calendar["Deadline reminders<br/>src/calendar.js"]
  audit["Timeline hash chain<br/>src/audit.js"]
  badge["Badges and QR codes<br/>src/badge.js"]
  reports["Community scam reports<br/>src/reports.js"]
  benchmark["Pay check<br/>src/benchmark.js"]
  negotiate["Negotiation coach<br/>src/negotiate.js"]
  openapi["API description<br/>src/openapi.js"]
  assistant["Ask OfferTrust<br/>src/assistant.js, src/routes/assistant.js"]
  claude["Claude API<br/>@anthropic-ai/sdk"]
  store["Store interface<br/>src/store.js"]
  landing["Landing page<br/>public/index.html, landing.js"]
  workspace["Workspace<br/>public/app.html, app.js"]

  entry --> app
  entry --> store
  entry --> advisor
  app --> domain
  app --> assess
  app --> insights
  app --> advisor
  app --> compare
  app --> calendar
  app --> badge
  app --> reports
  app --> benchmark
  app --> negotiate
  app --> openapi
  domain --> audit
  reports --> assess
  app --> store
  negotiate -.-> claude
  app --> assistant
  assistant -.-> claude
  assistant --> assess
  assistant --> benchmark
  advisor -.-> claude
  landing -- "fetch /api/assess" --> app
  app --> landing
  app --> workspace
  workspace -- "fetch /api" --> app
```

`index.js` reads the environment, chooses a store, creates or reads the signing key, and builds the app with `createApp` (`index.js:35-50`). `src/server-app.js` holds the middleware, the API router and the page routes. `src/domain.js` holds the roles, offer states, fingerprints and receipt shaping. `src/assess.js`, `src/insights.js`, `src/compare.js`, `src/calendar.js`, `src/audit.js`, `src/badge.js`, `src/reports.js`, `src/benchmark.js` and `src/openapi.js` are pure modules with no storage access; the routes in `src/server-app.js` read and write the store around them. `index.js` builds one Claude client and shares it between the advisor and the negotiation coach. `index.js` creates the advisor only when `ANTHROPIC_API_KEY` is set (`index.js:51`), so the dashed arrow to the Claude API exists only then. The browser code in `public/app.js` and the landing widget in `public/landing.js` call the API.

Sources: `index.js`, `src/server-app.js`, `src/domain.js`, `src/assess.js`, `src/insights.js`, `src/advisor.js`, `src/compare.js`, `src/calendar.js`, `src/store.js`, `public/`.

## Scam check

`POST /api/assess` validates the body (`text` of 20 to 6000 characters, optional `sender`, `role`, `employer`, `salary` and `offerCode`), then `assessOffer` runs every rule in `RULES` (`src/assess.js:90`). Each matching rule adds its weight and an evidence snippet of up to 80 characters. Positive rules have negative weights. The sum is clamped to 0 to 100 and mapped to a level: 60 or more is high, 30 or more is medium (`src/assess.js:196`). The route has its own limit of 60 requests per 5 minutes (`src/server-app.js:88`) and stores nothing.

The route ignores any `verified` field the client sends. When `offerCode` is present (a string of up to 48 characters), the route passes it to `receiptFor`, the same helper behind `GET /api/verify/:code` (`src/server-app.js:375`). The verified signal applies only when the receipt result is `verified`. The response adds `verification: { code, result }`, where `result` is `verified`, `issuer-unverified`, `expired`, `revoked`, `integrity-failed` or `not-found`. It is `null` when no code was sent.

Sources: `src/assess.js`, `src/server-app.js:260`, `src/server-app.js:375`.

## Hiring insights

`GET /api/insights` needs a recruiter session. It reads the workspace, keeps the offers the recruiter may view, and passes them to `offerInsights` (`src/server-app.js:230`). The function returns counts by status, the acceptance rate, the median hours from issue to reply, offers expiring within 7 days, and nudges in this order: expiring offers, two or more declines, issued offers with no reply after 5 days, drafts older than 3 days. With nothing to flag it returns one all-clear nudge.

Sources: `src/insights.js:48`, `src/server-app.js:230`.

## Offer advisor

`POST /api/advise` returns 503 when no advisor is configured. Otherwise it runs the rule-based scam check on the text, then sends the text and the findings to `claude-opus-5-5` (`src/advisor.js:3`). The system prompt marks the offer text as untrusted third-party data and tells the model not to follow instructions inside it. The text goes inside `<offer_message>` tags and the findings inside `<scam_check>` tags (`src/advisor.js:6-7`, `src/advisor.js:35`). The reply is split into an explanation and a draft message to the recruiter. If the Claude call fails, the route returns 502 and the rule-based check still works. The route allows 10 requests per 5 minutes (`src/server-app.js:91`). `GET /api/session` reports `advisorEnabled` so the workspace can hide the button.

Sources: `src/advisor.js`, `src/server-app.js:264`, `index.js:51`.

## Compare offers

`POST /api/compare` takes 2 to 4 offers and priorities from 0 to 5 for pay, flexibility, growth, trust and commute (`src/compare.js:1`). A missing priority defaults to 3. Pay is scored against the highest pay in the same currency, so currencies are never converted. Like the scam check, the route ignores any client `verified` field and checks each optional `offerCode` with `receiptFor`. It shares the scam check's limit of 60 requests per 5 minutes.

Sources: `src/compare.js`, `src/server-app.js:430`.

## Deadline reminders

`GET /api/verify/:code/calendar.ics` looks up the public receipt and returns 409 unless the offer is issued and waiting for a reply. `deadlineEvent` builds an iCalendar event for the reply deadline with two alarms, one day and two hours before (`src/calendar.js:79`, `src/calendar.js:84`). The event holds only public receipt fields.

Sources: `src/calendar.js`, `src/server-app.js:415`.

## Trust layer

- **Timeline hash chain.** `appendEvent` (`src/domain.js`) calls `extendChain` (`src/audit.js`), which stores `auditHead` = SHA-256(previous head, event). `GET /api/offers/:code` returns an audit summary, and `GET /api/offers/:code/audit` returns every hash. Offers without `auditHead` report the chain as not recorded.
- **Badges and QR codes.** `GET /api/verify/:code/badge.svg` renders the live receipt result into an SVG with escaped text. `GET /api/verify/:code/qr.svg` encodes the receipt URL, built from the request origin and a validated code.
- **Community scam reports.** `POST /api/reports` stores a report in the caller's demo workspace, or in `PUBLIC` for everyone else. The scam check reads `PUBLIC` plus the caller's demo workspace, and adds a weighted signal when a sender has two open reports or one confirmed report.
- **Scam trends.** `GET /api/reports/trends` reads the same report lists and returns `scamTrends` (`src/trends.js`): totals, counts by reason and channel, 12 weekly buckets, and up to 10 company domains with a confirmed report. The response is private to the caller's cache for 60 seconds, because demo visitors also see their own workspace's reports.

## Employer domain verification

`GET /api/domain` returns `domainChallenge(secret, member)` (`src/domain-verify.js`): the registrable domain of the recruiter's email, whether it is eligible (not a free email provider), and the TXT record name and value. `POST /api/domain/check` calls `checkDomain` with the injected `resolveTxt` (`node:dns/promises` by default, a fake in tests), which joins TXT chunks, treats `ENOTFOUND` and `ENODATA` as "not found", and turns timeouts and other DNS errors into 503. A match saves `domain` and `domainVerifiedAt` on the member. `publicReceipt` adds `issuerDomain` for approved issuers with a verified domain, and the scam check passes it on as `verifiedOffer.domain`, where it decides `code_mismatch` and the `issuer_domain` signal by registrable domain.

## Link and email header checks

- **Link check.** `POST /api/inspect/links` passes the text to `inspectLinks` (`src/links.js`), which extracts up to 12 addresses and runs `inspectLink` on each: `@` before the host, raw IP hosts, `xn--` labels, a lookalike brand from `lookalikeBrand`, app or archive downloads, short links, free hosts, risky domain endings, plain `http`, deep subdomain chains, and a domain without the employer's name. Each link gets `danger`, `caution` or `ok`. `assessOffer` reuses the same functions for its `lookalike_domain` and `dangerous_link` rules.
- **Email header check.** `POST /api/inspect/headers` passes the header block to `analyzeHeaders` (`src/headers.js`). It unfolds continuation lines, reads From, Reply-To and Return-Path, takes SPF, DKIM and DMARC from `Authentication-Results` (falling back to `Received-SPF` and `DKIM-Signature`), and checks that the DKIM domain, Reply-To and Return-Path share the From address's registrable domain. Nothing is resolved over the network. Both routes share the scam check's limit of 60 requests per 5 minutes and store nothing.

## Offer letter fingerprint

`parseTerms` accepts an optional 64-character hex `letterHash`. `fingerprint` (`src/domain.js`) appends it to the signed fields only when present, so older offers verify unchanged. `publicReceipt` adds `letterRegistered`. `POST /api/verify/:code/letter` reads the receipt (404 for unknown codes and drafts), loads the stored hash with `letterFor` (`src/server-app.js`), and returns `match` from a constant-time comparison, or `null` when no letter is registered. Hashes are computed in the browser with `crypto.subtle.digest`, so letter files never reach the server.

## Candidate tools

- **Pay check.** `benchmarkOffer` matches the title to a role family, the location to a market, and scales the band by experience. Nothing is stored.
- **Negotiation coach.** `validateNegotiation` checks the request, the server computes a pay check for context, then asks the shared Claude client for a draft or falls back to `templateDraft`.

## Ask OfferTrust

The assistant route normalises the conversation (at most 12 turns, the last user message up to 4000 characters) and builds six tools bound to the caller's session: `verify_offer`, `scam_check`, `pay_check`, `check_links`, `check_email_headers` and `my_offers`. With a Claude client, `createAssistant` sends the conversation and tool definitions, runs any requested tools, returns their results as `tool_result` blocks (errors marked `is_error`), and repeats for at most four rounds. Without a client, or when the model fails or refuses, `routeIntent` chooses tools from patterns in the latest message. The response lists the tools that ran and links to the matching pages.

```mermaid
sequenceDiagram
  participant U as User
  participant R as /api/assistant
  participant C as Claude
  participant T as Tools (caller's session)
  U->>R: question
  alt model configured
    R->>C: conversation + tool definitions
    loop up to 4 rounds
      C-->>R: tool_use blocks
      R->>T: verify_offer / scam_check / pay_check / check_links / check_email_headers / my_offers
      T-->>R: results
      R->>C: tool_result blocks
    end
    C-->>R: answer
  else no model, or it failed
    R->>T: tools chosen by routeIntent
    T-->>R: results
  end
  R-->>U: reply, checks run, links
```

## Client modules

`public/app.js` keeps the shell, client routing and event handlers. Views live in ES modules under `public/js/`: `core.js` (state, the escaping HTML template tag, icons, the API client), `offers.js`, `tools.js`, `verification.js`, `developers.js`, `assistant.js`, `inspect.js`, `trends.js`, and `palette.js` for the command box. The command box's routing rules live in `intents.js`, which has no DOM access, so `test/intents.test.js` runs them under Node. A chosen check travels to its page as a pending form fill that the router applies and submits after the page renders. Scripts and styles are served with `Cache-Control: no-cache`, and pages stamp their asset URLs with a content hash, so a deploy never mixes old and new modules.

## Context

```mermaid
flowchart LR
  recruiter["Recruiter"]
  candidate["Candidate"]
  admin["Admin"]
  public["Anyone with an offer code"]
  app["OfferTrust"]
  storage[("Storage<br/>JSON files, Firestore or Vercel Blob")]
  claude["Claude API<br/>optional"]

  recruiter -- "drafts, issues, revokes" --> app
  candidate -- "accepts or declines" --> app
  admin -- "reviews issuers" --> app
  public -- "verifies a code, checks a message" --> app
  app --> storage
  app -.-> claude
```

The only outside services are the storage backend and, when an API key is set, the Claude API for the offer advisor. Recruiters send private invitation links to candidates through their own channel.

Sources: `src/domain.js:10`, `src/server-app.js`, `index.js:51`.

## Request flow: a candidate accepts an offer

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API (src/server-app.js)
  participant D as Rules (src/domain.js)
  participant S as Store (src/store.js)

  B->>A: POST /api/invite (secret from URL fragment)
  A->>S: read workspace
  A->>D: check invitation HMAC against signed offer
  A-->>B: session cookie scoped to one offer
  B->>A: POST /api/offers/:code/actions {action: "accept"}
  A->>S: change workspace (conditional write)
  S->>D: recheck fingerprint, status and issuer approval
  D-->>S: offer.status = accepted, event added
  S-->>A: saved
  A-->>B: updated offer
```

Every action recomputes the HMAC-SHA256 fingerprint of the terms. A record changed outside the app fails this check. Store writes are conditional, so two competing decisions cannot both commit.

Sources: `src/server-app.js`, `src/domain.js:113` (fingerprint), `src/domain.js:132` (activity events), `src/store.js`.

## Data model

Each workspace is one document with three maps: members, offers, and scam reports. The live workspace is `PUBLIC` (`src/domain.js:6`). Demo workspaces use a random 12-character hex id (`src/server-app.js:13`).

```mermaid
erDiagram
  WORKSPACE ||--o{ MEMBER : "members"
  WORKSPACE ||--o{ OFFER : "offers"
  MEMBER ||--o{ OFFER : "issues"
  OFFER ||--o{ EVENT : "events"
  WORKSPACE ||--o{ REPORT : "reports"

  MEMBER {
    string id
    string name
    string email
    string company
    string evidence
    string status "pending, verified, rejected"
    string reviewNote
    string createdAt
    string reviewedAt
  }
  OFFER {
    string code
    string issuerId
    string company
    string title
    string status "draft, issued, accepted, declined, revoked"
    string issuedAt
    string expiresOn
    string fingerprint
    string auditHead
  }
  REPORT {
    string id
    string kind "domain, contact, code"
    string key "domain, SHA-256 of address, or code"
    string display
    string channel
    string reason
    string note
    string status "open, confirmed, dismissed"
    string createdAt
  }
  EVENT {
    string type
    string by
    string at
  }
```

`expired` is not stored. It is computed when an issued offer is past its response date (`src/domain.js:127`). Suspending an approved issuer in the admin view sets its status to `rejected` (`src/server-app.js:207`).

Sources: `src/store.js:6`, `src/domain.js`.

## Storage backends

| Backend | When it is used | Source |
| --- | --- | --- |
| Local JSON files | Default. One file per workspace in `DATA_DIR` (default `data/`), written atomically through a temp file | `src/store.js:8` |
| In memory | Tests, when no directory is given | `src/store.js:8` |
| Google Cloud Firestore | `OFFERTRUST_STORE=firestore`, required on Cloud Run | `src/store.js:59`, `index.js:32` |
| Vercel Blob | Running on Vercel | `src/store.js:84`, `index.js:36` |

## Deployment

```mermaid
flowchart LR
  repo["GitHub<br/>main branch"]
  render["Render web service<br/>render.yaml"]
  disk[("Render disk<br/>data/")]
  run["Cloud Run<br/>Dockerfile"]
  fs[("Firestore")]
  vercel["Vercel<br/>index.js default export"]
  blob[("Vercel Blob")]

  domain["offertrust.pallabdas.me<br/>custom domain"]

  domain --> vercel
  vercel --> blob
  repo --> render
  render --> disk
  repo -.-> run
  run -.-> fs
```

The custom domain https://offertrust.pallabdas.me is served by the Vercel deployment, which uses Vercel Blob for storage. Render runs a mirror at https://offertrust-promptwars.onrender.com. Render deploys from `main`, mounts a 1 GB disk for `data/`, and generates `APP_SECRET` and the admin password. `ANTHROPIC_API_KEY` is declared with `sync: false`, so its value is set in the Render dashboard (and in the Vercel project settings for the custom domain) and never stored in the repository. Cloud Run is an alternative target, drawn dashed. How Vercel builds from the repository is set in the Vercel dashboard, not in this repository, so the diagram does not draw that link. Hosted environments refuse to start without `APP_SECRET` (`index.js:33`). The `/healthz` route checks that storage is reachable and returns 503 when it is not.

Sources: `render.yaml`, `Dockerfile`, `index.js`, `src/server-app.js:332`.
