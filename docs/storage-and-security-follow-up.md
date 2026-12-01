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
