-- Extend the existing private payment-proofs bucket to all manual-payment services.
-- This migration is intentionally shipped with the feature branch; it is not applied to production here.

alter table public.company_subscriptions
  add column if not exists proof_path text,
  add column if not exists payment_sender_mobile text,
  add column if not exists payment_sender_name text;

alter table public.vehicle_promotions
  add column if not exists proof_path text,
  add column if not exists payment_sender_mobile text,
  add column if not exists payment_sender_name text;

alter table public.managed_sourcing_requests
  add column if not exists proof_path text,
  add column if not exists payment_sender_mobile text,
  add column if not exists payment_sender_name text;

alter table public.managed_sourcing_subscriptions
  add column if not exists proof_path text,
  add column if not exists payment_sender_mobile text,
  add column if not exists payment_sender_name text;

-- Users may attach proof only to their own pending payment records.
drop policy if exists "owners can attach company subscription proof" on public.company_subscriptions;
create policy "owners can attach company subscription proof"
  on public.company_subscriptions for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending' and payment_status = 'submitted')
  with check (created_by = (select auth.uid()) and status = 'pending' and payment_status = 'submitted');

drop policy if exists "owners can attach vehicle promotion proof" on public.vehicle_promotions;
create policy "owners can attach vehicle promotion proof"
  on public.vehicle_promotions for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending_review' and payment_status = 'pending')
  with check (created_by = (select auth.uid()) and status = 'pending_review' and payment_status = 'pending');

drop policy if exists "companies can attach managed sourcing request proof" on public.managed_sourcing_requests;
create policy "companies can attach managed sourcing request proof"
  on public.managed_sourcing_requests for update to authenticated
  using (created_by = (select auth.uid()) and status = 'awaiting_payment' and payment_status in ('awaiting_payment','payment_submitted'))
  with check (created_by = (select auth.uid()) and status = 'awaiting_payment' and payment_status in ('awaiting_payment','payment_submitted'));

drop policy if exists "companies can attach managed sourcing subscription proof" on public.managed_sourcing_subscriptions;
create policy "companies can attach managed sourcing subscription proof"
  on public.managed_sourcing_subscriptions for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending_review' and payment_status = 'submitted')
  with check (created_by = (select auth.uid()) and status = 'pending_review' and payment_status = 'submitted');

grant update (proof_path, payment_sender_mobile, payment_sender_name) on public.company_subscriptions to authenticated;
grant update (proof_path, payment_sender_mobile, payment_sender_name) on public.vehicle_promotions to authenticated;
grant update (proof_path, payment_sender_mobile, payment_sender_name) on public.managed_sourcing_requests to authenticated;
grant update (proof_path, payment_sender_mobile, payment_sender_name) on public.managed_sourcing_subscriptions to authenticated;

-- Keep the bucket private. Object keys: <user-id>/<service-key>/<record-id>/<filename>.
drop policy if exists "users upload service payment proofs" on storage.objects;
create policy "users upload service payment proofs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      ((storage.foldername(name))[2] = 'company-subscription' and exists (
        select 1 from public.company_subscriptions s
        where s.id::text = (storage.foldername(name))[3]
          and s.created_by = (select auth.uid())
          and s.status = 'pending' and s.payment_status = 'submitted'
      ))
      or
      ((storage.foldername(name))[2] = 'vehicle-promotion' and exists (
        select 1 from public.vehicle_promotions p
        where p.id::text = (storage.foldername(name))[3]
          and p.created_by = (select auth.uid())
          and p.status = 'pending_review' and p.payment_status = 'pending'
      ))
      or
      ((storage.foldername(name))[2] = 'managed-sourcing-request' and exists (
        select 1 from public.managed_sourcing_requests r
        where r.id::text = (storage.foldername(name))[3]
          and r.created_by = (select auth.uid())
          and r.status = 'awaiting_payment'
          and r.payment_status in ('awaiting_payment','payment_submitted')
      ))
      or
      ((storage.foldername(name))[2] = 'managed-sourcing-subscription' and exists (
        select 1 from public.managed_sourcing_subscriptions s
        where s.id::text = (storage.foldername(name))[3]
          and s.created_by = (select auth.uid())
          and s.status = 'pending_review' and s.payment_status = 'submitted'
      ))
    )
  );

drop policy if exists "owners can read service payment proofs" on storage.objects;
create policy "owners can read service payment proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      ((storage.foldername(name))[2] = 'company-subscription' and exists (
        select 1 from public.company_subscriptions s
        where s.id::text = (storage.foldername(name))[3] and s.created_by = (select auth.uid())
      ))
      or
      ((storage.foldername(name))[2] = 'vehicle-promotion' and exists (
        select 1 from public.vehicle_promotions p
        where p.id::text = (storage.foldername(name))[3] and p.created_by = (select auth.uid())
      ))
      or
      ((storage.foldername(name))[2] = 'managed-sourcing-request' and exists (
        select 1 from public.managed_sourcing_requests r
        where r.id::text = (storage.foldername(name))[3] and r.created_by = (select auth.uid())
      ))
      or
      ((storage.foldername(name))[2] = 'managed-sourcing-subscription' and exists (
        select 1 from public.managed_sourcing_subscriptions s
        where s.id::text = (storage.foldername(name))[3] and s.created_by = (select auth.uid())
      ))
    )
  );

