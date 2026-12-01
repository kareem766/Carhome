-- Keep organization record identity immutable for customer-side updates.
-- Platform administrators retain the existing administrative workflow.
create or replace function public.guard_organization_record_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is not null
     and not exists (
       select 1
       from public.platform_admins a
       where a.user_id = auth.uid()
     )
     and (
       new.id is distinct from old.id
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at
     ) then
    raise exception 'Organization identity fields can only be changed by platform administrators'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

revoke all on function public.guard_organization_record_identity() from public, anon, authenticated;

drop trigger if exists organizations_guard_record_identity on public.organizations;
create trigger organizations_guard_record_identity
before update on public.organizations
for each row
execute function public.guard_organization_record_identity();

comment on function public.guard_organization_record_identity() is
  'Prevents customer-side changes to organization primary identity and creator metadata; platform admins retain controlled administrative access.';
