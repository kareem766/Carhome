# My Car account-deletion schema audit

Date: 2026-12-01  
Scope: read-only inspection of the live Supabase catalog for project `bxmfykzckjoecvpoqlag`, plus review of PR #269 at the current hardening branch head.

## Safety status

- The production `admin-delete-user` Edge Function remains fail-closed (deletion returns 503 before any write).
- The `delete_preview` action exists only in the PR branch and is not deployed.
- No account, payment, subscription, organization, or vehicle data was changed during this audit.
- Do not merge/deploy this branch or run migrations against production as part of this review.
- The current Vercel Preview shares the production Supabase project; use it for build/static review only.

## Verified database hazards

### Direct foreign keys to auth.users with ON DELETE CASCADE

The live catalog currently contains 14 direct cascade paths:

- `profiles.id`
- `platform_admins.user_id` (admin deletion must be rejected before reaching Auth)
- `organization_memberships.user_id`
- `employee_accounts.user_id`
- `company_vehicle_alerts.created_by`
- `employee_rental_offer_messages.sender_user_id`
- `managed_sourcing_invites.user_id`
- `notification_delivery_outbox.user_id`
- `platform_notification_preferences.user_id`
- `platform_notifications.user_id`
- `platform_push_subscriptions.user_id`
- `support_tickets.user_id`
- `support_ticket_messages.sender_user_id`
- `admin_managed_account_passwords.user_id`

Several of these are business or support history, not merely disposable profile data. In particular, support tickets and their messages, employee offer messages, and managed-sourcing invitations have NOT NULL user references with CASCADE. A final Auth delete would erase those rows unless the schema and UI first support a retained tombstone/anonymized actor reference. The account-specific profile, memberships, temporary credential row, and notification preferences can be treated separately from durable business history.

### Other direct account references

The complete live catalog query found 14 direct `auth.users` foreign keys with `ON DELETE CASCADE`, all on NOT NULL columns:

- `admin_managed_account_passwords.user_id`
- `company_vehicle_alerts.created_by`
- `employee_accounts.user_id`
- `employee_rental_offer_messages.sender_user_id`
- `managed_sourcing_invites.user_id`
- `notification_delivery_outbox.user_id`
- `organization_memberships.user_id`
- `platform_admins.user_id`
- `platform_notification_preferences.user_id`
- `platform_notifications.user_id`
- `platform_push_subscriptions.user_id`
- `profiles.id`
- `support_ticket_messages.sender_user_id`
- `support_tickets.user_id`

The list above contains all 14 CASCADE constraints returned by the live catalog query. The separate `NO ACTION` constraint is documented below. Do not rely on this hand-maintained list for automation; query the live catalog at execution time.

The live catalog also shows the following direct `auth.users` foreign keys with `ON DELETE SET NULL`: `admin_review_audit_log.actor_id`, `admin_review_settings.updated_by`, `advertising_plans.updated_by`, `company_subscriptions.created_by/reviewed_by`, `conversations.created_by`, `discount_code_redemptions.user_id`, `discount_codes.created_by`, `employee_rental_offers.created_by`, `employee_rental_requests.employee_user_id/reviewed_by`, `employee_service_settings.updated_by`, `managed_sourcing_actions.created_by`, `managed_sourcing_internal_notes.created_by`, `managed_sourcing_offers.created_by`, `managed_sourcing_requests.created_by/assigned_to`, `managed_sourcing_subscriptions.created_by/reviewed_by`, `managed_sourcing_updates.created_by`, `messages.sender_id`, `organization_invitations.invited_by/accepted_by`, `organizations.created_by`, `platform_banners.created_by/updated_by`, `platform_homepage_banners.created_by/updated_by`, `platform_notifications.created_by`, `platform_promo_slides.created_by/updated_by`, `platform_settings.updated_by`, `platform_subscription_plans.updated_by`, `rental_offers.created_by`, `rental_requests.created_by`, `service_provider_submissions.submitted_by/reviewed_by`, `vehicle_images.created_by`, `vehicle_offers.created_by`, `vehicle_payment_submissions.submitted_by/reviewed_by`, `vehicle_promotions.created_by/reviewed_by`, `vehicle_review_events.actor_id`, `vehicle_review_feedback.reviewed_by`, and `vehicles.created_by`. These references preserve the business row but erase the direct actor UUID on Auth deletion; if the UI needs an enduring actor label, store a separately reviewed immutable actor snapshot.

One direct FK, `managed_sourcing_requests.results_published_by`, is nullable but uses `NO ACTION` and may block Auth deletion until explicitly handled.

