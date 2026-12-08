# DTR Marketing Studio

Private, guided WordPress marketing workspace for independent music businesses. Version 0.20.2 is a development release for staging, not a production-certified build.

## Install
Download the ZIP artifact from Actions, upload it in WordPress Plugins > Add New > Upload Plugin, then open Marketing Studio. Requires WordPress 6.4+ and PHP 7.4+. No WooCommerce, Elementor or Academy dependency. Existing 0.1.0 per-user campaign metadata and plugin slug are retained; back up before updating.

## Optional AI setup
The free rules-based assistant works without any account or key. To enable integrated Gemini, a website administrator must add these constants to wp-config.php before the final stop-editing line:

```php
define('DTRMS_GEMINI_KEY', 'YOUR_KEY');
define('DTRMS_GEMINI_MODEL', 'YOUR_AVAILABLE_MODEL_ID');
define('DTRMS_GEMINI_FREE_CONFIRMED', true);
```

Use the exact model ID available to your Gemini account (without models/). Never commit a real key or customer information to this public repository. The key is not exposed to the browser. Each AI call requires confirmation; provider charges may apply. A per-account cap of 20 requests per UTC day is not a monetary spending limit. Configure provider-side quotas/billing separately. No background AI or retry after an ambiguous error. The AI receives only campaign name, type, date, genre, audience, goal, budget, public link and brand; review these before sharing. It does not receive contact records or notes. Writing models have no live grounding. Tavily provides separate source discovery.

## Other optional free-plan services
Configure independent server-side credentials (the same provider accounts as Academy can be used, but keys are not read from Academy storage). Enable only after checking free-plan and billing settings:
```php
define('DTRMS_GROQ_KEY', 'YOUR_KEY');
define('DTRMS_GROQ_FREE_CONFIRMED', true);
define('DTRMS_CLOUDFLARE_ACCOUNT_ID', 'YOUR_ACCOUNT_ID');
define('DTRMS_CLOUDFLARE_TOKEN', 'YOUR_TOKEN');
define('DTRMS_CLOUDFLARE_FREE_CONFIRMED', true);
define('DTRMS_TAVILY_KEY', 'YOUR_KEY');
define('DTRMS_TAVILY_FREE_CONFIRMED', true);
```
Defaults: Groq openai/gpt-oss-20b; Cloudflare @cf/meta/llama-3.1-8b-instruct (model can be overridden using DTRMS_GROQ_MODEL or DTRMS_CLOUDFLARE_MODEL). Site-wide attempt caps are 20 per day per writing provider and 100 per month for Tavily; optional DTRMS_GEMINI_LIMIT, DTRMS_GROQ_LIMIT, DTRMS_CLOUDFLARE_LIMIT, DTRMS_TAVILY_LIMIT can lower them. Failed requests count. These caps are separate from Academy and are NOT billing limits or shared account quotas. Choose a provider explicitly or save a preference. One different configured backup may be attempted only after explicit per-request approval and an eligible primary failure. No silent fallback or repeat retries. Check provider plan and usage before enabling. Live search sends only the entered query to Tavily using basic search; links/snippets are not verified creator profiles. Review original sources before adding contacts. No automated outreach. Image generation is not yet implemented.

## Workflow
Create a campaign, review the free plan (or request AI advice), save guidance if wanted, then proceed through audience research, promotional drafts, outreach, and results. Templates and AI suggestions are editable; drafts remain unapproved until explicitly checked. Advice is stored in each campaign. Creator searches open public sites or return optional Tavily source matches; manual verification is required. No publishing, sending or spending is automatic. Admin-only, per-user private data; no shared workspace, auto reminders or live analytics yet. Export JSON backups; restore/import not yet implemented.

## Tests and builds
The build workflow lints PHP and JS, runs model assertions and browser smoke tests with mocked endpoints, and produces an installable ZIP artifact. Live WordPress persistence, actual provider responses and plugin compatibility require staging validation.

