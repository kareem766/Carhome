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

A fresh, normalized comparison was run on 2026-12-01 using the exact Git tree at commit `4b5d6315cd35709267b0731300bf9a873dd2044c` and the live Supabase migration ledger. Both sides were normalized by removing a leading 12- or 14-digit timestamp prefix before comparing names. This correction is important because one remote ledger name itself contains an embedded timestamp (`20261106190000_support_center_tickets`), which otherwise produces a false mismatch.

| Measure | Count |
|---|---:|
| Live remote migration ledger | 184 |
| Branch SQL migration files | 119 |
| Names matching after normalization | 98 |
| Matching names with the same version | 25 |
| Matching names with different versions | 73 |
| Local-only names | 21 |
| Remote-only names | 86 |

The arithmetic reconciles: 98 + 86 = 184 remote entries; 98 + 21 = 119 local files.

### All 73 name matches with version mismatches

The local source file has the left-hand timestamp; the deployed ledger has the right-hand version. The normalized migration name is identical in both.

| Local version | Migration name | Remote version |
|---|---|---|
| `20261024000200` | `account_details` | `20261023233901` |
| `20261024000200` | `allow_org_creator_to_read_before_membership` | `20261024003646` |
| `20261024000300` | `company_logo` | `20261024004106` |
| `20261024000300` | `vehicles_requests_offers` | `20261023233950` |
| `20261024000400` | `supplier_fleet_vehicle_count` | `20261024100254` |
| `20261024000500` | `grant_platform_owner_admin` | `20261024111504` |
| `20261024000500` | `vehicle_payment_review` | `20261023234006` |
| `20261024000600` | `internal_messaging` | `20261023234010` |
| `20261024000700` | `platform_admin_organizations` | `20261024123828` |
| `20261024000800` | `platform_admin_profiles` | `20261024183353` |
| `20261024000900` | `platform_admin_rental_workflows` | `20261024183925` |
| `20261024001100` | `vehicle_image_visibility` | `20261024193754` |
| `20261024195000` | `platform_owner_settings` | `20261024194433` |
| `20261024200000` | `platform_subscription_plans` | `20261024195457` |
| `20261024213000` | `catalog_direct_chat_advertising` | `20261025055159` |
| `20261025000100` | `vehicle_gps_availability` | `20261025092254` |
| `20261025000200` | `gps_legacy_unknown` | `20261025092510` |
| `20261025000300` | `partner_logo_ticker` | `20261025103607` |
| `20261030000100` | `platform_admin_vehicle_image_delete` | `20261031103335` |
| `20261030000200` | `automatic_user_notifications_and_expiry_reminders` | `20261030205311` |
| `20261030000300` | `notify_admin_edits_and_fix_cairo_expiry_dates` | `20261030205512` |
| `20261031140000` | `managed_sourcing_company_payment_submission` | `20261031115747` |
| `20261101000100` | `fix_rental_offer_notification_type` | `20261031231404` |
| `20261103012000` | `scope_company_employee_rpcs` | `20261103142002` |
| `20261103024000` | `company_respond_to_rental_offer` | `20261103142029` |
| `20261105000100` | `route_offer_status_notifications` | `20261105065147` |
| `20261105120000` | `add_vehicle_license_expiry_date` | `20261105081712` |
| `20261106090000` | `employee_monthly_driver_requests` | `20261105081718` |
| `20261106140000` | `notify_admin_account_type` | `20261106165449` |
| `20261106190000` | `support_center_tickets` | `20261106170904` |
| `20261106200000` | `legal_consent_audit` | `20261106173021` |
| `20261107090000` | `notification_channel_preferences` | `20261106193213` |
| `20261107093000` | `notification_delivery_dispatch` | `20261106193227` |
| `20261107140000` | `show_employee_requests_to_approved_fleet_suppliers` | `20261107161154` |
| `20261107153000` | `fleet_suppliers_view_all_open_company_requests` | `20261107162233` |
| `20261107180000` | `preserve_accepted_rental_offer_history` | `20261107172502` |
| `20261107183000` | `restrict_accepted_offer_history_read_access` | `20261107172729` |
| `20261108140000` | `premium_advertising_catalog_slot` | `20261108112924` |
| `20261109100000` | `notify_owner_when_admin_removes_advertisement` | `20261108220615` |
| `20261109101500` | `enable_yearly_company_subscriptions` | `20261109111145` |
| `20261109120000` | `prevent_duplicate_pending_vehicle_promotions` | `20261109072657` |
| `20261109150000` | `ad_upgrade_credit_and_queued_activation` | `20261109072703` |
| `20261109180000` | `track_previous_vehicle_ad_payments` | `20261109074441` |
| `20261109190000` | `allow_internal_vehicle_status_workflow_updates` | `20261109075232` |
| `20261109200000` | `fix_admin_published_advertisement_actions` | `20261109081748` |
| `20261110090000` | `snapshot_advertising_plan_terms` | `20261109083851` |
| `20261110180000` | `enforce_free_company_tier_limits` | `20261110205132` |
| `20261110180001` | `revoke_company_quota_trigger_rpc_access` | `20261110205303` |
| `20261111082140` | `supplier_catalog_impression_metrics` | `20261111082019` |
| `20261111110000` | `vehicle_review_feedback` | `20261111083506` |
| `20261111120000` | `vehicle_review_timeline` | `20261111084501` |
| `20261111200000` | `vehicle_catalog_impression_metrics` | `20261111065327` |
| `20261114193000` | `managed_sourcing_invitation_dispatch_results` | `20261114194717` |
| `20261114195500` | `managed_sourcing_subscription_start_search` | `20261114195206` |
| `20261114233000` | `managed_sourcing_company_fee_notifications` | `20261114213437` |
| `20261115000000` | `fix_managed_sourcing_arabic_model_matching` | `20261114224347` |
| `20261115090000` | `managed_sourcing_notification_deep_links` | `20261114214601` |
| `20261115191000` | `fix_managed_sourcing_company_result_notifications` | `20261115071140` |
| `20261115191100` | `allow_managed_sourcing_results_notification_type` | `20261115071153` |
| `20261115192000` | `notify_vehicle_owner_when_company_sends_message` | `20261115071826` |
| `20261115194500` | `realtime_employee_offer_messages_and_notifications` | `20261115075222` |
| `20261115200000` | `restrict_employee_offer_message_trigger_execute` | `20261115075238` |
| `20261120000100` | `fleet_supplier_catalog_vehicle_conversations` | `20261120203817` |
| `202611200001` | `public_suspended_account_support` | `20261120190253` |
| `20261120000200` | `fleet_supplier_single_owner_notification` | `20261120204251` |
| `20261120160000` | `platform_promo_slides` | `20261120132452` |
| `20261122030500` | `fix_company_rental_request_rls_recursion` | `20261122012715` |
| `20261122031500` | `fix_company_yearly_subscription_insert_policy` | `20261122012717` |
| `20261122033000` | `fix_company_rental_award_quantity_and_notifications` | `20261122012719` |
| `20261123150000` | `align_vehicle_offer_eligibility_with_catalog` | `20261123091007` |
| `20261124020000` | `harden_managed_sourcing_subscription_usage` | `20261124001045` |
| `20261130120000` | `unified_service_payment_proofs` | `20261130214049` |
| `20261201090000` | `unified_company_subscription_review_routing` | `20261130222425` |