There are many additional direct user FKs configured as SET NULL (for example subscription creators/reviewers, vehicle creators, payment submitters/reviewers, message senders, and review actors). These should remain as historical rows, with actor references nulled by the FK. One direct FK, `managed_sourcing_requests.results_published_by`, is NO ACTION and may block Auth deletion until explicitly handled.

`legal_consent_audit.user_id` is a NOT NULL UUID with no FK to auth.users. It will not be automatically removed or nulled by Auth deletion; its retention/anonymization treatment must be explicitly decided. `deleted_account_archives` also has no FK and currently stores a required user UUID plus optional email and display name. That archive itself therefore retains personal data and needs a defined minimization/retention policy; it is not proof that all identity data is erased.

### Organization and vehicle cascades

Deleting an organization is unsafe. The live schema has organization-level CASCADE relationships to vehicles, conversations, requests/offers, organization memberships/invitations, managed-sourcing requests/subscriptions/invites, vehicle images, payment submissions, promotions, review events/feedback, and other operational records. `company_subscriptions.organization_id` is RESTRICT. Therefore preserve the organization row; when there are no remaining members, archive/redact its personal contact fields and disable its public/operational visibility rather than deleting it.

Deleting a vehicle is also unsafe: it cascades to conversations, payment submissions, images, offers, promotions, impressions, review events/feedback, invites, and alert matches. Vehicle records must remain if financial or commercial history refers to them.

The existing preview currently counts organizations, vehicles, company subscriptions, vehicle payment submissions, employee rental requests, and managed-sourcing requests. It does NOT yet enumerate all direct user-linked rows above, support history, notification rows, legal-consent records, or all organization/vehicle descendants. It must not be presented as a complete impact assessment until those counts and dependency paths are included.

## Migration history reconciliation findings

The current branch directory contains 117 SQL migration files; the live Supabase migration ledger contains 184 versions. A fresh comparison performed on 2026-12-01 against the exact branch directory and live ledger, normalizing each local filename by removing its leading timestamp and `.sql`, gives:

- 98 normalized-name matches.
- 73 of those 98 matching names have different local versus remote version timestamps.
- 19 local-only migration names.
- 86 remote-only migration names.

The first nine local-only names are: `vehicle_images`, `open_requests_policy`, `private_payment_proofs`, `allow_approved_owners_view_all_employee_requests`, `preview_managed_sourcing_eligibility`, `prevent_duplicate_suspended_account_reviews`, `unify_vehicle_registration_fee_at_150_egp`, `create_homepage_banners`, and `extend_promo_slide_audiences`. The other ten are branch-only hardening migrations: `harden_company_subscription_updates`, `harden_customer_payment_proof_updates`, `harden_employee_request_cancellation`, `harden_notification_customer_updates`, `harden_notification_preferences_and_company_alert_updates`, `remove_direct_customer_rental_request_updates`, `remove_direct_customer_rental_offer_updates`, `harden_push_subscription_identity`, `remove_direct_vehicle_image_updates`, and `harden_organization_record_identity`.

The 86 remote-only names and all 19 local-only SQL contents still require one-by-one semantic reconciliation. A normalized name match does not prove the SQL content or execution timestamp is equivalent.

The live catalog confirms that several local-only migration effects appear to exist already under some deployed migration history: the `vehicle_images` table, private `payment-proofs` and `vehicle-images` buckets, the `platform_homepage_banners` table, the `preview_managed_sourcing_eligibility(uuid)` function, the employee-request approved-provider SELECT policy, open-rental-request SELECT policies, and the promo-slide audience constraint. The 150 EGP vehicle-payment period constraint also exists under its current catalog name. These are structural observations only: they do not prove that a particular remote migration is byte-for-byte or semantically equivalent to the local file, nor that all statements in that local file were applied.

The local directory also has four duplicated version timestamps, each assigned to two different SQL files:

- `20261024000200`: `account_details` and `allow_org_creator_to_read_before_membership`.
- `20261024000300`: `company_logo` and `vehicles_requests_offers`.
- `20261024000400`: `open_requests_policy` and `supplier_fleet_vehicle_count`.
- `20261024000500`: `grant_platform_owner_admin` and `vehicle_payment_review`.

Two local migration files use 12-digit prefixes rather than the standard 14-digit timestamp:
`202611200001_public_suspended_account_support.sql` and
`202611200002_prevent_duplicate_suspended_account_reviews.sql`.

These collisions and timestamp discrepancies mean a simple rename or `migration repair` would be unsafe. Some remote-only migration names may reflect renamed/embedded-timestamp files or changes made outside the current branch; matching names do not prove matching SQL. Each discrepancy must be reconciled by retrieving the exact local SQL, checking Git history for the deployed SQL where possible, and comparing its effects with the live schema/catalog. Keep all migrations unapplied until that ledger is reconstructed. Do not run `db push`, `migration repair`, or apply the subscription guard migration during reconciliation.

