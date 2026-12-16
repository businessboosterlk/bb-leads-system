-- 011 test, 16 Dec 2026. Runs 011, the tie of the old links, 24 checks and the rollback as ONE statement that
-- always ends by raising the results, so the database keeps NOTHING. Read the RESULT in the error message.
do $outer$ begin
execute $body$ do $run$ begin null; end $run$ $body$;
execute $all$

create table if not exists public.bb_portfolio_link_ties (
  code text primary key,
  lead_id bigint not null,
  how text not null check (how in ('auto', 'backfill')),
  tied_at timestamptz not null default now()
);
alter table public.bb_portfolio_link_ties enable row level security;
revoke all on table public.bb_portfolio_link_ties from public, anon, authenticated;

create or replace function public.bb_portfolio_lead_for(p_phone text)
returns bigint language sql stable security definer set search_path = public as $$
  with d as (select right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 9) as p9),
  c as (select pl.id, pl.archived_at from pipeline pl, d
        where length(d.p9) = 9 and right(regexp_replace(coalesce(pl.contact_phone, ''), '[^0-9]', '', 'g'), 9) = d.p9)
  select case when count(*) filter (where archived_at is null) = 1 then min(id) filter (where archived_at is null)
              when count(*) = 1 then min(id) end
  from c
$$;

create or replace function public.bb_portfolio_words(t text)
returns text[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(w), '{}') from regexp_split_to_table(lower(coalesce(t, '')), '[^[:alnum:]]+') w
  where length(w) >= 3
    and w <> all (array['the','and','pvt','ltd','private','limited','company','sri','lanka','srilanka','ceylon',
                        'tour','tours','travel','travels','holidays','solutions','mohamed','mohammed','mhmd'])
$$;

create or replace function public.bb_portfolio_clear_lead(p_phone text, p_for text, p_contact text)
returns bigint language sql stable security definer set search_path = public as $$
  select pl.id from pipeline pl
  where pl.id = bb_portfolio_lead_for(p_phone)
    and coalesce(p_for, '') !~* '\mtest\M'
    and bb_portfolio_words(coalesce(pl.name, '') || ' ' || coalesce(pl.contact_name, ''))
        && bb_portfolio_words(coalesce(p_for, '') || ' ' || coalesce(p_contact, ''))
$$;

create or replace function public.bb_portfolio_link_autotie()
returns trigger language plpgsql security definer set search_path = public as $$
declare lid bigint;
begin
  if new.lead_id is not null or new.phone is null then return new; end if;
  begin
    lid := bb_portfolio_clear_lead(new.phone, new.for_name, new.contact);
    if lid is not null then
      insert into bb_portfolio_link_ties (code, lead_id, how) values (new.code, lid, 'auto')
        on conflict (code) do update set lead_id = excluded.lead_id, how = 'auto', tied_at = now();
      new.lead_id := lid;
    end if;
  exception when others then new.lead_id := null;
  end;
  return new;
end $$;

drop trigger if exists bb_portfolio_link_autotie on public.bb_portfolio_links;
create trigger bb_portfolio_link_autotie before insert on public.bb_portfolio_links
  for each row execute function public.bb_portfolio_link_autotie();

revoke all on function public.bb_portfolio_lead_for(text) from public, anon, authenticated;
revoke all on function public.bb_portfolio_words(text) from public, anon, authenticated;
revoke all on function public.bb_portfolio_clear_lead(text, text, text) from public, anon, authenticated;
revoke all on function public.bb_portfolio_link_autotie() from public, anon, authenticated;

