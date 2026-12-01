-- Restrict employee-side request updates to the cancellation action exposed by the UI.
-- The RLS WITH CHECK condition constrains the resulting status, but alone does not
-- prevent changes to historical request details in the same UPDATE statement.
create or replace function public.guard_employee_rental_request_customer_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Trusted service-role jobs and platform admins retain their existing workflow.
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

  if old.employee_user_id is distinct from auth.uid()
     or old.status not in ('pending_review', 'open')
     or new.status is distinct from 'cancelled' then
    raise exception 'يمكن للموظف إلغاء طلبه المعلّق أو المفتوح فقط.'
      using errcode = '42501';
  end if;

  if (to_jsonb(new) - array['status', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['status', 'updated_at']) then
    raise exception 'لا يمكن تعديل تفاصيل الطلب بعد إرساله؛ يمكنك إلغاء الطلب فقط.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_employee_rental_request_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_employee_rental_request_customer_updates
  on public.employee_rental_requests;

create trigger guard_employee_rental_request_customer_updates
before update on public.employee_rental_requests
for each row
execute function public.guard_employee_rental_request_customer_updates();

comment on function public.guard_employee_rental_request_customer_updates()
  is 'Limits employee-side updates to cancelling their own pending/open request; admins and trusted service-role workflows retain existing authority.';
