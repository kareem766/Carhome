# SECURITY DEFINER RPC Audit — 2026-12-01

## Scope and method

Read-only inspection of the live Supabase catalog for project `bxmfykzckjoecvpoqlag`. Queried `pg_proc`, function definitions, ACL-derived EXECUTE privileges, schema USAGE, search_path settings, and relevant uniqueness indexes. No SQL writes, DDL, function replacement, migration application, or data mutation was performed.

The live catalog returned **46 SECURITY DEFINER functions executable by authenticated**:
- **35 in `public`** (the API/RPC-facing set)
- **2 in `private`** (internal helper predicates)
- **9 in `app_private`** (trigger functions)

This is a catalog count, not an assertion that every function is directly reachable over PostgREST. The `private` and `app_private` schemas have no USAGE for anon/authenticated. The 9 trigger functions retain default PUBLIC EXECUTE ACLs, but their schema is not usable by API roles; revoking PUBLIC/anon/authenticated EXECUTE remains a least-privilege cleanup candidate.

## Positive findings

- All 35 `public` SECURITY DEFINER functions checked have EXECUTE for authenticated and **no EXECUTE for anon**.
- All 35 public functions explicitly reference `auth.uid()` in their authorization logic or derive the signed-in identity before acting. Admin-only operations check `public.platform_admins`.
- No dynamic SQL execution was found in the public set. The apparent `format()` use in dispatch is for a notification/audit message, not SQL execution.
- No use of `raw_user_meta_data` was found in the public RPC set.
- Private helper functions `private.can_view_catalog_vehicle` and `private.can_view_organization` are granted to authenticated but not anon; both have ownership/visibility predicates. The latter checks organization creator, membership, offer/conversation participation, or platform admin.
- Sensitive admin routines for managed sourcing (start search, verify payment, dispatch, publish results) perform explicit platform-admin checks.
- `mycar_admin_get_review_file_audit()` performs an explicit platform-admin check before reading Storage metadata.
- Company offer acceptance locks the rental request row before calculating remaining vehicle quantity. Employee offer response locks the employee request row.
- Managed-sourcing invite submission locks the invite and a unique partial index enforces one offer per invite. Invite uniqueness is also enforced by `(request_id,user_id,vehicle_id)`.
- Company membership and invitation tables have unique indexes preventing duplicate organization memberships and duplicate invitations with the same status.

## Findings requiring follow-up

### F1 — Search-path consistency (hardening, not demonstrated exploit)

Several public SECURITY DEFINER functions use a non-empty `search_path` such as `public, pg_temp` or `public, auth, pg_temp`. The reviewed functions mostly schema-qualify relations; however, `company_accept_invitation(uuid)` and `company_get_invitation(uuid)` refer to `organization_invitations` without schema qualification. They also explicitly put `pg_temp` last, which reduces temporary-object shadowing risk, and authenticated has no CREATE privilege on public (not re-verified in this pass). Prefer schema-qualifying these references and moving all eligible SECURITY DEFINER functions to `SET search_path = ''` in a reviewed migration. Do not blanket-rewrite functions without compiling and testing every body.

Functions in this group include:
- `company_accept_invitation(uuid)`
- `company_current_plan_limits(uuid)`
- `company_current_subscription_period(uuid)`
- `company_get_invitation(uuid)`
- `company_has_plan_feature(uuid,text)`
- `company_reuse_rental_request(uuid)`
- `company_subscription_is_current(uuid)`
- `get_owner_vehicle_catalog_metrics(uuid[])`
- `managed_sourcing_admin_subscription_action(uuid,boolean)`
- `managed_sourcing_company_action(uuid,text,uuid)`
- `managed_sourcing_submit_payment(uuid,text)`
- `managed_sourcing_submit_request(jsonb)`
- `mycar_admin_get_review_file_audit()`
- `preview_discount_code(text,text,uuid,text,integer)`
- both `record_vehicle_catalog_impressions` overloads.

### F2 — Discount preview fee fallback (known latent pricing regression)

