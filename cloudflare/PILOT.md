# First private Cloudflare test (0.66.0)

Keep the existing WordPress edition running. This is a separate Workers + Static Assets pilot, not a production migration. Start with two approved testers, fictional businesses and images only. No subscriber lists, real campaigns, provider credentials, publication or newsletter sending.

## Cost before committing

As checked on 23 December 2026:

| Resource | First-test allowance |
| --- | --- |
| [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) | 100,000 Worker requests daily; 10 ms CPU per invocation; 50 subrequests per invocation. |
| [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) | 5 million rows read and 100,000 written daily; 5 GB across the account; ten databases. |
| [R2 Standard](https://developers.cloudflare.com/r2/pricing/) | 10 GB-month, 1 million Class A and 10 million Class B operations monthly. |
| [Zero Trust Access](https://www.cloudflare.com/plans/zero-trust-services/) | Free plan for small teams (up to 50 users). |

The limits are shared with other workloads in the account. R2 requires an
[explicit subscription checkout](https://developers.cloudflare.com/r2/get-started/)
even if usage remains within its included allowance; overages are chargeable.
Confirm available headroom and billing before creating any resources. Use the
existing Cloudflare-managed domain's new subdomain (no new domain purchase).
The pilot needs no AI, email, Buffer or WooCommerce service plan and uses **zero
scheduled triggers**. Free Workers CPU is the main uncertainty: CI proves
correctness, not edge-runtime performance. Check actual CPU/requests and errors
in the dashboard before deciding whether Workers Paid is required. Do not
upgrade automatically.

## 1. Guided domain setup (before creating resources)

Run `node cloudflare/domain-setup.mjs` from the repository root (Windows ZIP:
`0-CHECK-DOMAIN.cmd`). Enter an unused `studio-pilot.<your-domain>`.
The guide reads public DNS and identifies standard Cloudflare nameservers,
summarises visible root/www and email DNS records and flags conflicting
pilot-host records or incomplete lookups. It never changes DNS or asks
for registrar credentials. A public lookup cannot prove ownership,
inventory all DNS records, or detect every wildcard, redirect or Worker route.
Confirm the zone is Active in the correct account and inspect the dashboard.

If already managed by Cloudflare, no registrar change is needed. For an
external DNS provider, choose the actual registrar (Namecheap, GoDaddy,
IONOS or other) for instructions and official links. Existing sites and
email are not migrated automatically. Prefer an existing Active Cloudflare
zone; if moving a zone, export its full existing DNS and review Cloudflare's
import, including MX, SPF, DKIM, DMARC, service and verification records,
DNSSEC and other dependencies before manually changing nameservers.
Only use the precise nameservers Cloudflare assigns to that zone. Wait for
activation, and rerun the guide. Never guess addresses or delete conflicting
records. Custom/partial DNS setups require separate review; this pilot
intentionally expects the standard Cloudflare nameservers.

The Worker uses a Custom Domain, so Cloudflare creates its record and SSL
certificate on deployment. Do not create a placeholder A or CNAME record.
[Cloudflare setup guidance](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/).

## 2. Create a dedicated private environment (only after approval)

- Reserve a new hostname such as `studio-pilot.your-domain.example` in a zone
  you control. Do not replace any existing DNS record, live Worker or site.
- In Cloudflare Zero Trust, create a self-hosted Access application covering the
  **whole** hostname, with Allow for just the two approved tester identities.
  No Bypass rules, wildcard audiences or service tokens. Copy the team URL and
  application AUD; protect the host before attaching the Worker.
- Create a new D1 database named `dtr-marketing-studio-pilot`. Copy its actual
  UUID; verify it is empty and distinct from all production databases.
- After reviewing R2 billing, create only the new Standard bucket
  `dtr-marketing-studio-pilot-media`. Keep public access and public development
  URL off; do not assign a public media hostname. No existing bucket reuse.

## 3. Check configuration before deploying

In the repository root use Node 24 and Wrangler 4. From `cloudflare/`, run
`node pilot-configure.mjs` for a guided four-question local file generator.
It checks public DNS, asks you to confirm the zone and unused hostname, and does not create resources, deploy, or overwrite an existing local configuration.
Alternatively copy `wrangler.pilot.json` to `wrangler.pilot.local.json` (ignored by Git).
Change only these values:

- `d1_databases[0].database_id`: dedicated pilot database UUID.
- `vars.ACCESS_TEAM_DOMAIN`: for example, `https://your-team.cloudflareaccess.com`.
- `vars.ACCESS_AUD`: the specific pilot Access application's audience.
- `vars.STUDIO_PILOT_HOST`: your exact new hostname beginning `studio-pilot.`.
- Add `"routes": [{"pattern":"studio-pilot.your-domain.example","custom_domain":true}]`
  at the top level, using the exact same hostname.

Keep all optional switches off, AI binding absent, cron list empty, and no
secrets in the JSON. Workers.dev and version preview URLs must stay disabled.
Run only local checks first:

```sh
node pilot-preflight.mjs wrangler.pilot.local.json
node domain-setup.mjs --before wrangler.pilot.local.json
node build.mjs
npx wrangler@4 deploy --config wrangler.pilot.local.json --dry-run
```

Preflight checks local configuration, not cloud account permissions or resource
identity. Check identities and privacy in the dashboard independently. The
template is deliberately unusable for a live installation. Once approved and
after verifying Wrangler's authenticated account and database UUID, run the
following **remote** operations only against the new pilot:

```sh
npx wrangler@4 d1 migrations apply DB --remote --config wrangler.pilot.local.json
npx wrangler@4 deploy --config wrangler.pilot.local.json
```

After deployment, run `node domain-setup.mjs --after wrangler.pilot.local.json` (Windows: `3-CHECK-CONNECTION.cmd`). It checks public DNS, valid HTTPS and signed-out redirects to the configured Access team on the root and /pilot-check; it does not follow redirects or sign in. A failure is not permission to open the app. Wait for certificate/DNS propagation or inspect dashboard settings, then retry. An observed redirect does not prove the intended audience or tester allowlist; use the acceptance steps below.

Check the dashboard's actual Worker hostname, routes, bindings, secret list,
Access policy and empty schedule. Do not run plain `wrangler deploy` or use the
full integration configuration. CI runs just the dry-run, not these remote
operations.

## 4. Acceptance test (no sends)

Use the [release acceptance gates](RELEASE-GATES.md) to record each real-world check separately from CI.

First open `/pilot-check` on the private pilot hostname while signed in. The read-only checks cover Access identity, the expected D1 schema and guards, a missing-object R2 read and the built assets. If any check fails, stop; the screen reports what to inspect. The interactive checklist does not save data, write to R2, or contact providers. The actual dashboard, second tester, device, storage write and CPU checks still need to be performed. The account page links to this test screen.

1. In a signed-out private window, verify root, API, manifest, logo, shop and
   email desk require Access login. Unapproved account must be denied.
2. Sign in as first tester; choose café or salon, then Mike's recording studio.
   Verify distinct presets, starter logo/splash, colours, campaign ideas and
   saved state after refresh. Add only fictional drafts.
3. Upload one small image, reopen it, create a design, and check phone preview.
   Confirm the second tester cannot see the first tester's drafts or images.
4. Test on a real Android phone, portrait/landscape, add to home screen, reopen,
   go offline then online; confirm no cached private workspace while offline.
5. Review drafts and email previews. Do not use real subscriber import or
   connect providers; all external sending and background jobs are disabled.
6. Inspect account usage, D1 query statistics and Worker CPU/errors. Test larger
   uploads and portable backups only after the small-data journey passes.
   If 1102 or resource-limit errors appear, investigate and retest; do not
   assume paid service is necessary or change subscriptions without approval.

## 5. Stop or expand

If anything fails, leave WordPress untouched, withdraw pilot access and
remove the dedicated hostname route or disable the pilot Worker. Retain
fictional test state until the decision is made. Never delete a live resource.
Even when the pilot passes, connecting providers, sending test messages,
enabling automation and migrating real data are separate approval decisions.
Legacy WordPress unsubscribe links need a verified reconciliation process
before any real newsletter migration.


## 6. Offline recovery rehearsal
After the fictional pilot journey succeeds, pause both accounts and stop writes before exporting a consistent D1 snapshot and downloading the complete corresponding private R2 object set. Use the offline recovery instructions in README. The recovery utility validates the SQLite copy and matching media hashes, creates a separate local rehearsal copy and removes provider credentials while preserving consent/opt-outs and history. It never connects, imports remotely or deploys. Do not substitute this local rehearsal for a real isolated Cloudflare recovery test; use only fictional pilot data and review any actual remote steps separately.
