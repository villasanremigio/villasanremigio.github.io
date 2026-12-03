begin;

create table public.access_requests (
  request_id uuid primary key default gen_random_uuid(),
  request_type text not null check (request_type in ('ACCESS', 'RECOVERY')),
  first_name varchar(150),
  last_name varchar(150),
  requester_email text not null,
  message text,
  request_status text not null default 'PENDING'
    check (request_status in ('PENDING', 'COMPLETED', 'DECLINED')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references public.profiles(user_id) on delete restrict,
  constraint access_requests_email_normalized
    check (requester_email = lower(trim(requester_email))),
  constraint access_requests_access_details check (
    request_type <> 'ACCESS'
    or (length(trim(coalesce(first_name, ''))) > 0
        and length(trim(coalesce(last_name, ''))) > 0)
  )
);

create index access_requests_queue_idx
  on public.access_requests (request_status, created_at desc);
create index access_requests_email_idx
  on public.access_requests (requester_email, created_at desc);

alter table public.access_requests enable row level security;
revoke all on public.access_requests from public, anon, authenticated;
grant select on public.access_requests to authenticated;
grant update (request_status, handled_at, handled_by)
  on public.access_requests to authenticated;

create policy "Admins read access requests"
on public.access_requests for select to authenticated
using (public.is_active_admin());

create policy "Admins handle access requests"
on public.access_requests for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create or replace function public.submit_access_request(
  p_request_type text,
  p_first_name text,
  p_last_name text,
  p_requester_email text,
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(trim(coalesce(p_requester_email, '')));
  new_request_id uuid;
begin
  if p_request_type not in ('ACCESS', 'RECOVERY') then
    raise exception 'Unsupported request type.';
  end if;
  if normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid email address is required.';
  end if;
  if p_request_type = 'ACCESS'
     and (length(trim(coalesce(p_first_name, ''))) = 0
       or length(trim(coalesce(p_last_name, ''))) = 0) then
    raise exception 'First and last name are required for an access request.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(normalized_email));
  if exists (
    select 1 from public.access_requests r
    where r.requester_email = normalized_email
      and r.created_at > now() - interval '15 minutes'
  ) then
    raise exception 'A recent request for this email is already being reviewed.';
  end if;

  insert into public.access_requests (
    request_type, first_name, last_name, requester_email, message
  ) values (
    p_request_type,
    nullif(trim(coalesce(p_first_name, '')), ''),
    nullif(trim(coalesce(p_last_name, '')), ''),
    normalized_email,
    nullif(trim(coalesce(p_message, '')), '')
  ) returning request_id into new_request_id;

  return new_request_id;
end;
$$;

revoke all on function public.submit_access_request(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_access_request(text, text, text, text, text)
  to anon, authenticated;

commit;