The remaining 25 normalized-name matches have the same local and remote version. They require content/effect validation, but do not have a filename-version mismatch.

### All 19 local-only files

- `20261024000100_vehicle_images.sql`
- `20261024000400_open_requests_policy.sql`
- `20261024001000_private_payment_proofs.sql`
- `20261108190000_allow_approved_owners_view_all_employee_requests.sql`
- `20261115010000_preview_managed_sourcing_eligibility.sql`
- `202611200002_prevent_duplicate_suspended_account_reviews.sql`
- `20261120215400_unify_vehicle_registration_fee_at_150_egp.sql`
- `20261123010000_create_homepage_banners.sql`
- `20261123120000_extend_promo_slide_audiences.sql`
- `20261201121800_harden_company_subscription_updates.sql`
- `20261201143000_harden_customer_payment_proof_updates.sql`
- `20261201160000_harden_employee_request_cancellation.sql`
- `20261201163000_harden_notification_customer_updates.sql`
- `20261201170000_harden_notification_preferences_and_company_alert_updates.sql`
- `20261201173000_remove_direct_customer_rental_request_updates.sql`
- `20261201180000_remove_direct_customer_rental_offer_updates.sql`
- `20261201181000_harden_push_subscription_identity.sql`
- `20261201182000_remove_direct_vehicle_image_updates.sql`
- `20261201183000_harden_organization_record_identity.sql`
- `20261201184000_enforce_vehicle_registration_price_and_terms.sql`
- `20261201185000_enforce_unique_active_suspended_account_reviews.sql`

