# WordPress → Cloudflare feature parity review
24 December 2026

Reference: WordPress business setup branch `feature/business-setup-wizard`,
version 0.275.174, commit `a2abc61ff00f84e61a851bdfe9a4af2b00cb95e9`.
Cloudflare reference: `feature/cloudflare-studio`, 0.66.0
(current development branch).

**Conclusion: substantial functional parity, not a complete one-to-one port.**
The core marketing flows reuse the shared Studio model/interface; WordPress-only
PHP operations are not automatically supported. The private Cloudflare pilot has
not been deployed. Automated browser/Worker tests use test fixtures. Live
delivery, physical phones, runtime limits, real provider accounts and WordPress
companion installation still need real-world validation.

| Area | WordPress 0.275.174 | Cloudflare 0.66.0 | Assessment |
|---|---|---|---|
| Business wizard | 11 presets, separate Mike/DTR and independent studio, custom questions | Shared business model, tailored dropdowns/defaults, branding and guided screens | Core implemented |
| Mobile/PWA | Large themed tiles, icon, splash, colours, cache, guided publishing | Shared interface, private business icons/splash, offline protection, temporary memory caching | Core implemented; physical phone tests outstanding |
| Existing brand discovery | Reads local WordPress site identity/logo | Public WordPress identity, eligible site logo/icon and promotion-page suggestions in wizard; manual artwork/starter alternatives | Core implemented; live website verification pending |
| Social campaigns | Saved posts, reuse, channel-specific edits, publishing, previews and training | Shared model, manual copy/share, reviewed Buffer image/story/reel/video scheduling, duplicate protection | Core implemented; real mobile share/provider and reminder-only video scenarios need rehearsal |
| Dex | Guided campaign ideas, weekly/monthly captions and preparation, outcome reports | Weekly/month-ahead review-only plans, tailored draft preparation, newsletter handoff, shop/social/email statistics | Functionally equivalent core, not identical legacy background UI |
| AI writing | Configurable provider keys/model selectors, free-first/fallback | Workers AI, Gemini, Groq, local guidance, opt-in caps/fallback | Personal Gemini/Groq key and approved model setup implemented; personal discovery/artwork keys also supported; models differ |
| AI artwork | Cloudflare FLUX models and Pollinations when available | Optional Workers AI FLUX.1 and FLUX.2 Klein, separately opted-in free-catalog-gated Pollinations, local designs, uploaded art | Core implemented; provider plan/live validation outstanding |
| Public discovery | Tavily, Pexels video search, stock browser links | Tavily, Pexels photos and short-video search/reviewed import, stock browser links/uploads | Core implemented; real provider/codec rehearsal pending |
| Website import | Local WP, public products/pages/posts/custom content and images | Bounded public WP/Store API collections, thumbnails, image import and product checks | Core implemented; not direct local WP API access |
| WooCommerce | Local product options including hidden products, stock checks and sales/reports | Private read-only shop connection incl. published hidden products/variations, public sellability checks, aggregate sales/top sellers | Partial: hidden/private catalogue display is private; public automation cannot promote unverified hidden products |
| Social attribution | Campaign tracking links, Woo attributed orders; weekly comparison | One-tap social editor tagged URLs, authenticated companion aggregate counts and background reports | Core implemented; real attribution installation needs test; website-only reporting and background Dex reports also support non-Woo WordPress sites |
| Email editor | Guided drafts, social reuse/art, product emails, roundups, interests | Guided editor, product cards, monthly and personalised newsletters, images above/below, private drafts | Core implemented |
| Email sending | WordPress wp_mail/FluentSMTP, hourly/day limits, tests and queue | Resend + Forward Email option, scoped encryption, private tests, consent queue, suppression, bounded daily and configurable UTC-hour attempt limits | Partial: native WP mail replaced by provider API; Forward Email real domain/webhook approval outstanding |
| Email signup | Native forms, classic/block checkout opt-in, footer/popup, account preferences | Public double opt-in by interest; companion classic/block checkout opt-in, thank-you invitation, footer and Elementor shortcode | Partial: My Account/shortcode preference recovery implemented; guided Elementor footer inspection, manual editor links and optional automatic post-footer placement implemented; optional secure-homepage once-per-tab popup implemented; actual checkout tests pending |
| Welcome automation | Editable business-specific welcome email automatically after confirmation | Editable reviewed welcome after new confirmed signup, scoped queue, receipt, opt-out and provider limits | Core implemented; real email test outstanding |
| Consent, unsubscribes | Local records, unsubscribe/preferences recovery, exports | Isolated lists, suppression, unsubscribe and interests, private consent export and legacy reconciliation | Partial: self-requested preferences recovery implemented; old WordPress opt-outs can be fetched with a dedicated paired key and opt-in automatic syncing after reviewed handover; real source rehearsal pending |
| Email results | Mailer acceptance, failed/skipped, opt-in image loads and visits, Woo attributed sales | Resend signed delivery/open/click/bounce/complaint events; Forward Email signed bounce only; historical aggregate import | Partial: email-tagged Woo paid orders implemented; optional companion aggregate tagged page requests in automatic Dex reviews, distinct from provider events; caching and scanners limit accuracy |
| Storage/backup | Local image/AV storage, workspace JSON and plugin update | Private bounded R2, cleanup, portable media, checksum review, per-draft transfer, subscriber migration, aggregate history | Cloudflare adds recovery features; reviewed fresh consent-register recovery implemented; offline installation-level D1 and R2 mirror recovery rehearsal implemented; real Cloudflare snapshot/restore testing pending |
| Administration | WordPress roles, plugins, FluentSMTP and one-click plugin update | Access-managed private identities, account/data screen and pause guard | Platform-specific replacement; owner retirement request and guarded administrator SQL purge implemented; real retirement/recovery and production load tests remain |
| Deployment | Running WordPress plugin | Dedicated private pilot, local configuration wizard and readiness screen | Not yet live or production validated |

## Remaining real-world validation priorities

The 0.66.0 full fixture build passed. The next practical step is Gate A in [RELEASE-GATES.md](RELEASE-GATES.md), not production deployment.
1. Validate the optional aggregate website request counts on an actual WordPress shop and its caching setup.
2. Rehearse guided Elementor footer placement on a staging website and optional homepage popup.
3. Rehearse all personal free-plan provider connections with actual test accounts.
4. Run the offline recovery rehearsal against a real isolated pilot export, then test retirement and optional retention on staging.
5. Test a dedicated private Cloudflare installation, two identities, mobile
   portrait/landscape, real provider private tests, actual storage/CPU and free-plan limits.
   Production sends, connections, migration or paid plan changes require separate approval.

Sources in this repository: WordPress AJAX registry in `dtr-marketing-studio.php`,
`includes/newsletter.php`, `includes/newsletter-setup.php`, `includes/stock.php`,
`includes/artwork.php`, `includes/website-brand.php`, `includes/dex.php`;
shared `assets/model.js` and `assets/studio.js`; Cloudflare Worker action dispatch,
`cloudflare/src/`, companion plugin, README and CI fixtures.