drop policy if exists "owners can delete own service payment proofs" on storage.objects;
create policy "owners can delete own service payment proofs"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      ((storage.foldername(name))[2] = 'company-subscription' and exists (select 1 from public.company_subscriptions s where s.id::text = (storage.foldername(name))[3] and s.created_by = (select auth.uid()) and s.status = 'pending' and s.payment_status = 'submitted'))
      or
      ((storage.foldername(name))[2] = 'vehicle-promotion' and exists (select 1 from public.vehicle_promotions p where p.id::text = (storage.foldername(name))[3] and p.created_by = (select auth.uid()) and p.status = 'pending_review' and p.payment_status = 'pending'))
      or
      ((storage.foldername(name))[2] = 'managed-sourcing-request' and exists (select 1 from public.managed_sourcing_requests r where r.id::text = (storage.foldername(name))[3] and r.created_by = (select auth.uid()) and r.status = 'awaiting_payment'))
      or
      ((storage.foldername(name))[2] = 'managed-sourcing-subscription' and exists (select 1 from public.managed_sourcing_subscriptions s where s.id::text = (storage.foldername(name))[3] and s.created_by = (select auth.uid()) and s.status = 'pending_review'))
    )
  );

-- Company owners can read their own requests through membership, not only org creator.
drop policy if exists "company members read own subscription requests" on public.company_subscriptions;
create policy "company members read own subscription requests"
  on public.company_subscriptions for select to authenticated
  using (exists (
    select 1 from public.organization_memberships m
    where m.organization_id = company_subscriptions.organization_id
      and m.user_id = (select auth.uid())
  ));

-- Extend the existing company-payment guard only for the additional payment metadata.
create or replace function public.guard_managed_sourcing_company_payment_update()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  is_platform_admin boolean;
  is_company_member boolean;
  is_quote_approval boolean;
begin
  if coalesce((select auth.jwt()->>'role'), '') = 'service_role' then return new; end if;

  select exists (
    select 1 from public.platform_admins a
    where a.user_id = (select auth.uid())
  ) into is_platform_admin;
  if is_platform_admin then return new; end if;

  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id = old.company_organization_id
      and m.user_id = (select auth.uid())
  ) into is_company_member;
  if not is_company_member then
    raise exception 'غير مصرح لك بتحديث طلب الشركة' using errcode = '42501';
  end if;

  is_quote_approval := old.status = 'awaiting_company_approval'
    and new.status = 'awaiting_payment'
    and old.company_approved_at is null
    and new.company_approved_at is not null
    and new.payment_status = 'awaiting_payment'
    and coalesce(new.quoted_fee_egp, 0) > 0
    and (to_jsonb(new) - array['status','payment_status','company_approved_at','updated_at'])
        = (to_jsonb(old) - array['status','payment_status','company_approved_at','updated_at']);
  if is_quote_approval then return new; end if;

  if (to_jsonb(new) - array[
        'payment_reference',
        'payment_transfer_date',
        'payment_submitted_at',
        'payment_sender_mobile',
        'payment_sender_name',
        'proof_path'
      ])
     is distinct from
     (to_jsonb(old) - array[
        'payment_reference',
        'payment_transfer_date',
        'payment_submitted_at',
        'payment_sender_mobile',
        'payment_sender_name',
        'proof_path'
      ]) then
    raise exception 'Company members may only approve a priced quote or submit payment reference and proof fields for managed sourcing requests'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

-- Bind every stored proof path to the authenticated owner and exact payment record.
drop policy if exists "owners can attach company subscription proof" on public.company_subscriptions;
create policy "owners can attach company subscription proof"
  on public.company_subscriptions for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending' and payment_status = 'submitted')
  with check (
    created_by = (select auth.uid())
    and status = 'pending' and payment_status = 'submitted'
    and (proof_path is null or proof_path like (select auth.uid())::text || '/company-subscription/' || id::text || '/%'
  ));

drop policy if exists "owners can attach vehicle promotion proof" on public.vehicle_promotions;
create policy "owners can attach vehicle promotion proof"
  on public.vehicle_promotions for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending_review' and payment_status = 'pending')
  with check (
    created_by = (select auth.uid())
    and status = 'pending_review' and payment_status = 'pending'
    and (proof_path is null or proof_path like (select auth.uid())::text || '/vehicle-promotion/' || id::text || '/%'
  ));

