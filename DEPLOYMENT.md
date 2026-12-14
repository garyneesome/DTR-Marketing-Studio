# DTR Marketing Studio — detailed production acceptance checklist

Start with the current [release acceptance checklist](RELEASE-CHECKLIST.md). The version-specific sections below preserve historical regression checks; they are not a record of live tests completed.

This is the final release-candidate checklist, not a record of tests already performed on a live site. Automated tests must pass before installing the release. The site owner and intended operator must approve the checks below before 1.0.0 is promoted.

## Record the test environment

- Installed Studio version:
- Site (staging or production):
- WordPress and PHP versions:
- Phone model, OS and browser:
- Tested by / date:
- Last verified backup and rollback ZIP:
- Outcome: pending / passed / blocked (with notes)

Keep this record private. Do not record passwords, API tokens, authentication salts, private contact details or full campaign contents.

## 1. Administrator: deployment and recovery

- [ ] Download the successful release's `dtr-marketing-studio.zip` (not GitHub's source-code archive). Optionally compare its SHA-256 digest with the release checksum.
- [ ] Back up the complete database, including all Studio media tables, WordPress files and matching private configuration. Keep the previous working ZIP. Verify restore on staging.
- [ ] Install using Plugins > Add New > Upload Plugin; replace the existing plugin, retaining its slug. Do not uninstall to update.
- [ ] Open Marketing Studio > Help & settings > Backup & support > Run system check as an administrator. Confirm the version, HTTPS, image validation and saved revision. Use a maintained WordPress/PHP environment; compatibility tests of older PHP are not a recommendation to use unsupported PHP.
- [ ] Check the actual Studio link and login redirect; if /studio/ is already a WordPress page, use the plugin-provided alternative link.
- [ ] Exclude authenticated Studio pages and requests from page caching/CDN caching. Test with a logged-out browser and a separate manager account; private content must not appear.
- [ ] Verify existing campaigns, artwork, music, video, account permissions and publishing receipts survived the update.

## 2. Access and optional services

- [ ] Give the intended operator the Marketing Studio Manager role on a separate WordPress account; administrator access is not required. Use appropriate account security and sign-in controls.
- [ ] Verify the manager cannot configure shared AI credentials, access another manager's private workspace, or enter administrator-only tools.
- [ ] Confirm the local guide works without AI. Enable only needed optional providers after independently checking account limits, billing and models. Test selected services with harmless sample content and explicit permission.
- [ ] If Buffer is needed, connect only the intended account and channels. Verify free-plan restrictions. Do not treat local attempt caps as spending guarantees.

## 3. Mike: everyday phone workflow

Use a harmless test campaign, separate from genuine launch content. Repeat on each intended phone/browser combination. Do not publish a real post unless the destination and content have been explicitly approved.

- [ ] Sign in from the Studio link, optionally add a home-screen shortcut, and open Today.
- [ ] Choose Create & publish; create or select a test campaign, choose platforms and check suggested publishing dates.
- [ ] Review the caption, create or upload artwork, and preview the result. Save for later, return to Today and resume the same promotion.
- [ ] Test a short music/video draft with media you have permission to use; check that playback, audio and downloaded output work on the actual phone.
- [ ] Review a post and approve it; ensure the selected platform, caption and media match the preview.
- [ ] Choose Prepare for sharing; confirm the handover saves automatically. Copy the caption, check native sharing/download and paste if the receiving app leaves the caption blank. Check both caption and media for every supported platform. Cancel before sending for a dry run; use the calendar to resolve the handover only after checking the actual social account. No post should be marked as published simply because a share sheet opens.
- [ ] If a manual reminder is required, add it to the phone calendar and verify the time. Remove the test reminder afterwards.
- [ ] Check the interface in portrait and landscape; back buttons, dialogs, save indicators and guidance should be usable without horizontal scrolling.

## 4. Publishing acceptance (explicit owner permission required)

