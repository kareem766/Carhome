-- Restrict company owners to attaching a payment proof while their subscription is awaiting review.
-- Admins retain the ability to approve, reject, and update subscription records.
create or replace function public.guard_company_subscription_customer_updates()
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

  if old.status is distinct from 'pending'
     or old.payment_status is distinct from 'submitted' then
    raise exception 'لا يمكن تعديل اشتراك الشركة بعد خروجه من حالة انتظار المراجعة.'
      using errcode = '42501';
  end if;

  if (to_jsonb(new) - array['proof_path', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['proof_path', 'updated_at']) then
    raise exception 'يمكن تعديل إثبات الدفع فقط أثناء انتظار مراجعة اشتراك الشركة.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_company_subscription_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_company_subscription_customer_updates
  on public.company_subscriptions;

create trigger guard_company_subscription_customer_updates
before update on public.company_subscriptions
for each row
execute function public.guard_company_subscription_customer_updates();

comment on function public.guard_company_subscription_customer_updates()
  is 'Prevents non-admin subscription owners from changing price, plan, status, organization, or review fields; only proof_path and updated_at may change.';
