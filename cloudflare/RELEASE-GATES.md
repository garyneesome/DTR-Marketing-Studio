# Cloudflare Studio: release acceptance gates (24 December 2026)

## Current candidate

- Cloudflare **0.66.0**, feature/cloudflare-studio, tested code commit `725a5cffa0f32754a9fb55c0f1dedb6255bc4c5f`.
- [Successful GitHub build](https://github.com/garyneesome/DTR-Marketing-Studio/actions/runs/51475369711): 56 backend tests, WordPress companion contracts/lint, mobile browser fixture and deployment dry-run.
- Original WordPress edition 0.275.174 remains a separate branch. Cloudflare companion 0.13.0 provides optional website integrations and legacy opt-out reconciliation.
- No live Cloudflare deployment, real customer records, production sends, real provider accounts, real phone or actual edge CPU/storage measurements have been verified.

The expected core workflows are implemented. Differences from WordPress are documented in [PARITY.md](PARITY.md). Native WordPress admin/FluentSMTP/plugin updates are replaced by Cloudflare account management, provider APIs and Worker deployments; direct local WordPress APIs require the approved companion or read-only shop connection. Provider metrics are only shown where actually available; page requests are not unique visitors.

## Gate A: isolated private pilot

Follow [PILOT.md](PILOT.md). Obtain approval for a new hostname, two approved tester identities, dedicated D1 and private R2, and any billing prerequisites. Do not reuse existing site/data or change plan automatically.

| Test | Pass criteria |
|---|---|
| Access and resources | Exact new hostname protected, anonymous and third account denied. Workers.dev, previews, public media and scheduled triggers disabled. Dashboard shows only dedicated bindings. `/pilot-check` all green. |
| Business setup | Test all 11 presets: DTR, independent studio, salon, café, property, local retail, e-commerce, restaurant, pub, services and custom. Each has relevant topics, goals, audiences, branding and realistic defaults. DTR branding never leaks to another profile. Custom setup works offline from AI providers. |
| Campaign flow | Create a fictional campaign, prepare Facebook/Instagram/Story/TikTok drafts, reuse caption/artwork, verify saved status and no duplicate items. Nothing is actually posted. |
| Mobile experience | On an actual Android phone: portrait, landscape, install/reopen home screen, splash/logo/theme, thumbnail enlargement, keyboard and touch controls, back/cancel, saved campaign search, offline/reconnect. Repeat one flow on desktop. |
| Media and recovery | Upload permissioned fictional artwork/video, preview and reuse; verify isolation between the two testers. Review portable backup, restore to a fresh fictional workspace, no approvals inherited. Rehearse an offline D1/R2 export as described in README. |
| Limits | Inspect actual Workers CPU/request errors, D1 reads/writes and R2 usage. Test realistic but bounded fictional workloads; record measurements. Stop on unexplained errors; no plan upgrade without approval. |

A failed gate is a defect or configuration blocker, not a reason to enable live integrations.

## Gate B: separate approved integration rehearsal

Only after Gate A passes, use separately approved test configuration and fictional drafts. Keep the original WordPress deployment active. Enable one provider or feature at a time and record the actual result.

1. **Buffer:** check account/platform discovery, consented image/Story/Reel/TikTok private test workflow; verify schedule receipts, repeat-press protection and manual-share return on actual phone. Real test publication requires explicit approval and an appropriate test channel.
2. **Forward Email:** verify exact authorised sender alias, provider approval and plan, signed bounce hook, private inbox test and receipt. Check configured Studio limits (not other mailbox usage). Do not send unsolicited mail or manufacture a bounce. Enable newsletter tests only after verified subscription and delivery safeguards. Check unsubscribes, late opt-outs, preferences, welcome and personalised newsletter to approved test addresses.
3. **Website:** on a staging WordPress site, install companion 0.13.0, verify footer/Elementor placement, checkout opt-in (classic and blocks where supported), public signup and preferences. Verify page counts with local caching and WooCommerce paid-order attribution. Check hidden products remain private and stock is verified before promotions.
4. **Legacy opt-outs:** use fictional source records: manual export, paired retrieval, reviewed handover, automatic checks and fail-closed behaviour when key withdrawn or source stale. Keep old links working; do not transfer genuine subscriber data.
5. **AI/discovery:** verify free/approved provider accounts individually and ensure manual fallback, limits and key isolation. No paid generation without agreement.
6. **Recovery/privacy:** rehearse new isolated installation from fictional export, check account pause/export and retirement in a disposable test environment only. Never delete live resources.

## Gate C: production decision

Only after documented pass of A and B: review actual costs, required limits, provider acceptance, Access policy, customer consent/retention, rollback and backup plan, then request explicit approval for migration and production activation. Leave the WordPress edition running until cutover is verified. No live deployment, changes to DNS, billing, subscriber import, public posting or real newsletters are implied by passing automated builds.