- [ ] For a deliberately approved test post, confirm the intended social account and exact content before submitting via the chosen route.
- [ ] For optional Buffer scheduling, verify the correct channel, actual queue and time; check the receipt in Studio. For notification-based channels, confirm the remaining phone action.
- [ ] Verify a saved phone handover prevents simultaneous server-side scheduling for that draft. Never resend an uncertain attempt to see whether it worked.
- [ ] Verify actual social account publication independently; manual confirmation is the operator's record, not proof from the social platform.
- [ ] Reconcile test posts/reminders and records. Remove test content from the social platform only if authorised.

## 5. Failure recovery and go/no-go

- [ ] Test an interrupted save on staging: keep the original tab open, reconnect and retry the same save. Confirm the workspace is preserved.
- [ ] Test an unavailable AI service and confirm local guidance remains usable, with no surprise charges or automatic publication.
- [ ] Test a second browser tab with stale work; confirm an older revision cannot overwrite newer work.
- [ ] Record any failures, severity, reproduction steps and exact version. Fix blocking failures and repeat affected checks.
- [ ] Administrator and operator agree all required checks passed. Any optional feature not used is recorded as not applicable, not assumed tested.

**Stop deployment** for lost data, cross-account access, unexpected costs, unintended publishing, inaccessible navigation or an unrecoverable failure. Prefer compatible plugin-file rollback for application problems. A database restore loses work after the snapshot and does not undo external posts; reconcile the actual social accounts before resuming publication. Do not restore compromised authentication keys.

Automated CI verifies packaged plugin compatibility, browser fixtures, WordPress upgrade/recovery and server-side safeguards. It cannot certify the hosting configuration, live API plans, physical devices or real social accounts. Version 1.0.0 requires the recorded acceptance outcome; a successful build alone is not sign-off.

- [ ] Simulate rejected Buffer request and an uncertain response. Verify a definite rejection allows retry; an uncertain receipt offers a recovery action, never an automatic resend. Verify an existing Buffer post can be linked and a user-confirmed absent post can be retried after the cooldown. Check returned text and media in Buffer before publishing genuine content.

- [ ] Publish a reviewed multi-paragraph caption with a URL and artwork; confirm all paragraphs and the asset appear in Buffer. Verify edited wording is rejected before upload.

- [ ] Verify Facebook feed image publishing includes the required post type and that both the caption and image arrive on the selected test page. Confirm Instagram feed and Reel and TikTok video on their supported routes.

- [ ] Check a live post from the campaign group; confirm progress appears, the returned status is shown, and the button becomes available again after success or failure.

- [ ] Change Studio colours, reload, and verify both admin and phone layouts. Reuse an approved image and video; verify original and receipts are unchanged, final account/time selected explicitly and no extra approval checkbox. Verify Modify and Send as is routes.

- [ ] Generate music video in each new material with a real audio clip; watch for motion quality, colour, legible end card, sound sync, smoothness on phone and output size. Verify existing saved videos remain unchanged.

- [ ] Verify saved appearance on phone and desktop, install PWA with custom colour, check initial launch and safe navigation. Verify dashboard counts and preview fallback.

- [ ] From a published Facebook post, reuse to Instagram, Story and TikTok; verify correct format, caption, link guidance, independent receipt and final explicit approval. Test on phone and desktop.

- [ ] Select multiple platforms from an approved post, review inline, save once, and verify independent posts and final explicit publishing. Verify video can be completed later and styling across phone and desktop.

- [ ] Verify Quick Create remembers platforms, uses current date, opens the master editor, and preserves existing posts. Verify settings persist and affect new content only.

- [ ] On Android/iOS test native sharing of image and video, caption fallback, cancel and return, direct preferred method, and single explicit confirmation. Check that no share or download is available before reservation save succeeds; test cancelled and uncertain handovers.

- [ ] Install a newer plugin on staging while Studio is open; verify update detection, idle Today refresh, manual update, deferred edits/video/publishing, and no refresh loop. Test Android and iOS standalone mode; retain server backups and previous ZIP.

