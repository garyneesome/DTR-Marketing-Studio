# DTR Marketing Studio — release acceptance checklist

Candidate: 0.275.174. All live checks are **pending** until explicitly recorded. Do not promote 1.0.0 solely because CI passes. On a physical phone, open Dex from a scrolled Today screen, close it, and confirm you return to the same position. Detailed regression history: [DEPLOYMENT.md](DEPLOYMENT.md).

- Automated regression exercises all eleven business presets, starter branding, saved defaults and Dex draft creation at 320px, 390px and desktop widths; no real publish or send calls. This does not replace actual staging validation.
- [ ] Check actual campaign, artwork layout, call-to-action, background description and reporting-source dropdowns for all eleven business presets. Confirm relevant suggestions first, free-text choices and original DTR choices preserved.
- [ ] At 320px and 390px on a phone, verify the custom offer and audience screens show only relevant choices, primary actions remain reachable, Back keeps answers, and setup never overflows horizontally.
- [ ] Configure Custom business with real-looking fictional garden-centre services and a second bike-repair business. Verify distinct offers, audiences, goals, dropdowns, artwork guidance, CTA and email ideas; restore the first setup and confirm earlier campaigns retain their snapshots. No AI, provider or publishing calls during setup.
- [ ] Select a different business tile from an already configured business. Confirm the new business option starts with separate details and the recommended appearance; switch to Update my current business and confirm existing details remain selectable.
- [ ] Set a distinct custom logo, splash, website, palette and creative choices in two fictional businesses. In Guided setup, select Return to a saved business, cancel once, then confirm. Check restored details and that existing campaigns, subscribers and publishing records remain unchanged.
- [ ] Open Studio on two devices or tabs. Switch business in one, then return to the other. Confirm a warning appears, stale actions are blocked, and a private backup and explicit reload are offered. Cancel reload once and confirm edits stay available.
- [ ] In a generic recording studio, confirm studio sessions, hire, mixing and workshops are relevant promotional options; import a real service page and check that Dex recommends service enquiries rather than music streams. Confirm DTR release choices are unchanged.
- [ ] Switch between Mike’s DTR and a separate recording studio (and two distinct recording studio brands). Confirm Today, Campaigns, Content and Dex weekly suggestions use the matching business only; older records remain available through All businesses.
- [ ] Remember a custom dropdown answer in one business, switch to another and verify it does not leak. Reopen the original business, check the answer and prior branding, and copy an older answer only by explicit selection.
- [ ] Switch one business to phone sharing and another to Buffer; verify each campaign receives its own suggested method. Run Check my setup with a previously saved account removed and confirm a warning instead of readiness.
- [ ] With multiple fictional or staging Buffer channels, select the intended business destinations, switch business, and verify only that business's still-accessible saved account is suggested. Missing destinations must require manual choice; do not schedule.
- [ ] Change business type on staging with saved campaigns. Confirm older campaigns can still be opened, original draft wording/branding remain unchanged and unresolved older publishing checks remain visible.
- [ ] From a configured workspace, open Today or ask Dex what to promote, review three ideas, confirm platform defaults and verify the factual detail appears on every draft. Nothing should be published.
- [ ] On staging, choose each relevant business tile, check tailored new campaign fields and confirm starter branding. Review the same flow as a manager and verify existing campaign records and publishing connections remain intact. No live sends are needed.

Record site, installed version, CI run, tester/date, WordPress/PHP versions, phone/OS/browser, backup and rollback reference. Record each outcome as pass, fail, blocked or not applicable (reason required). Keep the record private and omit credentials.

## Start here: Android staging rehearsal

Start on a separate, known-clean staging site as **Marketing Studio Manager**, using a fictional campaign and non-private sample artwork. Install the candidate only after backing up that staging site. Record the phone, browser, Studio version and the first step that fails. Keep the signed-in profile, test data and any screenshots private.

