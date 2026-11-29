# OfferTrust

OfferTrust is a transparent recruitment offer portal. Approved recruiters issue signed offer records, candidates review terms and respond through private invitations, and anyone can check an offer code on a public receipt without seeing the candidate's identity or salary.

Built for **PromptWars**: **OfferTrust – A Transparent and Verified Recruitment Offer Portal**.

- Live demo: https://offertrust-promptwars.onrender.com
- Repository: https://github.com/PDGamerSG/offertrust

## Chosen vertical

Recruitment and HR trust, through the OfferTrust challenge.

## Problem

Job offers usually travel as email attachments and chat messages. A candidate cannot easily confirm who issued an offer, whether the terms were changed after sending, or whether it is still open. Fake offers from impersonated employers are a common recruitment scam. Hiring teams have no shared record of what was offered and how the candidate answered.

## Approach and logic

Each decision is tied to a role and checked on the server.

- **Recruiter** registers with an employer claim and evidence. Once approved, the recruiter drafts an offer, edits it while it is a draft, and issues it. Issuing locks the terms and signs them. The recruiter can revoke an open offer.
- **Candidate** opens a private invitation link from the recruiter. The link signs them into that one offer only, where they can accept or decline.
- **Admin** reviews employer claims and approves, rejects, or suspends issuers. Offers from an issuer that is not approved no longer verify.

Offer state machine:

```
draft -> issued -> accepted
                -> declined
                -> expired   (issued and past its response date)
                -> revoked   (withdrawn by the recruiter)
```

Only a draft can be edited or issued. Only an open issued offer can be accepted, declined, or revoked. Every change is recorded in the offer's activity timeline.

When an offer is issued, the server computes an HMAC-SHA256 fingerprint of the terms with the app's signing key. Every later action and every verification recomputes it, so a record changed outside the app fails its integrity check. Private invitations are also HMAC-derived from the signed offer.

The public verifier shows only the employer, issuer approval, offer status, and fingerprint. Candidate name, email, pay, and notes stay private.

## How the solution works

Pages:

- `/` landing page.
- `/app` the application (offers, new offer, candidate view, issuer review, sign in, register).
- `/verify` public offer verifier. Accepts a receipt link or an offer code.

API (JSON, under `/api`):

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/api/session` | anyone | Current user and demo settings |
| POST | `/api/demo` | anyone | Start a fictional demo workspace as a role |
| POST | `/api/register` | anyone | Register a recruiter (pending review) |
| POST | `/api/login` | anyone | Sign in as recruiter or admin |
| POST | `/api/logout` | anyone | Sign out |
| GET | `/api/recruiters` | admin | List issuer accounts |
| POST | `/api/recruiters/:id/review` | admin | Approve or reject an issuer |
| GET | `/api/offers` | recruiter, candidate | List visible offers |
| POST | `/api/offers` | approved recruiter | Create a draft |
| GET | `/api/offers/:code` | recruiter, candidate | Read one offer |
| PUT | `/api/offers/:code` | approved recruiter | Edit a draft |
| POST | `/api/offers/:code/actions` | recruiter, candidate | `issue`, `revoke`, `accept`, or `decline` |
| POST | `/api/invite` | candidate | Exchange a private invitation for a session |
| GET | `/api/verify/:code` | anyone | Public receipt for an offer code |
| GET | `/healthz` | anyone | Health check |

## Security

- Role and ownership checks run on the server for every offer and review action.
- Sessions are HMAC-signed, HTTP-only, SameSite=Lax cookies that expire after 12 hours.
- Passwords are hashed with scrypt. Comparisons use constant-time checks.
- API writes reject cross-origin requests and non-JSON bodies. Request bodies are capped at 16 KB.
- Rate limits apply to sign-in, demo, verification, and the API as a whole.
- Helmet sets a strict Content Security Policy (self only, no framing), `nosniff`, and `no-referrer`.
- Private invitation secrets travel in the URL fragment, so they are not sent to the server in request logs.
- Store writes are conditional, so two competing decisions cannot both commit.

## Accessibility

- Semantic landmarks and headings, with labeled form fields and clear error messages.
- Full keyboard navigation with visible focus styles.
- Layouts adapt to small screens. Issued terms can be printed.

## Testing

```sh
npm test         # node:test suite: API workflows, roles, receipts, routes, security headers
npm run check    # syntax check of the server and client scripts
npm audit --omit=dev --audit-level=moderate
```

Tests start the app on a random local port with an in-memory store and a fixed clock.

## Assumptions

- Employer claims are reviewed by a person (the admin) before a recruiter can issue offers.
- Recruiters send the private invitation to the candidate through their own channel.
- The demo uses fictional people and companies in an isolated workspace with up to 100 offers.
- Changing the signing key invalidates existing receipts and invitations.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm start
```

Open http://localhost:8080. Records and a generated signing key are saved in the gitignored `data/` directory.

Environment variables:

- `APP_SECRET` signing key of at least 32 characters. Required in hosted environments.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters) enable the live admin account.
- `DEMO_ENABLED=false` turns off demo workspaces.

## Deploy (Render)

Live: https://offertrust-promptwars.onrender.com

The `render.yaml` Blueprint deploys a web service with a persistent disk for `data/`. Render generates `APP_SECRET` and the admin password. Read the admin password from the service environment when you need the live review workspace. The service exposes `/healthz` for health checks.

A Dockerfile (Cloud Run with Firestore) and Vercel configuration (Vercel Blob) are also included as alternative targets.

## Credits

The server entry point and container setup were adapted from Google's Apache-licensed [Node.js Cloud Run starter](https://github.com/GoogleCloudPlatform/nodejs-docs-samples/tree/d31fbe042125fd50a0dbed5d4988ca6777988076/run/helloworld). The Manrope font is included under the SIL Open Font License. [Project license](LICENSE) · [Font license](public/fonts/OFL.txt)
