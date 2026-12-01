-- There is no direct customer-side rental_requests UPDATE workflow in the current UI.
-- Companies create requests; the only supported status transition is performed by
-- the SECURITY DEFINER RPC company_respond_to_rental_offer, owned by postgres.
-- Remove the broad row-level UPDATE policy so customers cannot rewrite request
-- details/status/ownership directly. The trusted RPC and service-role workflows
-- continue to operate without granting direct table UPDATE to authenticated users.

drop policy if exists "company members can update own requests"
  on public.rental_requests;

comment on table public.rental_requests is
  'Company rental requests are customer-created and read through RLS. Customer status changes are performed through the authorized company_respond_to_rental_offer SECURITY DEFINER RPC; direct authenticated UPDATE is intentionally disabled.';