1. **Start and resume.** On a physical Android phone, open Today, scroll down, open Dex from the bottom bar and close it. You should land where you started. Open **Dex → Review my week**, prepare a fictional draft and reopen it after a refresh. The caption and artwork step should be where you left them.
2. **Catch an old invitation.** If staging already has a saved Dex invitation whose fictional event has passed, reopen it. Tap **Review wording and link**. Under **See a suggested follow-up**, preview and try the sample, check that the old destination clears, then tap **Undo** before editing. The previous wording and link should return. Leave without saving; the original campaign and saved draft should be unchanged. If there is no suitable draft, mark this step blocked rather than changing a real event or the phone clock.
3. **Rehearse the two-channel handoff.** With fictional Instagram and Facebook drafts, review and save each without publishing. Open the publishing choices, then cancel. Studio should preserve both drafts with no new published or scheduled record. If testing the Facebook download handoff, verify that Studio does not open the native app or photo picker. Do not mark it published.

### What this rehearsal does not prove

- **Buffer:** Separately approve a harmless test on a test channel. Check that a booking appears once, that Studio does not offer to send it again, and that it is only marked published when confirmed. If unclear, inspect the existing booking; don't resend.
- **Email:** Separately approve one private preview to a controlled inbox, not a list. Verify actual inbox arrival through the site's mail configuration, then exercise sign-up confirmation, unsubscribe and preferences using only a test address. A successful WordPress send response does not prove delivery.
- **WooCommerce and Elementor:** Check checkout detection, the unticked opt-in and the footer on the actual staging theme and checkout type. Use test data; do not change the live site's settings.
- **Release:** Leave any untested routes marked pending. Staging checks do not authorize publishing, sending to subscribers or installing on production.

## Administrator gate
- [ ] Latest CI succeeds, including packaged ZIP, PHP compatibility, browser and WordPress upgrade/recovery. Verify release checksum.
- [ ] Back up database including media tables, files and matching private configuration. Verify restoration on staging; retain previous working ZIP.
- [ ] Install on staging without uninstalling; verify campaigns, saved media and receipts remain intact.
- [ ] Verify HTTPS, caching exclusions, manager role, separate user isolation and logged-out access denial.
- [ ] Confirm provider-side cost controls and allowances for enabled services; test only with permission. Local attempt limits are not monetary caps.
- [ ] Confirm the optional Buffer account and each intended channel. Record unsupported or notification-only delivery routes.

## Operator gate (repeat on intended physical iPhone and Android)
- [ ] Start a fictional practice course for the selected business, save progress, leave and resume. Verify real campaigns and publishing history remain unchanged.
- [ ] Sign in and install Studio if desired; open Today, create a harmless campaign, choose multiple platforms and resume after saving.
- [ ] Review caption, links and artwork; test free design, approved AI fallback if enabled, library reuse and full-size export.
- [ ] Open Today on a phone with a cold tab. Scroll to a saved campaign and check its artwork appears without pushing the card text down.
- [ ] For a non-music business, create a silent artwork-led video, confirm media rights, save and reopen, and verify no music upload or publication.
- [ ] Generate and watch a local music video; confirm sound, movement, legibility and file compatibility. Try Lightweight on a slower device.
- [ ] As a Studio Manager, run **Dex → Review my week** on a fictional campaign. Save both social drafts, use a private image, and confirm **Approve & save** offers the next draft. Pause weekly preparation, reopen it, and confirm the saved group is still there.
- [ ] In a saved promotion, open **More campaign tools → Check before publishing**. Confirm it distinguishes ready, unfinished and booked posts without changing them.
- [ ] On staging, start **Choose how to publish**, cancel before sending, and confirm no publication is recorded. Open **Prepare a newsletter** if available; confirm the existing mail draft is untouched, then close without sending.
- [ ] Reuse a saved post across platforms; check format, caption, original draft and approval independently.
- [ ] Test phone sharing and download with a dry run; copy caption, preview file, check destination. Confirm cancelling safely; verify uncertain handovers prevent repeat sends.
- [ ] On Android, prepare a Facebook feed post. Confirm Studio copies the caption and downloads the exact image without launching Facebook or a picker. Switch back from Facebook, and check that Close leaves the saved post recoverable. Check the Today and More labels on the installed theme.
- [ ] Test manual reminders, calendar time, actual account confirmation and next-platform continuation.
- [ ] Test keyboard navigation, custom colours, portrait/landscape, text sizing and responsiveness. Record actual mobile performance observations.
- [ ] Test save interruption, session expiry, stale revision, missing media and provider outage; preserve existing work.

