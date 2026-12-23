# DTR Marketing Studio — Cloudflare preview 0.1.0

Separate standalone edition, based on WordPress 0.275.174. Shared Studio UI,
business presets and local marketing intelligence are reused rather than
rewritten. The WordPress plugin and live website are not modified by this project.

## What works in this first development build

- Private sign-in using Cloudflare Zero Trust Access (each signed-in identity has
  a separate D1 workspace and R2 media namespace). No WordPress server required.
- All eleven business tiles, including Mike's DTR and a separate recording
  studio; custom model/offer/audience questions, tailored campaign choices,
  suggested colours and self-generated logo/splash; no AI setup required.
- D1 campaign/state persistence with atomic revision checking and a no-store
  shell. R2 private image storage with format, dimension and per-owner quotas.
- Dex local starter ideas and draft generation; manual copy/share workflows,
  campaign planning, manual results and practice tools from the shared client.
- Phone-first UI, themed navigation and basic standalone manifest.

This is a **development preview**, not a production-ready substitute for the
WordPress edition. No real email, AI generation, Buffer scheduling, background
automation, WooCommerce or website import integrations have been enabled. The
API returns an explicit unavailable response for unsupported actions; no
provider keys are accepted or saved. Some inherited settings still link to
future functionality. Existing WordPress data is not automatically migrated.

## Build and test

From the repository root, Node 24 or later:
```sh
node cloudflare/build.mjs
node --test cloudflare/tests/worker.test.mjs
node tests/model.cjs
```
Browser CI exercises the actual UI and Worker handler using Node SQLite and R2
fixtures, and separately validates Wrangler's deploy bundle. No credentials,
real provider calls, or live sends are used. The production runtime requires
actual D1 and R2 bindings and signed Access tokens.

## Deployment checklist (do not run against an existing live workspace)

1. Use a **new** Cloudflare Worker project/custom hostname. Choose Workers with
   Static Assets rather than Pages because later Dex jobs need scheduled Workers.
2. Install Wrangler 4 and authenticate with the intended Cloudflare account.
   Create a dedicated D1 database and private R2 **Standard** bucket.
3. Set the actual D1 UUID in `wrangler.jsonc` (placeholder is not deployable).
   Keep the bucket private: no public access or custom media domains.
4. In Zero Trust, create a self-hosted Access application for the complete
   intended Worker hostname. Restrict the policy to approved testers.
   Disable public preview URLs and do not add bypass or service-token rules.
   Copy its team URL and AUD tag into `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` in
   Wrangler/dashboard. The API independently checks issuer, audience,
   expiration and RSA signature; missing configuration denies access.
5. From `cloudflare/`, run `node build.mjs` and
   `npx wrangler d1 migrations apply DB --remote` against the new database only.
   Then `npx wrangler deploy --dry-run`; deploy only after reviewing the project
   and Access policy. Check the actual Access login, two approved test identities,
   setup, save/reload, logo/splash persistence and mobile layout.
6. Monitor Workers, D1 and R2 usage. Configure spending controls before enabling
   metered integrations. Do not enable public registration or customer data
   imports until production readiness and export/deletion have been reviewed.

See [Access JWT verification](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/),
[Workers assets](https://developers.cloudflare.com/workers/static-assets/),
[D1](https://developers.cloudflare.com/d1/get-started/) and
[R2](https://developers.cloudflare.com/r2/).

## Next development stages

1. Cloudflare runtime rehearsal with dedicated D1/R2, account sign-in and
   persistence, data export and quota administration.
2. Provider settings and encrypted credentials, Buffer publishing with idempotent
   receipts and duplicate prevention, AI quotas and manual approval.
3. Email composition, opt-in/out, per-business mailing lists, provider delivery,
   queues/limits, bounce suppression and verified test delivery.
4. Dex scheduled automation, performance tracking, optional WordPress/WooCommerce
   companion connector, verified non-WordPress business destinations.
5. Migration tools, PWA install/splash polish, storage lifecycle, account
   administration and comprehensive production security/load tests.

The preview does not create Cloudflare resources, grant permissions or deploy
automatically from GitHub.
