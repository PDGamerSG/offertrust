# OfferTrust

OfferTrust is a transparent recruitment offer portal. Approved recruiters issue signed offer records, candidates review terms and respond through private invitations, and anyone can check an offer code on a public receipt without access to the candidate's identity or salary.

Built for **PromptWars × Codex Monarch** and its **OfferTrust – A Transparent and Verified Recruitment Offer Portal** challenge.

## Try it

[Render demo](https://offertrust-promptwars.onrender.com) · [Vercel demo](https://offertrust-liard.vercel.app)

1. Open **Recruitment offers** in the demo. Select Maya Patel to inspect an issued offer and copy its public receipt or private invitation.
2. Select **New offer**, enter fictional terms, save the draft, and issue it. The issued terms are locked and the activity timeline records the change.
3. Open the private invitation in another browser session. Accept or decline the offer, then refresh the recruiter view to see the decision.
4. Open **Verify an offer** and use a public receipt link, a verification code, or **Try a sample code**.
5. Switch to **Issuer review** to approve the fictional pending employer or suspend an existing issuer. Suspending an issuer invalidates its approval on public receipts.

The demo uses an isolated workspace and fictional records. For live workflows, the operator reviews a recruiter's employer claim before enabling issuance. Candidates receive a private invitation from their recruiter. Candidates and recruiters can print a copy of issued terms.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm start
```

Open [http://localhost:8080](http://localhost:8080). The local server persists records and a generated signing key under the gitignored `data/` directory.

Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` to enable the live administrator account. Use `DEMO_ENABLED=false` to disable demo workspaces. Set a persistent `APP_SECRET` of at least 32 characters in hosted environments. Changing the signing key invalidates existing receipts and invitations.

```sh
npm run check
npm test
npm audit --omit=dev --audit-level=moderate
```

## Deploy

**Vercel** uses the Express project preset and a connected private Vercel Blob store. Configure `APP_SECRET`, `DEMO_ENABLED=true`, and optionally `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The connected store supplies `BLOB_READ_WRITE_TOKEN`. Run `vercel deploy`.

**Render** uses the `render.yaml` Blueprint. It deploys a Starter web service with a 1 GB persistent disk in Singapore. Render generates the signing key and administrator password. Retrieve the administrator password from the service environment when you need the live review workspace.

**Cloud Run** uses the included Dockerfile and a Firestore Native Mode database in the same Google Cloud project. Enable Cloud Run, Cloud Build, Artifact Registry, Firestore, and Secret Manager. Give the runtime service account `roles/datastore.user` and access to the signing-key secret. Use the existing default database or set `FIRESTORE_DATABASE` for a named database.

```sh
gcloud run deploy offertrust \
  --source . \
  --region asia-south1 \
  --service-account offertrust-runtime@PROJECT_ID.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --set-env-vars OFFERTRUST_STORE=firestore,DEMO_ENABLED=true \
  --set-secrets APP_SECRET=offertrust-app-secret:latest \
  --max-instances 3
```

Set the optional live administrator values through the Cloud Run service configuration. The service exposes `/healthz`. For hosted demos, Vercel Blob expires demo state seven days after the last write. Firestore demo documents carry an `expiresAt` field for an optional TTL policy. Each workspace supports up to 100 offers.

## Security and accessibility

- Issuer review and offer lifecycle transitions run server-side with role and ownership checks.
- Private invitations use scoped bearer secrets in URL fragments and exchange them for HTTP-only sessions. Send private invitations only to the intended recipients.
- Public receipts show employer approval, offer status, and a fingerprint of the signed terms. Identity, pay, and offer notes stay private.
- Firestore transactions and Vercel Blob conditional writes prevent competing decisions from committing twice.
- The interface supports keyboard navigation, labeled forms, visible focus, and layouts for small screens.

## Credits

The server entry point and container setup were adapted from Google's Apache-licensed Node.js Cloud Run starter. The application and its UI were built for this challenge. [Google Cloud Run starter](https://github.com/GoogleCloudPlatform/nodejs-docs-samples/tree/d31fbe042125fd50a0dbed5d4988ca6777988076/run/helloworld)

OpenAI Codex assisted with design, implementation, testing, and deployment. The Manrope font is included under its SIL Open Font License. [Project license](LICENSE) · [Font license](public/fonts/OFL.txt)
