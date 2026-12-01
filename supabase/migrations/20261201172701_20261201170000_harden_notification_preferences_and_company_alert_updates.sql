-- Limit customer updates to the fields actually editable in the notification settings UI.
create or replace function public.guard_notification_preferences_customer_updates()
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
     or new.user_id is distinct from old.user_id then
    raise exception 'لا يمكن تعديل إعدادات إشعارات مستخدم آخر.'
      using errcode = '42501';
  end if;

  if (to_jsonb(new) - array['push_enabled','email_enabled','marketing_enabled','updated_at'])
     is distinct from
     (to_jsonb(old) - array['push_enabled','email_enabled','marketing_enabled','updated_at']) then
    raise exception 'يمكن تعديل تفضيلات الإشعارات فقط.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_notification_preferences_customer_updates()
  from public, anon, authenticated;

drop trigger if exists guard_notification_preferences_customer_updates
  on public.platform_notification_preferences;

create trigger guard_notification_preferences_customer_updates
before update on public.platform_notification_preferences
for each row
execute function public.guard_notification_preferences_customer_updates();

comment on function public.guard_notification_preferences_customer_updates()
  is 'Restricts users to their own push/email/marketing preference flags; trusted service-role and platform-admin workflows retain existing authority.';

-- Company owners can manage alert filters, but cannot transfer ownership or rewrite
-- the organization/creator identity of an existing alert row.
create or replace function public.guard_company_vehicle_alert_identity_updates()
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

  if new.id is distinct from old.id
     or new.organization_id is distinct from old.organization_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'لا يمكن نقل التنبيه أو تغيير مالكه بعد إنشائه.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_company_vehicle_alert_identity_updates()
  from public, anon, authenticated;

drop trigger if exists guard_company_vehicle_alert_identity_updates
  on public.company_vehicle_alerts;

create trigger guard_company_vehicle_alert_identity_updates
before update on public.company_vehicle_alerts
for each row
execute function public.guard_company_vehicle_alert_identity_updates();

comment on function public.guard_company_vehicle_alert_identity_updates()
  is 'Keeps company vehicle alert ownership and organization identity immutable while allowing alert filter/status edits by authorized company owners.';
