# My Car storage and database security follow-up

Date: 2026-12-01
Scope: read-only live catalog and Storage metadata inspection for Supabase project bxmfykzckjoecvpoqlag. This document records findings only; it does not apply changes.

## Storage inventory (live, read-only)

| Bucket | Visibility | Objects |
|---|---|---:|
| organization-logos | private | 0 |
| payment-proofs | private | 3 |
| platform-assets | public | 27 |
| vehicle-images | private | 16 |
| **Total** | | **46** |

All 46 objects have a non-null Storage owner_id. The owner/path inventory was aggregated without exposing user identifiers or object paths. The bucket-level object counts are a snapshot and can change.

Storage RLS currently has 17 policies: 5 DELETE, 5 INSERT, 5 SELECT, and 2 UPDATE. The named DELETE policies are:
- organization logos: own folder
- service payment proofs: own proof
- platform assets: platform admins
- vehicle image objects: platform admins and vehicle owner
- vehicle image objects: owner-scoped delete

INSERT policies bind payment proofs and vehicle images to the authenticated user and the related business record; service payment proofs also validate the pending payment record and expected folder layout. SELECT policies keep payment proofs and vehicle images private to owners/admins/authorized catalog viewers; platform-assets is publicly readable by design. These predicates should be retained in any deletion implementation.

### Account-deletion impact

The deletion preview must not assume Storage is empty. A live inventory found 19 objects in private account/business buckets (3 payment proofs + 16 vehicle images), plus 27 public platform assets. Before any account deletion, build a server-side, admin-authorized Storage inventory that resolves both owner_id and all known path prefixes against the user, organizations, vehicles, payment submissions, promotions, and sourcing records. Do not delete shared platform assets or business evidence simply because a creator account is removed. Prefer retention/anonymization for payment and review evidence; define an explicit policy for user-uploaded vehicle photos and organization logos.

The current branch preview is still explicitly incomplete and does not scan Storage. This inventory does not make the preview executable.

## Public-table DELETE policy review

The live public schema has 7 DELETE policies:
- company owners may delete their own plan vehicle alerts
- platform admins may delete managed-sourcing actions, managed-sourcing subscriptions, and subscription plans
- users may delete their own push subscriptions
- vehicle owners may delete their own vehicle image metadata
- vehicle owners may delete their own vehicles

The vehicle and image delete policies need lifecycle review against payment, promotion, offer, conversation, and review history. Existing foreign-key cascades mean deleting a vehicle can remove dependent commercial records. Keep this separate from account deletion; do not remove these policies without first replacing legitimate product workflows.

## SECURITY DEFINER search_path review

The live catalog contains SECURITY DEFINER functions that use an explicit but non-empty search_path including public (and in some cases auth/storage and pg_temp). Examples include company invitation functions, plan entitlement lookups, discount preview, and the admin review-file audit function. These functions are not automatically exploitable merely because the path is non-empty: their bodies and grants must be reviewed individually. However, public-schema name shadowing and pg_temp precedence require careful hardening.

The admin review-file audit function checks platform_admins before returning file metadata. Company invitation and entitlement functions perform user/organization checks. The discount preview function uses fully qualified public tables in its body but still has a non-empty path. Do not blanket-change search_path: some functions use unqualified relations and would fail or change semantics if the path were emptied. For each candidate, fully qualify all relations/functions/types, set a fixed minimal path (ideally empty or pg_catalog only with explicit auth/storage qualification), and re-check EXECUTE grants before deploying.

A live catalog scan found no SECURITY DEFINER function in public executable by anon. Several are executable by authenticated users and rely on in-function authorization; these need function-by-function authorization review, not a blanket revoke.

## Migration source recovery

A targeted GitHub commit search for the known account-history migration subject returned no matching commit. Earlier tree/history inspection still cannot recover the SQL source for the 86 remote-only ledger entries. Do not recreate those migrations from names or current schema state, and do not rename the 73 same-name/different-version files without source-to-source comparison.

## Safety boundary

- No Storage object, table row, account, or payment record was changed.
- No SQL DDL, migration, policy, or function was applied.
- No Edge Function was deployed.
- No PR merge or production deployment was performed.
- The account-deletion preview remains preview-only and incomplete; do not expose an executable delete action until Storage, durable history, free-text/JSON references, and an atomic retention-aware deletion design have been tested in an isolated environment.


