# DTR Marketing Studio — Cloudflare preview 0.66.0

Separate standalone edition, based on WordPress 0.275.174. Shared Studio UI,
business presets and local marketing intelligence are reused rather than
rewritten. The WordPress plugin and live website are not modified by this project.

## What works in this development build

- Private sign-in using Cloudflare Zero Trust Access (each signed-in identity has
  a separate D1 workspace and R2 media namespace). No WordPress server required.
- All eleven business tiles, including Mike's DTR and a separate recording
  studio; custom model/offer/audience questions, tailored campaign choices,
  suggested colours and self-generated logo/splash; no AI setup required.
- Resumable private video/audio R2 storage with full SHA-256 verification,
  16 MB/video and 40 MB/audio, 160 MB/30 media per owner, saved reference
  guards and explicit unused-file cleanup. Two MiB transfers reduce request
  volume while the WordPress client still supports its original chunk size.
- D1 campaign/state persistence with atomic revision checking and a no-store
  shell. R2 private image storage with format, dimension and per-owner quotas.
- Dex local starter ideas and draft generation; manual copy/share workflows,
  campaign planning, manual results and practice tools from the shared client.
- Phone-first UI, themed navigation, authenticated business-specific install manifest and offline notice.
- Business-scoped Email marketing desk: tailored topics, saved social content
  reuse including optional artwork, private drafts, preview, and explicit
  consent-recorded contacts with unsubscribe suppression. Private provider tests and double-opt-in public signup are opt-in;
  approved subscriber campaigns have their own consent snapshot, queue and
  personalised unsubscribe links, signed delivery/bounce/complaint events,
  permanent-bounce suppression and verified reporting. Preview links are labelled placeholders;
  actual deliveries receive unique links. A business switch
  cannot transfer a list or save a stale draft into another business.
- Secure Buffer account connection, encrypted with an installation-specific
  AES-256-GCM secret and authenticated owner binding. Verify orgs/channels and
  remember explicit selections per business.
- Optional Facebook Page and Instagram business image-post, Story, TikTok video and Instagram Reel scheduling: now,
  future date or queue. Explicit review, private image upload, atomic D1 draft
  claim across channels, saved provider receipts, manual status refresh and
  recovery. A lost response locks the draft instead of resending it. No real
  sends in CI. For large media operations, Workers Paid is recommended due to
  CPU/memory/runtime constraints; check the actual instance before production. The deployment flag is off by default.
- 30 Buffer API requests per signed-in account per UTC day. Read-only queue
  checks and verified performance figures are supported; optional hourly scan
  checks up to one opted-in owner and three due posts per UTC day per owner.
  Automatic collection is off by default for the installation and per account.
  Zero/missing metrics are not assumed to be measured; timestamps are retained.

This is a **development preview**, not a production-ready substitute for the
WordPress edition. Native optional Workers AI text generation (disabled by default), with business-aware plans, captions, navigation and bounded daily attempts. Local guidance remains free of AI calls. Weekly Dex preparation is now supported; Public WordPress pages/posts and WooCommerce product importing are supported for administrator-allowlisted business sites. Optional private WooCommerce read access, Workers AI artwork, external AI writing, Tavily and Pexels photos are supported when deliberately configured. The API returns an explicit unavailable response for unsupported actions. Forward Email and Resend are separate selectable email providers; live setup is not yet verified. Existing WordPress data is not automatically migrated. See [the current feature parity review](PARITY.md) for the remaining differences.

## Build and test

From the repository root, Node 24 or later:
```sh
node cloudflare/build.mjs
node --test cloudflare/tests/worker.test.mjs
node tests/model.cjs
```
Browser CI exercises the actual UI and Worker handler using Node SQLite and R2
fixtures (including simulated Buffer account reads, image upload, mutation, ambiguous response and receipt recovery, Story white-listing and bounded read-only metrics cron), and separately validates Wrangler's deploy bundle. No credentials,
real provider calls, or live sends are used. The production runtime requires
actual D1 and R2 bindings and signed Access tokens.

## First private test

Use [the separate low-cost pilot guide](PILOT.md), not the full configuration below.

## Full integration deployment checklist (not the first pilot; do not run against an existing live workspace)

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
5. To enable Buffer discovery, generate a dedicated random 32-byte hex secret
   (e.g. `openssl rand -hex 32`) and store it through
   `npx wrangler secret put STUDIO_CREDENTIAL_KEY` or the Worker secret dashboard.
   Never commit it or include it in workspace backups. Keep a secure backup of
   the secret; changing it without re-encrypting stored keys requires users to
   disconnect and reconnect. Without it, setup offers phone sharing only.
6. From `cloudflare/`, run `node build.mjs` and
   `npx wrangler d1 migrations apply DB --remote` against the new database only.
   Then `npx wrangler deploy --dry-run`; deploy only after reviewing the project
   and Access policy. Check the actual Access login, two approved test identities,
   setup, save/reload, logo/splash persistence and mobile layout.
7. Leave `STUDIO_ENABLE_BUFFER_PUBLISHING` at `no` for first access and setup
   testing. When authorised to rehearse publishing, create a test Buffer key with
   account/channel read, post read/write and asset upload permissions, enable the
   flag, and use only a designated test social account. Use fresh, fictional
   campaigns; verify receipt state, duplicate protection and queue delivery before
   using real campaigns. Do not enable it on an existing live installation.
8. To test automatic post figures, enable `STUDIO_ENABLE_AUTO_METRICS=yes`
   on the test installation and opt in under Automatic Buffer figures in
   Studio. The hourly cron checks one eligible owner each run; a durable daily
   lease limits each owner to three posts per UTC day. Disconnecting or
   replacing a Buffer key stops collection until the user explicitly opts in
   again. Check the saved timestamp and actual provider figures.
9. For email testing, obtain a Resend **sending-only** key restricted to the
   intended verified sender domain. Leave `STUDIO_ENABLE_EMAIL_DELIVERY=no`
   until ready, then enable it on a designated test installation. Use the
   existing credential encryption secret. In Email marketing → Email delivery,
   connect the sender for that business and send a private test to the signed-in
   Access account email. Confirm receipt only if it actually arrives.
10. For public double opt-in signup, map a dedicated HTTPS hostname to this
   Worker and set its exact origin (no trailing slash) as
   `STUDIO_MAIL_PUBLIC_ORIGIN`. Leave the private Studio hostname protected by
   Access. Allow unauthenticated traffic only to `/subscribe/*`, `/confirm/*`,
   and `/unsubscribe/*` on the public hostname. Create a Turnstile widget for
   that hostname, configure `STUDIO_TURNSTILE_SITE_KEY`, and store the server
   token as a Worker secret `STUDIO_TURNSTILE_SECRET`. Test real opt-in and
   unsubscribe on your own test email address before circulating a link.
   Email sending is capped at 20 attempts per business and 80 attempts across
   the installation per UTC day. An API acceptance is not an inbox receipt.
   Newsletter campaigns are separately opt-in and off by default.
11. Configure a Resend webhook in the same business’s Email delivery screen.
   Use the displayed webhook URL on the dedicated public HTTPS hostname; expose
   only `/mail-webhook/*` in addition to public subscription paths. Select
   sent/delivered, bounce, complaint, suppressed, failed and optionally
   opened/clicked events. Paste the separate signing secret (not API key). A
   valid signed event matching the business’s current private test is required
   by default before a newsletter can be queued. Provider event IDs deduplicate
   replays; permanent bounces and complaints suppress the address for this
   business. Transient bounces are reported without permanent suppression.
   The app does not add tracking pixels; provider-reported opens/clicks may
   include automated activity and are not verified website visits.