The first nine are legacy/non-hardening migrations. The final twelve are branch-only security/payment hardening migrations. None of these twelve hardening migrations has been applied to production.

### All 86 remote-only ledger entries

- `20261023224524` — `identity_organizations`
- `20261023234027` — `vehicle_admin_function_execute_hardening`
- `20261023235545` — `fix_organizations_rls_recursion`
- `20261023235904` — `vehicle_images_storage`
- `20261024184427` — `create_private_payment_proofs_bucket_and_policies`
- `20261026062042` — `organization_approval_workflow`
- `20261026064102` — `add_vehicle_registration_fee_settings`
- `20261026065006` — `20261026120000_create_company_subscriptions`
- `20261026101113` — `20261026133000_create_platform_banners`
- `20261026101422` — `20261026143000_create_platform_notifications`
- `20261026132201` — `commercial_readiness_security_expiry_gates`
- `20261026132230` — `fix_vehicle_visibility_for_owner_renewals`
- `20261026132318` — `enforce_pending_organization_creation`
- `20261026132411` — `company_subscription_purchase_and_payment_settings`
- `20261026132631` — `protect_expired_vehicle_images_and_conversations`
- `20261026133355` — `make_company_subscription_gate_configurable`
- `20261027025640` — `realtime_workflow_notifications`
- `20261027070705` — `managed_sourcing_service`
- `20261027071402` — `managed_sourcing_subscriptions_and_private_notes`
- `20261027071743` — `managed_sourcing_action_notifications`
- `20261027071839` — `managed_sourcing_foreign_key_indexes`
- `20261030102451` — `add_missing_foreign_key_indexes_commercial_readiness`
- `20261030103147` — `restrict_platform_settings_and_add_public_view`
- `20261030103229` — `make_public_settings_view_security_invoker`
- `20261030103248` — `include_maintenance_flag_in_public_settings_view`
- `20261030103458` — `enforce_rental_offer_update_roles`
- `20261030103512` — `restrict_rental_offer_trigger_function_execution`
- `20261030183217` — `secure_admin_notification_broadcast_rpc`
- `20261030183328` — `make_admin_broadcast_rpc_invoker_safe`
- `20261030183419` — `optimize_auth_rls_policy_initplans`
- `20261030191925` — `allow_pending_provider_orgs_to_register_vehicles`
- `20261030195702` — `expose_platform_payment_details`
- `20261030201304` — `admin_managed_account_password_guard`
- `20261031213608` — `expose_public_managed_sourcing_payment_details`
- `20261031214532` — `add_managed_sourcing_transfer_date`
- `20261031214828` — `notify_admin_for_all_review_required_submissions`
- `20261031214858` — `fix_admin_review_notification_actor_mapping`
- `20261031214951` — `align_admin_notification_types_with_allowed_values`
- `20261031220931` — `fix_company_catalog_vehicle_visibility_rls`
- `20261031225435` — `add_company_vehicle_offer_submission`
- `20261031230212` — `notify_vehicle_provider_when_company_submits_offer`
- `20261031230238` — `fix_vehicle_offer_notification_label_year_column`
- `20261031230521` — `notify_company_when_vehicle_owner_replies`
- `20261102015203` — `service_provider_submissions`
- `20261102164027` — `discount_codes_and_redemptions`
- `20261102164047` — `discount_code_preview_rpc`
- `20261102164313` — `fix_discount_trigger_user_resolution`
- `20261102170318` — `allow_discounted_vehicle_payment_amounts`
- `20261102170843` — `fix_discount_redemption_trigger_field_resolution`
- `20261102224318` — `restrict_trigger_function_execution`
- `20261102232142` — `secure_managed_sourcing_lifecycle`
- `20261102232226` — `harden_managed_sourcing_payment_and_transitions`
- `20261103003944` — `company_employee_membership_management`
- `20261103004038` — `secure_company_invitation_preview`
- `20261103142107` — `notify_offer_provider_on_company_response`
- `20261103142155` — `avoid_duplicate_rental_offer_notifications`
- `20261103154310` — `fix_company_invitation_email_validation`
- `20261105191031` — `preserve_history_when_deleting_accounts`
- `20261105205006` — `employee_republish_cancelled_requests`
- `20261108075412` — `enforce_company_subscription_30_day_term`
- `20261108075421` — `secure_company_subscription_entitlement_lookup`
- `20261108075657` — `add_company_subscription_transfer_date`
- `20261108075827` — `enforce_company_monthly_request_plan_limits`
- `20261108075836` — `fix_monthly_request_limit_policy_jsonb_lookup`
- `20261108080053` — `add_company_subscription_payment_method`
- `20261108205346` — `allow_approved_individual_owners_view_all_employee_requests`
- `20261108211741` — `allow_public_settings_view_to_read_safe_payment_fields`
- `20261109193408` — `allow_read_access_to_active_company_subscription_plans`
- `20261109212524` — `harden_public_platform_settings_cache_view`
- `20261109212609` — `harden_public_payment_rpc_and_add_fk_indexes`
- `20261109212659` — `optimize_discount_code_rls_initplans`
- `20261109212818` — `publish_approved_service_providers_to_directory`
- `20261114182026` — `add_missing_foreign_key_indexes`
- `20261114182308` — `remove_redundant_permissive_select_policies`
- `20261114184810` — `add_managed_sourcing_subscription_transfer_date`
- `20261114214914` — `allow_managed_sourcing_action_notification_types`
- `20261114220354` — `allow_managed_sourcing_company_quote_approval`
- `20261119095022` — `record_catalog_impressions_for_explicit_viewer_org`
- `20261120222656` — `unify_vehicle_registration_fee_default_150_egp`
- `20261121113553` — `allow_platform_admin_service_role_company_member_creation`
- `20261122002441` — `add_support_phone_and_set_owner_fee_150_egp`
- `20261122002452` — `expose_support_phone_in_public_platform_settings`
- `20261122002517` — `secure_public_platform_settings_view`
- `20261123000209` — `create_platform_homepage_banners`
- `20261123013112` — `allow_company_promo_audience`
- `20261123013453` — `allow_company_employee_promo_audience`

