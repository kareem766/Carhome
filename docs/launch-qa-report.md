# My Car عربيتي — Launch QA report

Date: 2026-12-04
Base: `main` at `7bd1b313fc094555be4f5754ffb64488054fd222`
QA branch: `qa/launch-readiness-audit`

## Safety and scope
- Production branch and production data were not modified by this audit.
- A dedicated QA branch was created from the production commit.
- Database inspection in this pass was read-only.
- No account credentials, passwords, payment attempts, notification sends, record updates, or deletions were performed.
- The existing platform accounts are treated as test accounts, but interactive authenticated testing is blocked until an authorized browser session is made available. Do not request or store passwords in this report.

## Initial live inventory (read-only)
- Auth users: 5; profile rows: 5.
- Organizations: 6 (1 approved company, 2 approved fleet suppliers, 1 pending fleet supplier, 2 approved individual owners).
- Organization memberships: 4, all owner memberships.
- Vehicles: 3 (2 approved + verified, 1 paused + verified).
- Vehicle payment submissions: 3.
- Vehicle promotions: 1.
- Company subscriptions: 1.
- Employee accounts: 1.
- Employee rental requests: 0.
- Rental requests / offers: 0 / 0.
- Conversations / messages: 1 / 3.
- Platform notifications / delivery outbox: 34 / 34.
- Support tickets: 0.

## Notification delivery snapshot
All 34 outbox rows are marked completed. One row has push sent + email sent; 33 rows have push skipped + email sent. There are no pending or failed rows in the current outbox snapshot. Push skipped is not proof of a push delivery failure; it can indicate no registered device subscription or disabled preferences. Device-level push testing is still required.

## Observed runtime signal
A single recent Auth API log entry showed GET /user returning HTTP 500 with `Unhandled server error: context canceled` from a Vercel preview hostname. This may be a canceled request rather than a reproducible application defect; correlate and reproduce before assigning severity.

## Confirmed blockers / limitations
1. Interactive browser testing against each existing account has not yet been performed because no authenticated browser session is available to the QA process. Passwords must not be copied into chat or committed. Arrange user-driven sign-in in a controlled browser session or provide a supported secure session handoff.
2. No rental requests or offers currently exist in the database, so cross-role request/offer lifecycle cannot be verified using existing records without creating isolated test fixtures.
3. Push delivery requires a registered device/browser subscription and a controlled test notification. Do not dispatch real notifications to existing users without an explicitly designated test recipient.
4. Payment lifecycle must be tested with a safe non-settling method or a dedicated test fixture; do not submit or approve real transfers.

## Next test phases
- Public routes and responsive/navigation smoke tests.
- Owner account: vehicle catalog, registration, proof upload path, review states, renewals, promotions.
- Fleet supplier: fleet catalog, vehicle ownership boundaries, promotions, insights.
- Company: subscription plans, team/membership, sourcing, vehicle requests and offers.
- Employee: independent/company routing, request lifecycle, offers, messaging.
- Admin: review center, account review, payment review, settings, support, notifications and audit trail.
- Notification matrix: in-app, email, push, preferences, deep links, retry/failure behavior.
- Authorization and negative tests: cross-account access, role boundaries, protected operations.
- Mobile/desktop visual QA and regression checks.

## Status
IN PROGRESS — not launch-approved. UI fixes for account-menu outside-tap dismissal, notification-panel contrast/layering, and the anchored RTL notification popover have been committed on this QA branch. The Vercel build passed for the UI-fix head before this documentation update. User-driven manual verification across account roles and remaining launch-readiness test phases are still outstanding.
