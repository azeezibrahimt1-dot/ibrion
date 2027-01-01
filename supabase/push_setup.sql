-- Closed-app notifications. Already applied to the project; kept here for the record.
create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from anon, authenticated;

-- which phone belongs to which user. No policies: apps reach it only through the two functions below
create table public.device_tokens (
  token text primary key check (char_length(token) between 20 and 500),
  user_id uuid not null references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now()
);
alter table public.device_tokens enable row level security;
revoke all on public.device_tokens from anon, authenticated;
grant select, delete on public.device_tokens to service_role;
create index device_tokens_user on public.device_tokens(user_id);

create function public.register_device(device_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  insert into public.device_tokens(token, user_id) values (device_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end $$;

create function public.remove_device(device_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.device_tokens where token = device_token and user_id = auth.uid();
$$;
revoke execute on function public.register_device(text), public.remove_device(text) from public, anon;
grant execute on function public.register_device(text), public.remove_device(text) to authenticated;

-- a random password the database uses to call the sending function
create table private.push_secret (secret text not null);
insert into private.push_secret values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

create function public.check_push_secret(given text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from private.push_secret where secret = given);
$$;
revoke execute on function public.check_push_secret(text) from public, anon, authenticated;
grant execute on function public.check_push_secret(text) to service_role;

create function private.push_new_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform net.http_post(
      url := 'https://vfxqafkfypucdmgljrht.supabase.co/functions/v1/push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', (select secret from private.push_secret limit 1)),
      body := jsonb_build_object('message_id', new.id));
  exception when others then
    raise warning 'push not queued: %', sqlerrm;   -- a notification problem must never stop the message
  end;
  return new;
end $$;
create trigger messages_push after insert on public.messages for each row execute function private.push_new_message();