## Required deletion architecture before enabling execution

1. **Preflight / preview (read-only):** enumerate every direct user reference and all organization/vehicle descendants; report counts, FK delete actions, storage objects, ownership roles, and blockers. Fail closed if any table cannot be inspected.
2. **Durable job ledger:** create an immutable operation ID, target user ID, requesting admin ID, captured impact snapshot, explicit consent/confirmation, state, stage, attempt count, timestamps, and structured error/recovery details. Enforce one active job per target.
3. **Atomic database stage:** use a reviewed SECURITY DEFINER RPC with a fixed search_path and strict platform-admin authorization. Lock the target and relevant organizations; re-check the preflight under lock; perform all DB redactions/transfers in one transaction; record an audit event. Never use a sequence of independent REST mutations as a substitute for a transaction.
4. **Organization handling:** transfer owner membership to an eligible remaining member where appropriate; otherwise retain the organization and all dependent records, remove or anonymize personal contact details, and disable the account's operational/public exposure. Do not delete the organization or its vehicles.
5. **History handling:** preserve payments, subscriptions, offers, conversations, messages, support tickets, legal-consent evidence, and review history. For currently NOT NULL CASCADE actor columns, design an explicit tombstone strategy (nullable FK with SET NULL plus a stable deleted-actor display, or a separate immutable actor snapshot) before any Auth deletion. Handle the NO ACTION publisher FK explicitly.
6. **Storage handling:** inventory user-owned storage objects and references. Do not delete files that are shared by an organization, vehicle, payment proof, or audit record. Quarantine or delete only after reference checks and a documented retention rule.
7. **Final Auth stage:** only after the DB stage commits and all blockers are rechecked, delete the Auth user. Make this stage idempotent: if Auth deletion already succeeded but the worker lost its response, a retry must recognize the missing Auth user and mark completion without repeating destructive DB work.
8. **Recovery and audit:** retry each stage safely; never roll back by issuing compensating deletes. Keep a durable audit record independent of the deleted Auth identity. Alert an admin on any stuck/failed job.
9. **Testing:** use a genuinely isolated disposable Supabase project/database. Never test write or deletion paths from the current Vercel Preview because it points at production. Test mid-stage failures, duplicate requests, concurrent jobs, owner transfer, no-other-member retention, CASCADE blockers, storage references, and Auth-delete retry.

## Release blockers

- Migration history reconciliation above is unresolved. Do not run `db push`, `migration repair`, or apply the subscription guard migration until every mismatch is reconciled against actual SQL contents and live schema.
- The preview action has not been deployed or interactively tested.
- The subscription trigger migration has not been validated on an isolated database.
- The final deletion engine does not exist yet; keep the production 503 guard active.


## Follow-up live catalog verification (2026-12-01)

A second read-only catalog pass was performed after the original audit. It confirms the distinction between the 14 public NOT NULL CASCADE constraints and the wider set of nullable actor/reference FKs:

- The 14 public CASCADE constraints listed above remain present and are all NOT NULL.
- The wider FK inventory also includes nullable SET NULL actor columns across administrative audit/settings, plans, company subscriptions, conversations, discounts, employee requests/offers, managed-sourcing actions/notes/offers/requests/subscriptions/updates, messages, organization invitations, organizations, banners, platform settings/notifications, rental records, provider submissions, vehicle images/offers/payments/promotions/review events/feedback, and vehicles.
- managed_sourcing_requests.results_published_by remains the nullable NO ACTION blocker.
- The catalog also reports Auth-owned internal CASCADE references in auth.identities, MFA factors/recovery sets, OAuth consents, one-time tokens, sessions, and WebAuthn credentials/challenges. These are Auth-internal cleanup relationships; they do not replace the required review of application-owned public rows.
- A heuristic inventory of public UUID columns with user/actor/owner/creator/reviewer/publisher-style names and no FK found: deleted_account_archives.deleted_by, deleted_account_archives.user_id, and legal_consent_audit.user_id. The latter two are NOT NULL. These fields require explicit retention/anonymization treatment; the archive's deleted_by value is not referentially protected either.

Important limitation: the heuristic only covers UUID columns whose names match those patterns. It is not proof that no other opaque UUID, JSON, text, storage path, or external-system reference can identify or point to the account. The deletion preflight must combine live FK introspection with application-schema review, storage inventory, and explicit handling of non-FK identifiers.

