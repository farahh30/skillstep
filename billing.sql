begin;
create table if not exists public.skillstep_billing (
 user_id uuid primary key references auth.users(id) on delete cascade,
 subscription_id text unique not null,
 mode text not null check (mode in ('sandbox','live')),
 status text not null,
 approval_url text,
 paid_until timestamptz,
 revoked_at timestamptz,
 updated_at timestamptz not null default now()
);
create table if not exists public.skillstep_ai_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 usage_date date not null,
 request_count integer not null check (request_count >= 0),
 primary key(user_id,usage_date)
);
alter table public.skillstep_billing enable row level security;
alter table public.skillstep_ai_usage enable row level security;
revoke all on public.skillstep_billing,public.skillstep_ai_usage from anon,authenticated;
grant select,insert,update,delete on public.skillstep_billing,public.skillstep_ai_usage to service_role;
create or replace function public.skillstep_claim_ai(p_user uuid,p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
 if p_user is null or p_limit is null or p_limit < 1 or p_limit > 25 then return false; end if;
 insert into public.skillstep_ai_usage(user_id,usage_date,request_count)
 values(p_user,(now() at time zone 'UTC')::date,1)
 on conflict(user_id,usage_date) do update set request_count = public.skillstep_ai_usage.request_count + 1
 where public.skillstep_ai_usage.request_count < p_limit
 returning request_count into v_count;
 return v_count is not null;
end;
$$;
revoke all on function public.skillstep_claim_ai(uuid,integer) from public,anon,authenticated;
grant execute on function public.skillstep_claim_ai(uuid,integer) to service_role;
commit;
