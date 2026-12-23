# DTR Marketing Studio — administrator guide

Release candidate 0.275.164. Business-specific Buffer choices are private workspace preferences, not separate Buffer credentials or permission grants. Each actual schedule still needs a confirmed destination. Shop performance requires existing WooCommerce view_woocommerce_reports permission and a matching saved local website. Studio Manager alone is not granted this permission. The endpoint returns aggregate counts only; it does not export order IDs or customers, alter orders, or write campaign conversions. Campaign-tag reports require WooCommerce Order Attribution already enabled and HPOS for the supported metadata query; confirm the shop’s consent configuration separately. No new scripts or cookies are installed, and neither feature is switched on automatically. For the site owner and WordPress administrator. Use the [user guide](USER-GUIDE.md) for everyday operation. Complete the [release acceptance checklist](RELEASE-CHECKLIST.md) before live deployment.

For non-DTR businesses, finish the business profile in Studio, then open Email marketing → Start guided setup. Explicitly select the new business identity before enabling signups. This is only available on a disabled, empty list without subscriber records, queued campaigns or customised welcome wording. It never migrates an existing Dark Trooper Recordings list. The business list has distinct interest categories; use the matching workspace for subscriber sends.

Business presets are stored per workspace user; they do not change shared provider keys, Buffer credentials, newsletter sending limits or the site-wide Android icon. Starter logo and splash are private media. The DTR preset suggests the existing label website and music choices; verify the actual logo, splash and account links before going live. The feature branch is for staging only.

**More → Settings → Android app icon & launch screen** lets a WordPress administrator upload a Studio-only PNG, JPEG or WebP, choose the Android launch background, or use the built-in icon. Optionally reuse an existing public WordPress Site Icon. Use artwork you are comfortable making public: the Android icon is shared by everyone on this installation. Private Studio logos and splash artwork are never used as installation metadata. If Android retains the old look, uninstall only the Studio web app and reinstall it from Chrome.

In **Email marketing → Start guided setup → Edit the welcome email**, preview and save custom wording for the existing post-confirmation message. The preview sends nothing. Subscriber interests and the private unsubscribe link are included as before.

Saved business setups retain private media references and public website choices for the signed-in workspace. They do not duplicate credentials, subscribers, email send permissions or publishing records.

## Install, update and grant Studio access

Install a successful release on a staging site first.

1. Before updating, take a full site backup: database including the Studio media tables, WordPress files and configuration. Keep the backup and wp-config.php private; encrypted credentials depend on the original authentication keys and salts.
2. On staging, upload the ZIP from a successful GitHub release through Plugins > Add New > Upload Plugin. Keep the previous successful ZIP.
3. Open Marketing Studio in WordPress admin. Assign the Marketing Studio Manager role to the intended user. Check HTTPS, saved campaigns and media, permissions and the intended phone.
4. If a release fails, stop publishing. A compatible plugin-only rollback can retain newer saved work; restore the database and matching configuration only if needed, after preserving newer work. Verify restoration on staging first.
5. After any database restoration, compare publishing records against the actual Buffer queue and social accounts before enabling publishing again. Restore does not undo external posts.
6. Before live use, complete RELEASE-CHECKLIST.md and the detailed DEPLOYMENT.md in the GitHub repository with the intended manager: test sign-in, save and resume, artwork and video, phone handover, account permissions and hosting recovery. Test live publishing only with explicit approval.

**Example:** Use a separate manager account for Mike; test an update on your staging website first.

**Important:** WordPress 6.4+ and PHP 7.4+ are declared minimums; use supported PHP in production. Confirm HTTPS including admin AJAX. A database restore can lose changes made after the backup. Do not rotate or expose authentication keys merely to recover credentials. Workspaces are per user. A successful automated build is not live-site sign-off.

## Configure optional AI and stock services

Keep credentials server-side and use optional providers only after checking their plans.

1. Open the AI configuration wizard as an administrator. Enable only the providers needed and set appropriate attempt limits.
2. Check provider-side quotas, model access and billing settings; test only the intended connection. Never place actual keys in a campaign or screenshot.
3. Optional Pexels in-app search can be configured with DTRMS_PEXELS_KEY in wp-config.php. Manual stock browsing remains available without it.

**Example:** Enable a writing provider for optional captions; keep free templates available if the provider fails.

**Important:** Provider allowances can change. Studio attempt caps are not monetary guarantees; do not share API keys or real account tokens.

## Diagnose problems and support a manager

Use staging checks and minimal diagnostic information to investigate without exposing private content.