### 0.129.0 staging checks
- On a phone and desktop, open Screen help and Step help; close the guide and verify focus, entered text and media remain unchanged. Use Ask Studio from Content or Calendar and verify it retains campaign context.
- Filter or navigate calendar previews repeatedly; only visible thumbnails should load, and changed drafts must show the latest artwork. No private preview data should be stored in persistent browser storage.
- Interrupt a save, reconnect or renew the session, and retry the same save. Confirm the UI never retries a publishing submission automatically. A revision conflict must still require backup and reconciliation.
- Check at narrow widths and with keyboard navigation; review focus visibility and reduced-motion preference. Real device profiling and live platform acceptance remain required.

### 0.130.0 acceptance
Check single and multi-platform reuse from a landscape source with edge lettering. Preview must retain original artwork inside the new frame. Check caption length, release timing, hashtags and destination guidance. Confirm AI rewrite is optional and reviewed. With one saved campaign track, verify TikTok selects it and requires rights confirmation before rendering; with multiple tracks, no automatic choice. Review finished video and manual/Buffer publishing on real accounts. Studio’s suggested caption and video lengths are editorial targets, not verified platform limits.

### 0.131.0 mobile acceptance
Check Android/iOS portrait and landscape, 320px to tablet widths. Home tiles have large touch targets. Swipe recent campaign cards or use arrows. In calendar week view swipe the date strip or use Previous/Next. Open a post: the entire artwork and caption must scroll naturally without action buttons covering them. Open contextual help and verify Return to my work remains visible; trigger an unsaved-change confirmation and verify Cancel, Discard changes and full-width backup fit without broken words. No swipe may trigger publishing or discard changes. Verify colour themes and screen-reader navigation on devices.

### 0.132.0 mobile acceptance
Browse filtered posts in Content and Calendar. Swipe artwork or use Previous/Next; navigation must not change the saved workspace or submit publishing. Verify a long vertical post preview has a separate primary action footer and scrollable artwork/caption. Saved videos load only on request; receipt previews are not treated as verified live videos. Test playback and closing on iOS/Android, including unsupported codecs and slow or interrupted media reads. Verify private library artwork thumbnails load only near the viewport and download remains explicit. Return to a previously visited tab and check scrolling. Check mobile keyboard and landscape controls, and publishing on actual configured accounts.

### 0.133.0 mobile acceptance
Check campaign selection, new campaign, platform tiles, Quick Create, individual editor, reuse and publishing choices on 320–740px touch screens. Selected tiles must visibly match native checkbox state; deselecting all must disable Prepare. Verify progress labels and current step, back/save actions, bottom sheets in short landscape windows and accessibility focus. No changes to approval or publishing checks. Keep explicit confirmation for destructive actions.

### 0.134.0 mobile acceptance
On phone, artwork is above optional changes; keep the design without a redundant acknowledgement, but confirm replacement of custom artwork. Verify photo picker/camera, saved library and AI fallback. Test automatic music video, optional AI direction and finished-video import; rights and review remain required. On scheduling, change between now, specific date and queue; date appears only for specific timing. Confirm no send before explicit Buffer submission. Test actual Android and iOS file pickers, portrait/landscape and keyboard.

### 0.135.0 mobile acceptance
Search campaigns by name/type/genre, change stage filters, and verify no workspace saves or publishing actions. Open a campaign with pending content or an unresolved publication; its next action must reflect saved records and lead to the existing protected promotion workflow. Check campaign tiles, expandable research tools, assistant shortcuts, and editor help prioritisation. The stage progress bar is not a published-post count. Check long names, colour themes and actual phone accessibility.

### 0.136.0 mobile acceptance
Test phone handover with supported/unsupported native share, clipboard denied, cancellation and downloaded media. Caption copy is optional and does not prove delivery. Confirm action must remain disabled until a share or download is attempted successfully. Native share completion is not proof of publication. Test campaign calendar shortcut and navigation icons on small phones. Verify no automatic publishing or extra workspace mutations from visual guidance.

