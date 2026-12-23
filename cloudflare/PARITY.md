# WordPress → Cloudflare feature parity review
23 December 2026

Reference: WordPress business setup branch `feature/business-setup-wizard`,
version 0.275.174, commit `a2abc61ff00f84e61a851bdfe9a4af2b00cb95e9`.
Cloudflare reference: `feature/cloudflare-studio`, 0.43.0
(code commit `73171f60ec03f9a5dc553078ddb6b3e676bbfb6a`).

**Conclusion: substantial functional parity, not a complete one-to-one port.**
The core marketing flows reuse the shared Studio model/interface; WordPress-only
PHP operations are not automatically supported. The private Cloudflare pilot has
not been deployed. Automated browser/Worker tests use test fixtures. Live
delivery, physical phones, runtime limits, real provider accounts and WordPress
companion installation still need real-world validation.

| Area | WordPress 0.275.174 | Cloudflare 0.43.0 | Assessment |
|---|---|---|---|
| Business wizard | 11 presets, separate Mike/DTR and independent studio, custom questions | Shared business model, tailored dropdowns/defaults, branding and guided screens | Core implemented |
| Mobile/PWA | Large themed tiles, icon, splash, colours, cache, guided publishing | Shared interface, private business icons/splash, offline protection, temporary memory caching | Core implemented; physical phone tests outstanding |
| Existing brand discovery | Reads local WordPress site identity/logo | Manual/custom artwork & starter designs, public site content lookup | Partial: automatic verified site logo/identity suggestion |
| Social campaigns | Saved posts, reuse, channel-specific edits, publishing, previews and training | Shared model, manual copy/share, reviewed Buffer image/story/reel/video scheduling, duplicate protection | Core implemented; real mobile share/provider and reminder-only video scenarios need rehearsal |
| Dex | Guided campaign ideas, weekly/monthly captions and preparation, outcome reports | Weekly/month-ahead review-only plans, tailored draft preparation, newsletter handoff, shop/social/email statistics | Functionally equivalent core, not identical legacy background UI |
| AI writing | Configurable provider keys/model selectors, free-first/fallback | Workers AI, Gemini, Groq, local guidance, opt-in caps/fallback | Partial: admin environment setup rather than full in-app key/model configuration; models differ |
| AI artwork | Cloudflare FLUX models and Pollinations when available | Optional Workers AI FLUX.1, local designs, uploaded art | Partial: Pollinations and FLUX.2 Klein option absent |
| Public discovery | Tavily, Pexels video search, stock browser links | Tavily, Pexels photo search, stock browser links/uploads | Partial: in-app Pexels video search/import absent |
| Website import | Local WP, public products/pages/posts/custom content and images | Bounded public WP/Store API collections, thumbnails, image import and product checks | Core implemented; not direct local WP API access |
| WooCommerce | Local product options including hidden products, stock checks and sales/reports | Private read-only shop connection incl. published hidden products/variations, public sellability checks, aggregate sales/top sellers | Partial: hidden/private catalogue display is private; public automation cannot promote unverified hidden products |
| Social attribution | Campaign tracking links, Woo attributed orders; weekly comparison | Social tagged URLs, authenticated companion aggregate counts and background reports | Core implemented; real attribution installation needs test |
| Email editor | Guided drafts, social reuse/art, product emails, roundups, interests | Guided editor, product cards, monthly and personalised newsletters, images above/below, private drafts | Core implemented |
| Email sending | WordPress wp_mail/FluentSMTP, hourly/day limits, tests and queue | Resend + Forward Email option, scoped encryption, private tests, consent queue, suppression, bounded daily attempts | Partial: native WP mail/hours replaced by provider API; Forward Email real domain/webhook approval outstanding |
| Email signup | Native forms, classic/block checkout opt-in, footer/popup, account preferences | Public double opt-in by interest; optional companion thank-you invitation, public footer and Elementor shortcode | Partial: direct checkout opt-in, native My Account self-service, popup/automated Elementor footer integration absent |
| Welcome automation | Editable business-specific welcome email automatically after confirmation | Confirmation email and public success page; personalised newsletter sections | Missing editable post-confirmation welcome email |
| Consent, unsubscribes | Local records, unsubscribe/preferences recovery, exports | Isolated lists, suppression, unsubscribe and interests, private consent export and legacy reconciliation | Partial: self-requested preference-link recovery absent; old WordPress links require manual reconciliation |
| Email results | Mailer acceptance, failed/skipped, opt-in image loads and visits, Woo attributed sales | Resend signed delivery/open/click/bounce/complaint events; Forward Email signed bounce only; historical aggregate import | Partial: automated email-attributed Woo orders and independent website visit metrics absent |
| Storage/backup | Local image/AV storage, workspace JSON and plugin update | Private bounded R2, cleanup, portable media, checksum review, per-draft transfer, subscriber migration, aggregate history | Cloudflare adds recovery features; not a complete full-install/consent history restore |
| Administration | WordPress roles, plugins, FluentSMTP and one-click plugin update | Access-managed private identities, account/data screen and pause guard | Platform-specific replacement; complete administrator deletion/recovery and production load tests remain |
| Deployment | Running WordPress plugin | Dedicated private pilot, local configuration wizard and readiness screen | Not yet live or production validated |

## Remaining development priorities
1. Native welcome email automation, self-requested preference links, and email-specific
   WooCommerce attribution in the Cloudflare version.
2. Website connection parity: direct consent-safe checkout opt-in and guided native
   footer/account integration via the optional WordPress companion; verified logo suggestion.
3. In-app Pexels footage picker; optional FLUX.2/Pollinations with free-credit safety
   checks and guided provider configuration.
4. Complete fresh-consent-aware data recovery and administrator-led deletion/retention.
5. Test a dedicated private Cloudflare installation, two identities, mobile
   portrait/landscape, real provider private tests, actual storage/CPU and free-plan limits.
   Production sends, connections, migration or paid plan changes require separate approval.

Sources in this repository: WordPress AJAX registry in `dtr-marketing-studio.php`,
`includes/newsletter.php`, `includes/newsletter-setup.php`, `includes/stock.php`,
`includes/artwork.php`, `includes/website-brand.php`, `includes/dex.php`;
shared `assets/model.js` and `assets/studio.js`; Cloudflare Worker action dispatch,
`cloudflare/src/`, companion plugin, README and CI fixtures.
