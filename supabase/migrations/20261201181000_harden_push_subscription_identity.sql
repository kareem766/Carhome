-- Push subscriptions contain browser endpoint credentials. A user may refresh the
-- subscription material for their own device, but must not move the row to another
-- account or rewrite its primary identity/creation metadata.
create or replace function public.guard_push_subscription_customer_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or exists (
    select 1 from public.platform_admins where user_id = auth.uid()
  ) then
    return new;
  end if;

  if old.user_id is distinct from auth.uid()
     or new.user_id is distinct from old.user_id
     or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'لا يمكن نقل اشتراك الإشعارات أو تغيير هويته.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_push_subscription_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_push_subscription_customer_updates
  on public.platform_push_subscriptions;

create trigger guard_push_subscription_customer_updates
before update on public.platform_push_subscriptions
for each row
execute function public.guard_push_subscription_customer_updates();

comment on function public.guard_push_subscription_customer_updates()
  is 'Keeps push subscription rows bound to their original authenticated user/device identity while allowing subscription key and user-agent refreshes.';
