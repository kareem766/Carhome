-- Enforce one active suspended-account review per normalized account email.
-- The live catalog was checked read-only: existing requests are closed and no
-- active duplicate account emails exist, so this index is safe to build when the
-- migration is eventually reviewed and released.
create unique index if not exists public_support_requests_one_active_account_review_idx
  on public.public_support_requests (lower(account_email))
  where status in ('open', 'in_progress');