The Supabase migration-list API exposes only each remote migration's version and name, not its original SQL body. The connected Supabase tools do not provide a migration-source download/export operation. Therefore, the 86 remote-only entries cannot be content-compared byte-for-byte from the available remote source. Their deployed effects can be inspected in the live catalog, but catalog state alone cannot reconstruct the original migration SQL or prove which historical migration introduced an object. This is the remaining hard limit on a truly complete source-to-source reconciliation.

### Semantic review of the nine legacy local-only files

| Local file | Candidate remote history | Live catalog evidence | Reconciliation status |
|---|---|---|---|
| `vehicle_images` | `20261023235904 vehicle_images_storage` | Table, RLS, private bucket, and SELECT/INSERT/UPDATE/DELETE metadata/storage policies exist. Customer UPDATE policy still exists in production. | Strong structural match; current state includes later changes, not proof of identical SQL. Branch-only migration removes direct customer UPDATE. |
| `open_requests_policy` | No single remote name confidently maps to it | The exact policy name is absent. Production has separate fleet-wide-open and approved-provider matching SELECT policies; the latter is more restrictive than the old all-open policy. | Superseded/evolved behavior likely; do not reapply the old broad policy. |
| `private_payment_proofs` | `20261024184427 create_private_payment_proofs_bucket_and_policies` | Bucket is private with the expected 5 MB and MIME settings; upload policy and owner/admin read policy are present (read policy is also used by newer service-payment flows). | Strong structural match; not proof of identical SQL. |
| `allow_approved_owners_view_all_employee_requests` | `20261108205346 allow_approved_individual_owners_view_all_employee_requests` | The approved-provider SELECT policy is present with the expected owner/fleet/admin/employee branches. | Strong semantic match; names differ. |
| `preview_managed_sourcing_eligibility` | Possibly bundled into `20261027070705 managed_sourcing_service`; no exact remote name | Function exists; its current `pg_get_functiondef` matches the local function body, including admin authorization and eligibility filtering. | Function body confirmed in live catalog; original migration provenance remains unproven. |
| `prevent_duplicate_suspended_account_reviews` | No candidate remote ledger entry found | Expected unique partial index is absent. There are currently zero active support-review accounts and zero duplicate active accounts, so there is no existing conflicting data, but the uniqueness guard is not active. | Not applied / not equivalent in current catalog. |
| `unify_vehicle_registration_fee_at_150_egp` | `20261120222656 unify_vehicle_registration_fee_default_150_egp` | `amount_egp` default is 150. The local migration's period-matching check constraint is absent; current generic positive-amount constraint remains. Seven payment rows were checked; none violates the 150/300-per-period historical allowance. | Partial match only; do not recreate the old check without reviewing later discount/period migrations. |
| `create_homepage_banners` | `20261123000209 create_platform_homepage_banners` | Table, RLS, and matching-account/admin policies exist. Default audience remains individual owner + fleet supplier, matching this local migration. | Strong structural match; source identity not proven. |
| `extend_promo_slide_audiences` | `20261123013112 allow_company_promo_audience` and `20261123013453 allow_company_employee_promo_audience` | Check constraint permits all five roles. Current column default remains only individual owner, fleet supplier, and employee; company/company_employee are not in the default. | Constraint effect present, default effect absent/overridden; inspect later changes before any correction. |

