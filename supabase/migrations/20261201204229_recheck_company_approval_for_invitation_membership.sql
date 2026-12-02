create or replace function public.company_accept_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_inv public.organization_invitations%rowtype;
begin
  if v_uid is null then
    raise exception 'يجب تسجيل الدخول';
  end if;

  select lower(u.email) into v_email
  from auth.users u
  where u.id = v_uid;

  if v_email is null then
    raise exception 'الحساب لا يحتوي على بريد إلكتروني موثق';
  end if;

  select i.* into v_inv
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id
  where i.id = p_invitation_id
    and lower(i.email) = v_email
    and i.status = 'pending'
    and i.expires_at > now()
    and o.organization_type = 'company'::public.organization_type
    and o.approval_status = 'approved'
  for update of i;

  if not found then
    raise exception 'الدعوة غير موجودة أو منتهية أو لا تخص بريد حسابك أو أن الشركة غير معتمدة';
  end if;

  if exists (
    select 1 from public.organization_memberships m
    where m.organization_id = v_inv.organization_id
      and m.user_id = v_uid
  ) then
    update public.organization_invitations
    set status = 'accepted', accepted_by = v_uid, accepted_at = now()
    where id = v_inv.id;
    return true;
  end if;

  insert into public.organization_memberships(organization_id, user_id, role)
  values (v_inv.organization_id, v_uid, v_inv.role);

  update public.organization_invitations
  set status = 'accepted', accepted_by = v_uid, accepted_at = now()
  where id = v_inv.id;

  return true;
end;
$function$;

create or replace function public.company_list_members()
returns table(
  user_id uuid,
  role public.organization_member_role,
  created_at timestamptz,
  email text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_org uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'يجب تسجيل الدخول';
  end if;

  select m.organization_id into v_org
  from public.organization_memberships m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = (select auth.uid())
    and o.organization_type = 'company'::public.organization_type
    and o.approval_status = 'approved'
  order by m.created_at
  limit 1;

  if v_org is null then
    raise exception 'حساب شركة معتمد فقط يمكنه عرض أعضاء الفريق';
  end if;

  return query
  select m.user_id, m.role, m.created_at, u.email::text
  from public.organization_memberships m
  join auth.users u on u.id = m.user_id
  where m.organization_id = v_org
  order by m.created_at;
end;
$function$;