12. After testing the sender, public signup, signed webhook and unsubscribe, enable
   `STUDIO_ENABLE_NEWSLETTERS=yes` only on the authorised test installation.
   Each exact saved newsletter version must have a confirmed private test and
   an explicit audience/time approval. A snapshot of at most 100 consented contacts
   is taken atomically; late signups are not added. The worker checks up to
   three pending recipients every five minutes, rechecks consent immediately
   before sending, pauses on an ambiguous/rejected request, and never retries
   an uncertain or rejected recipient automatically. Campaigns older than seven
   days pause. Daily caps remain 20 attempts/business and 80/installation.
   Use designated test contacts only and verify the actual provider logs;
   accepted is not delivered. Pause/cancel affects remaining recipients only.
13. Monitor Workers, D1 and R2 usage. Configure spending controls before enabling
   metered integrations. Do not enable public registration or customer data
   imports until production readiness and export/deletion have been reviewed.

See [Access JWT verification](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/),
[Workers assets](https://developers.cloudflare.com/workers/static-assets/),
[D1](https://developers.cloudflare.com/d1/get-started/) and
[R2](https://developers.cloudflare.com/r2/).

## Next development stages

1. Cloudflare runtime rehearsal with dedicated D1/R2, account sign-in and
   persistence, data export and quota administration.
2. Extend video publishing to reminder-only accounts and deeper statistics,
   provider AI quotas and manual approval.
3. Deeper email automation and consent-aware outcome tracking with explicit approvals.
4. Dex scheduled automation, performance tracking, optional WordPress/WooCommerce
   companion connector, verified non-WordPress business destinations.
5. Migration tools, PWA install/splash polish, storage lifecycle, account
   administration and comprehensive production security/load tests.

See [Resend private email API](https://resend.com/features/email-api), [sending-only credentials](https://resend.com/docs/dashboard/api-keys/permissions), and [Turnstile](https://developers.cloudflare.com/turnstile/).

See Buffer’s [media upload guide](https://developers.buffer.com/guides/hosting-media.html) and [scheduling guide](https://developers.buffer.com/guides/posts-and-scheduling.html).

The preview does not create Cloudflare resources, grant permissions or deploy
automatically from GitHub.

## Optional Workers AI writing

The AI binding uses a fixed low-cost Llama 3.1 8B fast model. Leave STUDIO_ENABLE_WORKERS_AI=no until the account allowance and billing are reviewed. Once enabled, each signed-in owner must opt in via Help & settings → AI services. Only selected campaign fields are sent; no private contact lists or credentials, no AI calls during setup, and no autonomous publishing. Six attempted calls per owner and twelve per installation per UTC day, with a 15-second owner cooldown; failed calls count without retries. These are usage controls, not a monetary cap or a guarantee of free inference. See https://developers.cloudflare.com/workers-ai/platform/pricing/.

## Optional AI artwork

Set STUDIO_ENABLE_WORKERS_AI_ARTWORK=yes only after reviewing the Cloudflare account allowance. Each owner separately enables artwork under AI configuration. The editor uses the existing explicit Generate button and passes only the visual description and composition hint to FLUX.1 Schnell (four steps, default model size). The editor crops to the selected graphic format and adds real campaign wording. Generated imagery is illustrative, not evidence of stock, premises, customer results or real products. The preview stays in the editor until explicitly saved; no publishing or automatic generation. Two attempts per owner and four per installation per UTC day, 30-second cooldown and duplicate-job check; unsuccessful requests count, with no automatic retry. The local artwork editor and uploads remain available. These limits do not guarantee zero provider charges. Model documentation: https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/.

## Dex weekly Autopilot

Open Weekly marketing review → Review my week → Start weekly preparation. Dex checks up to three upcoming saved campaigns for the active business, preparing editable Facebook/Instagram captions and optional Story/TikTok wording. It excludes existing drafts and publishing receipts, remembers skips for the current UTC week, and never approves, sends or schedules posts. The hourly cron processes at most four opted-in business scopes and refreshes each due active scope roughly every five hours. Switching businesses preserves distinct preferences; inactive scopes are only rescheduled. Pausing clears suggestions, not saved drafts. The local review and background copy require no AI allowance.

## Dex newsletter handoff

From the weekly draft handoff, select Prepare a newsletter or combine saved promotions. Email home also offers Dex weekly roundup. Select up to five current-business saved feed posts from upcoming promotions, choose one optional featured artwork, then edit and save a separate email draft. Unapproved social posts are labelled; all email wording requires its own review and delivery approval. Exact links in a roundup remain clickable, while a single promotion retains its destination button. No sending, AI calls or changes to social drafts occur when opening or composing a newsletter.

## Public website and shop intelligence

Set STUDIO_PUBLIC_WEBSITE_HOSTS to a comma-separated list of exact trusted, public HTTPS domain names controlled or verified by the installation administrator. Do not allow internal services, redirects, untrusted domains or provider endpoints. The selected business must save the same origin in Guided setup. The Worker constructs fixed public REST GET routes only; no auth, cookies, arbitrary URL proxy, redirects or private Woo credentials. Root WordPress installations are supported. Optional public custom REST collections must be explicitly listed in STUDIO_PUBLIC_CONTENT_TYPES; sensitive collection names are excluded. Searches use bounded response sizes and 60 attempts per owner / 240 per installation UTC day. Product stock flags are informational; never claim a price, availability, sellable variation or booking without checking. References: https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/ and https://developer.wordpress.org/rest-api/using-the-rest-api/pagination/.

## Website artwork previews and import

Same-origin public WordPress uploads discovered in the configured catalogue get a signed image capability tied to the authenticated owner and business, expiring in 15–30 minutes. The installation credential secret is needed for signing. The Worker checks the proof before fetching only the exact allowlisted PNG/JPEG/WebP URL, with no redirects, a bounded 5.5 MB response and 16 million pixel limit. Preview attempts are bounded separately from catalogue requests. Public preview bytes are cached briefly within a Worker isolate and in the current browser tab (12 MB, up to 24 items); this is not persistent or offline storage. Only explicit artwork permission and saving copy an image into the private media library. External CDN images may display directly; if direct importing is blocked, download/upload artwork you have permission to use.

## Stock-aware public product ideas

Dex reads visible simple products using the public WooCommerce Store API filters for in-stock products. Recommendations require explicit purchasable, in-stock, unprotected and no-options response fields; unknown/variable/backorder products are excluded from automated suggestions. The public sale flag is only a suggestion to review the actual price and terms. No invented price, stock quantity, discount or end date. Exact business URL and external product ID are rechecked before creating a campaign and before automatic Buffer scheduling; future stock is not guaranteed. Product-linked campaigns are kept out of unattended repeat/weekly preparation until a fresh product-specific check is implemented. Public product IDs are never stored as native WordPress IDs. Manual import still supports separate restock and coming-soon campaigns.

## Optional private WooCommerce shop connection

Enable STUDIO_ENABLE_PRIVATE_WOO=yes only on a trusted installation with STUDIO_CREDENTIAL_KEY and an exact administrator-allowlisted business domain. In WooCommerce Settings → Advanced → REST API generate a **Read** key for a suitable account. In Studio More → WooCommerce shop intelligence enter the consumer key and secret; a bounded product read verifies access before AES-GCM encrypted storage (owner, business, and exact origin bound). A read probe cannot establish that the key cannot write; use only Read permissions. No credentials are returned, sent in URLs or followed to redirects. Only GET for published products, published options, and aggregate sales reports is implemented; no orders/customers/payment endpoints, no private product data in generated public promotions. Visibility filters apply to the current page, with name search and pagination across published products. Product prices and sales are shop currency, not attributed campaign revenue. The feature is off by default. See https://developer.woocommerce.com/docs/apis/rest-api/authentication/ and https://woocommerce.github.io/woocommerce-rest-api-docs/.

## Dex weekly shop performance

Weekly review → View weekly results now includes the current and previous seven complete UTC-calendar date ranges requested from the connected WooCommerce shop. Separate whole-store order, item, gross and net totals retain unknown values rather than treating missing reports as zero. Currency and store timezone are not returned by this report; figures are not attributed to any campaign. The top three reported purchasing products are reviewed privately. Dex offers a promotion only after the exact visible, in-stock simple product is independently verified by the public catalogue and has no current-business campaign. Rechecking on selection, draft save and automatic scheduling remains mandatory. No AI, customer records, writes or autonomous marketing actions are involved. Reports can be requested manually or optionally collected in the background.

## Optional automatic shop reports

The installation administrator must enable STUDIO_ENABLE_AUTO_WOO_REPORTS=yes in addition to private WooCommerce access. Each business owner explicitly enables the option in Shop intelligence. An hourly Worker cron claims at most one due scope and collects its rolling weekly report no more than once a day, subject to existing provider attempt caps. Only the currently active, matching business and connection version is checked; pauses, key changes and disconnects block further checks. Successful or partial aggregate snapshots are private; failed checks retain the last verified snapshot with an explicit failure label. Cached report dates and check times are displayed, and refresh requests deliberately re-read the report. Product recommendations are independently rechecked on selection, saving and scheduling. No automatic emails, posts, purchases, AI calls or access to customer records.

## Install on a phone or desktop

Open the authenticated Studio and choose More → Install on my phone. The current business has an Access-protected manifest with 192 and 512 pixel maskable PNG icons; the wizard prepares icons from the business logo where storage permits. Help & settings allows a separate uploaded icon or the built-in Studio icon, and a device launch colour. Use the Studio splash settings for the in-app opening artwork and background. Business-specific icons and manifest requests require a valid owner session; they are never public or cached by the service worker. A network-only worker provides a generic offline screen, not offline editing or private data storage. Native platform install prompts and icon refresh depend on the browser/OS; removing and reinstalling a shortcut may be needed after changes. The Cloudflare Access app must cover the manifest and icon paths as well as the entire private Studio. Browser tests simulate this authorization; verify on a real phone after deploying a dedicated test installation.

Manifest reference: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest and https://web.dev/articles/add-manifest.

## Guided migration of an existing WordPress Studio

Export the existing workspace JSON under Backup & support in WordPress. In a **new, unconfigured** Cloudflare workspace select Import a Studio backup before choosing a business. Review the detected brand, sector, saved campaigns and editable social copy, then optionally select the original image files. Only exact SHA-256 matches to the source reference are linked; missing images remain empty rather than pointing to another workspace. Confirm the import to create a fresh workspace revision. Existing Cloudflare workspaces cannot be overwritten. Campaign identities, selected business settings, public links, graphic settings and text drafts are retained; all social drafts are unapproved and dates/receipts for scheduled posts are not transferred. Check external publishing history and reconnect accounts manually. Contact records, subscriber lists, credentials, analytics, queue state and audio/video are not moved by this first migration workflow. The WordPress server is never changed. Portable Cloudflare backups are described below; legacy WordPress JSON still needs original image files separately. Subscriber consent migration remains separate.

## Portable Cloudflare backup with media

Help & settings → Backup & support → Portable backup with media prepares one .dtrstudio file with the current saved editable workspace snapshot, original referenced PNG/JPEG/WebP images, audio, video and footage, favourites and business-specific install icons. The app shows missing media and excluded drafts before download. The package has a bounded JSON index followed by raw binary files (no compression or external URLs), up to 100 MB of media. File sizes, allowed MIME types and SHA-256 identifiers are checked before export and again before restoration. Downloading uses private per-file requests, including chunked AV, and aborts if the saved workspace revision changes. On the initial setup screen of a new Cloudflare workspace, select Import a Studio backup, choose the .dtrstudio file and explicitly Restore included media before confirming the workspace. No existing workspace is overwritten, no publishing approvals, schedules, credentials, subscriber/contact lists, metrics or sending receipts are restored. Unavailable media is omitted; the original site and its accounts are unchanged. Treat the backup file as private.

## Subscriber migration and old unsubscribe links

Export the actual subscriber CSV in WordPress newsletter administration, for the same business. Cloudflare Email marketing → My subscribers → Import or reconcile WordPress list accepts the original nine-column Studio CSV, and requires the exact business name and confirmation that it is the same list. Preview counts before applying. Only active rows with the original exact business-specific Studio consent wording, valid requested/confirmed UTC dates and source are eligible. Pending, invalid or mismatched records are excluded; duplicates are conservative, opt-outs override active rows, and existing suppressed/unsubscribed contacts cannot be reactivated by a stale import. Original consent date, wording and source are retained for eligible rows; opt-outs keep only the minimum evidence needed. Original topic values are retained without broadening their consent.

Every import pauses the current business’s newsletter queue and starts a sending hold. An in-flight recipient prevents import until delivery has finished. Keep the original WordPress unsubscribe links working and stop old-system sending. Export the latest source list again after late opt-outs, import it and explicitly confirm the handover within 30 minutes of that import. The release lasts 24 hours while legacy links remain in use, after which subscriber sending pauses until fresh reconciliation. It never resumes an old queue automatically; reopen the queue and review before resuming. Existing legacy links are not automatically redirected or synchronised. The private opt-out CSV report can be used to compare against the WordPress list before rollback; it does not write to WordPress. No source data is accessed or moved by CI, and no emails are sent by import. Refer to ICO guidance on respecting preferences: https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/direct-marketing-guidance/respect-peoples-preferences/.

## Dex monthly newsletter preparation

Email marketing → Dex newsletters → Monthly roundup assembles a private
review from saved current-business Dex feed promotions. It prefers the remaining
current UTC month, or next month if the current month has fewer than two eligible
distinct campaigns. It selects at most eight, one feed per campaign; previously
planned dates, unapproved copy and exact links remain visible for review. Linked
shop products are excluded until a separate fresh stock and visibility review.
Choose at least two promotions, optionally one saved image and edit the subject
and copy before explicit save. An oversized email must be shortened, not
silently truncated. No AI, external services, automatic save, queue or send;
this prepares suggestions on opening the screen, not a background monthly send.

## Personalised newsletter sections

In a weekly or monthly roundup with two or more promotions, choose Personalise
newsletter sections by subscriber interests. Assign a business-specific interest
to each editable section, keep the common introduction general, and preview
individual interests or all sections. Shared campaign artwork and buttons are
not included in personalised emails, avoiding leakage of unrelated offers.
The private inbox test includes all sections. Record multiple topics only when
you have evidence of consent to those exact topics; the subscriber can remove
recorded topics using the private unsubscribe/preferences link. Removing all
topics unsubscribes them. Public signup collects business-specific topics once enabled or refreshed. New subscribers must select at least one topic, consent, and confirm the exact selection by email. Public topic-only consent is excluded from unclassified general newsletters; legacy consent is unchanged. The saved signup link can be copied into an Elementor Button widget or any website footer. Existing broad-consent forms remain unchanged until refreshed.
Generic or ambiguous legacy consent is not matched to personalised sections.

Audience review matches at least one section, deduplicates recipients and snapshots
their topics atomically with queue approval. Just before dispatch, only sections
matching both approved and current topics are rendered. A late topic addition
never adds a section to an existing campaign. A reduction after rendering skips
that recipient rather than sending stale copy. Opt-outs and suppressions still
block delivery. Existing single-interest drafts remain supported. No sending
without a verified sender, accepted private inbox test, and explicit queue
approval; all integration testing uses fixtures.


## Optional WordPress signup companion

Email delivery → Public signup → Download WordPress signup companion provides a separate installable ZIP, built from `cloudflare/wordpress-companion/dtr-studio-signup`. Install only on staging first. Under WordPress Settings → Studio newsletter, paste the public signup link, save, preview the saved form, confirm that the business matches and select placement. The companion detects the configured WooCommerce checkout page; it uses the WooCommerce thank-you hook after successful orders, not the payment form. Ordinary block order confirmation templates with the Additional Information block also call this hook. Custom templates may require the shortcode instead. For Elementor, add `[dtr_cloud_newsletter]` in a Shortcode widget; optional automatic page-bottom placement uses the theme's footer hook and skips checkout. No template changes, customer data, order parameters, email prefills, API keys, cookies or automatic subscriptions are involved. The public Studio page handles all consent and email confirmation. Disable or clear the destination to remove invitations, and purge cached pages. A changed destination requires new confirmation. See [WooCommerce block hook limitations](https://developer.woocommerce.com/docs/block-development/reference/hooks/hook-alternatives/), [WordPress Settings API](https://developer.wordpress.org/plugins/settings/using-settings-api/) and [Elementor theme footer locations](https://developers.elementor.com/docs/themes/displaying-locations/).


## Campaign paid-order attribution

Shop intelligence → Campaign orders lists only current-business saved campaigns. Choose a campaign with an untagged HTTPS destination on the connected shop, a platform, and 7 or 30 complete shop-local dates. Copy the stable business/owner/campaign-specific links into social drafts. The optional WordPress companion 0.2.0 must be installed and its separate aggregate-report switch enabled, with WooCommerce Order Attribution and HPOS already enabled. Review consent settings first; Studio adds no tracking cookies. The existing read-only WooCommerce connection requests only the companion's authenticated count endpoint, never /orders or /customers. It accepts only exact Studio tags, social medium and supported platform values, and reports paid processing/completed shop orders for two equal periods. Failed, refunded and unpaid orders are not counted; missing attribution is not recoverable. Unknown counts remain unknown on permission or provider errors. No order values or customer rows are retrieved, retained or displayed. Tagged sales are not proof of causation. Check individual counts on opening a campaign report. Optional background campaign reporting is available separately under automatic shop reports. See [WooCommerce HPOS queries](https://developer.woocommerce.com/docs/features/orders/high-performance-order-storage/wc-order-query-improvements/) and [WooCommerce REST authentication](https://github.com/woocommerce/woocommerce/blob/trunk/docs/apis/rest-api/authentication.mdx).


## Optional daily campaign reporting for Dex

In Shop intelligence, first enable Automatic shop reports, then separately enable Campaign order reporting. Existing opt-ins do not expand automatically. The existing hourly Worker sweep leases one opted-in current-business connection for a daily check; when campaign reporting is enabled it also collects up to three recent valid saved campaign links through companion 0.2.0. Reports are bounded by the same private WooCommerce read quota and cache only aggregates, scoped to the exact connection and business. Dex Weekly results displays each verified seven-day count and its own preceding seven-day count, separately from store totals. It suggests a reviewed follow-up if recorded orders increased; it never assumes a sale from a click or a causal relationship. Missing tag data stays unknown, and a zero means no matching recorded paid order, not no sales. Disabling campaign reports clears cached reports and prevents in-flight updates, while disabling automatic reports or reconnecting resets both opt-ins. No background posting or sending.


## Dex month-ahead preparation

Today/Weekly review → Monthly plan enables separate, private monthly planning for the next full UTC calendar month. The existing Dex scheduled sweep prepares up to two due businesses per invocation, at most twice daily; opening the plan also refreshes it. It selects up to six current-business promotions: upcoming saved campaigns, occasional follow-ups with fresh scoped paid-order or recorded business outcomes, and tailored starter ideas when the plan is sparse. No expired dated events, unsupported destinations, already planned campaigns or uncertain publishing attempts are deliberately repeated. Follow-ups require review and stock/price checks where appropriate. Shop evidence is used only from the existing enabled, current-business aggregate cache within 48 hours; missing or paused reporting does not become a zero. Click to review a campaign or prepare editable drafts using the existing duplicate-aware planner. No workspace, calendar, provider, campaign or approval changes are made by preparing the plan. Pause clears stored suggestions; profile switches keep plans private. No new cron or paid AI dependencies.


## Product newsletters and flexible artwork

Email marketing → Product newsletter offers up to three currently verified visible, simple, purchasable shop products from the configured public store. Every saved product card is checked again before saving; the card shows only the verified name and public destination, with current details on the shop page, not a claimed price, discount or future availability. The content remains editable and private. Product cards are separate from personalised-topic sections to avoid showing unrelated products to subscribers.

For a normal email, open Image, interests and link, choose previously saved current-business social artwork or explicitly upload an authorised PNG/JPEG/WebP. The private library is business-scoped for newsletter artwork, bounded by the existing owner storage quota, and the image can be placed above or below the message with an accessibility description. The private inbox test and actual subscriber renderer use the same layout and exact saved revision. Editing invalidates earlier delivery approval as before. No sending occurs on upload or save. Check actual stock and availability again before scheduling time-sensitive copy.


## Optional Gemini and Groq writing engines

Local guidance remains free and needs no API. For optional provider access, check the actual provider account's free-plan eligibility, billing and data terms first. Google currently lists [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) and its [pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite); Groq lists [GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) and [account billing controls](https://console.groq.com/docs/billing-faqs). Only use free-plan credentials, and never provision a paid plan automatically. These conditions and access are not independently verifiable from keys.

For an authorised non-pilot installation, set `STUDIO_ENABLE_GEMINI=yes` and `STUDIO_GEMINI_FREE_CONFIRMED=yes` only after verifying the plan; add `STUDIO_GEMINI_KEY` as a Worker secret. For Groq use `STUDIO_ENABLE_GROQ=yes`, `STUDIO_GROQ_FREE_CONFIRMED=yes` and the `STUDIO_GROQ_KEY` secret. All flags default off, and the private pilot rejects them and their credentials. Actual keys never appear in config, workspace or responses. Under AI configuration, the owner separately enables each engine and may additionally enable automatic fallback. The existing six attempts per owner and twelve per installation per UTC day are shared across all three engines; an initial claim blocks concurrent requests for 15 seconds. At most one extra opted-in engine may be tried after a definitive provider rate limit, service-unavailable response or unusable non-refusal reply; safety blocks, uncertain timeouts and refusals stop. No grounding, tools, search, external files or background generation. Redact obvious credentials, URLs, emails and phone-like strings, and send only bounded campaign fields. Never send private information. No monetary guarantee: external billing terms and remaining allowance are provider-side. Provider endpoints are fixed HTTPS with no redirects, response payload is bounded, and all CI tests use simulated services, not real keys or billable calls.


## Optional public research and stock photos

Enable `STUDIO_ENABLE_TAVILY=yes` and `STUDIO_TAVILY_FREE_CONFIRMED=yes` only on an authorised non-pilot installation with verified free account settings; save the key as the `STUDIO_TAVILY_KEY` secret. [Tavily currently describes its basic search and credit costs](https://docs.tavily.com/documentation/api-credits). For Pexels photos use `STUDIO_ENABLE_PEXELS=yes`, `STUDIO_PEXELS_FREE_CONFIRMED=yes`, and `STUDIO_PEXELS_KEY` secret. All flags default off, pilot rejects them, and the owner separately opts in via AI configuration. Separate local monthly/daily attempt caps and a short cooldown apply; no paid plan is provisioned or assumed.

The existing research workflow searches public sources via one bounded basic Tavily request (no raw content, generated answer, images or automatic parameter escalation). It only returns titles, public links and short excerpts with obvious contact data omitted; private queries are rejected. Results remain leads to review, not confirmed facts or consent to contact anyone. No background searches, crawling or outreach.

Promotional graphic and social artwork editors offer Find a free stock photo. Search a theme, review the original, check source attribution and commercial permissions, then explicitly import one image into private artwork. Import requires a recent result belonging to the current owner/business, fetches exact photo metadata and a bounded image from permitted Pexels hosts, verifies image bytes and records photographer and original page. It avoids downloading arbitrary URLs. [Pexels API](https://www.pexels.com/api/documentation/) and [license](https://www.pexels.com/license/) explain credit and rights requirements. Use illustrations only, never pretend a stock photo depicts an actual product, client or endorsed service. No automatic artwork approval or publication. Existing external browser stock-footage downloads still work; the video designer also offers in-app short portrait MP4 discovery and reviewed import.


## Review unused private artwork

Settings → Media library → Storage and cleanup → Clear unused artwork opens a private inventory with image count, bytes, protected count, recently touched files and eligible candidates. Preview/download individual files and explicitly select up to ten before confirming permanent removal. Existing files without a known age get a full day of grace from this migration. Reuse/reupload resets the grace period. A conservative all-business reference scan covers saved workspace JSON (including presets, logos, splash screens and favourites), mail drafts/campaigns, publishing receipts, Dex snapshots and saved reusable newsletter/stock art. These library references are intentionally protected even if not currently attached to a campaign. No scheduled deletion.

The review is checked again, and each deletion is atomically claimed in D1 with a fresh reference/age check. Database guards reject late saves that reference deleting/removed files; uploading the same bytes is blocked while removal is in flight. R2 deletion must be observed absent before corresponding metadata is removed and the claim marked deleted. Reupload of completed deletions restores the asset and clears its tombstone only after R2 succeeds. Uncertain cross-storage operations stay quarantined for administrator review rather than retrying a possible late delete. No real cleanup is performed by test fixtures.


## Transfer newsletter drafts between installations

WordPress companion 0.3.0 adds an administrator-only export of the current owner's saved original Marketing Studio newsletter when the original plugin is present and its mailing-list identity matches. The JSON contains the draft text, links, original topic labels/codes, personalised sections and owner-validated image bytes where present. It excludes all subscribers, recipient history, credentials, queue state, price snapshots and send approvals.

Cloudflare Email marketing → Saved drafts → Import newsletter draft accepts that export or an individual Cloudflare email backup from the same exact named business/profile. Preview subject, preserved topic labels, sections and image before confirming. An identical file is deduplicated; no existing draft is overwritten. The imported draft is private and blocked from inbox tests and scheduling until the owner reviews its content, selects the appropriate current subscriber interest(s), and explicitly saves. Personalised sections retain separate boundaries and need separate current interests; old consent codes are never silently remapped. Unpersonalised roundups and old product links are retained as text for review. Oversized or unsupported files must be corrected first. The saved draft download is a portable content backup, not a send-history or subscriber backup. Use the separate CSV consent reconciliation workflow for subscriber records, and keep legacy unsubscribe links operational during handover. Actual WordPress export/install still requires staging validation.

### Legacy campaign history
Use the WordPress companion (Settings → Studio newsletter) to download completed/cancelled campaign summaries, then open Email marketing → Scheduled emails → WordPress history. Review and import only the matching business. History is a separate read-only archive, deduplicated by original campaign ID; no recipient records, drafts, approvals, sending queues or live delivery metrics are imported. WordPress mailer acceptance is not delivery.

### Repeat legacy opt-out reconciliation
After the original subscriber import, use companion 0.5.0 → Settings → Studio newsletter → Download latest opt-out snapshot. It includes only blocked/unsubscribed addresses and withdrawal timestamps, never names or consent details; a recorded historical withdrawal remains suppressed even after a new legacy signup. In Cloudflare Email marketing → My subscribers → Import or reconcile WordPress list → Reconcile latest opt-outs, review the source website and import within 30 minutes. This pauses existing queues and never reactivates a contact. After opting into snapshot reconciliation, only a fresh snapshot from the same website can release sending; old full CSV imports cannot refresh the window. The 24-hour review window starts at snapshot creation, not import time. No automatic live synchronization: repeat immediately before sending while old links are still used, keep old links functional and old sending paused. Never claim a snapshot catches later withdrawals.

### Account and private data centre
More → Help & settings → Your private account → Account & data shows the authenticated owner, account-wide saved campaign/media counts, saved businesses, current business newsletter counts and saved connection indicators. Data is never fetched from providers. The current-business consent-register JSON export includes subscriber consent and withdrawal evidence, suppressions and unconfirmed signup records, without API credentials, token hashes, provider IDs or queue approvals. It requires an explicit confirmation and the same active business/revision, and is a private recordkeeping export, not a restore file. For original campaign media use the existing portable backup; for individual email drafts use Email marketing. Access membership/billing and permanent account deletion remain administrator operations.

### Reversible account activity pause
Account & data → Pause account activity disables public signup, pauses unsent Studio newsletters and switches off Dex weekly/monthly preparation, Buffer figures and automatic WooCommerce reporting across the signed-in owner’s businesses. The server blocks new outside-service requests while paused, including direct API calls from stale tabs; local backups, consent exports, and ordinary draft edits remain available. Unsubscribe and delivery webhook processing continue. Already-running requests can finish and posts already scheduled at Buffer must be managed there. Unlocking never re-enables signup, reporting, Dex or a queued campaign automatically; each needs separate review. It is not an account deletion or Access login revocation.

### Local recovery rehearsal
Account & data → Check a portable backup validates a downloaded .dtrstudio file on the device, including each media SHA-256 and newly generated metadata checksums. Older files still work but metadata lacks a checksum. The recovery panel reports missing references, originally omitted files and skipped drafts; it cannot attest authenticity, restore success or current customer consent. Nothing is uploaded and existing work is not changed. Follow the guided account handover checklist, including separate consent snapshots and draft exports, and rehearse an empty private test installation before enabling providers.

### Guided private pilot setup
See [PILOT.md](PILOT.md). Start with the local read-only `domain-setup.mjs` guide (or Windows launcher 0): it checks visible DNS, identifies standard Cloudflare nameservers, shows relevant registrar steps and blocks occupied or uncertain pilot names. Windows launcher 3 checks DNS, trusted TLS and signed-out Access redirects after deployment. Nothing is changed automatically; active account ownership, DNS inventory and allowlists still require review. The local four-question `pilot-configure.mjs` generator creates only a non-overwriting ignored local configuration. The authenticated pilot-only `/pilot-check` page checks expected database schema, R2 read binding and app assets without reading private records or creating data. It includes first-test guidance; no production deployment, real provider checks or billing changes are performed.

### Forward Email provider
When the administrator explicitly sets `STUDIO_ENABLE_FORWARD_EMAIL=yes` and email delivery is enabled, select Forward Email in Email marketing → Email delivery. Use the exact approved sender alias and a dedicated generated alias password, not an account-wide API key. Review [Forward Email terms](https://forwardemail.net/en/terms) (opt-in only, newsletter domain approval, instant unsubscribe, account-use restrictions) and its [outbound email API](https://forwardemail.net/en/email-api). The app defaults to a maximum 150 daily attempts, configurable downward; this is shared installation/owner headroom, not a check of other mail sent independently or the provider’s actual current limit. Studio also supports a per-business hourly attempt ceiling (Forward Email default/max 30, Resend default/max 10), with an installation-wide hourly ceiling per provider. Every private test, confirmation, preference request, welcome and newsletter attempt shares its provider buckets; these are fixed UTC hour windows, not rolling provider rate limits. A deferred newsletter waits until the next hour or day; the daily cap is never increased. Private tests held by a quota can be tried again after the stated time without changing the draft. Private tests use the fixed API endpoint with encrypted credentials and do not automatically retry or fall back. Public signup and campaign delivery require administrator opt-in via STUDIO_ENABLE_FORWARD_EMAIL_NEWSLETTERS=yes, confirmed inbox test and matching signed domain bounce event from Forward Email; the consent, queue and suppression safeguards remain. In Forward Email domain settings configure the Bounce Webhook URL shown by Studio and paste only its domain webhook signing key. Hard failure categories documented by the provider suppress addresses; temporary bounces are recorded but not automatically suppressed. Forward Email acceptance is not delivery; do not claim opens or clicks from this provider. Use independently authorised accounts and do not deliberately send to invalid/unrelated recipients for a bounce test. Both switches remain off in the pilot and default configuration. Resend remains unchanged. Pilot configuration explicitly disables Forward Email.

### Welcome automation
Email marketing → Welcome email: edit the business-specific introduction and address, then explicitly enable it once sending and public signup are verified. New confirmed public signups only; existing and imported contacts are excluded. Sent by the bounded five-minute queue using the configured provider, shared daily limits, and consent rechecks. Unsubscribe/interest links are included. Changing sender, pausing signup/account or editing the message skips the older unsent notes; uncertain attempts are not retried.

### Newsletter shop attribution
On newsletter approval, optionally tag eligible untagged same-shop HTTPS links (CTA, product cards and standalone URL lines) with one campaign-specific email tag. Saved drafts stay unchanged; no subscriber identifier is included. Scheduled emails → Shop orders reports 7/30 complete shop-local dates after an accepted send. Enable the optional companion 0.6.0 aggregate report and WooCommerce order attribution; the daily Dex report can include up to two recent tracked newsletters, separately from social orders. Review website consent before enabling; no new cookies or customer-level retrieval.

### Direct WooCommerce checkout opt-in
Set STUDIO_ENABLE_CHECKOUT_SIGNUP=yes only after the exact shop and verified public signup are configured. Email marketing → Checkout signup creates a revocable private pairing code for companion 0.7.0. In WordPress, save and confirm the public signup link, paste the code and enable the optional unchecked newsletter checkbox. Classic and supported Checkout Blocks use order-specific consent (no account default); an asynchronous WordPress event submits only the email/site/affirmative consent from a paid order, with a timestamped HMAC. The existing confirmation flow, suppressions and provider limits still apply. Never enables signup automatically, never imports order details; no retries on uncertain submission. Pause signup/sender/shop or rotate the key to revoke. Review site consent/privacy before real activation. Actual WordPress/Cloudflare testing remains required.

### Customer preference recovery
Share the preference form from Email delivery alongside the public signup link. Existing subscribers request a 30-minute private one-use link via their own inbox and Turnstile. The form never confirms whether an address is subscribed. Explicit consent replaces topics and invalidates pending old-consent sends; unsubscribe is always available through existing links. Unsubscribed/suppressed addresses cannot be reactivated by recovery. One attempt per hour per subscriber and common provider caps apply. Companion 0.8.0 optionally adds the link to WooCommerce My Account, newsletter invitations or an Elementor shortcode; no customer details are passed in URLs.

### Guided website branding
From the first wizard brand/website screen choose Find my website branding. It checks only the explicitly entered administrator-allowlisted HTTPS website’s public WordPress REST index and exact site logo attachment, with same-site public raster site-icon fallback, plus selected public page names. No credentials, private pages, third-party downloads or redirect following. Review name, homepage, destination and permitted logo; no workspace or R2 write until Save & continue. You can always enter your own details.

### Pexels footage
In the video designer choose Find free stock footage, select a theme and search using the verified optional Pexels free-plan connection. Original source and creator are shown. Choose a recent clip after checking rights; Studio rechecks the exact video and downloads only a bounded supported Pexels-hosted MP4 to the signed-in browser. A shared photo/video allowance limits calls; unsupported variants fall back to manual original-site download. The existing browser decoder and footage limits verify the clip before it becomes draft media; it is stored privately only on save, and never published automatically. See [Pexels API](https://www.pexels.com/api/documentation/) and [licence](https://www.pexels.com/license/).

### Optional artwork engines
Workers AI FLUX.1 Schnell remains the default. With STUDIO_ENABLE_FLUX2_ARTWORK=yes and existing native artwork opt-in, choose FLUX.2 Klein 4B in the artwork engine selector; prompt-only multipart requests use bounded dimensions. Cloudflare free daily allocation is shared across services; paid-plan overage may apply. Pollinations is separately disabled by default. To test, configure STUDIO_ENABLE_POLLINATIONS_IMAGE=yes, STUDIO_POLLINATIONS_QUEST_CONFIRMED=yes and a dedicated STUDIO_POLLINATIONS_KEY restricted to Quest-only/no paid balance or top-ups. Studio checks the official zero-price catalog for exact FLUX.1 Schnell without surcharges before each generation; if not listed, it stops. Never automatically switch engines or retry uncertainty. All engines share two attempts per owner and four per installation daily. Provider limits, credit availability and real API responses must be tested before production. See [Cloudflare Klein](https://developers.cloudflare.com/workers-ai/models/flux-2-klein-4b/), [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [Pollinations model catalog](https://github.com/pollinations/pollinations/blob/main/gen.pollinations.ai/src/docs/models.md).

### Guided personal AI keys
Installation administrators may set STUDIO_ALLOW_OWNER_AI_KEYS=yes and the desired Gemini/Groq provider flag (off by default). In AI configuration choose Configure personal Gemini/Groq key, follow the provider link, verify a dedicated free-tier project, paste the key and choose a supported model. Studio encrypts it with AES-GCM scoped to owner, provider, model and version. Save makes no external request; Check key and model performs only the provider metadata GET, not generation. A successful metadata check does not guarantee usable free quota or billing status. Then explicitly enable writing; replacing/checking/removing a key disables the old preference and fallback. A personal key never silently falls back to an administrator shared key. Normal shared daily attempt limits apply. Personal credentials are excluded from workspace/portable backups. Real quota and credential testing remains outstanding.


### Optional website response counts (companion 0.9.0)
After reviewing the site's privacy and caching setup, enable **Count tagged public campaign page requests** in WordPress → Settings → Studio newsletter. Open a social campaign order report or a tagged sent newsletter's Shop orders screen, then choose **Check website visits**. The existing read-only shop key must have reporting permission. Collection and order attribution are independently enabled. No recipient IDs, cookies, IPs or individual request records are stored by this feature; it records only day, exact campaign tag, channel and count. Logged-in, checkout, cart, account, preview, feed and search pages are excluded. Cached pages may bypass WordPress; reloads and automated scanners may count. These are observed requests, not unique visitors. Daily cardinality and count caps protect the site; scheduled cleanup removes counts older than 60 days. Incomplete collection periods show unknown, not zero. No live shop has been tested.


### Guided website signup (companion 0.10.0)
Open Email marketing → Website signup. Copy the exact business signup link, install the optional WordPress companion, save and confirm the link. Settings → Studio newsletter detects Elementor Theme Builder and inspects up to 20 editable published footer candidates for an existing Studio shortcode or a possible newsletter form. Choose automatic placement immediately after an Elementor-rendered footer, standard WordPress footer placement, or manual shortcode placement. No template data is modified. Conditional footers and theme compatibility must be previewed on actual desktop and mobile pages; use manual placement if the theme does not fire the Elementor footer hook. The read-only template inventory is local to the WordPress admin. No live Elementor installation was tested.


### Personal research, stock and artwork keys
When the administrator enables `STUDIO_ALLOW_OWNER_AI_KEYS=yes` and the specific provider feature, a signed-in owner can optionally save a dedicated free-tier Tavily or Pexels key, or a dedicated Quest-only Pollinations key with no paid balance. Keys use the existing encrypted owner vault and are excluded from portable backups. A Tavily check uses one fixed public basic search; Pexels checks one curated result. Both count against the shared Studio discovery allowance. Pollinations checks the free model catalog without generating an image, and checks again before actual generation. Verification does not enable the feature or verify account billing. Save/replace/remove disables the relevant provider and an unverified personal credential never silently falls back to a shared credential. No real providers were called in the fixture tests.


### Cloudflare-to-Cloudflare consent recovery
In the original private Studio, switch to the matching business and download a fresh consent register in Account & data. In the destination, choose Recover a consent register. Review the original installation, same-business name, existing records, eligible recorded consent and suppressions. Only a fresh (30-minute) register with source identity is accepted; older recordkeeping exports cannot be used. Active evidence and exact recognised topics are preserved on initial recovery, never overwriting existing records; opt-outs take priority. Pending and uncertain records are excluded. Following the initial import, reconcile new withdrawals from the same original source with a fresh register; new active contacts are not re-enrolled. Sending and welcome automation stay held, with no provider credentials, old public tokens or queues restored. The explicit handover review is valid for 24 hours; keep old unsubscribe links honoured and reconcile again while they remain in use. Archive identity is operator-attested, not a cryptographic proof of consent. Keep private evidence and backups secure. No real contacts were imported or emailed during testing.


### Administrator-led account retirement
Account & data → Pause account activity → Request account retirement. Review and export every business first. The account stays paused and read-only for backup; the owner can cancel until sealed. A private reference is shown. No live data is erased by making a request or by applying the migration.

An administrator independently verifies the request, exact installation/database/bucket, backup and consent/opt-out retention requirements, revokes the Access membership, reviews any external Buffer schedules and sender credentials, and waits at least 24 hours. Generate **read-only SQL**, review it, and run it only in the intended D1 database:
`node cloudflare/retirement-plan.mjs inspect REQUEST_REFERENCE`.
It lists the exact account ID and both private object prefixes, not content or credentials. If all prerequisites are satisfied, generate the seal SQL using `seal REQUEST_REFERENCE --reviewed --access-revoked`. Verify exactly one row changed. Once sealed, login and cancellation are blocked. Review any remaining in-flight delivery records before proceeding.

In the matching private R2 bucket, list **both complete exact prefixes** returned by inspect, including every paginated object and upload part. Review the list and delete only those objects after the owner-approved retirement; never delete a bucket or a broader prefix. Re-list until both exact prefixes are empty. Only then generate the finalization SQL using `finalize REQUEST_REFERENCE --reviewed --access-revoked --media-empty`. The script generates SQL only; it never connects or deletes anything itself. The operator must confirm that only the intended request and database are affected. The database trigger atomically removes live owner-scoped rows while preserving a minimal hashed Access subject, request reference and retirement timestamps to prevent accidental recreation. Installation-wide aggregate quota counters are retained. Actual R2 deletion is an independently verified operator step, not part of the SQL transaction.

Provider records, external schedules, database backups, snapshots, logs and retention obligations require separate administrator review. A successful D1 purge is not proof that all backups or external records are erased; honour historical unsubscribe obligations before sealing. The retirement workflow has been exercised only with fictional fixture accounts, not a deployment.


### Optional temporary-data retention
The installation administrator can enable `STUDIO_ENABLE_TEMP_RETENTION=yes` after reviewing retention needs. Default and private pilot are off. A dedicated 03:10 UTC daily scheduled pass removes at most 250 eligible rows per fixed table, once per UTC date. Expired stock selections have a 24-hour grace period; expired signup requests have 90 days; expired preference recovery requests have 30 days; historical daily provider, discovery, writing and email usage counters have 90 days. Current daily/monthly quotas remain intact. Malformed timestamps are skipped. The last checked time and complete/partial status appear in Account & data; a failed table can be retried on the next day. This does **not** delete active subscriptions, consent evidence, suppressions, unsubscribe links, provider delivery events, publication receipts, artwork job idempotency records, campaigns, saved media, or retirement tombstones. Existing provider-specific request handling has its own expiry rules. No live data or storage was cleaned during fixture testing.


### Offline installation backup and recovery rehearsal
Pause every account, resolve in-flight sends/unfinished uploads/deletions, review pending external Buffer schedules, and quiesce ALL writers before obtaining both snapshots. Keep the original backup protected; it includes personal records and encrypted credentials. Use the authorized [D1 export](https://developers.cloudflare.com/d1/best-practices/import-export-data/) and [private R2 object download](https://developers.cloudflare.com/r2/objects/download-objects/) procedures on the exact source installation. A D1 SQL export must first be imported **locally** into a new standalone SQLite database using a trusted copy; never execute a random SQL file or use a live D1 binding. Close/checkpoint the local SQLite database before checking it. If using D1 CLI, verify account and target explicitly; this utility never calls that CLI.

From the repository root (Node 24):
```sh
node cloudflare/backup-rehearsal.mjs plan source.sqlite
node cloudflare/backup-rehearsal.mjs check source.sqlite private-mirror
node cloudflare/backup-rehearsal.mjs rehearse source.sqlite private-mirror NEW-local-folder
```

The plan lists exact required R2 keys and expected local mirror filenames. Download each object to that relative filename. For example `studio/17/<hash>` maps to `studio/17/<hash>.bin`; assembled `studio-av/17/<hash>` maps to `studio-av/17/<hash>/object.bin`. Completed upload part rows remain cleanup evidence, not separate required objects. Reconcile leftover unmapped objects separately and keep the mirror dedicated to the plan; no symbolic links or extra files are accepted. Check all R2 inventory pages. The utility refuses incomplete uploads, pending deletions, in-flight jobs, unpaused source accounts, missing records, broken schema or inconsistent hashes. It prints metadata/counts, never actual subscriber content or provider secrets.

Rehearse creates a new private local folder (never overwrites), verifies source and copied SHA-256, removes provider credentials from the **copy**, pauses all accounts and queue activity, and preserves consent, unsubscribe tokens, content, and historical receipts. It produces a local verification report with counts and fingerprints. If interrupted, INCOMPLETE.txt remains; never deploy an incomplete copy. This is a deliberately disconnected copy, not a production-restoration command. An original protected database snapshot, separately protected credential master material and Access settings are still needed for full disaster recovery; reconfigure and review every service before enabling it. Reconcile all opt-outs and external activity that happened after the snapshot. No provider or actual Cloudflare account was contacted in the fictional CI rehearsal.


### Optional homepage invitation (companion 0.11.0)
After saving and confirming the business signup address, enable the homepage invitation in WordPress → Settings → Studio newsletter if wanted. On the secure homepage for logged-out visitors it opens after 12 seconds, at most once per tab; skips checkout, account, cart, preview, deep links, form focus, hidden tabs and other open dialogs. Native dialog gives keyboard dismissal and a visible Not now button. There is no automatic signup, cookie or provider request. The visitor follows the verified signup link to choose interests and confirm by email. Review tab storage/privacy and caching as part of real website testing. The popup is off by default and resets when the signup destination changes.


### Automatic website response in Dex
In Shop intelligence, enable automatic shop reports and then separately choose Enable website reports, after enabling the companion's tagged public page request option. A daily collection reads the latest seven complete shop-local dates and the preceding seven for up to three social campaigns and two tagged sent newsletters. This is independent of the optional paid-order report. Dex displays the verified request counts, unknown periods and a cautious recommendation in the weekly results view; cached figures remain scoped to the selected business and exact shop connection. Pausing either reporting preference, changing credentials, account pause or retirement clears/disables the relevant cached work. The reports use the existing bounded read-only WooCommerce allowance. No user identity, IP address or tracking-cookie data is retrieved. Page requests are not unique visitors, provider clicks or purchases; scanners, reloads and caching can affect them.


### Website-only response reporting (companion 0.12.0)
For a WordPress business without WooCommerce, the administrator enables `STUDIO_ENABLE_SITE_REPORTS=yes` and the exact HTTPS website host. Open Shop intelligence → Website response without WooCommerce (or the private /website-stats page). Generate a random private reporting key; copy it once. In WordPress Settings → Studio newsletter, enable tagged page request collection after reviewing privacy/caching and paste the key into Website-only reporting. WordPress stores only its SHA-256 digest. Studio encrypts the key under the existing credential master, tied to the business and source URL; backups omit it. Verify the dedicated read-only endpoint, choose a social campaign and copy platform-tagged links, then compare seven or thirty complete dates. Reviewed newsletters can opt into website-only tagged links before approval; already tagged sent newsletters can also be checked. No WooCommerce key or general WordPress login is needed; no customer records or credentials are included in reports. Revoking or replacing the key requires explicit actions on both sides. Twelve Studio attempts per owner per day, sixty installation-wide, no redirects or query-string credentials. Pilot disabled. Real WordPress and provider testing remain outstanding.


### Automatic non-shop website reporting and newsletters
After verifying the website-only key, choose Enable automatic website reports on the Website response screen. The existing hourly shop reporting cron also considers at most one due website-only connection, with a daily lease and up to three social campaigns and two sent newsletters per report. Dex weekly results display the current business’s cached counts and cautious suggestions; no fresh provider call is made just by opening the review. Changing the site/key, account pause or disabling collection prevents new reads and clears cached data. When a website-only connection is verified and no WooCommerce tracking connection is available, the newsletter audience review offers optional website link tagging. The exact connection and draft revision are checked again when approving. Frozen tagged links exclude unrelated destinations, account/checkout and pre-tagged URLs. The queued email list links website-only newsletters directly to their website report. Counts are not inbox clicks, unique visitors, bookings or attributed sales. No actual post or email was sent during fixture tests.

### Social campaign tracking directly in the editor
For the current saved business, verify the website-only companion key or private WooCommerce connection, then open an unapproved Facebook, Instagram or TikTok draft containing the saved public campaign link. Under **Measure visits from this post**, select **Track website response from this post**. Facebook updates the exact link in the caption (with undo); Instagram/TikTok prepare the appropriate link for a supported link field or profile, without changing the caption or account. No website API read is consumed merely preparing links, and no posting/approval occurs. Existing arbitrary query links, other businesses, changed destinations and protected posts are refused. The website-only reports use the same tag for automatic Dex reports. For existing verified WooCommerce setups the tag also works with shop attribution where configured.

### Original WordPress opt-out bridge (companion 0.13.0)
After reviewing the initial subscriber CSV and one fresh original opt-out snapshot, the administrator may explicitly enable STUDIO_ENABLE_LEGACY_OPTOUT_BRIDGE=yes and allow the exact original HTTPS host. Under Email marketing → Subscribers → Import or reconcile WordPress list, generate a dedicated pairing code. On the original WordPress installation, update the signup companion, switch to the exact mailing-list business and paste the code under Legacy opt-out connection in Settings → Studio newsletter. The companion retains only the key hash and authorised original administrator identity. Studio encrypts its key; replacing/revoking the pairing is independent of existing site reporting and checkout keys. Fetch and reconcile latest opt-outs uses a bounded no-redirect, no-cache HTTPS request with a fresh challenge and validates source, brand, profile, completeness and dates. Only opt-outs and blocks are imported; no active contacts or names are transmitted and no consent is renewed. A check holds newsletter sending even on failure. Confirm the handover and resume reviewed newsletters manually; the old unsubscribe links must continue working. Manual files remain available, the private pilot keeps the bridge off. After a successful paired fetch and confirmed handover, explicitly enable automatic opt-out syncing. The five-minute Worker sweep leases one due business for a fresh opt-out snapshot approximately every 15 minutes (up to 100 attempts per owner and 300 per installation per UTC day). A reviewed, current successful snapshot extends the existing 24-hour handover without resuming queues or adding subscribers. Newsletter and welcome dispatch are held if the latest verified bridge snapshot exceeds 20 minutes, the integration is disabled, or the source changes. Failed checks pause the queue and disable automatic sync; reconcile and confirm again, then explicitly resume only reviewed unsent work. Account pause, manual import, key replacement/removal or opting out of sync invalidates prior automatic authorisation. This is periodic, not instantaneous: maintain original unsubscribe links.