## Roadmap
Live verified research, creator fit scoring, guided training, scheduling, approved analytics integrations, and accessibility/security refinement.

## Creator suitability (0.17.1)
Five locally calculated, evidence-based checks: topic 30, audience 30, recent activity 15, relevant interactions 15, format 10. Unknown is not evidence. Only a complete dated review, with genre and audience fit and at least 70 points, permits shortlisting. Do-not-contact and not-proceeding records are excluded. Points indicate manual suitability, not statistical probabilities or verified audience metrics. URL duplicate checks are advisory and work within a campaign. No additional API requests are needed.

## Discover opportunities (0.17.1)
Four guided categories: content formats, communities, collaborations and recent trends. Optional basic Tavily results and free external search; no claim that a result is trending or recently published. Save manually reviewed source, evidence and optional publication date. Convert to editable dated promotion task; completing it updates the campaign checklist. Adding or editing a task reopens the promotion stage. No automatic sending or publishing. No extra writing AI needed.

## AI routing (0.17.1)
Per-user preferred writing provider and optional backup in Help & settings. Explicit per-request confirmation names both. At most one backup is attempted for a rejected HTTP 429/503 or a local cap/unavailable reservation, within 15 seconds of starting. No backup on timeout, authentication errors, malformed/empty responses or unknown errors. Both attempts count toward site-wide provider limits; the per-user cap counts user actions. Existing advice remains unchanged on failure; the local guide is always available. Provider counters refresh from AI responses, not from other plugins or provider billing APIs. CI uses mocks, not live AI accounts.

## Promotional artwork studio (0.17.1)
Canvas-based editable design with five preset formats, four themes, five layouts, editable text and optional local raster backgrounds/logos. Download PNG at the selected pixel size. Save text/layout settings to campaign; use Download editable project to save and reopen images plus settings as a local JSON file. Images are not saved to WordPress or uploaded to an AI provider. Project files may include private artwork; store them securely. No automatic publishing. Optional Cloudflare FLUX background generation uses the existing account ID/token and a separate explicit opt-in: `define('DTRMS_CLOUDFLARE_IMAGE_FREE_CONFIRMED', true);` and optionally `define('DTRMS_CLOUDFLARE_IMAGE_LIMIT', 2);` (default/max 3 attempts per UTC day). Only the visual brief is sent. Shared provider quotas are separate from Studio caps; check free-plan usage first. No auto retries. Check generated imagery and rights before publishing. No direct social-media integration. Browser smoke tests use local templates, not live FLUX.

## Creator outreach (0.17.1)
Open a contact's relationship record for local personalised message templates, manual communication history, dated follow-up review tasks and proposed/externally agreed collaboration records. Public business contact information alone is not consent; users must review channel rules and applicable law. Do-not-contact records disable linked outreach drafts and active follow-up tasks; recording an opt-out also clears the scheduled follow-up and approval flags. No automatic sending, contracts, payments or notifications. Agreed fees are recorded estimates of commitments, not a complete expenditure report. No extra AI calls or credentials. Data stays in the private per-user WordPress workspace, within existing storage limits.

## Interactive practice campaign (0.17.1)
Eight exercises use fictional Underground Frequencies data: planning, simulated creator discovery, suitability, local artwork preview, outreach writing, collaboration, calendar and results. Accessible from the home tile and welcome popup. Guided modal for each step, focus/highlight control, editable example answers, validation, progress and resume/reset. Practice data lives in state.training, not state.campaigns; real campaign metrics and contact lists are unaffected. No external service calls from the training view, no sending, spending, export or publishing from exercises. The tutor is a separate simplified practice interface using the real scoring and artwork engines, not an automated walkthrough of every real production screen. CI covers the eight steps with browser and model tests. No live AI calls.