## Live publishing gate (only with explicit owner approval)
- [ ] Publish one approved harmless test per intended platform/method. Verify exact media AND wording on the actual account. Verify Buffer receipt and time when applicable.
- [ ] Reconcile all test receipts, reminders and external posts. Do not automatically resend an uncertain attempt.

## Sign-off
- [ ] Operator accepts workflow and receives user guide.
- [ ] Administrator accepts hosting, access, backups and billing controls.
- [ ] No unresolved data loss, cross-account access, unexpected cost, accidental publishing, critical usability or recovery defect.
- [ ] Any unsupported optional feature is documented with its workaround. Any blocking issue is fixed and retested.

Administrator: __________ Date: __________
Operator: __________ Date: __________
Release decision: pending / approved / blocked

A successful automated build is not evidence that these physical-device, live-account or hosting tests passed.

## Acceptance evidence record (copy for each staging candidate)

Do not replace pending results with assumptions. Record separate rows for each intended device or publishing route. Keep account names, credentials and private media out of shared issue reports.

| Item | Result / reference |
| --- | --- |
| Candidate version / Git commit | Pending |
| Successful CI run and ZIP checksum | Pending |
| Staging WordPress and PHP version | Pending |
| Backup and tested rollback reference | Pending |
| Operator account and permission check | Pending |
| iPhone model / OS / browser and outcome | Pending |
| Android model / OS / browser and outcome | Pending |
| Actual video render time / duration / output size on each phone | Pending |
| Actual share and caption checks on each intended platform | Pending |
| Buffer / manual receipt reconciliation | Pending |
| Provider cost controls and approved limits | Pending |
| Defects, workarounds and retest evidence | Pending |
| Administrator and operator approval | Pending |

For each failed or blocked check, record the specific checklist item, device/browser, expected behaviour, actual behaviour and safe reproduction steps. Do not include API tokens, real customer data or credentials. Mark a route not applicable only if the owner has agreed it is outside the intended release scope.

### Additional phone handover regression (0.203.0)

- [ ] After a completed share or requested download, verify both transfer options are disabled; caption copying remains available. Check and clear the handover before attempting another transfer.
- [ ] A cancelled native share can be retried. An uncertain outcome cannot be recorded as publication directly from the transfer screen; reconcile the actual social account first.

- [ ] With a caption, both transfer options remain unavailable until clipboard copy succeeds or the operator confirms manual copy. Verify manual fallback with clipboard permission denied, and confirm caption-free posts do not require a copy step.

## Release notification and installer checks

- [ ] On staging with an older installed version, open Studio as administrator and manager. Confirm a completed newer release appears, Later dismisses the prompt for the session, and manual checking reopens it. Check prompts do not interrupt unsaved edits.
- [ ] Confirm only an administrator with WordPress update permission receives an installation action, and WordPress reports the real upgrade outcome. Back up before testing; confirm the saved workspace and media survive and the version changes.
- [ ] Check GitHub unavailability, no newer release, and a failed update; retain manual ZIP recovery. Verify checksum independently before a production upgrade.

- [ ] Verify the WordPress updater rejects a missing or mismatched SHA-256 checksum, without replacing installed files. Confirm the valid release installs on staging.

- Automated WordPress integration includes mocked release discovery, manager/admin access, invalid nonce rejection, caching, native update filter and verified download of the actual candidate ZIP. The simulated version is not installed through the remote updater; live GitHub delivery and hosting-specific installation still require staging verification.

