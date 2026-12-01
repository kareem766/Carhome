# My Car production hardening rollout — 2026-12-01

## Production application

The following 12 migrations were applied individually to Supabase project `bxmfykzckjoecvpoqlag` using the Supabase migration API. Each returned success.

| Supabase version | Recorded migration name |
|---|---|
| 20261201172652 | 20261201121800_harden_company_subscription_updates |
| 20261201172654 | 20261201143000_harden_customer_payment_proof_updates |
| 20261201172656 | 20261201160000_harden_employee_request_cancellation |
| 20261201172659 | 20261201163000_harden_notification_customer_updates |
| 20261201172701 | 20261201170000_harden_notification_preferences_and_company_alert_updates |
| 20261201172706 | 20261201173000_remove_direct_customer_rental_request_updates |
| 20261201172709 | 20261201180000_remove_direct_customer_rental_offer_updates |
| 20261201172711 | 20261201181000_harden_push_subscription_identity |
| 20261201172713 | 20261201182000_remove_direct_vehicle_image_updates |
| 20261201172715 | 20261201183000_harden_organization_record_identity |
| 20261201172723 | 20261201184000_enforce_vehicle_registration_price_and_terms |
| 20261201172727 | 20261201185000_enforce_unique_active_suspended_account_reviews |

The source files in this branch were renamed to match the exact version and name recorded by Supabase, so a future CLI migration scan will not try to apply these migrations a second time.

## Preflight evidence

- All 32 referenced table/column pairs in the hardening migrations existed.
- Existing vehicle payment submissions: 7 rows; all had `period_months=1`, within the new allowed set `(1,3,6,12)`.
- The live owner registration fee setting was already 150 EGP; its database column default was 300 and is now corrected to 150.
- No duplicate active suspended-account review rows were found for statuses `open` or `in_progress`.
- Before application, the three targeted broad authenticated UPDATE policies existed on `rental_requests`, `rental_offers`, and `vehicle_images`; the migrations removed those policies.
- Current row counts at preflight: company_subscriptions 1, managed_sourcing_subscriptions 0, vehicle_promotions 1, employee_rental_requests 1, platform_notifications 34, notification preferences 4, company vehicle alerts 0, push subscriptions 2, vehicles 9, vehicle payment submissions 7.
- No user/account rows, payment records, Storage objects, or account credentials were deleted or rewritten by this rollout.

## Application release

- App/config PR #270 merged to `main` at commit `118f78be1b1bad307ab9f36f12c3ba87d97c94ba`.
- Vercel production deployment for that commit reached `READY` and received aliases including `carhome-lime.vercel.app`.
- Frontend typecheck/build and notification dispatcher Deno typecheck passed.

## Remaining security work — not falsely marked complete

- Account deletion remains fail-closed. The deployed `admin-delete-user` v20 guard and `admin-managed-accounts` v35 guard block deletion. The read-only deletion preview is incomplete (`scope_complete=false`, `can_execute=false`); no deletion engine was enabled.
- CAPTCHA/IP throttling for suspended-account support is still outstanding.
- Supabase leaked-password protection remains disabled; the current connector does not expose the Auth setting needed to enable it.
- SECURITY DEFINER audit findings F1 and F3–F9 remain follow-ups. No blanket function privilege revocation was performed.
- The 86 remote-only historical migration entries and 73 same-name version mismatches are still not fully source-reconciled. No old migration was repaired or renumbered; no `db push` was run.
- The 12 newly applied migrations have not been exercised through authenticated end-to-end UI sessions. No valid test-account sessions/passwords were available to the tools.

## Change safety

This rollout made schema/policy/function changes only through the 12 named migrations. It did not deploy new Edge Function versions, execute account deletion, change payment gateway credentials, or mutate user/payment business records.

## Post-migration trigger smoke tests

A single read-only-in-effect transactional SQL probe exercised real existing test rows under simulated non-admin `auth.uid()` claims. It verified that customer-side tampering is rejected for employee request details, company subscription amount, notification preference ownership, push subscription ownership, vehicle registration expiry, and organization creator identity; allowed employee cancellation, subscription proof-only update, preference toggle, and push user-agent refresh paths were accepted. The probe deliberately raised a rollback sentinel and caught it so every test write and downstream trigger effect was rolled back. The SQL call completed without error. This is database-trigger smoke coverage, not a substitute for authenticated browser end-to-end testing.


## Public suspended-account support IP throttling — 2026-12-01

- Applied production migration `20261201202942_add_atomic_ip_rate_limit_for_public_suspended_account_support`.
- Added a private-by-permissions rate-limit store with RLS enabled and no access for `anon` or `authenticated`; only `service_role` can execute the atomic rate-limit RPC.
- Deployed `public-suspended-account-support` Edge Function v4. It hashes the Cloudflare-injected `cf-connecting-ip` value with the service-role secret (raw IP is not stored), allows up to 10 requests per IP per hour, and retains the existing per-email limit of 3 per hour.
- Removed the legacy email-only public status lookup from the deployed intake endpoint. Duplicate pending submissions still return the existing reference and status.
- A transactional database smoke test verified 10 requests are allowed and the 11th is blocked; the test transaction was rolled back and left zero test rows.
- CAPTCHA remains a separate outstanding control and was not enabled because no verified CAPTCHA provider secret/configuration was available.