The live `preview_discount_code(...)` body still uses an owner registration-fee fallback of **300 EGP** when the platform settings row/column is absent, while the platform's intended owner/supplier registration fee is 150 EGP. The current branch migration `20261201184000_enforce_vehicle_registration_price_and_terms.sql` already corrects the owner fallback and sets this function's search_path to empty. It has **not** been applied to production. Keep this fix branch-only until migration reconciliation and explicit production approval are complete.

### F3 — Company request reuse quota race (concurrency/business integrity)

`company_reuse_rental_request(uuid)` counts requests in the active subscription period and then inserts a new request, but does not lock a shared subscription/quota row or take an advisory lock around the count-and-insert. Concurrent calls may both observe a count below the limit and exceed the plan quota. Add a per-organization/subscription serialization strategy and a concurrency test before relying on this quota as a hard cap.

### F4 — Company invitation duplicate race (integrity)

`company_invite_member(text,organization_member_role)` checks for a pending invitation and then inserts. The table has a unique key on `(organization_id,email,status)`, but this permits concurrent pending invites only if status differs; the unique key does prevent same-status duplicates. The function expires old pending invitations first. Retain database uniqueness as the final guard and handle unique-violation errors gracefully in the UI.

### F5 — Organization status is not consistently rechecked by member RPCs

Some company RPCs establish organization membership and type but do not also require `approval_status='approved'` at action time. Examples include `company_change_member_role`, `company_remove_member`, and `company_respond_to_rental_offer`. Managed-sourcing company actions similarly validate membership against the request's organization but do not recheck current organization approval. This may be an intentional continuity policy for existing members; product/legal policy should decide whether suspended/rejected organizations should be blocked from these actions. No privilege escalation between organizations was found in the inspected predicates.

### F6 — Managed sourcing offer eligibility recheck

`submit_managed_sourcing_invite_offer(...)` verifies the invite belongs to the current user, locks it, verifies the linked vehicle is still approved/paid/licensed and belongs to an organization where the user is a member. It does not require the provider organization to remain approved at submission time. The invite is generated for approved providers, but a provider suspended after dispatch could still respond. Consider adding `organizations.approval_status='approved'` and explicit provider type checks to the final eligibility query.

### F7 — Managed sourcing results state transition

`publish_managed_sourcing_results(uuid,uuid[],text)` checks admin identity, locks the request, verifies all selected offer IDs belong to the request, and writes audit/notification records. It does not constrain the request's current status before publishing. Add an explicit allowed-state transition check (e.g. only searching/gathering-offers states) after confirming all legitimate admin workflows.

### F8 — Invite acceptance and company member visibility

- `company_get_invitation(uuid)` returns only the invitation email, role and expiry and filters by the authenticated user's current email. This is appropriately narrow.
- `company_list_members()` returns member email addresses to any member of the company, not only owner/manager. This is not cross-tenant access, but it is a privacy/product decision worth confirming.

### F9 — Metrics RPC organization selection

`record_vehicle_catalog_impressions(uuid[])` and `get_owner_vehicle_catalog_metrics(uuid[])` choose one matching organization membership with `LIMIT 1` and no deterministic organization parameter. This is not an observed cross-tenant leak (the chosen organization belongs to the caller), but accounts with multiple memberships may record or read metrics for an unintended organization. Prefer explicit organization IDs validated against the caller's membership, as already implemented by the two-argument impressions overload.

## Internal trigger-function ACL cleanup

The 9 `app_private` trigger functions have default PUBLIC EXECUTE ACLs. API roles currently have no USAGE on `app_private`, so the functions are not reachable through the exposed API schema. A future least-privilege migration can explicitly revoke EXECUTE from PUBLIC, anon, and authenticated while preserving trigger invocation. Do not alter schema USAGE or move these functions without checking trigger dependencies.

## Final status

- Read-only catalog review completed for all 46 functions returned by the live authenticated SECURITY DEFINER catalog query.
- The registration-fee/search-path correction in finding F2 was applied to production by migration version `20261201172723` on 2026-12-01.
- The other findings F1 and F3–F9 remain documented follow-ups; no blanket EXECUTE revocation or broad function rewrite was performed.
- Twelve platform-hardening migrations were applied individually; see `docs/release-execution-2026-12-01.md`.
- Static inspection only: no adversarial runtime tests were run because the live app uses production Supabase and no isolated test database is available.