drop policy if exists "managed sourcing company submits payment reference" on public.managed_sourcing_requests;
create policy "managed sourcing company submits payment reference"
  on public.managed_sourcing_requests for update to authenticated
  using (
    status = 'awaiting_payment' and payment_status = 'awaiting_payment'
    and exists (
      select 1 from public.organization_memberships m
      join public.organizations o on o.id = m.organization_id
      where m.organization_id = managed_sourcing_requests.company_organization_id
        and m.user_id = (select auth.uid()) and o.organization_type = 'company'
    )
  )
  with check (
    status = 'awaiting_payment' and payment_status = 'awaiting_payment'
    and payment_reference is not null
    and char_length(btrim(payment_reference)) between 3 and 120
    and payment_submitted_at is not null
    and (proof_path is null or proof_path like (select auth.uid())::text || '/managed-sourcing-request/' || id::text || '/%')
    and exists (
      select 1 from public.organization_memberships m
      join public.organizations o on o.id = m.organization_id
      where m.organization_id = managed_sourcing_requests.company_organization_id
        and m.user_id = (select auth.uid()) and o.organization_type = 'company'
    )
  );

drop policy if exists "companies can attach managed sourcing request proof" on public.managed_sourcing_requests;
create policy "companies can attach managed sourcing request proof"
  on public.managed_sourcing_requests for update to authenticated
  using (
    created_by = (select auth.uid())
    and status = 'awaiting_payment'
    and payment_status in ('awaiting_payment','payment_submitted')
  )
  with check (
    created_by = (select auth.uid())
    and status = 'awaiting_payment'
    and payment_status in ('awaiting_payment','payment_submitted')
    and (proof_path is null or proof_path like (select auth.uid())::text || '/managed-sourcing-request/' || id::text || '/%')
  );

drop policy if exists "companies can attach managed sourcing subscription proof" on public.managed_sourcing_subscriptions;
create policy "companies can attach managed sourcing subscription proof"
  on public.managed_sourcing_subscriptions for update to authenticated
  using (created_by = (select auth.uid()) and status = 'pending_review' and payment_status = 'submitted')
  with check (
    created_by = (select auth.uid())
    and status = 'pending_review' and payment_status = 'submitted'
    and (proof_path is null or proof_path like (select auth.uid())::text || '/managed-sourcing-subscription/' || id::text || '/%')
  );

drop policy if exists "owners can read service payment proofs" on storage.objects;
create policy "owners can read service payment proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      exists (
        select 1 from public.platform_admins a
        where a.user_id = (select auth.uid())
      )
      or
      (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and (
          ((storage.foldername(name))[2] = 'company-subscription' and exists (
            select 1 from public.company_subscriptions s
            where s.id::text = (storage.foldername(name))[3] and s.created_by = (select auth.uid())
          ))
          or
          ((storage.foldername(name))[2] = 'vehicle-promotion' and exists (
            select 1 from public.vehicle_promotions p
            where p.id::text = (storage.foldername(name))[3] and p.created_by = (select auth.uid())
          ))
          or
          ((storage.foldername(name))[2] = 'managed-sourcing-request' and exists (
            select 1 from public.managed_sourcing_requests r
            where r.id::text = (storage.foldername(name))[3] and r.created_by = (select auth.uid())
          ))
          or
          ((storage.foldername(name))[2] = 'managed-sourcing-subscription' and exists (
            select 1 from public.managed_sourcing_subscriptions s
            where s.id::text = (storage.foldername(name))[3] and s.created_by = (select auth.uid())
          ))
        )
      )
    )
  );

-- A company cannot point its payment record at a different user's object path.
create or replace function public.guard_managed_sourcing_company_payment_update()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  is_platform_admin boolean;
  is_company_member boolean;
  is_quote_approval boolean;
begin
  if coalesce((select auth.jwt()->>'role'), '') = 'service_role' then return new; end if;

  select exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()))
    into is_platform_admin;
  if is_platform_admin then return new; end if;

  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id = old.company_organization_id
      and m.user_id = (select auth.uid())
  ) into is_company_member;
  if not is_company_member then
    raise exception 'غير مصرح لك بتحديث طلب الشركة' using errcode = '42501';
  end if;

  is_quote_approval := old.status = 'awaiting_company_approval'
    and new.status = 'awaiting_payment'
    and old.company_approved_at is null
    and new.company_approved_at is not null
    and new.payment_status = 'awaiting_payment'
    and coalesce(new.quoted_fee_egp, 0) > 0
    and (to_jsonb(new) - array['status','payment_status','company_approved_at','updated_at'])
        = (to_jsonb(old) - array['status','payment_status','company_approved_at','updated_at']);
  if is_quote_approval then return new; end if;

  if (to_jsonb(new) - array[
        'payment_reference','payment_transfer_date','payment_submitted_at',
        'payment_sender_mobile','payment_sender_name','proof_path'
      ])
     is distinct from
     (to_jsonb(old) - array[
        'payment_reference','payment_transfer_date','payment_submitted_at',
        'payment_sender_mobile','payment_sender_name','proof_path'
      ]) then
    raise exception 'Company members may only submit payment reference and proof fields for managed sourcing requests'
      using errcode = '42501';
  end if;

  if new.proof_path is distinct from old.proof_path
     and new.proof_path is not null
     and new.proof_path not like (select auth.uid())::text || '/managed-sourcing-request/' || old.id::text || '/%' then
    raise exception 'مسار إثبات الدفع غير مرتبط بطلبك الحالي' using errcode = '42501';
  end if;

  return new;
end;
$function$;