1. Open System health and check the installed version, WordPress connection, HTTPS and optional service configuration.
2. For a save conflict, keep the original tab open and export a private backup before reconciling revisions. Never ask a user to send credentials.
3. For a publishing error, inspect the existing receipt and the destination social account before any further submission. No automatic retries should be made.
4. Check relevant hosting PHP/security logs. Test updates as both an administrator and manager, and on the intended physical phones.

**Example:** Collect the plugin version, operation, time and technical error text, not API credentials.

**Important:** Health checks are not a penetration test, live provider billing check or confirmation of actual social publication.

## Production handover

- Confirm the manager has their own account and no administrator capabilities. Keep the actual Studio link private to the intended operator.
- Check authenticated page and AJAX cache exclusions. Confirm logged-out requests cannot expose private content.
- Record the approved optional provider plans, caps and actual billing controls privately. Pollinations credit checks are not a universal guarantee that all providers are free.
- Keep the previous successful ZIP and verified database, files and matching configuration backups. Never distribute credentials in the guide.
- Give the operator the user guide and demonstrate a harmless test campaign. Reconcile external queues before resuming after recovery.

## Updating from the Studio prompt

Studio checks the official public GitHub release on opening, with cached server requests. Only completed version-tagged releases containing the installer and checksum file are offered. Back up the site and finish work on other devices before choosing Install latest version. The authorised administrator is redirected to the native WordPress upgrader; hosting may request filesystem credentials. Managers can see the notification but cannot install plugin code. Choose Later to defer during the current tab session; Help & settings can check again. If the release service is unavailable, keep working and use the manual ZIP procedure above. The updater verifies the downloaded ZIP against the official SHA-256 checksum before WordPress installs it. Missing or mismatched checksums stop installation.

## Artwork allowances and fallback

The Studio counter counts attempts, not external credits. In AI configuration, open Cloudflare artwork or Pollinations artwork. If your account has billing disabled or a verified hard spending limit, select **Use provider allowance** (0) and save. Dedicated Pollinations keys need account:usage permission and eligible earned credits; Studio checks the balance before generation. Keep paid balance and automatic top-ups disabled. Existing Studio attempt limits are not changed automatically.

## Local newsletters

On HTTPS, open Email marketing → Start guided setup. After you save, the next step opens at its own address; refreshing it only reloads the saved settings. Signups stay in WordPress. Placement detects the assigned local WooCommerce checkout and uses the classic or Block opt-in only when selected. Unknown custom checkouts need a manual staging check. Elementor Pro placement adds a compact form below the footer at render time and never changes template data. For a specific location in a template, use [dtr_newsletter_signup layout="compact"] in an Elementor Shortcode widget instead. Signup and checkout opt-in remain voluntary; people must confirm by email. No customer list is imported. Test with the actual SMTP account before enabling sending. The 150/hour preset requires confirmation of at least 300/hour on that connection, and the separate daily cap still applies. Keep some of the SMTP allowance for WooCommerce receipts and other mail. Actual queue speed depends on WordPress scheduled events. Exclude signup pages and dtrms_mail requests from page caching and keep private token URLs out of logs and analytics.

Back up the site-prefixed dtrms_newsletter table and user metadata with the WordPress database. The Studio workspace export does not include this list. Administrators can review addresses and stop active subscriptions. Managers see topic counts only. Disabling signup leaves records and existing unsubscribe links in place. WordPress Tools → Export Personal Data and Erase Personal Data include local subscriber records by email. Erasure removes the whole row, including opt-out history. Set retention rules before rollout and never rebuild the list from customer records. Restoring an older backup can undo opt-outs. Reconcile suppressions before using restored data. Subscriber delivery is off by default. Only administrators can enable or queue mail from their own saved draft. Verify provider permission, sender identity, WordPress cron and unsubscribe links with a private staging list first. Set rolling hourly and daily campaign limits below provider allowances, leaving room for tests, signup and other site emails. Defaults are 10/hour and 50/day. WordPress cron attempts at most one recipient per minute and may run late on quiet sites. A campaign is limited to 500 confirmed subscribers. Repeated identical subject, body, link and topic combinations are blocked for 24 hours from queueing. Snapshot membership is checked again before handoff. Changes to product details can pause a campaign. Cancel stale campaigns and review recipients already contacted before replacing them. Pause before backup and disable cron before restoring any backup containing a queue. Check failed deliveries with your provider. No automated bounce processing or tracking.

### Optional signup invitation

Under Placement, enable the guest homepage invitation only if wanted. It waits 12 seconds and uses session storage to limit display to once per browser tab. It skips logged-in visitors, cart, checkout, My Account, previews and browsers without dialog or session storage support. Exclude pages containing signup forms from full-page caching to prevent stale security tokens, including the homepage with popup enabled. Purge cached copies when upgrading. Test the footer, consent banner and popup together on mobile.

