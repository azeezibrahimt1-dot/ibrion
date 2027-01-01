create table public.web_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' and char_length(endpoint) < 1000),
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100),
  user_id uuid not null references auth.users(id) on delete cascade
);
alter table public.web_subscriptions enable row level security;
revoke all on public.web_subscriptions from anon, authenticated;
grant select, delete on public.web_subscriptions to service_role;
create index web_subscriptions_user on public.web_subscriptions(user_id);

create function public.register_browser(endpoint text, p256dh text, auth_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  insert into public.web_subscriptions as w values (register_browser.endpoint, register_browser.p256dh, auth_key, auth.uid())
  on conflict on constraint web_subscriptions_pkey do update set p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id;
end $$;
create function public.remove_browser(endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.web_subscriptions w where w.endpoint = remove_browser.endpoint and w.user_id = auth.uid();
$$;
revoke execute on function public.register_browser(text, text, text), public.remove_browser(text) from public, anon;
grant execute on function public.register_browser(text, text, text), public.remove_browser(text) to authenticated;

-- the web push key pair: made by the function itself, readable only by it
create table private.vapid (id int primary key default 1 check (id = 1), public_key text not null, private_key text not null);
create function public.vapid_keys(new_public text, new_private text) returns table(public_key text, private_key text)
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.vapid(public_key, private_key) values (new_public, new_private) on conflict do nothing;
  return query select v.public_key, v.private_key from private.vapid v;
end $$;
revoke execute on function public.vapid_keys(text, text) from public, anon, authenticated;
grant execute on function public.vapid_keys(text, text) to service_role;