### 0.137.0 mobile acceptance
Try light and strong accent/background/text colours. Check campaign cards, editor, schedule and navigation remain legible. Simulate delayed and failed saves; pending, saving, saved and error states must reflect server confirmation, with recovery still available. Verify reduced-motion preference disables animations. Check real phones including landscape, screen readers and slow connections. No publishing or save logic changes.

### 0.138.0 mobile acceptance
With delayed calendar response, type in search or keep a help/confirmation dialog open. Completion must not replace the focused control or edited form; deferred refresh should apply after leaving it when safe. Tap a mobile assistant shortcut: it should show a recommendation directly, retaining explicit workflow confirmation. Open campaign calendar then global Calendar or a Today counter; campaign-only filtering must not persist. Verify no extra saves or publishing calls. Real-device keyboard, focus and touch tests remain required.

### 0.139.0 mobile acceptance
Save a standalone post for later at artwork or video. Return to Today after records load; resume must return to the correct editor stage without publication. Check protected, approved, grouped and unknown-status drafts are excluded. Check batch previews can browse the visible group. Confirm approval still requires explicit review and that no post is sent merely by saving. Test actual phone focus and gestures.

### 0.140.0 mobile acceptance
Search private media by name, type or campaign; filter Images, Music, Video and Favourites. Check lazy previews, favourite protection and explicit original download in preview. No mutation from browsing. Open campaign performance with measured and unmeasured campaigns. Check report scope, missing metrics and date labels; no invented figures or aggregation of overlapping reports. Check saved summary remains separate from unsaved form edits. Test 320px phone and actual devices.

### 0.141.0 mobile acceptance
Open a filtered private media gallery and move between assets with Previous/Next or horizontal swipe outside audio/video controls. Confirm first and last boundaries, single-result behaviour, no autoplay, explicit original download and no save or publishing mutation. Test with real phone touch and mixed image/audio/video files.

### 0.142.0 mobile acceptance
With one campaign, Quick Create opens the platform chooser directly. With multiple campaigns, choose explicitly by name, artist or genre; changing campaign retains the quick workflow. Campaign-specific shortcuts stay direct. Check no save or publication from browsing and test 320px layout, long names and theme contrast.

### 0.143.0 mobile acceptance
Check campaign context and collapsed caption preview during wording, expand/collapse without modifying content, and confirm artwork/review keep their usual previews. Check validation and recovery feedback next to actions, long text, dark theme, phone keyboard and short landscape viewport. No changes to approval or publishing requirements.

### 0.143.1 regression fix
The wording preview button must be visible on the wording step, expand and collapse the caption, and remain hidden on artwork and final review. Verify aria-expanded and theme contrast. This patch does not change save, approval or publication behaviour.

### 0.144.0 mobile acceptance
Check combined media/text sharing, file-only sharing, no-native-share download, clipboard success/failure and native cancellation. The manual caption field opens when clipboard access fails; the confirmation is prominent only after handover or download, and publishing is never inferred from native share success. Check actual Android/iOS apps for caption handling.

### 0.145.0 mobile acceptance
Open colour themes in the guided artwork step, preview each tile, confirm the selected marker and advanced theme setting agree, and return to the original theme. Theme changes remain unsaved until explicitly saved and invalidate any affected video approval. Check narrow phones, contrast and uploaded image-only artwork. Desktop retains its existing theme dropdown.

### 0.146.0 mobile acceptance
With a track loaded, open Fine-tune the video and select a visual mood. Verify the full style selector and selected marker agree, play the existing animated preview, and use Create my music video for the chosen style. Automatic creation still selects the scene plan. Static colour samples are not generated video previews. Confirm existing video approval is invalidated when settings change and all styles remain available in the selector.

### 0.147.0 mobile acceptance
Check Instagram and Facebook supported format choices, fixed vertical format for Stories and TikTok, immediate canvas dimensions, and advanced selector synchronization. With uploaded or restored custom artwork, test both framing and text overlay choices. No framing controls are shown until a custom image is loaded. Changes remain local until saved and invalidate an affected video approval.

