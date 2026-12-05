-- Notify both participants when a message is sent in any company/provider conversation.
-- Previously the trigger returned early for request-based conversations (vehicle_id IS NULL),
-- so only direct vehicle conversations generated message notifications.
create or replace function public.notify_company_when_vehicle_provider_replies()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_company_id uuid;
  v_provider_id uuid;
  v_vehicle_id uuid;
  v_request_id uuid;
  v_vehicle_label text;
  v_request_title text;
  v_context_label text;
  v_recipient_org_id uuid;
  v_title text;
  v_body text;
  v_sender_org_type public.organization_type;
begin
  select c.company_organization_id,
         c.provider_organization_id,
         c.vehicle_id,
         c.request_id,
         concat_ws(' ', v.make, v.model, v.model_year::text),
         r.title
    into v_company_id,
         v_provider_id,
         v_vehicle_id,
         v_request_id,
         v_vehicle_label,
         v_request_title
  from public.conversations c
  left join public.vehicles v on v.id = c.vehicle_id
  left join public.rental_requests r on r.id = c.request_id
  where c.id = new.conversation_id;

  if v_company_id is null or v_provider_id is null then
    return new;
  end if;

  v_context_label := case
    when v_vehicle_id is not null then coalesce(nullif(v_vehicle_label, ''), 'السيارة')
    else coalesce(nullif(v_request_title, ''), 'طلب الشركة')
  end;

  select o.organization_type into v_sender_org_type
  from public.organizations o
  where o.id = new.sender_organization_id;

  -- The fleet-supplier vehicle RPC already sends a dedicated notification
  -- together with its first formal offer; avoid duplicating that notification.
  if v_vehicle_id is not null
     and v_sender_org_type = 'fleet_supplier'::public.organization_type
     and exists (
       select 1
       from public.vehicle_offers vo
       where vo.conversation_id = new.conversation_id
         and vo.created_by = new.sender_id
         and vo.message = new.body
         and vo.created_at between new.created_at - interval '1 minute' and new.created_at
     ) then
    return new;
  end if;

  if new.sender_organization_id = v_provider_id then
    v_recipient_org_id := v_company_id;
    v_title := 'رسالة جديدة من الطرف الآخر';
    v_body := 'وصلك رد بخصوص ' || v_context_label || '. افتح المحادثة لمتابعة التفاصيل.';
  elsif new.sender_organization_id = v_company_id then
    v_recipient_org_id := v_provider_id;
    if v_sender_org_type = 'fleet_supplier'::public.organization_type then
      v_title := 'رسالة جديدة من مورد أسطول';
      v_body := 'أرسل مورد الأسطول رسالة بخصوص ' || v_context_label || '. افتح المحادثة للاطلاع والرد.';
    else
      v_title := 'رسالة جديدة من الشركة';
      v_body := 'أرسلت الشركة رسالة بخصوص ' || v_context_label || '. افتح المحادثة للاطلاع والرد.';
    end if;
  else
    return new;
  end if;

  insert into public.platform_notifications
    (user_id, title, body, notification_type, action_url, created_by)
  select distinct m.user_id,
         v_title,
         v_body,
         'message',
         '/messages?conversation=' || new.conversation_id::text,
         new.sender_id
  from public.organization_memberships m
  where m.organization_id = v_recipient_org_id
    and m.user_id is distinct from new.sender_id;

  return new;
end;
$function$;