### Filename defects and version collisions

Four local version prefixes are duplicated:

- `20261024000200`: `account_details`, `allow_org_creator_to_read_before_membership`.
- `20261024000300`: `company_logo`, `vehicles_requests_offers`.
- `20261024000400`: `open_requests_policy`, `supplier_fleet_vehicle_count`.
- `20261024000500`: `grant_platform_owner_admin`, `vehicle_payment_review`.

Two files have 12-digit rather than 14-digit prefixes:

- `202611200001_public_suspended_account_support.sql`.
- `202611200002_prevent_duplicate_suspended_account_reviews.sql`.

### Reconciliation decision

- Do not rename or renumber the 73 mismatched files yet. A same-name match is not proof that the SQL body in Git is the same body that ran remotely; changing the timestamp can falsely mark changed SQL as already applied.
- Do not apply the 21 local-only files as a batch. The nine legacy files have mixed outcomes documented above; the twelve hardening files are intentionally branch-only and require isolated validation.
- Do not run `db push`, `migration repair`, or manually insert/update migration ledger rows.
- To close the remaining source-to-source gap, the exact original SQL for the 86 remote-only migrations and the 73 version-mismatched migrations must be recovered from the deployment source/history or the original migration repository. That SQL is not exposed by the available Supabase migration-list API. Without it, any claim of byte-for-byte full reconciliation would be false.
- The live schema has been inspected read-only. No production migration, policy, row, payment, or account was changed during this reconciliation.

## Additional live security and payment review (2026-12-01)

### Customer UPDATE policy and storage review

