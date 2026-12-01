-- Keep the server-authoritative registration fee fallback aligned with the
-- platform's 150 EGP monthly fee for both owner and fleet-supplier accounts.
-- Restrict registration terms to the options exposed by the payment UI.
-- Existing production data was read-only checked: all current rows use 1 month,
-- and the live owner/supplier fee settings are both 150 EGP.

alter table public.platform_settings
  alter column owner_vehicle_monthly_fee_egp set default 150;

alter table public.vehicle_payment_submissions
  drop constraint if exists vehicle_payment_submissions_period_months_check;

alter table public.vehicle_payment_submissions
  add constraint vehicle_payment_submissions_allowed_period_months_check
  check (period_months in (1, 3, 6, 12));

CREATE OR REPLACE FUNCTION public.apply_discount_code_to_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
declare
  v_code public.discount_codes%rowtype;
  v_service text;
  v_original numeric(12,2);
  v_discount numeric(12,2);
  v_role text;
  v_user uuid;
  v_reference uuid;
  v_code_text text;
  v_existing integer;
begin
  if tg_table_name = 'vehicle_promotions' then
    v_user := coalesce(new.created_by,auth.uid()); v_service := 'vehicle_advertising'; v_reference := new.id; v_code_text := new.coupon_code;
    select price_egp into v_original from public.advertising_plans where id = new.advertising_plan_id and is_active = true;
    select o.organization_type into v_role from public.organizations o where o.id = new.organization_id;
  elsif tg_table_name = 'vehicle_payment_submissions' then
    v_user := coalesce(new.submitted_by,auth.uid()); v_service := 'vehicle_registration'; v_reference := new.id; v_code_text := new.coupon_code;
    select o.organization_type into v_role from public.organizations o where o.id = new.organization_id;
    if v_role = 'fleet_supplier' then
      select coalesce(s.supplier_vehicle_registration_fee_egp,150) * greatest(coalesce(new.period_months,1),1) into v_original from public.platform_settings s where s.id = true;
    else
      select coalesce(s.owner_vehicle_monthly_fee_egp,150) * greatest(coalesce(new.period_months,1),1) into v_original from public.platform_settings s where s.id = true;
    end if;
  elsif tg_table_name = 'company_subscriptions' then
    v_user := coalesce(new.created_by,auth.uid()); v_service := 'company_subscription'; v_reference := new.id; v_code_text := new.coupon_code; v_role := 'company';
    select case when new.billing_cycle = 'yearly' then yearly_price else monthly_price end
      into v_original from public.platform_subscription_plans where id = new.plan_id and is_active = true;
  elsif tg_table_name = 'managed_sourcing_subscriptions' then
    v_user := coalesce(new.created_by,auth.uid()); v_service := 'managed_sourcing'; v_reference := new.id; v_code_text := new.coupon_code; v_role := 'company';
    select monthly_price_egp into v_original from public.managed_sourcing_packages where id = new.package_id and is_active = true;
  else return new;
  end if;
  if v_original is null or v_original <= 0 then raise exception 'تعذر تحديد السعر الأساسي للخدمة'; end if;
  if v_code_text is null or btrim(v_code_text) = '' then
    new.original_amount_egp := v_original; new.discount_amount_egp := 0; new.final_amount_egp := v_original;
    if tg_table_name in ('vehicle_payment_submissions','company_subscriptions') then new.amount_egp := v_original; end if;
    if tg_table_name = 'managed_sourcing_subscriptions' then new.monthly_price_egp := v_original; end if;
    return new;
  end if;
  if v_user is null then raise exception 'يلزم تسجيل الدخول لاستخدام كود الخصم'; end if;
  select * into v_code from public.discount_codes where code = upper(btrim(v_code_text)) for update;
  if not found or not v_code.is_active or now() < v_code.starts_at or (v_code.expires_at is not null and now() >= v_code.expires_at) then raise exception 'كود الخصم غير صالح أو منتهي الصلاحية'; end if;
  if not (v_service = any(v_code.services)) then raise exception 'كود الخصم غير متاح لهذه الخدمة'; end if;
  if v_role is null or not (v_role = any(v_code.target_roles)) then raise exception 'كود الخصم غير متاح لنوع حسابك'; end if;
  if v_original < v_code.min_order_egp then raise exception 'قيمة الطلب أقل من الحد الأدنى للكود'; end if;
  select count(*) into v_existing from public.discount_code_redemptions where discount_code_id = v_code.id and status in ('pending','confirmed');
  if v_code.max_redemptions is not null and v_existing >= v_code.max_redemptions then raise exception 'تم استنفاد عدد مرات استخدام الكود'; end if;
  select count(*) into v_existing from public.discount_code_redemptions where discount_code_id = v_code.id and user_id = v_user and status in ('pending','confirmed');
  if v_existing >= v_code.max_per_user then raise exception 'لقد استخدمت هذا الكود الحد الأقصى المسموح به لحسابك'; end if;
  if v_code.new_customers_only and exists(select 1 from public.discount_code_redemptions r where r.user_id = v_user and r.status = 'confirmed') then raise exception 'هذا الكود مخصص للعملاء الجدد'; end if;
  v_discount := case when v_code.discount_type = 'percent' then round(v_original * v_code.discount_value / 100,2) else v_code.discount_value end;
  if v_code.max_discount_egp is not null then v_discount := least(v_discount,v_code.max_discount_egp); end if;
  v_discount := least(v_discount, v_original - 0.01);
  if v_discount <= 0 then raise exception 'قيمة الخصم غير صالحة'; end if;
  new.coupon_code := v_code.code; new.original_amount_egp := v_original; new.discount_amount_egp := v_discount; new.final_amount_egp := v_original - v_discount;
  if tg_table_name in ('vehicle_payment_submissions','company_subscriptions') then new.amount_egp := v_original - v_discount; end if;
  if tg_table_name = 'managed_sourcing_subscriptions' then new.monthly_price_egp := v_original - v_discount; end if;
  insert into public.discount_code_redemptions(discount_code_id,code,user_id,service,reference_id,original_amount_egp,discount_amount_egp,final_amount_egp,status)
    values(v_code.id,v_code.code,v_user,v_service,v_reference,v_original,v_discount,v_original-v_discount,'pending');
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.preview_discount_code(p_code text, p_service text, p_reference_id uuid, p_period text DEFAULT 'monthly'::text, p_period_months integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
declare
 v_code public.discount_codes%rowtype;
 v_user uuid := auth.uid();
 v_role text;
 v_org uuid;
 v_original numeric(12,2);
 v_discount numeric(12,2);
 v_used integer;
begin
 if v_user is null then raise exception 'سجّل الدخول أولًا لاستخدام كود الخصم'; end if;
 select om.organization_id,o.organization_type into v_org,v_role
 from public.organization_memberships om join public.organizations o on o.id=om.organization_id
 where om.user_id=v_user limit 1;
 if p_service='vehicle_advertising' then
   select price_egp into v_original from public.advertising_plans where id=p_reference_id and is_active=true;
 elsif p_service='vehicle_registration' then
   if not exists(select 1 from public.vehicles where id=p_reference_id and organization_id=v_org) then raise exception 'السيارة المحددة غير مرتبطة بحسابك'; end if;
   if v_role='fleet_supplier' then select coalesce(s.supplier_vehicle_registration_fee_egp,150)*greatest(coalesce(p_period_months,1),1) into v_original from public.platform_settings s where s.id=true;
   else select coalesce(s.owner_vehicle_monthly_fee_egp,150)*greatest(coalesce(p_period_months,1),1) into v_original from public.platform_settings s where s.id=true; end if;
 elsif p_service='company_subscription' then
   if v_role <> 'company' then raise exception 'الخدمة متاحة لحسابات الشركات فقط'; end if;
   select case when p_period='yearly' then yearly_price else monthly_price end into v_original from public.platform_subscription_plans where id=p_reference_id and is_active=true;
 elsif p_service='managed_sourcing' then
   if v_role <> 'company' then raise exception 'الخدمة متاحة لحسابات الشركات فقط'; end if;
   select monthly_price_egp into v_original from public.managed_sourcing_packages where id=p_reference_id and is_active=true;
 else raise exception 'الخدمة غير مدعومة بكود الخصم'; end if;
 if v_original is null or v_original<=0 then raise exception 'تعذر تحديد السعر الحالي للخدمة'; end if;
 select * into v_code from public.discount_codes where code=upper(btrim(p_code)) for update;
 if not found or not v_code.is_active or now()<v_code.starts_at or (v_code.expires_at is not null and now()>=v_code.expires_at) then raise exception 'كود الخصم غير صالح أو منتهي الصلاحية'; end if;
 if not(p_service=any(v_code.services)) then raise exception 'كود الخصم غير متاح لهذه الخدمة'; end if;
 if v_role is null or not(v_role=any(v_code.target_roles)) then raise exception 'كود الخصم غير متاح لنوع حسابك'; end if;
 if v_original<v_code.min_order_egp then raise exception 'قيمة الطلب أقل من الحد الأدنى للكود'; end if;
 select count(*) into v_used from public.discount_code_redemptions where discount_code_id=v_code.id and status in ('pending','confirmed');
 if v_code.max_redemptions is not null and v_used>=v_code.max_redemptions then raise exception 'تم استنفاد عدد مرات استخدام الكود'; end if;
 select count(*) into v_used from public.discount_code_redemptions where discount_code_id=v_code.id and user_id=v_user and status in ('pending','confirmed');
 if v_used>=v_code.max_per_user then raise exception 'لقد استخدمت هذا الكود الحد الأقصى المسموح به لحسابك'; end if;
 if v_code.new_customers_only and exists(select 1 from public.discount_code_redemptions where user_id=v_user and status='confirmed') then raise exception 'هذا الكود مخصص للعملاء الجدد'; end if;
 v_discount:=case when v_code.discount_type='percent' then round(v_original*v_code.discount_value/100,2) else v_code.discount_value end;
 if v_code.max_discount_egp is not null then v_discount:=least(v_discount,v_code.max_discount_egp); end if;
 v_discount:=least(v_discount,v_original-0.01);
 if v_discount<=0 then raise exception 'قيمة الخصم غير صالحة'; end if;
 return jsonb_build_object('code',v_code.code,'name',v_code.name,'service',p_service,'original_amount_egp',v_original,'discount_amount_egp',v_discount,'final_amount_egp',v_original-v_discount);
end $function$;

comment on constraint vehicle_payment_submissions_allowed_period_months_check
  on public.vehicle_payment_submissions is
  'Registration periods must match the supported customer options: 1, 3, 6, or 12 months.';