create or replace function public.leads_portfolio_lead_links(p_lead bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or p_lead is null or not leads_can_lead(p_lead) then raise exception 'not your lead' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by x.created_at desc) from (
    select l.code, l.lead_id as lead, l.for_name as "for", l.contact as name, l.industry, l.note, l.hours, l.phone, l.made_by,
      l.created_at, l.expires_at,
      (select count(*) from bb_portfolio_opens o where o.code = l.code) as opens,
      coalesce((select jsonb_agg(jsonb_build_object('at', o.opened_at, 'device', o.device, 'expired', o.expired,
          'seconds', o.seconds, 'sections', o.sections, 'pieces', o.pieces, 'tapped', o.tapped, 'dwell', o.dwell,
          'loved', o.loved, 'rating', o.rating, 'feedback', o.rating_note) order by o.opened_at desc)
        from bb_portfolio_opens o where o.code = l.code), '[]'::jsonb) as visits
    from bb_portfolio_links l
    where l.lead_id = p_lead) x), '[]'::jsonb);
end $$;

create or replace function public.leads_portfolio_link_extend(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r bb_portfolio_links; t timestamptz := now() + interval '48 hours'; ok boolean;
begin
  if auth.uid() is null then raise exception 'sign in' using errcode = '42501'; end if;
  select * into r from bb_portfolio_links where code = p_code for update;
  if not found then raise exception 'not your lead' using errcode = '42501'; end if;
  ok := case when r.lead_id is null then coalesce(app_is_master(), false) else coalesce(leads_can_lead(r.lead_id), false) end;
  if not ok then raise exception 'not your lead' using errcode = '42501'; end if;
  if r.expires_at < t then
    update bb_portfolio_links set expires_at = t, hours = 48 where code = p_code returning * into r;
  end if;
  return jsonb_build_object('code', r.code, 'expires_at', r.expires_at, 'hours', r.hours);
end $$;

revoke all on function public.leads_portfolio_lead_links(bigint) from public, anon;
revoke all on function public.leads_portfolio_link_extend(text) from public, anon;
grant execute on function public.leads_portfolio_lead_links(bigint) to authenticated;
grant execute on function public.leads_portfolio_link_extend(text) to authenticated;
create temp table t_out (j jsonb);
do $$
declare out jsonb := '{}'; a bigint; b bigint; c1 bigint; c2 bigint; z bigint; n int; j jsonb; refused boolean; e1 timestamptz; e2 timestamptz;
  boss text := json_build_object('sub','0a16d502-15e8-4ff1-b86c-0cdbd1ed4277','role','authenticated')::text;
  staff text := json_build_object('sub','87b52836-5085-43f8-9d2f-828b1d3e3bfa','role','authenticated')::text;
begin
  out := out || jsonb_build_object(
    '01 anon cannot read a lead''s links', not has_function_privilege('anon', 'public.leads_portfolio_lead_links(bigint)', 'execute'),
    '02 anon cannot give more days', not has_function_privilege('anon', 'public.leads_portfolio_link_extend(text)', 'execute'),
    '03 anon cannot read the ties list', not has_table_privilege('anon', 'public.bb_portfolio_link_ties', 'select'),
    '04 signed in cannot call the matcher', not has_function_privilege('authenticated', 'public.bb_portfolio_clear_lead(text,text,text)', 'execute'));
  insert into pipeline (name, contact_name, contact_phone, stage) values ('Zzqx Bakery', 'Quorvan', '+94 70 000 9911', 'new_lead') returning id into a;
  insert into pipeline (name, contact_name, contact_phone, stage, archived_at) values ('Zzqx Twin', 'Vexler', '0700009922', 'new_lead', now()) returning id into z;
  insert into pipeline (name, contact_name, contact_phone, stage) values ('Zzqx Twin', 'Vexler', '0700009922', 'new_lead') returning id into b;
  insert into pipeline (name, contact_name, contact_phone, stage) values ('Zzqx Pair', 'Brundle', '0700009933', 'new_lead') returning id into c1;
  insert into pipeline (name, contact_name, contact_phone, stage) values ('Zzqx Pair', 'Brundle', '0700009933', 'new_lead') returning id into c2;
  insert into bb_portfolio_links (code, for_name, contact, hours, phone, expires_at) values
    ('zzT1', 'Zzqx Bakery', 'Quorvan', 48, '94700009911', now() - interval '3 days'),
    ('zzT2', 'Somebody Else', 'Nobody', 48, '94700009911', now() + interval '6 days'),
    ('zzT3', 'Zzqx Twin', 'Vexler', 48, '94700009922', now() + interval '1 hour'),
    ('zzT4', 'Zzqx Pair', 'Brundle', 48, '94700009933', now() + interval '1 hour'),
    ('zzT5', 'Zzqx Bakery', 'Quorvan', 48, null, now() + interval '1 hour');
  insert into bb_portfolio_links (code, for_name, contact, hours, phone, expires_at, lead_id) values ('zzT6', 'Zzqx Bakery', 'Quorvan', 48, '94700009911', now() + interval '6 days', c1);
  out := out || jsonb_build_object(
    '05 new link ties itself', (select lead_id = a from bb_portfolio_links where code = 'zzT1'),
    '06 and is written to the undo list', exists (select 1 from bb_portfolio_link_ties where code = 'zzT1' and lead_id = a and how = 'auto'),
    '07 names differ: not tied', (select lead_id is null from bb_portfolio_links where code = 'zzT2'),
    '08 archived twin ignored, active card wins', (select lead_id = b from bb_portfolio_links where code = 'zzT3'),
    '09 two active cards: not tied', (select lead_id is null from bb_portfolio_links where code = 'zzT4'),
    '10 no phone: not tied', (select lead_id is null from bb_portfolio_links where code = 'zzT5'),
    '11 a lead already set is not overwritten', (select lead_id = c1 from bb_portfolio_links where code = 'zzT6'));
  insert into bb_portfolio_opens (for_name, site, code, device, expired, seconds, sections, pieces, tapped, dwell, loved)
    values ('Zzqx Bakery', 'businessbooster', 'zzT1', 'phone', false, 95, array['Reels'], array['Leon, reel: Hook'], array['whatsapp'], '{"p":{"Leon, reel: Hook":61},"s":{"Reels":80}}', array['Leon, reel: Hook']);
  perform set_config('request.jwt.claims', staff, true);
  begin perform leads_portfolio_lead_links(a); refused := false; exception when insufficient_privilege then refused := true; end;
  out := out || jsonb_build_object('12 salesperson cannot read someone else''s lead', refused);
  begin perform leads_portfolio_link_extend('zzT1'); refused := false; exception when insufficient_privilege then refused := true; end;
  out := out || jsonb_build_object('13 salesperson cannot extend someone else''s link', refused);
  begin perform leads_portfolio_link_extend('zzT5'); refused := false; exception when insufficient_privilege then refused := true; end;
  out := out || jsonb_build_object('14 salesperson cannot extend an untied link', refused);
  perform set_config('request.jwt.claims', '{}', true);
  begin perform leads_portfolio_link_extend('zzT1'); refused := false; exception when insufficient_privilege then refused := true; end;
  out := out || jsonb_build_object('15 nobody signed in: refused', refused);
  perform set_config('request.jwt.claims', boss, true);
  j := leads_portfolio_lead_links(a);
  out := out || jsonb_build_object(
    '16 the lead page gets the time on each reel', j->0->'visits'->0->'dwell'->'p'->>'Leon, reel: Hook' = '61',
    '17 and what they tapped', j->0->'visits'->0->'tapped'->>0 = 'whatsapp',
    '18 and only that lead''s links', jsonb_array_length(j) = 1);
  j := leads_portfolio_link_extend('zzT1');
  out := out || jsonb_build_object('19 expired link works again for 48 hours', (j->>'expires_at')::timestamptz between now() + interval '47 hours' and now() + interval '49 hours',
    '20 same code', j->>'code' = 'zzT1');
  select expires_at into e1 from bb_portfolio_links where code = 'zzT6';
  perform leads_portfolio_link_extend('zzT6');
  select expires_at into e2 from bb_portfolio_links where code = 'zzT6';
  out := out || jsonb_build_object('21 a link with 6 days left is not shortened', e1 = e2);
  delete from bb_portfolio_opens where code like 'zzT%';
  delete from bb_portfolio_link_ties where code like 'zzT%';
  delete from bb_portfolio_links where code like 'zzT%';
  insert into t_out values (out);
end $$;
create temp table t_before as select code, lead_id from bb_portfolio_links;
with c as (
  select l.code, bb_portfolio_clear_lead(l.phone, l.for_name, l.contact) as lid
  from bb_portfolio_links l where l.lead_id is null and l.phone is not null),
t as (
  insert into bb_portfolio_link_ties (code, lead_id, how)
  select code, lid, 'backfill' from c where lid is not null
  on conflict (code) do update set lead_id = excluded.lead_id, how = 'backfill', tied_at = now()
  returning code, lead_id)
update bb_portfolio_links l set lead_id = t.lead_id from t where l.code = t.code and l.lead_id is null;
create temp table t_preview as select (select count(*) from bb_portfolio_link_ties where how = 'backfill') as tied,
  (select count(*) from bb_portfolio_links) as links,
  (select count(*) from bb_portfolio_links where phone is not null) as with_phone,
  (select count(*) from bb_portfolio_links l where l.lead_id is null and l.phone is not null and bb_portfolio_lead_for(l.phone) is not null) as left_names_differ;
update public.bb_portfolio_links l set lead_id = null
  from public.bb_portfolio_link_ties t where t.how = 'backfill' and t.code = l.code and l.lead_id = t.lead_id;
delete from public.bb_portfolio_link_ties where how = 'backfill';
create temp table t_untie as select count(*) as changed from bb_portfolio_links l join t_before b using (code) where l.lead_id is distinct from b.lead_id;
with c as (
  select l.code, bb_portfolio_clear_lead(l.phone, l.for_name, l.contact) as lid
  from bb_portfolio_links l where l.lead_id is null and l.phone is not null),
t as (
  insert into bb_portfolio_link_ties (code, lead_id, how)
  select code, lid, 'backfill' from c where lid is not null
  on conflict (code) do update set lead_id = excluded.lead_id, how = 'backfill', tied_at = now()
  returning code, lead_id)
update bb_portfolio_links l set lead_id = t.lead_id from t where l.code = t.code and l.lead_id is null;
update public.bb_portfolio_links l set lead_id = null
  from public.bb_portfolio_link_ties t where t.code = l.code and l.lead_id = t.lead_id;
drop trigger if exists bb_portfolio_link_autotie on public.bb_portfolio_links;
drop function if exists public.bb_portfolio_link_autotie();
drop function if exists public.leads_portfolio_lead_links(bigint);
drop function if exists public.leads_portfolio_link_extend(text);
drop function if exists public.bb_portfolio_clear_lead(text, text, text);
drop function if exists public.bb_portfolio_words(text);
drop function if exists public.bb_portfolio_lead_for(text);
drop table if exists public.bb_portfolio_link_ties;
do $$
declare out jsonb;
begin
  select j || jsonb_build_object(
    '22 undoing the tie puts every old link back exactly', (select changed = 0 from t_untie),
    '23 rollback puts every old link back exactly', not exists (select 1 from bb_portfolio_links l join t_before b using (code) where l.lead_id is distinct from b.lead_id),
    '24 rollback removes all of it', to_regclass('public.bb_portfolio_link_ties') is null and to_regprocedure('public.leads_portfolio_link_extend(text)') is null and to_regprocedure('public.leads_portfolio_lead_links(bigint)') is null,
    'preview', (select to_jsonb(p) from t_preview p)) into out from t_out;
  raise exception 'RESULT %', jsonb_pretty(out);
end $$;

$all$;
end $outer$;