## Security Advisor and function review (live, read-only)

The Supabase Security Advisor snapshot returned:
- 35 SECURITY DEFINER functions callable by authenticated users; none of the scanned SECURITY DEFINER functions was executable by anon.
- 5 RLS-enabled tables with no user policies. Live grants show anon/authenticated have no SELECT privilege on these tables; service_role has SELECT. They are internal tables (password-management metadata, alert-match cache, deletion archive, notification outbox, catalog impressions). This is not a user-facing RLS bypass; retain the restricted grants and verify write grants separately when changing them.
- 1 extension warning: pg_net is installed in public. Do not move it blindly; extension relocation can break dependencies and scheduled/network jobs. Inspect extension support and dependent objects before any migration.

The only public view found is public_platform_settings, and it has reloption security_invoker=true. It is SELECT-granted to anon and authenticated; review its selected columns and underlying RLS/grants whenever its schema changes.

### SECURITY DEFINER callable by authenticated

The advisor reports 35 functions exposed as authenticated RPC endpoints. The scan found zero anon execution grants. Many are intentional application RPCs and include auth.uid()/organization membership or platform-admin checks in the function body. They must not be blanket-revoked because the UI depends on them. The following classes are particularly sensitive and remain subject to per-function review:
- company invitations and membership administration
- rental-offer and vehicle-offer transitions
- managed-sourcing dispatch, payment verification, and result publication
- vehicle update and catalog metrics/impression endpoints
- admin review-file audit and discount-code preview

A read-only source review confirmed explicit identity/role checks in representative high-impact functions (managed-sourcing dispatch/result publication, company invitation/membership functions, and company vehicle offers). Continue reviewing every remaining RPC, including boundary cases, membership ambiguity, argument ownership, and concurrency. No live function grants were changed.

### Registration fee consistency finding

Live values in platform_settings are currently 150 EGP for both owner and fleet-supplier vehicle registration. However, the live owner-fee column default remains 300, and the currently deployed preview_discount_code function still has a COALESCE fallback of 300. That is a latent regression if the setting is absent or a row is recreated.

The existing branch migration 20261201184000 already corrects both:
- owner_vehicle_monthly_fee_egp default becomes 150
- the discount preview and payment trigger fallback use 150 for owners
- allowed registration periods are constrained to 1, 3, 6, or 12 months

Migration 20261201172723 was applied to production on 2026-12-01 after live preflight confirmed all seven existing vehicle payment rows use period_months=1, the owner fee setting is 150 EGP, and the required relations/columns exist. It changes the owner fee column default to 150, constrains registration terms to 1/3/6/12 months, and replaces apply_discount_code_to_payment() and preview_discount_code() with schema-qualified implementations using an empty search_path. No existing payment rows were rewritten.

### View and internal-table findings

- public_platform_settings is already security_invoker=true.
- The five RLS-enabled/no-policy tables are not granted to anon or authenticated; service_role has SELECT. Their policy-free status is intentional for internal server-side use unless application grants change.
- pg_net in public remains an advisor warning requiring dependency-aware review.

## Verification and safety boundary

- The live inspection was read-only.
- Branch migration 20261201184000 was updated to pin two SECURITY DEFINER functions to an empty search_path; the change is not deployed.
- No account, payment, Storage object, row, production function, grant, extension, policy, or schema was changed.
- No migration was applied, no Edge Function was deployed, and no PR was merged.


## Production application — 2026-12-01

The 12 platform-hardening migrations were applied individually through the Supabase migration API after read-only preflight. The production migration ledger assigned versions 20261201172652 through 20261201172727; repository filenames were subsequently aligned to those exact versions to avoid reapplying them through the CLI. Preflight confirmed all referenced columns exist, all seven vehicle-payment rows use a permitted one-month term, there are no duplicate active suspended-account review emails, and the three targeted broad UPDATE policies existed before removal. The production post-check is recorded in `docs/release-execution-2026-12-01.md`.

The historical migration archive mismatch remains: 86 remote-only ledger entries and 73 same-name version mismatches are not fully source-reconciled. No `migration repair` or `db push` was run. This is a repository-history maintenance issue and does not reverse the 12 individually applied production migrations.
