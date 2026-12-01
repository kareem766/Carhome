-- Harden managed-sourcing RPC state and approval checks.
-- Keep the legacy single-argument request reuse RPC on an empty search_path.
alter function public.company_reuse_rental_request(uuid) set search_path = '';

create or replace function public.submit_managed_sourcing_invite_offer(
  p_invite_id uuid,
  p_monthly_price_egp numeric,
  p_yearly_price_egp numeric default null,
  p_availability_status text default 'available',
  p_terms text default '',
  p_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_invite public.managed_sourcing_invites%rowtype;
  v_vehicle public.vehicles%rowtype;
  v_offer_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'يجب تسجيل الدخول لتقديم العرض';
  end if;

  if p_monthly_price_egp is null or p_monthly_price_egp < 0
     or (p_yearly_price_egp is not null and p_yearly_price_egp < 0) then
    raise exception 'أدخل أسعارًا صحيحة وغير سالبة';
  end if;

  if p_availability_status not in ('available','limited','awaiting_confirmation') then
    raise exception 'حالة التوافر غير صحيحة';
  end if;

  select * into v_invite
  from public.managed_sourcing_invites i
  where i.id = p_invite_id
    and i.user_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'دعوة البحث غير موجودة أو غير مخصصة لحسابك';
  end if;

  if v_invite.status not in ('sent','viewed') then
    raise exception 'تم الرد على هذه الدعوة أو لم تعد متاحة';
  end if;

  select v.* into v_vehicle
  from public.vehicles v
  join public.organization_memberships m on m.organization_id = v.organization_id
  join public.organizations org on org.id = v.organization_id
  where v.id = v_invite.vehicle_id
    and v.organization_id = v_invite.organization_id
    and m.user_id = (select auth.uid())
    and org.approval_status = 'approved'
    and v.review_status = 'approved'
    and v.payment_status in ('verified','waived')
    and (v.license_expiry_date is null or v.license_expiry_date >= current_date)
    and (
      org.organization_type <> 'individual_owner'
      or (v.registration_expires_at is not null and v.registration_expires_at > now())
    );

  if not found then
    raise exception 'لم تعد السيارة أو جهة التوريد مستوفية لشروط المشاركة في هذا البحث';
  end if;

  insert into public.managed_sourcing_offers(
    request_id,invite_id,vehicle_id,supplier_organization_id,
    make,model,model_year,vehicle_type,seats,governorate,
    monthly_price_egp,yearly_price_egp,availability_status,outreach_status,
    terms,notes,recommendation_rank,company_decision,created_by
  ) values (
    v_invite.request_id,v_invite.id,v_vehicle.id,v_vehicle.organization_id,
    v_vehicle.make,v_vehicle.model,v_vehicle.model_year,v_vehicle.vehicle_type,
    v_vehicle.seats,v_vehicle.governorate,p_monthly_price_egp,p_yearly_price_egp,
    p_availability_status,'price_received',left(coalesce(p_terms,''),2000),
    left(coalesce(p_notes,''),2000),0,'pending',(select auth.uid())
  )
  returning id into v_offer_id;

  update public.managed_sourcing_invites
  set status = 'responded',responded_at = now()
  where id = v_invite.id;

  insert into public.platform_notifications(user_id,title,body,notification_type,action_url,created_by)
  select pa.user_id,'عرض جديد على تفويض البحث',
    'وصل عرض جديد من أحد مقدمي السيارات. راجعه من مركز تشغيل التفويضات.',
    'managed_sourcing_update','/workspace/admin/managed-sourcing-center',(select auth.uid())
  from public.platform_admins pa
  on conflict do nothing;

  return v_offer_id;
end;
$function$;

create or replace function public.publish_managed_sourcing_results(
  p_request_id uuid,
  p_offer_ids uuid[],
  p_company_message text default ''
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_request public.managed_sourcing_requests%rowtype;
  v_selected integer;
  v_notified integer := 0;
  v_action_url text;
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid())
  ) then
    raise exception 'غير مصرح لك بإرسال نتائج البحث';
  end if;

  if coalesce(cardinality(p_offer_ids),0) = 0 then
    raise exception 'اختر عرضًا واحدًا على الأقل لإرساله للشركة';
  end if;

  select * into v_request
  from public.managed_sourcing_requests r
  where r.id = p_request_id
  for update;

  if not found then
    raise exception 'تفويض البحث غير موجود';
  end if;

  if v_request.status not in ('searching','gathering_offers','results_ready','awaiting_company_choice') then
    raise exception 'لا يمكن نشر النتائج في الحالة الحالية للتفويض';
  end if;

  select count(*) into v_selected
  from public.managed_sourcing_offers o
  where o.request_id = p_request_id
    and o.id = any(p_offer_ids);

  if v_selected <> cardinality(p_offer_ids) then
    raise exception 'توجد عروض مختارة لا تتبع هذا التفويض';
  end if;

  update public.managed_sourcing_offers o
  set company_decision = case when o.id = any(p_offer_ids) then 'selected' else 'rejected' end,
      recommendation_rank = case
        when o.id = any(p_offer_ids) then array_position(p_offer_ids,o.id)
        else o.recommendation_rank
      end,
      updated_at = now()
  where o.request_id = p_request_id;

  update public.managed_sourcing_requests
  set status = 'results_ready',
      results_published_at = now(),
      results_published_by = (select auth.uid()),
      updated_at = now()
  where id = p_request_id;

  insert into public.managed_sourcing_updates(
    request_id,created_by,visibility,title,body,status_from,status_to
  ) values (
    p_request_id,(select auth.uid()),'company','نتيجة البحث جاهزة لشركتك',
    coalesce(nullif(left(btrim(p_company_message),2000),''),'أنهى فريق My Car مراجعة العروض وتجهيز الخيارات المرشحة. يمكنك مراجعة المقارنة واتخاذ قرارك من حساب الشركة.'),
    v_request.status,'results_ready'
  );

  v_action_url := '/workspace/company/managed-sourcing?request=' || p_request_id::text;

  with recipients as (
    select m.user_id
    from public.organization_memberships m
    where m.organization_id = v_request.company_organization_id
    union
    select v_request.created_by
    where v_request.created_by is not null
  ),
  inserted as (
    insert into public.platform_notifications(user_id,title,body,notification_type,action_url,created_by)
    select r.user_id,
      'نتائج البحث أصبحت جاهزة',
      'تم تجهيز نتائج البحث لطلب «' || v_request.title || '». افتح الطلب لمراجعة السيارات المرشحة والتواصل مع مقدميها.',
      'managed_sourcing_results',
      v_action_url,
      (select auth.uid())
    from recipients r
    where not exists (
      select 1
      from public.platform_notifications n
      where n.user_id = r.user_id
        and n.notification_type = 'managed_sourcing_results'
        and n.action_url = v_action_url
    )
    returning id
  )
  select count(*) into v_notified from inserted;

  return jsonb_build_object(
    'published_offers',v_selected,
    'published_at',now(),
    'notified_members',v_notified
  );
end;
$function$;