### 0.148.0 mobile acceptance
An unresolved native share handover or Buffer publishing issue takes precedence over new promotion creation on Today. The hero routes to the appropriate calendar agenda, resets stale campaign filters, and does not publish or change any record. Quick creation remains accessible. After recording the actual outcome, verify normal dashboard recommendations return.

### 0.148.1 test correction
A future manual reminder must not produce the unresolved handover recommendation. Assert the creative dashboard state after planning, and assert the publishing-priority hero only after the phone share handover is saved. No runtime workflow changes.

### 0.149.0 mobile acceptance
From a campaign overview open Saved content and verify its campaign, all-posts filter and cleared search. Navigate to Campaign calendar and back to Campaign content; confirm both preserve campaign identity. Changing content campaign clears stale filters. All navigation is read-only.

### 0.150.0 performance acceptance
Instrument editor canvas draws: caption-only edits do not redraw the artwork, but changes to theme, format, framing, image mode, release phase, campaign design, loaded image or logo redraw as needed. Recreated or resized canvases redraw on the next update. Caption text, guidance and approval invalidation remain live. Full-resolution output is retained; no persistent image cache is introduced.

### 0.151.0 performance acceptance
Reuse a saved post and change only its wording. Confirm the new preview has the new caption and reuses the original cached thumbnail without a fresh draw. Changes in artwork reference, campaign artwork inputs, format, theme, phase, mode or framing produce a separate image. Buffer submission snapshots remain independent. Cache is bounded and in-memory only.

### 0.152.0 mobile acceptance
With a custom accent, text and background, inspect mobile artwork and video advanced settings, library pickers, file buttons, checkbox targets and selected tiles. Verify keyboard focus, 48px summary targets, primary action placement under feedback, 320px layout and reduced-motion mode. Semantic warning colours and the artwork's own colour palette remain distinct. No workflow or publishing changes.

### 0.153.0 mobile acceptance
Check confirmation, backup, AI suggestion, progress and help dialogs at 320px and in landscape. A single visible action fills the available footer; multiple decisions stack on very narrow phones. Custom theme colours apply to dialog panels and focus indicators, with semantic success/error colours preserved. Verify cancellation, backup, and unchanged unsaved form content. No runtime workflow changes.

### 0.154.0 mobile acceptance
Open Quick Create with multiple campaigns, choose Create a new campaign, then Back. Verify the quick campaign picker returns without a save. Create and save a new campaign explicitly; verify the quick platform screen retains the selected campaign and compact timing controls. The normal four-step promotion and assistant-prefilled paths remain unchanged.

### 0.155.0 mobile acceptance
A ready Story in a promotion group offers Share on my phone and Other publishing methods. Alternative methods remain available without saving or sending. Explicit preferences for phone/Buffer apply to normal promotion groups; existing cross-platform shortcuts remain available with an alternative chooser. All publishing checks remain required. Editable image export retains postImageFit for restoration.

### 0.156.0 mobile acceptance
Check that a due or overdue Buffer receipt is prioritised ahead of new drafts, with a status-check action rather than resubmission. Unresolved phone handovers and due manual reminders appear in the Action filter; future reminders and future Buffer bookings remain in their normal categories. Buffer checks retain the existing weekly day-based policy. No automatic publishing.

### 0.156.1 build correction
Move the new calendar priority tests inside the existing test closure. No runtime change from 0.156.0.

### 0.157.0 mobile acceptance
Campaign list and overview show the same next action. Prioritise saved publishing issues and due reminders, then existing promotion groups, approved standalone posts and unfinished standalone drafts ahead of generic planning stages. Unknown/incomplete publishing records require checking. Previewing a post from the campaign overview is read-only; existing publishing safeguards and explicit approval remain required.

### 0.158.0 mobile acceptance
With a ready standalone post and no more urgent work, Today offers Preview & publish with the correct campaign context. Due manual reminders precede creative work. Future suggested dates are not treated as bookings and are not promoted to the ready hero. Opening a preview does not save or send anything. Existing creation shortcuts remain visible.

