# DTR Marketing Studio 0.75.0 — Staging acceptance checklist

This is a release candidate, not certification for production. Automated checks run in CI with mocked provider endpoints and simulated browsers. Do not publish to Mike's live accounts just to test. Use approved test content and an explicitly authorised test account.

## Before installing
- [ ] Record current version; take a WordPress database and private media backup. Keep original media independently.
- [ ] Install the ZIP only after the build and publish jobs succeed. Verify the plugin version.
- [ ] Sign in as administrator and separately as Marketing Studio Manager. Check /studio/ (or the supplied route), HTTPS, account isolation, login/logout, and that the manager cannot configure shared AI credentials.

## End-to-end workflow (desktop and physical iPhone/Android)
- [ ] Create a disposable test campaign, set a release link, select Instagram/Facebook/Story/TikTok and optional audience.
- [ ] Review first draft, save, confirm companion drafts adapt and retain independent approval. Save for later, reopen, resume promotion after reload.
- [ ] Check small-screen layout, tap targets, portrait/landscape, zoom, keyboard focus, close/discard confirmation and help on each guided step.
- [ ] Check public captions contain no private prompts. Verify actual destination link and release dates.
- [ ] Create artwork using free template and own image. Save/reopen, download PNG and editable project. Reuse favourite without reupload.
- [ ] Create a 15-second music video with rights-cleared track, psychedelic direction and optional footage. Check sound, dimensions, legibility and exported playback. Try Lightweight and screen interruption. Edit artwork; check stale video cannot be approved. Regenerate and reapprove.
- [ ] With a deliberately unavailable AI provider, check existing wording remains intact and free suggestions are usable.
- [ ] Simulate offline save and reconnect; verify exact pending save retry, no duplicated draft. Expire session and restore original account. In a disposable two-tab conflict, verify backup/reconciliation advice instead of overwriting.
- [ ] Test private media read/upload failure and retry without replacing previous references.

## Publishing (only with explicit approval)
- [ ] Check free plan/channel availability and exact intended test account. Review approved media and caption.
- [ ] Phone route: open share sheet, cancel once; verify no publication record. Complete one authorised test post manually; check the actual app before recording. Verify calendar review is read-only. Test a manual reminder and handover recovery.
- [ ] Server route: use a single approved test draft; schedule a supported test post, inspect Buffer receipt and queue, verify the actual live post when due. Do not repeat uncertain submission; reconcile in Buffer. Confirm a second attempt for the same draft is blocked even if another channel is chosen.
- [ ] Test actual exported file compatibility on each intended social app. A successful local render or Buffer receipt alone does not prove publication.
- [ ] Verify saved records, status labels, filters, and performance reporting against actual source data.

## Release sign-off
Record date, plugin version, WordPress/PHP version, browser/device, test account type, each result (pass/fail/not tested), and defect references. Never include API keys, private contacts or production customer information. Resolve blocking issues before live rollout. Keep the prior installer and backups for recovery.

- [ ] Verify definitive Buffer rejections allow corrected retry; verify unknown attempts require explicit recovery after checking the actual account. Verify both text and asset returned on success.
