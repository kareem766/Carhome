create table if not exists public.public_support_ip_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default pg_catalog.now(),
  attempts integer not null default 0 check (attempts >= 0),
  updated_at timestamptz not null default pg_catalog.now()
);

alter table public.public_support_ip_rate_limits enable row level security;
revoke all on table public.public_support_ip_rate_limits from public, anon, authenticated;
grant all on table public.public_support_ip_rate_limits to service_role;

create or replace function public.consume_public_support_ip_limit(
  p_ip_hash text,
  p_window_seconds integer default 3600,
  p_max_attempts integer default 10
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_attempts integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$'
     or p_window_seconds < 60 or p_window_seconds > 86400
     or p_max_attempts < 1 or p_max_attempts > 100 then
    raise exception 'invalid rate limit arguments';
  end if;

  insert into public.public_support_ip_rate_limits as current_limit
    (ip_hash, window_started_at, attempts, updated_at)
  values (p_ip_hash, pg_catalog.now(), 1, pg_catalog.now())
  on conflict (ip_hash) do update
    set window_started_at = case
          when current_limit.window_started_at <= pg_catalog.now()
             - pg_catalog.make_interval(secs => p_window_seconds)
          then pg_catalog.now()
          else current_limit.window_started_at
        end,
        attempts = case
          when current_limit.window_started_at <= pg_catalog.now()
             - pg_catalog.make_interval(secs => p_window_seconds)
          then 1
          else current_limit.attempts + 1
        end,
        updated_at = pg_catalog.now()
  returning attempts into v_attempts;

  return v_attempts <= p_max_attempts;
end;
$function$;

revoke all on function public.consume_public_support_ip_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_public_support_ip_limit(text, integer, integer) to service_role;