A fresh read-only inventory of production `pg_policies` confirms the branch-only changes have not altered production. The following broad customer UPDATE policies are still active in production and are addressed by branch migrations:

- `rental_requests`: `company members can update own requests` — removed in branch because the UI creates requests and the supported company decision path is the validated `company_respond_to_rental_offer` RPC.
- `rental_offers`: `offer creators can update their offers` — removed in branch because supplier offers are submitted by INSERT and company accept/reject runs through the validated RPC.
- `vehicle_images`: `vehicle_images_update_owner` — removed in branch because the UI does not update image metadata rows directly.

Other customer UPDATE paths have been reviewed against their current UI/workflow and are covered by branch triggers already listed above: company subscription proof attachment; managed-sourcing request/subscription proof and payment submission; vehicle promotion proof; employee request cancellation; notification read state/preferences; company vehicle alert filters; push subscription refresh; and organization record identity. The profile self-update policy exposes only profile columns (`display_name`, `avatar_path`, `locale`, `phone`, `contact_email`, `address`) and the table has no role, admin, payment, or entitlement columns. Payment proof objects have no customer UPDATE policy; customer deletion is restricted to their own still-pending proof paths. Organization-logo object updates are restricted to the authenticated user's own first-level storage folder.

### Server-authoritative vehicle registration price and duration

The live platform settings row currently has owner and fleet-supplier monthly registration fees both set to 150 EGP. However, the owner fee column's database default is still 300 EGP, and both live server-side pricing functions (`apply_discount_code_to_payment` and `preview_discount_code`) still use 300 as the owner fallback if the setting is NULL. The current UI offers only 1, 3, 6, and 12 months, while the live database constraint allows any integer from 1 through 24.

Two branch-only migrations were added/confirmed to close these gaps:

- `20261201184000_enforce_vehicle_registration_price_and_terms.sql`: changes the owner fee column default and both server-side owner fee fallbacks to 150 EGP; restricts `vehicle_payment_submissions.period_months` to 1, 3, 6, or 12. The function definitions were sourced from the live catalog and changed only at the owner-fee fallback. The live settings row already equals 150, and all seven existing vehicle-payment rows use period 1, so the new check has no existing-row conflicts.
- `20261201185000_enforce_unique_active_suspended_account_reviews.sql`: adds a unique partial index on normalized account email for `open`/`in_progress` public suspended-account review requests. The live table currently has two closed requests for one email and no active duplicate; the partial index does not block the closed history.

Read-only payment data check: `vehicle_payment_submissions` has 7 rows, all positive amounts, 3 non-pending reviews, and all current periods equal 1; `company_subscriptions` has 1 row with a positive amount; `managed_sourcing_subscriptions` currently has 0 rows. The live vehicle-payment INSERT policy binds the submitter to the vehicle creator and organization membership, forces pending review state, and leaves reviewer fields NULL. A BEFORE INSERT pricing trigger recomputes the original/final amount from the server-side plan/settings and discount code, so the submitted amount is not trusted as the price source.

### SECURITY DEFINER RPC review

The latest live catalog contains 35 public SECURITY DEFINER functions executable by `authenticated`. None is executable by `anon`, and all 35 function definitions contain an `auth.uid()`-based authentication check. The exposed RPCs were reviewed by category: company invitation/team RPCs bind to the caller's company membership or invitation email; plan/feature functions constrain results to platform admins or members of the supplied organization; managed-sourcing admin RPCs check platform-admin identity; customer managed-sourcing RPCs bind to the caller's company/request; vehicle catalog metrics/impression RPCs require authenticated organization membership; and the review-file audit RPC checks platform-admin identity. These are intentionally callable authenticated RPCs, so revoking all authenticated EXECUTE grants would break platform workflows. The Supabase linter warning remains recorded for continued function-by-function authorization review.

The live database also confirms `authenticated` and `anon` cannot CREATE objects in `public`, `auth`, or `storage`, reducing search-path object-shadowing risk for the existing exposed functions that use a fixed `public, auth, pg_temp` search path. Do not mass-rewrite their search paths without reviewing each function's unqualified references.

