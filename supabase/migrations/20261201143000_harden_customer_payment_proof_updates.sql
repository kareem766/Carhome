-- Restrict customer-side updates to proof attachment on pending managed-sourcing
-- subscriptions and vehicle promotions. RLS predicates constrain row access, but
-- without column-level guards a customer could still change other columns while
-- keeping the row inside the policy's WITH CHECK state.
create or replace function public.guard_managed_sourcing_subscription_customer_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if exists (
    select 1
    from public.platform_admins
    where user_id = auth.uid()
  ) then
    return new;
  end if;

  if old.status is distinct from 'pending_review'
     or old.payment_status is distinct from 'submitted' then
    raise exception 'لا يمكن تعديل اشتراك خدمة التوفير بعد خروجه من انتظار مراجعة الدفع.'
      using errcode = '42501';
  end if;

  if (to_jsonb(new) - array['proof_path', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['proof_path', 'updated_at']) then
    raise exception 'يمكن تعديل إثبات الدفع فقط أثناء انتظار مراجعة اشتراك خدمة التوفير.'
      using errcode = '42501';
  end if;

  if new.proof_path is not null
     and new.proof_path not like auth.uid()::text || '/managed-sourcing-subscription/' || old.id::text || '/%' then
    raise exception 'مسار إثبات الدفع غير مرتبط باشتراكك الحالي.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_managed_sourcing_subscription_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_managed_sourcing_subscription_customer_updates
  on public.managed_sourcing_subscriptions;

create trigger guard_managed_sourcing_subscription_customer_updates
before update on public.managed_sourcing_subscriptions
for each row
execute function public.guard_managed_sourcing_subscription_customer_updates();

create or replace function public.guard_vehicle_promotion_customer_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if exists (
    select 1
    from public.platform_admins
    where user_id = auth.uid()
  ) then
    return new;
  end if;

  if old.status is distinct from 'pending_review'
     or old.payment_status is distinct from 'pending' then
    raise exception 'لا يمكن تعديل طلب الإعلان بعد خروجه من انتظار المراجعة.'
      using errcode = '42501';
  end if;

  if (to_jsonb(new) - array['proof_path', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['proof_path', 'updated_at']) then
    raise exception 'يمكن تعديل إثبات الدفع فقط أثناء انتظار مراجعة الإعلان.'
      using errcode = '42501';
  end if;

  if new.proof_path is not null
     and new.proof_path not like auth.uid()::text || '/vehicle-promotion/' || old.id::text || '/%' then
    raise exception 'مسار إثبات الدفع غير مرتبط بطلب الإعلان الحالي.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_vehicle_promotion_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_vehicle_promotion_customer_updates
  on public.vehicle_promotions;

create trigger guard_vehicle_promotion_customer_updates
before update on public.vehicle_promotions
for each row
execute function public.guard_vehicle_promotion_customer_updates();

comment on function public.guard_managed_sourcing_subscription_customer_updates()
  is 'Allows non-admin customers to attach only their own proof path while a managed-sourcing subscription awaits payment review.';

comment on function public.guard_vehicle_promotion_customer_updates()
  is 'Allows non-admin customers to attach only their own proof path while a vehicle promotion awaits payment review.';


-- Registration expiry is a paid entitlement. Customers may edit vehicle details,
-- but must never grant themselves or extend the paid registration period.
create or replace function public.guard_vehicle_registration_expiry_customer_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if exists (
    select 1
    from public.platform_admins
    where user_id = auth.uid()
  ) then
    return new;
  end if;

  if tg_op = 'INSERT' and new.registration_expires_at is not null then
    raise exception 'لا يمكن تحديد تاريخ انتهاء التسجيل عند إضافة السيارة.'
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE'
     and new.registration_expires_at is distinct from old.registration_expires_at then
    raise exception 'يتم تحديث مدة تسجيل السيارة بعد اعتماد الدفع فقط.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_vehicle_registration_expiry_customer_changes()
  from public, anon, authenticated;

drop trigger if exists guard_vehicle_registration_expiry_customer_changes
  on public.vehicles;

create trigger guard_vehicle_registration_expiry_customer_changes
before insert or update of registration_expires_at
on public.vehicles
for each row
execute function public.guard_vehicle_registration_expiry_customer_changes();

comment on function public.guard_vehicle_registration_expiry_customer_changes()
  is 'Prevents non-admin clients from setting or extending paid vehicle registration expiry; payment approval is the authorized path.';


-- Vehicle ownership is established at registration. A member must not be able
-- to move a vehicle between organizations by directly updating organization_id.
create or replace function public.guard_vehicle_organization_customer_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if exists (
    select 1
    from public.platform_admins
    where user_id = auth.uid()
  ) then
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id then
    raise exception 'لا يمكن تغيير المؤسسة المالكة للسيارة بعد تسجيلها.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_vehicle_organization_customer_changes()
  from public, anon, authenticated;

drop trigger if exists guard_vehicle_organization_customer_changes
  on public.vehicles;

create trigger guard_vehicle_organization_customer_changes
before update of organization_id
on public.vehicles
for each row
execute function public.guard_vehicle_organization_customer_changes();

comment on function public.guard_vehicle_organization_customer_changes()
  is 'Keeps a vehicle bound to its registered organization unless changed by a platform admin or trusted service role.';
