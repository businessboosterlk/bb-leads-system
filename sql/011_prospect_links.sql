-- 011, 16 Dec 2026. Prospect portfolio links shown on the lead, with a Give 2 more days button.
-- Adds: (1) a new portfolio link ties itself to its lead by phone number, however it was made (/link or the app);
--       (2) leads_portfolio_lead_links: one lead's links with everything they did on the page;
--       (3) leads_portfolio_link_extend: the same link works for 48 more hours, signed in, no inbox key.
-- A link is tied only when the number points at ONE lead card (the one active card, or the only card there is) AND the
-- name on the link shares a word with the name on the lead. Anything else stays untied for a person to decide.
-- A lead_id already set is never touched. Old links are NOT tied by this file: that is 011_tie_old_links.sql.
-- Every automatic tie is written to bb_portfolio_link_ties, so it can be undone. Undo all of it: 011_rollback.sql.
-- Test: 011_test.sql (runs everything inside a transaction and raises at the end, so nothing is kept).

create table if not exists public.bb_portfolio_link_ties (
  code text primary key,
  lead_id bigint not null,
  how text not null check (how in ('auto', 'backfill')),
  tied_at timestamptz not null default now()
);
alter table public.bb_portfolio_link_ties enable row level security;
revoke all on table public.bb_portfolio_link_ties from public, anon, authenticated;

-- the lead card a phone number points at, or null when it is not clear
create or replace function public.bb_portfolio_lead_for(p_phone text)
returns bigint language sql stable security definer set search_path = public as $$
  with d as (select right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 9) as p9),
  c as (select pl.id, pl.archived_at from pipeline pl, d
        where length(d.p9) = 9 and right(regexp_replace(coalesce(pl.contact_phone, ''), '[^0-9]', '', 'g'), 9) = d.p9)
  select case when count(*) filter (where archived_at is null) = 1 then min(id) filter (where archived_at is null)
              when count(*) = 1 then min(id) end
  from c
$$;

-- the words of a name that can tell one person or business from another
create or replace function public.bb_portfolio_words(t text)
returns text[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(w), '{}') from regexp_split_to_table(lower(coalesce(t, '')), '[^[:alnum:]]+') w
  where length(w) >= 3
    and w <> all (array['the','and','pvt','ltd','private','limited','company','sri','lanka','srilanka','ceylon',
                        'tour','tours','travel','travels','holidays','solutions','mohamed','mohammed','mhmd'])
$$;

-- the lead a link clearly belongs to: one card for the number AND the names agree. Otherwise null.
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
  -- making the link must never fail because of the tie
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

-- One lead's links with each visit in full. Same ownership rule as making a link. Same visit shape as bb_portfolio_links_list.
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

-- Give 2 more days: the same code works until 48 hours from now, also after it has expired. Never shortens a link.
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