## Daily marketing assistant (0.17.1)
Global daily dashboard groups outstanding checklist tasks, opportunity tasks, follow-up reviews and externally agreed undelivered collaboration deadlines by overdue/today/next seven days/later. The oldest dated action is recommended first, with collaboration and follow-up priority on equal dates. Links open the relevant campaign, checklist or relationship. Completed checkbox tasks are excluded; delivered/cancelled collaborations are excluded; blocked contacts have no follow-up tasks. Stage completion prompts appear when a stage has no remaining tasks. Dates use device-local day. No AI calls, email reminders or automatic publication. Practice data is excluded. Corrected the training regression test's ambiguous Home selector.

## Campaign performance intelligence (0.17.1)
Manual campaign and channel/creator/content reporting, optional target metrics, reporting period and scope confirmation, cost per click/conversion and impression-based CTR. Unknown values remain null, not zero; zero denominators never produce a ratio. Campaign comparisons group confirmed-scope records by campaign type, same duration and outbound click definition. This does not establish causal impact or control for channel mix, audience or timing. Separate promotional observations are not added to totals. Local recommendations flag missing data, budget overspend and recorded experiments. No platform analytics API, extra AI usage or automatic attribution. Practice records excluded.

## Usability and reliability refinement (0.17.1)
Contextual stage summary, consolidated help centre, private server diagnostics without external API calls, recovery export for failed saves and supported unsaved forms/advice, unsaved AI advice confirmation, renewed approval when draft text changes, linked contact restrictions, reduced-motion support and explicit rejection of oversized nested data instead of silently truncating it. Recovery export is a manual JSON backup, not an automatic restore. Diagnostics show local configuration and saved revision, not live external authentication or billing. Before production, install on a staging clone; verify WordPress capability and nonce behaviour, save/reload and concurrent revision conflict, mobile artwork exports, provider keys/quotas, real endpoint responses and administrator-only access. Back up the site before updating. No production acceptance is claimed by CI.

## AI configuration wizard (0.17.1)
Install the ZIP on an HTTPS staging site with OpenSSL AES-256-GCM. Open Marketing Studio → Help & settings → Open AI configuration wizard. Configure Gemini (exact model ID from your account), Groq (model default provided), Cloudflare text and/or FLUX artwork (account ID and scoped token shared; separate opt-ins), Tavily (key). Leave a key blank to keep it. Saved keys are encrypted with a key derived from WordPress salts and site ID in a non-autoloaded separate site option; no key is returned by the API, localized to JavaScript or included in campaign exports. Rotating salts or moving sites may require entering keys again. Existing wp-config.php constants override individual wizard values, including explicit false opt-outs. Only administrators with a valid nonce may access configuration. Use HTTPS; no wizard saving on insecure connections or without OpenSSL. Approve provider plan and local cap; caps are not billing guarantees. Optional live writing test sends a fixed prompt, consumes a local attempt, does not fall back. Test Tavily and artwork using the relevant campaign tools. Choose preferred writing provider and backup after configuration. CI uses fixtures; real provider keys and staging installation must be tested separately.

## Guided first use and field-level tutor (0.17.1)
On first opening the updated studio, users are invited to complete an optional guided AI setup (Gemini, Groq, Cloudflare text, Cloudflare artwork, Tavily, preferences). Existing campaigns and practice answers are preserved. Skip individual services or the remainder; skip does not disable previously configured connections. Progress is stored per user. A setup wizard remains available after onboarding. Every training field and real campaign setup field has contextual guidance and an individual example insertion control when an example is meaningful. Existing example-all and validation controls remain. Examples are fictional; real campaign details must be replaced by the user. AI keys are entered only in the provider configuration screens, never in examples or practice data. Browser tests cover onboarding, skipping, field example insertion and existing workflows.