### Newsletter reporting and list controls
Website visit counting is off by default. Review the site's privacy notice and analytics settings before enabling it in Sending → Advanced: newsletter reporting. Newly queued newsletters use the same signed campaign and topic parameter for all recipients on local HTTPS buttons. No tracking pixels or recipient identifiers are added to those buttons. The site stores aggregate counts in the dtrms_newsletter_visits table. Links count for up to 90 days while a campaign remains in the last 30. Older counters are pruned on the next tracked campaign. Disabling stops recording. Other site logs and analytics may still record URLs.

Under Subscribers, administrators can look up an exact email and export a private CSV of every status. Never use the full export as a send list. Keep it secure and respect withdrawn and blocked records. After confirming a permanent failure with the mail provider, use Manage → Confirmed hard bounce. Blocking removes the active subscription and prevents new signups at that address. Erasure also removes the block.

### Optional order and email measurement
Both settings start off and require visit counting. Review site notices, consent settings, logs and cache rules before enabling. Paid order matching requires WooCommerce order attribution. New campaigns add UTM tags to same-host HTTPS buttons without existing UTM parameters. Administrator reports group paid order totals including tax and delivery less refunds by currency. The site-prefix dtrms_newsletter_sales table stores the order ID, amount, currency and campaign. Totals rely on WooCommerce attribution and order updates. They are estimates, not proof of a sale caused by an email. Test with an actual staging checkout and refund.

Campaign image counting requires separate subscriber permission in their private preferences. Existing subscriptions start without permission. The same image URL is used across a campaign. It contains no recipient identifier. Mail clients and proxies can preload or block it. Saving preferences without permission stops inclusion in future sends. Images already delivered can still load. Turning counting off stops recording. Exclude dtrms_mail pages from caching.

### Optional permanent bounce notifications
Without a compatible sender keep using manual suppression. A trusted server adapter can send verified permanent newsletter failures by HTTPS POST to /?dtrms_mail=bounce. Set DTRMS_BOUNCE_SECRET in private site configuration to a dedicated random secret of at least 32 bytes. Do not share it with the browser. Authenticate your provider's event first and restrict it to this site's newsletter traffic. Send raw JSON with type hard_bounce, email, timestamp (current Unix seconds), and failed_at (actual failure in Unix seconds). X-DTRMS-Signature is the lowercase hex HMAC-SHA256 of those exact bytes using the secret. Requests must arrive within five minutes of signing. A 204 response also covers unknown and already suppressed addresses. Temporary delivery errors must never trigger this adapter. There is no built-in provider connection.

**Review my week** is a separate, opt-in draft queue for each Studio manager. It uses the site's timezone and WordPress cron event `dtrms_weekly_drafts`. The first review is prepared on activation; later checks run daily for the next weekly review. If WP-Cron is disabled, use your host's normal scheduled WordPress cron runner. No AI providers are called and no publishing permission changes. Pause from the review screen to remove that user's cron event.

Background captions require working WP-Cron. Check dtrms_background_copy for the manager ID. Stop and clear captions before uninstalling. No external AI or mail service is used.

For rejected newsletter attempts check FluentSMTP → Email Logs and the sending provider. Dex uses available WordPress failure codes for guidance only. Avoid resending from logs because consent may have changed. Restrict log access and retention as newsletter links can manage subscriptions. Later bounces still require authenticated provider events.

### Test newsletter delivery with FluentSMTP

Leave real subscriber sending off. On staging, open Email marketing, save a preview with a recognisable subject and choose **Email saved preview to myself**. Check the WordPress account inbox and junk folder. A WordPress acceptance message only means the mailer accepted the send. The Sending setup step opens your saved preview directly. The last result stays with the saved preview until the content, audience or account address changes. Studio keeps a short explanation for recognised failures, not the raw provider error. If the SMTP name and certificate do not match, check the outgoing server name supplied by your mail provider rather than turning certificate verification off. If it fails, match the test subject and time in **FluentSMTP → Email Logs** and check the selected connection. Do not resend a campaign from this log. A later provider bounce is a separate event; neither a failed preview nor a successful handoff blocks any subscriber.

If a campaign mailer rejects a message or stops with an unknown outcome, review Email Logs before resuming. Only recipients still waiting can continue; failed or uncertain attempts are never retried by Resume.

On the WooCommerce site, weekly shop suggestions are a separate, per-user opt-in. They scan at most 20 newly added simple products from the preceding 14 days and suggest at most one per week. Draft, hidden, search-only, password-protected, backorder-only and linked products are excluded. Verify stock and the product link on staging before enabling live use.
