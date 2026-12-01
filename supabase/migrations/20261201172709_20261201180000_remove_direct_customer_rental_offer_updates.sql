-- Customer offer editing/withdrawal is not exposed as a direct table update workflow.
-- Company decisions are made through company_respond_to_rental_offer(), a
-- postgres-owned SECURITY DEFINER RPC that validates the owning company/request
-- and locks the request before changing offer status. Remove the broad creator
-- UPDATE policy so a supplier cannot rewrite submitted price, vehicle count,
-- message, status, or ownership by issuing direct PostgREST updates.
drop policy if exists "offer creators can update their offers"
  on public.rental_offers;

comment on table public.rental_offers is
  'Supplier offers are created through INSERT and read through RLS. Company acceptance/rejection is performed by the authorized company_respond_to_rental_offer SECURITY DEFINER RPC; direct authenticated UPDATE is intentionally disabled.';