The current Supabase linter also reports warning-level findings for authenticated-executable SECURITY DEFINER functions and multiple permissive RLS policies. The function catalog inspection found the listed authenticated-executable SECURITY DEFINER routines include textual auth.uid() checks; this is only a coarse static signal, not a proof of correct authorization or safe search_path for each routine. Review each routine's complete definition, grants, search_path, and authorization branches before changing any grants or policies. No broad revocation or RLS rewrite should be made from linter warnings alone.


## Public support intake privacy follow-up

The public suspended-account support intake no longer performs a pre-insert lookup that returned an existing request's reference and status solely from the submitted account email. That lookup could act as an email-based request-existence oracle even after the dedicated status action was removed. Intake now proceeds through the existing per-contact-email and per-account-email rate limits and does not disclose prior request state. CAPTCHA and trusted IP-based throttling remain outstanding launch protections.


## Additional payment-update authorization review

A read-only review of the live UPDATE policies found that the policies for `managed_sourcing_subscriptions` and `vehicle_promotions` constrained the row's review/payment state and proof-path prefix, but did not by themselves restrict which other columns the submitting customer could change. Unlike `managed_sourcing_requests`, these two tables had no BEFORE UPDATE trigger enforcing proof-only customer edits. This is a real defense-in-depth gap: a customer could attempt to change other fields while keeping the row inside the policy's WITH CHECK conditions.

Branch-only migration `20261201143000_harden_customer_payment_proof_updates.sql` adds SECURITY DEFINER BEFORE UPDATE guards with an empty search_path. For non-admin authenticated users, it permits only `proof_path` and `updated_at` changes while the row remains in the expected pending/submitted state, and enforces the user/id-specific storage path. Platform admins and trusted service-role operations retain their intended update path. The migration has NOT been applied to production or tested on an isolated database; it must remain a release blocker until validated in an isolated disposable environment and reconciled with migration history.


The same follow-up migration also adds two vehicle integrity guards after the live `vehicles` policies/triggers review: non-admin clients cannot set or extend `registration_expires_at` (a paid entitlement) on insert/update, and cannot reassign `organization_id` after registration. The existing insert policy already requires new vehicles to start with `payment_status='pending'` and a pending review state; the existing vehicle trigger also protects review/payment status changes. These new guards leave vehicle descriptive-field editing available while preserving paid expiry and organization ownership. They are branch-only and still require isolated database validation before release.


## Further UPDATE-policy review (2026-12-01)

A complete read-only pass over public UPDATE/ALL policies and relevant triggers identified the following status:

- `vehicle_payment_submissions` has no customer UPDATE policy; the live UPDATE path is restricted to platform administrators. This is intentional for the current manual review flow.
- `organizations_update_creator` allows the creator to update their organization row. Existing triggers already protect `organization_type` and `approval_status`, but did not explicitly protect the primary key and creator/creation metadata.
- Branch-only migration `20261201183000_harden_organization_record_identity.sql` adds a SECURITY DEFINER BEFORE UPDATE trigger with an empty search_path. It blocks customer-side changes to `id`, `created_by`, and `created_at`, while preserving the current admin workflow and normal organization detail edits. This migration has not been applied to production or validated on an isolated database.
- The live production catalog still shows the existing broad customer UPDATE policies for `rental_offers` and `vehicle_images`. The PR branch removes the customer UPDATE policies after confirming the current UI does not depend on direct row updates. Those branch changes are not active in production until a separately reviewed/reconciled release.
- `managed_sourcing_requests` has a live BEFORE UPDATE guard that limits company members to the quote-approval transition or payment-reference/proof fields, while admin/service-role paths remain separate. The row lifecycle guard separately prevents starting the search before payment/subscription requirements are met.
- Existing guards on company subscriptions, managed-sourcing subscriptions, vehicle promotions, vehicles, employee rental requests, notifications, notification preferences, company vehicle alerts, and push subscriptions are represented in branch-only migrations described above. None should be treated as active production protection until validated and released.

No write-path, payment, account deletion, or destructive operation was executed during this catalog review.


## Latest production UPDATE-policy confirmation (2026-12-01)

A fresh read-only query of the live `pg_policies` catalog confirms that these broad customer UPDATE policies are still present in production:

- `rental_requests`: `company members can update own requests`.
- `rental_offers`: `offer creators can update their offers`.
- `vehicle_images`: `vehicle_images_update_owner`.

The branch contains migrations that remove these three direct customer UPDATE policies after reviewing the current UI/RPC flows. They remain production-active until a reconciled and separately approved release. Do not describe these controls as already active on production.

The same live policy review confirms that customer proof-update policies on `managed_sourcing_requests`, `managed_sourcing_subscriptions`, and `vehicle_promotions` are distinct from platform-admin UPDATE policies. The latter two customer proof paths need the branch-only column guards already documented; the former has an existing lifecycle/proof guard.

No production policy or row was changed during this review.
