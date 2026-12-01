-- End users may only mark their own notifications as read/unread.
-- RLS scopes the row by user_id but does not restrict which columns can be changed.
create or replace function public.guard_platform_notification_customer_updates()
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

  if old.user_id is distinct from auth.uid()
     or new.user_id is distinct from old.user_id then
    raise exception 'لا يمكن تعديل إشعارات مستخدم آخر.'
      using errcode = '42501';
  end if;

  if (to_jsonb(new) - array['read_at'])
     is distinct from
     (to_jsonb(old) - array['read_at']) then
    raise exception 'يمكنك تغيير حالة قراءة الإشعار فقط.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_platform_notification_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_platform_notification_customer_updates
  on public.platform_notifications;

create trigger guard_platform_notification_customer_updates
before update on public.platform_notifications
for each row
execute function public.guard_platform_notification_customer_updates();

comment on function public.guard_platform_notification_customer_updates()
  is 'Restricts authenticated end users to changing read_at on their own notifications; platform admins and trusted service-role workflows retain existing authority.';
