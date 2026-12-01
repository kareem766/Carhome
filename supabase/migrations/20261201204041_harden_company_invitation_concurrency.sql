create unique index if not exists organization_invitations_one_pending_email_per_org_uidx
on public.organization_invitations (organization_id, lower(email))
where status = 'pending';

create or replace function public.company_invite_member(
  p_email text,
  p_role public.organization_member_role default 'member'::public.organization_member_role
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_role public.organization_member_role;
  v_id uuid;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_local text;
  v_domain text;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  if v_email = '' or length(v_email) > 254
     or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+$'
     or position('..' in v_email) > 0 then
    raise exception 'البريد الإلكتروني غير صالح';
  end if;
  v_local := split_part(v_email, '@', 1);
  v_domain := split_part(v_email, '@', 2);
  if length(v_local) > 64
     or left(v_local, 1) = '.'
     or right(v_local, 1) = '.'
     or v_domain !~ '^[A-Za-z0-9-]+(\\\\.[A-Za-z0-9-]+)+$'
     or length(v_domain) > 253 then
    raise exception 'البريد الإلكتروني غير صالح';
  end if;

  select m.organization_id, m.role into v_org, v_role
  from public.organization_memberships m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = v_uid and o.organization_type = 'company'
    and o.approval_status = 'approved'
  order by m.created_at limit 1;

  if v_org is null then raise exception 'حساب شركة معتمد فقط يمكنه دعوة الموظفين'; end if;
  if v_role not in ('owner', 'manager') then raise exception 'ليست لديك صلاحية دعوة موظفين'; end if;
  if p_role not in ('manager', 'member') then raise exception 'الدور المطلوب غير صالح'; end if;
  if p_role = 'manager' and v_role <> 'owner' then raise exception 'إضافة مدير تتطلب صلاحية مالك الشركة'; end if;

  if exists (
    select 1 from public.organization_memberships m
    join auth.users u on u.id = m.user_id
    where m.organization_id = v_org and lower(u.email) = v_email
  ) then raise exception 'هذا المستخدم عضو بالفعل في الشركة'; end if;

  update public.organization_invitations
  set status = 'expired'
  where organization_id = v_org and lower(email) = v_email
    and status = 'pending' and expires_at <= now();

  if exists (
    select 1 from public.organization_invitations
    where organization_id = v_org and lower(email) = v_email
      and status = 'pending' and expires_at > now()
  ) then raise exception 'يوجد بالفعل طلب دعوة نشط لهذا البريد'; end if;

  begin
    insert into public.organization_invitations(organization_id, email, role, invited_by)
    values (v_org, v_email, p_role, v_uid)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'يوجد بالفعل طلب دعوة نشط لهذا البريد';
  end;
  return v_id;
end;
$function$;

revoke all on function public.company_invite_member(text, public.organization_member_role) from public;
grant execute on function public.company_invite_member(text, public.organization_member_role) to authenticated;