### Supabase advisor snapshot

- Security critical findings: 0.
- Health warning findings: 0.
- Security warning findings include leaked-password protection disabled, 35 authenticated SECURITY DEFINER RPCs, and the `pg_net` extension installed in the `public` schema. The extension was not moved because changing its schema without tracing all dependent functions/triggers could disrupt runtime behavior.
- Performance warning findings include 44 multiple-permissive-policy combinations. Many are intentional combinations of a narrowly scoped customer policy with an admin `ALL` policy; consolidate only after proving access equivalence.

Leaked-password protection is still disabled. The connected Supabase tools do not expose the Auth security-settings mutation needed to enable it, so it has not been changed. This remains a dashboard configuration task before launch.

### Suspended-account support intake status

The production Edge Function `public-suspended-account-support` is version 2. Its deployed code rate-limits by `contact_email` only. The branch source adds an additional `account_email` limit and keeps email-based status lookup disabled, but that branch code is not deployed. No trusted IP-based throttling or CAPTCHA is present yet; do not claim abuse protection is complete. The unique active-review index is also branch-only and has not been applied to production.

### Release boundary

All new SQL migrations above remain branch-only. No production SQL, policy, data, payment, Auth setting, or Edge Function was changed during this review. The live checks were read-only. The migrations have not been executed against an isolated disposable database; because no paid Supabase branch/test project is available and the user declined creating one, they must remain unapplied until a safe validation route is available. The Vercel Preview shares the production Supabase project and must not be used for write or destructive testing.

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


## Expanded account-deletion preview audit (2026-12-01)

The branch-only `delete_preview` action was expanded after another live read-only catalog pass:

- It now checks 62 public reference columns across account, organization, employee, notification, support, payment, vehicle, review, and sourcing tables. All 62 table/column pairs were checked against live `information_schema.columns`; no missing column was found.
- It classifies references by their live foreign-key action: `CASCADE`, `SET NULL`, the `managed_sourcing_requests.results_published_by` `NO ACTION` blocker, and two non-FK retention references (`legal_consent_audit.user_id` and `deleted_account_archives.user_id`).
- It reports nonzero reference counts and the exact blocking-reference counts in the admin preview UI. It batches the read-only count requests in groups of eight rather than issuing all checks concurrently.
- It deliberately does not query `storage.objects` through PostgREST because the Storage schema is not guaranteed to be exposed through the normal client API. The preview explicitly states that storage ownership/path inventory is not included and must be performed separately through an authorized Storage Admin route. This avoids making the preview fail because of an unsupported schema REST request.
- The live `managed_sourcing_requests.results_published_by` NO ACTION FK currently has zero non-null rows. The live `legal_consent_audit` table contains 7 rows and `deleted_account_archives` contains 4 rows; both are retained UUID references without an Auth FK and must be included in any eventual privacy/retention plan.

The preview remains explicitly `preview_only=true`, `can_execute=false`, and `scope_complete=false`. It is still not a complete deletion preflight: Auth-internal records, storage objects and path variants, free-text/JSON references, organization/vehicle dependent data, and a durable archive/job ledger still require separate inventory and a tested atomic deletion design. No account was deleted and no Edge Function was deployed.

A dedicated CI workflow now runs `deno check index.ts` and a static Deno test for the deletion guard. Both passed on the latest checked run. The test verifies exactly one `delete` action branch exists, returns HTTP 409 before any write, and contains no database/Auth deletion calls. The frontend production build was still running at the time of this documentation update.


### Production delete-action guard confirmation

The deployed `admin-managed-accounts` Edge Function is version 35. Its live source contains an explicit `delete` action guard that immediately returns HTTP 409 before the legacy deletion block. The legacy block remains in the deployed source after that unconditional return, so it is unreachable through this action as currently deployed. The branch version keeps the same fail-closed HTTP 409 response and removes the unreachable legacy delete block entirely. The new static test protects that invariant. No Edge Function was deployed during this work.