### 0.159.0 mobile acceptance
Verify that choosing a publishing method does not submit a post. The method chooser explains the three routes, retains explicit confirmation, and offers a return to the saved post preview on mobile. Existing release tags remain immutable.

### 0.160.0 mobile acceptance
Copy caption is emphasised initially, changes to Copy caption again after a successful copy, and remains available after sharing. Clipboard denial still permits manual selection; no publication is recorded by copying or sharing alone.

### 0.161.0 mobile acceptance
After choosing Check publication later, Check this post now opens the exact handover decision. Expand Compare with your saved post to see the saved artwork and caption, not a verified live post. No records change while comparing or leaving the screen; recording or clearing still requires checking the social account.

### 0.162.0 mobile acceptance
After recording a phone publication, confirm the campaign, platform and recorded date are visible. Existing promotion groups show progress and allow direct continuation regardless of the originating screen. Standalone eligible posts offer cross-platform reuse. No additional content is created or sent without user action.

### 0.163.0 mobile acceptance
The recommended platform is highlighted and the guide owns its review or publish action. Its card retains preview and reuse; other cards retain their independent actions and recovery controls. Suggested dates are explicitly not scheduled; manual reminders, handovers and recorded publications have distinct wording.

### 0.164.0 mobile acceptance
Open Studio on a different device or clear local navigation history. Once complete publishing records load, Today can recommend a saved unfinished promotion, preferring the current campaign and skipping completed or future-only approved groups. Publishing issues and due reminders retain priority. Existing remembered navigation still works. No additional draft or submission is created.

### 0.165.0 audience discovery acceptance
Open the research stage on a phone. The guide shows the saved audience, outstanding reviews and one recommended next action. Select DJs/radio, creators, playlists, press or communities; the query changes locally without sending requests. Search only after choosing the route. Without Tavily use the free browser link and add a reviewed contact. Existing source checks, shortlist decisions and manual outreach remain required.

### 0.166.0 audience discovery acceptance
Search for a contact type. Recommended new sources appear first with reasons and next checks visible. Reference-only and previously saved results are distinguished. Changing selections updates the count; Select top 3 resets to the recommended subset. Save selected leads opens the existing review process without authorising outreach.

### 0.167.0 audience review acceptance
Save selected research leads. The next screen shows a recommended decision per lead with an editable choice and live decision counts. Source links are immediately available. Keep recommendations or defer, retain as reference or reject; individual verification remains separate. Saving waits for WordPress confirmation before advancing, including recovery on failure.

### 0.167.1 regression correction
Build #240 passed static and PHP checks but the browser smoke test targeted the obsolete Accept recommendations & continue label. Update the test to the current wording. Lead selection and the research-stage entry now wait for confirmed saves before opening the next review screen; decision saving uses the queued save and recovery path instead of silently returning while a save is pending.

### 0.168.0 contact verification acceptance
After batch review, mobile Studio recommends one potential contact when no shortlisted contact is available. Open verification directly, check the original source, complete the five suitability questions and watch the progress indicator. The next check changes as evidence, date and permission are entered. Restricted contacts are excluded from the recommendation. Skipping verification and continuing promotion remains available; no automatic shortlist or outreach.

### 0.169.0 audience planning acceptance
Open guided research and expand suggested audience groups. Select a group to choose the corresponding search route without starting a search or changing the campaign's saved audience. Profiles are planning hypotheses, not measured demographics. Mobile shortlist guidance prioritises due follow-up reviews, then recorded replies, then a suitable new introduction; blocked contacts and previously sent introductions are excluded.

### 0.170.0 outreach acceptance
Open a suitable contact and prepare a personalised message. Review the suggested message type and previously checked source notes. Add a genuine detail and prepare or edit the wording; approval resets on changes. Known template placeholders prevent approved copying or saving until replaced; unfinished drafts can still be saved without approval. Save waits for WordPress confirmation. Sending remains manual.