## Suggested answers and personal choices (0.17.1)
Campaign type, genre, audience, objective and budget offer suggested dropdown values and Add your own. Practice uses contextual suggestions without adding them to the personal library. Creator platform, opportunity tasks, collaboration deliverables/fees, artwork CTA and background briefs, reporting labels/sources/targets and improvement ideas also offer suggestions. User explicitly chooses Remember this answer for next time to store a non-sensitive reusable value in the private workspace; max 20 per eligible field, 200 characters. Original fields remain the canonical saved values and existing custom values display unchanged. Fixed safety/status/metric/model-specific enums remain fixed; actual names, URLs, dates, observed evidence, agreement terms and measured counts require real data rather than invented suggestions. No AI credits used. Browser tests cover custom choices and individual/all example insertion.

## Direct plugin download
Download the installable ZIP from [GitHub Releases](https://github.com/garyneesome/DTR-Marketing-Studio/releases/latest/download/dtr-marketing-studio.zip). Upload this file directly using WordPress Plugins → Add New → Upload Plugin. Do not use the Actions artifact unless you need a CI backup; GitHub wraps that artifact in an outer ZIP. After passing automated checks, main-branch builds publish a version-tagged release asset. Pull requests never publish releases. A version tag is not reused for a different commit; bump the plugin version for each subsequent release.

## Gemini connection diagnostics (0.17.1)
Suggested model updated to gemini-3.8-flash. Saved explicit model selections remain unchanged. Gemini setup offers a dropdown and optional model catalogue retrieval using the saved key, over HTTPS and with approval. Catalogue results are filtered to Flash generation models; model visibility does not prove generation access, billing eligibility or free quota. The browser distinguishes nonce failures, unavailable AJAX actions and non-JSON HTTP responses without displaying raw response bodies. Connection tests return safe provider HTTP status explanations and catch PHP exceptions, without exposing credentials. Tests use mock responses, not real credentials. Live hosting diagnosis still requires the user's server logs if non-JSON responses persist.

## Automatic model defaults (0.17.1)
The standard provider setup no longer asks for a model ID. The maintained defaults match DTR Academy: Gemini gemini-3.8-flash, Groq openai/gpt-oss-20b, Cloudflare @cf/meta/llama-3.1-8b-instruct. Advanced model options are collapsed; existing explicit overrides are preserved, and Use recommended model clears the override upon saving. Constants remain authoritative. A blank model stores no override and uses the server default; it does not trigger automatic external model discovery or guarantee free-tier access. Live connection tests remain explicit.

## Separate key and generation checks (0.17.1)
Gemini setup checks the saved API key via the model catalogue first (8-second HTTP timeout); a successful catalogue request is not evidence of generation access. Available known Academy-compatible Flash alternatives are suggested if the selected model is absent. Generation testing is a separate, explicitly approved, short prompt with an 8-second network timeout and small output limit for all writing providers. It counts against the existing local usage cap. A short timeout may fail even when a provider works with more time; no automatic retry or model switch. Persistent HTTP 504 requires hosting diagnosis; the plugin cannot change gateway limits. Catalogue requests are rate-limited to one per minute per user. Browser tests mock both checks.

## Multiple audiences and genres (0.17.1)
Audience (real and practice) and genre (real) now use expandable checkbox lists with selected-answer summaries, individual removal, and a custom-answer control. Real campaigns can explicitly remember custom choices; practice does not alter the personal library. Canonical fields remain strings joined by semicolon-space, preserving compatibility with existing prompts, saved campaigns and exports. Existing single answers remain selected. Up to eight choices, with combined limits of 400 characters for genre and 600 for audience; custom entries are limited to 150 characters and cannot contain semicolons. Primary goal, total budget, status and permission remain single selections. Automated browser tests exercise multiple selections, custom entries, removal and practice isolation.

## Automatic writing route (0.17.1)
One Generate with AI action offers a single explicit approval for the enabled services, in the heuristic order Gemini, Groq, Cloudflare. Each is a separate AJAX request with a 12-second provider network timeout; no repeated provider, at most three attempts, stop at the first answer passing a basic length/refusal check. Gateway 502/503/504 and structured provider failures may move to the next provider; global auth, invalid input and account cap errors stop. Timed-out requests may still consume allowance or incur charges. Existing guidance is retained if all fail, and closing the guide stops subsequent attempts (not the in-flight request). Per-provider lock prevents duplicate overlapping attempts to the same provider; daily account counter updates are briefly serialized. Previous preferred/fallback settings no longer control automatic order. No independent factual or quality verification; user reviews output. Browser test simulates Gemini HTTP 504 then Groq success. Existing provider local caps apply to every attempt.

The writing sequence additionally enforces an 18-second browser request deadline, shows progress above the advice box, and protects against editing or replacing the advice while the sequence runs. Close the guide to stop future attempts. Browser regressions cover gateway failure, inadequate answers, exhaustion of all providers and preserving prior guidance.

## Contextual campaign guidance (0.17.1)
The campaign stage summary identifies the next unfinished checklist action and opens the appropriate tool. Guided actions include real creator discovery, source review, promotional drafts, briefs, relationships, launch checklist, results and saved opportunities. Explicit completion confirmation advances the next-action guide; finishing a stage opens the next stage and its contextual popup. Guided contact saves and shortlisting return to the relevant guide. Advice saving offers a direct next-action choice, but does not mark practical tasks done. Manual navigation remains available. No automatic contact, publication, or completion based solely on AI output. Browser and model regression coverage; real WordPress testing remains required.

## 0.20.2 — Easier creator research

Search results are deduplicated, displayed as compact source cards with a short cleaned excerpt and expandable original text. Recognisable platform profile/channel URLs are shown first; no unverified ranking or metrics. Select multiple leads to review later, or open and review one immediately. Batch selections are saved as provisional unreviewed contacts, not shortlisted or authorised for outreach. Review the source and confirm the actual name and evidence before contacting. No extra provider calls.

0.20.2: Correct the browser regression selector for multiple opportunity results; verify the four-result fixture and select the intended first result explicitly.

0.20.2: Wait for the asynchronous opportunity results dialog and its fourth result before asserting the count. Retain the exact four-result assertion and explicit first-result selector; no fixed delays or disabled tests.

## Ranked research guidance (0.20.2)
Public creator search results are automatically ordered by local heuristic relevance (campaign term overlap, profile/source type, excerpt availability and historical wording). Review priority is not a suitability score. Optional AI review sends campaign context and public titles, site names, source type and short excerpts using the existing approved bounded provider sequence. Strict JSON result validation requires every input ID exactly once, an integer score, bounded reason and an exact excerpt quote; invalid reviews fall back to the next provider or keep local ranking. AI reasons may still be inaccurate. No page fetching, verified audience/engagement or automatic shortlist/outreach. Existing selected leads survive reranking. Select top 3 selects unsaved candidates for review only. No extra AI request until approved.

## Guided lead review (0.20.2)
Saving selected search leads records discovery and opens a one-at-a-time review queue ordered by saved provisional priority. Existing saved leads also take precedence over repeated discovery. Keep as background, reject, defer, or assess a potential contact; incomplete assessment cannot count as approved. Decisions persist and can be reopened. Review summary explicitly confirms completion before the next stage. Additional research tools collapse when contacts exist. No automatic shortlist or outreach. Existing provisional scores may be absent for leads saved before this version. Browser regression covers saving leads, background/deferred decisions and advancing into promotion.

0.20.2: A recorded research decision prevents outreach and shortlist eligibility until explicitly reopened. Existing do-not-contact restrictions remain independent.

0.20.2: Browser regression follows the actual saved-lead queue for all three fixtures, verifies the shortlist summary after assessment, pauses the modal before navigating to relationships, checks the do-not-contact transition, and explicitly returns to the research tools after guided stage completion. No production guidance or tests removed.
