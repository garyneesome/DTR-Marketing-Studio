# DTR Marketing Studio — release acceptance checklist

Candidate: 0.189.0. All live checks are **pending** until explicitly recorded. Do not promote 1.0.0 solely because CI passes. Detailed regression history: [DEPLOYMENT.md](DEPLOYMENT.md).

Record site, installed version, CI run, tester/date, WordPress/PHP versions, phone/OS/browser, backup and rollback reference. Record each outcome as pass, fail, blocked or not applicable (reason required). Keep the record private and omit credentials.

## Administrator gate
- [ ] Latest CI succeeds, including packaged ZIP, PHP compatibility, browser and WordPress upgrade/recovery. Verify release checksum.
- [ ] Back up database including media tables, files and matching private configuration. Verify restoration on staging; retain previous working ZIP.
- [ ] Install on staging without uninstalling; verify campaigns, saved media and receipts remain intact.
- [ ] Verify HTTPS, caching exclusions, manager role, separate user isolation and logged-out access denial.
- [ ] Confirm provider-side cost controls and allowances for enabled services; test only with permission. Local attempt limits are not monetary caps.
- [ ] Confirm the optional Buffer account and each intended channel. Record unsupported or notification-only delivery routes.

## Operator gate (repeat on intended physical iPhone and Android)
- [ ] Sign in and install Studio if desired; open Today, create a harmless campaign, choose multiple platforms and resume after saving.
- [ ] Review caption, links and artwork; test free design, approved AI fallback if enabled, library reuse and full-size export.
- [ ] Generate and watch a local music video; confirm sound, movement, legibility and file compatibility. Try Lightweight on a slower device.
- [ ] Reuse a saved post across platforms; check format, caption, original draft and approval independently.
- [ ] Test phone sharing and download with a dry run; copy caption, preview file, check destination. Confirm cancelling safely; verify uncertain handovers prevent repeat sends.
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