### 0.171.0 relationship acceptance
Open a contact and save a message. The relationship screen recommends continuing the saved draft when no message has been recorded as sent. Reopen and save it; only one draft remains. Previous messages are clearly marked drafts rather than sent activity. Recorded due follow-ups and replies take priority, and restricted contacts cannot reopen a draft for outreach. Review history and collaborations in expandable sections.

### 0.172.0 follow-up acceptance
Plan a review using a date shortcut or a custom date. A due or overdue reminder opens a focused review with recent recorded conversations. Mark it complete without creating communication activity, or choose another date. Replanning a completed reminder reopens its task. Blocked and agreed/published contacts cannot create new follow-up reminders. Saving waits for confirmation.

### 0.173.0 contact reuse acceptance
Create two campaigns with matching genre and a contact in the first. In the second use Find existing contacts to search and reuse the public source. The new record starts unverified with no copied approval, evidence, reminders or communication history. Matching sources are flagged in search results; current-campaign duplicates cannot be added again. Explicit do-not-contact restrictions propagate to matching saved URL keys in this workspace and disable associated approvals. Different URLs may represent the same person; this is not identity resolution or an organisation-wide suppression list. Keep restriction records rather than deleting them.

### 0.174.0 mobile research acceptance
Open mobile campaign research. One primary next action is shown; saved leads take precedence, then promising contacts, completion, and reusable sources. Additional tools and checklists are expandable. Change audience opens only the audience field; changing it preserves records but invalidates relevant contact audience checks and linked approvals until reviewed again. Desktop research remains unchanged.

### 0.175.0 mobile navigation acceptance
On mobile, open a campaign and then Research. Only the audience guide owns the primary next action; the general guided checklist remains under Research checklist. Back to Campaign overview keeps the selected campaign. Content Studio displays one primary next action and keeps Quick Create available without duplication; alternative creation methods remain under More content tools. The Individual filter excludes grouped promotion posts; Review and Ready can still show matching grouped posts. Desktop navigation remains unchanged.

0.175.1: Check that Create a post remains directly accessible and Quick Create appears only once. Other creation and media options are under More content tools.

### 0.176.0 scheduling acceptance
Switch from an automatic Buffer account with Publish now selected to a reminder-only account. Publish now becomes unavailable, the queue option is selected, and the form explains that manual completion is required. Switch back and verify Publish now is available without sending anything. Check the missing-device guidance. On mobile, Smart scheduling starts collapsed and can be expanded; desktop remains open by default. Verify actual Buffer receipts on staging.

### 0.177.0 mobile priority and responsiveness
With an unresolved phone handover or due publishing check, Content Studio recommends checking the selected campaign’s publishing calendar before more creation. Other campaign receipts must not change this recommendation. Verify draft filters, thumbnail counts, keyboard focus, touch feedback and reduced-motion preference. Check existing live workflows on a physical phone.

### 0.178.0 reuse acceptance
Check a saved source with an unresolved phone handover or uncertain Buffer attempt, then try same-platform reuse, one destination and multiple destinations. New copies must not be created while the relevant attempt is unresolved. A previous completed copy does not block intentional new content. Test saved phone publishing preferences, final explicit share or Buffer submit, and lightweight multi-platform previews. Confirm the original is unchanged.

### 0.179.0 intelligent recommendation acceptance
Open mobile Today with saved campaign work and no active creative journey; the recommended task is the main action instead of duplicate new-creation prompts. Open a recent campaign's missing-format recommendation and verify only absent formats are selected, artwork and wording are reviewable, selection can be changed, and no post is sent. Confirm unresolved source handovers and incomplete publishing records suppress reuse recommendations. Ordinary manual multi-platform selection still starts unselected.

### 0.180.0 creative workflow acceptance
In the mobile artwork step, open the larger preview and return without changing the selected theme, artwork, caption or approval. Check portrait and square designs and keyboard dismissal. Select a music track and review the suggested visual direction and intensity before automatic creation; local analysis is reused for the same excerpt and recomputed when it changes. Check optional AI direction, rendering and final approval separately.

