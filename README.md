# DTR Marketing Studio

Private, guided WordPress marketing workspace for independent music businesses. Version 0.2.0 is a development release for staging, not a production-certified build.

## Install
Download the ZIP artifact from Actions, upload it in WordPress Plugins > Add New > Upload Plugin, then open Marketing Studio. Requires WordPress 6.4+ and PHP 7.4+. No WooCommerce, Elementor or Academy dependency. Existing 0.1.0 per-user campaign metadata and plugin slug are retained; back up before updating.

## Optional AI setup
The free rules-based assistant works without any account or key. To enable integrated Gemini, a website administrator must add these constants to wp-config.php before the final stop-editing line:

```php
define('DTRMS_GEMINI_KEY', 'YOUR_KEY');
define('DTRMS_GEMINI_MODEL', 'YOUR_AVAILABLE_MODEL_ID');
```

Use the exact model ID available to your Gemini account (without models/). Never commit a real key or customer information to this public repository. The key is not exposed to the browser. Each AI call requires confirmation; provider charges may apply. A per-account cap of 20 requests per UTC day is not a monetary spending limit. Configure provider-side quotas/billing separately. No auto retry or background AI. The AI receives only campaign name, type, date, genre, audience, goal, budget, public link and brand; review these before sharing. It does not receive contact records or notes. No live research or grounding is enabled, so AI research advice suggests methods rather than verified creators.

## Workflow
Create a campaign, review the free plan (or request AI advice), save guidance if wanted, then proceed through audience research, promotional drafts, outreach, and results. Templates and AI suggestions are editable; drafts remain unapproved until explicitly checked. Advice is stored in each campaign. Creator searches open public sites and require manual verification. No publishing, sending or spending is automatic. Admin-only, per-user private data; no shared workspace, auto reminders or live analytics yet. Export JSON backups; restore/import not yet implemented.

## Tests and builds
The build workflow lints PHP and JS, runs model assertions and browser smoke tests with mocked endpoints, and produces an installable ZIP artifact. Live WordPress persistence, actual provider responses and plugin compatibility require staging validation.

## Roadmap
Live verified research, creator fit scoring, guided training, scheduling, approved analytics integrations, and accessibility/security refinement.