- [ ] Live Dex plan: confirm eligible published/in-stock shop products are recommended, hidden and limited-visibility options are unchecked by default, selected draft groups save once, and no publication occurs. Change a selected product's visibility or stock before approval and verify the stale plan is rejected.

- [ ] Dex content preparation: check product captions on each selected platform, opt into permitted shop image reuse, verify missing image falls back to the Studio design and no draft is approved or published.

- [ ] On staging, choose an account with an existing scheduled Buffer post. Select its time and tap Check times without scheduling. Verify the conflict, move the duplicate and check again. Close without scheduling and verify the Buffer queue is unchanged.

- [ ] Verify newsletter opt-in, cached signup pages, manager privacy, confirmation, unsubscribe, test delivery and the shop’s actual checkout on staging. For Checkout Blocks, verify the unchecked box under Additional information for guests and returning customers, no email when skipped, and one confirmation when checked. Mark the preview test received only after checking the inbox. Confirm the note resets on another test or draft edit and no email is sent to the list.

- [ ] With subscriber sending off on staging, send the saved preview to the operator’s controlled account email. Verify inbox or junk delivery and no subscriber queue. Confirm a rejected test shows guidance, without revealing provider details or changing subscriber status.

## Staging walkthrough for Mike and Gary

1. **Newsletter, sending off:** From a private staging page, join with a mailbox you control, confirm the email and check the local interest and consent record. Check the displayed test recipient against the account mailbox before saving. Save a recognisable preview and email it to yourself. Verify an old preview tab cannot send after the account email or draft changes. Reload and check the recorded result and time, then confirm actual inbox arrival and the matching FluentSMTP log. Edit the saved draft and verify the old test is not shown for this version. Unsubscribe the fixture; do not send a campaign to the live list.
2. **Queue recovery, isolated test only:** With two controlled test subscribers and no customer addresses, check that a rejected or interrupted handoff pauses the remaining queue and records the outcome correctly. Confirm Resume only processes the still-waiting recipient. Use the intercepted CI fixture when no isolated mail setup is available.
3. **Dex and mobile, no publishing:** Open Today → Weekly review on the intended phone. With permission, check a real Buffer account that has sent posts from the previous complete week; refresh figures and compare the result with the saved receipt. Plan the recommendation, save it and resume the same draft after reload. Repeat the draft workflow for a deliberately selected hidden WooCommerce product. Adapt one saved Facebook post to TikTok, check its public caption, then cancel a phone share and return to Studio. Do not send or schedule as part of this walkthrough.

- [ ] In Dex’s plan, search for an older published hidden product by exact SKU. Confirm other campaigns are not suggested in the filtered view, the item is unchecked, and stock/visibility changes prevent saving. Return to all ideas and verify only explicitly selected drafts were prepared.

- [ ] Review Dex background captions for an upcoming campaign. Keep an existing platform post intact, save two new platforms together, reload and reopen the group. Verify the two drafts are unapproved, protected posts are unchanged and TikTok copy is separate from the video plan.

- [ ] Edit selected platform captions in the Dex group before saving. Check Facebook link insertion does not duplicate or replace a link, a failed calendar check preserves edits, and the saved TikTok wording is the public caption only.

- [ ] On a WooCommerce staging site with a newly added public simple product, open **Review my week → Suggest a shop product** as a Studio manager. Check that both captions start unchecked. Sell out the product or change its link before saving and confirm no draft was created. Reopen with an eligible product and confirm one unapproved draft campaign with the selected captions and no external sending.

- [ ] As a Studio manager, open **Weekly review** with comparable saved Buffer figures. Check that Dex explains the leading post and next action separately, and that **View submitted post** shows the original submission without edit or publish controls. Repeat with missing figures; Dex must not display a winner or report missing as zero.

- [ ] From **Review my week**, save two local weekly promotions and open **Prepare a newsletter**. Check the individual draft and the roundup. Verify that an existing draft is untouched on opening, requires explicit replacement on save, and is protected if another tab saves changes first. Do not send to subscribers during this check.
