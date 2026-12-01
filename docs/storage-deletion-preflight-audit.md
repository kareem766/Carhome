# My Car storage deletion preflight audit

Date: 2026-12-01  
Scope: read-only SQL inspection of Supabase Storage metadata and public table references in project `bxmfykzckjoecvpoqlag`. This is a supplemental inventory for the account-deletion design; it is not an executable deletion plan.

## Safety

- All queries were read-only.
- No Storage object, user, vehicle, payment, or database row was changed or deleted.
- The production account-deletion Edge Function remains fail-closed.
- The branch-only `delete_preview` action is still not deployed. Its `storage_scan_status` remains not-scanned until an authorized Storage Admin inventory is implemented and safely wired into the preview.

## Live bucket configuration

| Bucket | Visibility | Size limit | Allowed types | Current objects |
|---|---|---:|---|---:|
| `payment-proofs` | Private | 5 MB | JPEG, PNG, WebP, PDF | 3 |
| `vehicle-images` | Private | 8 MB | JPEG, PNG, WebP | 16 |
| `platform-assets` | Public | 2 MB | PNG, JPEG, WebP, SVG, ICO | 27 |
| `organization-logos` | Private | 2 MB | PNG, JPEG, WebP | 0 |

All 46 current objects have non-null `owner_id` and `owner` metadata. The Storage `owner` UUID resolves to a current Auth user for all 3 payment-proof objects and all 27 platform assets. For vehicle images, 16 objects are owned by 6 distinct Storage owner UUIDs; only 2 of those distinct UUIDs currently resolve to Auth users, and 8 objects have a null or non-resolving Auth owner. This is a metadata observation only; it does not establish that these files are safe to delete.

## Reference reconciliation

### Payment proofs

- `vehicle_payment_submissions`: 7 rows total; 3 have `proof_path`; all 3 paths match an existing `payment-proofs` object; 0 missing objects.
- All 3 current `payment-proofs` objects are linked to `vehicle_payment_submissions`.
- `company_subscriptions`, `managed_sourcing_requests`, `managed_sourcing_subscriptions`, and `vehicle_promotions` currently have 0 non-null `proof_path` values.
- The current payment-proof objects use the legacy vehicle-payment folder shape (organization UUID / vehicle UUID / filename), which is separately authorized by the vehicle-payment Storage INSERT policy. Service-proof upload paths use the user UUID / service category / record UUID shape and currently have no objects.

### Vehicle images

- `vehicle_images` contains 9 rows; all 9 have a `storage_path`, and all 9 paths match an existing `vehicle-images` object.
- The bucket contains 16 objects, so 7 objects do not have a matching `vehicle_images` row.
- Exactly 9 of the 16 objects have a matching current vehicle with the organization/vehicle IDs encoded in the path; the other 7 have no matching current vehicle.
- The 7 unreferenced objects and the 8 objects whose Storage owner does not resolve to a current Auth user must be retained for manual classification and retention review. They may represent historical test uploads, removed vehicle records, or stale ownership metadata. Do not automatically delete them.

### Platform assets

- The 1 current homepage-banner image reference matches an existing `platform-assets` object.
- All 5 current promo-slide image references match existing `platform-assets` objects.
- There are 27 objects in the public assets bucket; the other assets may be branding or other managed media and require a complete reference inventory before any account-related cleanup.
- `platform_banners` currently has 0 image references.

### Other media references

- `organizations.logo_path`: 0 non-null values; the private `organization-logos` bucket is empty.
- `profiles.avatar_path`: 0 non-null values.
- Public platform settings contain logo/partner metadata fields, but those may be external URLs or JSON; they are not treated as Storage object paths without further normalization and verification.

## Storage policy observations

- Payment proofs are in a private bucket. Upload, read, and delete policies are scoped by bucket, authenticated user, service/record path, ownership, and eligible record state. There is no customer UPDATE policy for payment-proof objects.
- Vehicle-image upload/read/delete policies are scoped to the organization/vehicle path and membership/creator or platform-admin authority. The public table `vehicle_images` also has a customer DELETE policy for rows created by the caller; the branch hardening work has not removed this DELETE path.
- Platform assets are publicly readable by design; upload/update/delete are platform-admin scoped.
- Organization-logo operations are scoped to the caller's own folder, but the bucket currently contains no objects.
- The Storage `owner` / `owner_id` metadata is not a substitute for checking path-based references and shared business ownership.

## Deletion design implications

1. The account deletion preview must inventory `storage.objects` through an authorized Storage Admin path or a narrowly scoped server-side function; do not rely on PostgREST exposure of the Storage schema.
2. For each target account, inventory objects by `owner`, `owner_id`, and path segments, then reconcile against every known database path column and any shared organization/vehicle references.
3. Treat payment proofs, published platform assets, and vehicle images as separate retention classes. Payment evidence and platform-managed media must not be deleted merely because an uploader account is removed.
4. Unreferenced vehicle-image objects and objects with stale/non-resolving Auth owners must be surfaced as review items, not silently deleted.
5. A final deletion workflow needs a durable audit/retention decision for each object, a quarantine/retention period where appropriate, and idempotent retry behavior. The current preview must continue to report `scope_complete=false` and `can_execute=false` until that design is implemented and tested.
6. This inventory is a snapshot. Re-run it under a transaction/lock or revalidate all object references immediately before any future destructive action.

## Search-path and schema-privilege note

The live schema privilege check confirms `anon`, `authenticated`, and `PUBLIC` cannot CREATE objects in `public`, `auth`, or `storage`. The reviewed authenticated SECURITY DEFINER routines use explicit fixed search paths; the routines that include `public, auth, pg_temp` were previously hardened to put `pg_temp` last. Do not mass-rewrite these paths without reviewing each function's unqualified references and behavior. No blanket EXECUTE revocation was performed.

## Historical migration source recovery

The seven earliest remote-only migration filenames probed in both `audit/full-platform-hardening-2026-11-06` and `backup/my-car-admin-dashboard-2026-10-31` were absent from both branch snapshots. This adds no original SQL source for the remote-only ledger entries. The previously documented historical migration-source mismatch remains unresolved for the older remote-only entries. Separately, the 12 new hardening migrations were applied individually to production on 2026-12-01 and their repository filenames were aligned to the exact versions recorded by Supabase. No old migration was renumbered, no migration repair was run, and no `db push` was used.