### 0.180.1 preview visibility correction
Build 256 identified the legacy wizard CSS rule hiding the artwork enlargement control. The control is excluded from that generic hide rule and explicitly displayed on artwork and review screens. Browser checks continue to exercise opening and closing the preview and preserving editor state.

### 0.181.0 research acceptance
Open a mentoring, merchandise and music-release campaign. Check the recommended route and its query; change route and verify the visible summary changes without automatically searching. For free browser search select a platform scope and check the domain filter in the link. In Change audience, add a suggested group and cancel (original unchanged), then save deliberately and verify the existing suitability recheck. Local suggestions are hypotheses, not verified contacts.

### 0.182.0 contact verification acceptance
Review an unverified source, open the contact verification form and use Show me the next check. Confirm that focus moves to the first unresolved field and that no field is automatically marked verified. Save an incomplete assessment and continue directly in the form, not through another AI request. Reopen a saved local or AI provisional assessment; only an explicit retry should start new external research. Contact permission and actual evidence remain required before outreach.

### 0.183.0 cinematic transition acceptance
Generate a four-scene video and review the opening-to-motion, motion-to-reveal and reveal-to-end transitions. Outgoing text, artwork and backgrounds should blend together instead of disappearing at the scene boundary. Check Lightweight and High quality output on a real device. Automated canvas regression compares the first transition frame against the complete outgoing scene. No new AI service or settings are introduced.

### 0.183.1 transition boundary correction
Build 260 failed the new outgoing-frame equality test. At zero blend the renderer now draws the outgoing scene directly, avoiding an unnecessary secondary compositing pass. The browser test compares actual pixels with an independently rendered outgoing scene, allowing only minor raster rounding differences; the existing moving transition test remains.

### 0.184.0 artwork fallback acceptance
Exercise a definite model-not-found response followed by account quota rejection: the remaining approved alternate provider is eligible, subject to existing free-credit and allowance checks. A shared Cloudflare quota rejection skips the other Cloudflare model. Uncertain transport responses, invalid images and other errors stop rather than retrying. Each model is tried once and late fallback is prevented. Check that the editor retains artwork on failure and only displays the current engine/model during generation. Live provider availability is not guaranteed.

### 0.185.0 campaign media reuse acceptance
Open an editor for a campaign with one saved artwork or track. A direct reuse action appears on mobile for that matching asset; verify the existing permission confirmation and no duplicate media upload. If multiple distinct matching assets exist, the editor offers the grouped library instead of choosing one. Assets from other campaigns remain selectable but are never automatically recommended by the quick action. Verify previous drafts and approval remain unchanged until the user explicitly selects and saves the new draft.

### 0.186.0 phone handover acceptance
Open an approved post's phone share screen and expand the prepared media preview. Confirm the exact local file is displayed without altering the workspace or publishing. A cancelled native share remains retryable. An ambiguous native share error blocks further file transfer in that handover and highlights the existing check-later route. Check the intended social account before clearing a handover. Preview object URLs are released when the dialog closes. Real iOS/Android share-sheet behaviour still requires device testing.

### 0.187.0 accessibility acceptance
Test the theme editor with a very dark background preference and very light text preference. The rendered primary and muted text must maintain at least 4.5:1 contrast on the generated surface; the saved preference itself remains unchanged. Check keyboard navigation, focused primary controls, 44px dialog action targets and 16px mobile form text, including on a physical iPhone. Reduced-motion preference stops decorative progress spinners, not video previews or generation. This is a targeted accessibility improvement, not a complete WCAG conformance audit.

### 0.188.0 performance acceptance
Browse saved campaign content and the publishing calendar. Draft artwork previews use a maximum 480px raster with the full-size layout coordinates; actual publishing/export keeps the original dimensions. Search for an unmatched term and extend the term: identical result markup retains the same DOM. Check that selecting a different filter still updates the list, and preview and publishing flows remain functional. Browser tests cover all artwork formats. Actual device performance measurements remain outstanding.
