-- 012, 21 Dec 2026. Call alerts for timed follow-ups.
-- Alert 1 "Call now" at the follow-up time. Alert 2 "Did you call?" 15 minutes later, unless the follow-up is
-- ticked done or a call was logged on the lead at or after that time.
-- Every day, for call times 07:00 to 21:00 Colombo. A new time on the follow-up gives a new pair of alerts.
-- bb_leads_followups_due keeps only the UNTIMED follow-ups (08:30 on weekdays), so nobody gets a third alert.
-- bb_notify_send_after and bb_leads_dispatch are NOT changed: this function queues through the dispatcher and then
-- sets send_after on its own rows only, so a 6 PM call rings at 6 PM.
-- Undo: 012_rollback.sql.

create or replace function public.bb_leads_call_alerts(p_dry boolean default false, p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_local timestamp := p_now at time zone 'Asia/Colombo';
  v_call jsonb; v_check jsonb;
  v_sent_call jsonb := '[]'::jsonb; v_sent_check jsonb := '[]'::jsonb;
begin
  -- alert 1: looks one minute ahead, so the row is waiting when the clock reaches the time
  with f as (
    select f.id, f.pipeline_id, f.note, p.name, p.stage, p.owner,
           left(coalesce(nullif(btrim(p.contact_name), ''), p.name), 40) who,
           f.due_date + substring(btrim(f.due_time) from '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]')::time due_local
      from lead_follow_ups f join pipeline p on p.id = f.pipeline_id
     where coalesce(f.is_done, false) = false and f.due_date = v_local::date
       and btrim(coalesce(f.due_time, '')) ~ '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]'
       and p.archived_at is null and coalesce(p.stage, '') not in ('closed_won', 'closed_lost')
       and coalesce(p.status, '') <> 'closed'),
  d as (
    select f.*, to_char(f.due_local, 'YYYY-MM-DD HH24:MI') due_key from f
     where f.due_local::time between time '07:00' and time '21:00'
       and f.due_local > v_local - interval '10 minutes'
       and f.due_local <= v_local + interval '1 minute')
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id, 'lead_id', d.pipeline_id, 'name', d.who, 'stage', 'call_now', 'log_key', d.due_key,
           'rec', to_jsonb(public.bb_leads_owner_ids(d.owner)),
           'sort', extract(epoch from d.due_local),
           'title', 'Call now: ' || d.who,
           'body', coalesce(public.bb_leads_safe_note(d.note) || '. ', '') || 'Booked for ' ||
                   to_char(d.due_local, 'HH24:MI') || '. Lead: ' || left(d.name, 40) || '. Stage: ' ||
                   public.bb_leads_stage_label(d.stage) || '.' || public.bb_leads_owner_line(d.owner))),
         '[]'::jsonb)
    into v_call
    from d
   where not exists (select 1 from bb_leads_reminder_log g where g.follow_up_id = d.id and g.due_key = d.due_key);

  -- alert 2: 15 minutes after the time, only when alert 1 went out for that same time
  with f as (
    select f.id, f.pipeline_id, p.name, p.stage, p.owner,
           left(coalesce(nullif(btrim(p.contact_name), ''), p.name), 40) who,
           f.due_date + substring(btrim(f.due_time) from '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]')::time due_local
      from lead_follow_ups f join pipeline p on p.id = f.pipeline_id
     where coalesce(f.is_done, false) = false and f.due_date = v_local::date
       and btrim(coalesce(f.due_time, '')) ~ '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]'
       and p.archived_at is null and coalesce(p.stage, '') not in ('closed_won', 'closed_lost')
       and coalesce(p.status, '') <> 'closed'),
  d as (
    select f.*, to_char(f.due_local, 'YYYY-MM-DD HH24:MI') due_key from f
     where f.due_local::time between time '07:00' and time '21:00'
       and f.due_local + interval '15 minutes' <= v_local
       and f.due_local + interval '15 minutes' > v_local - interval '10 minutes')
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id, 'lead_id', d.pipeline_id, 'name', d.who, 'stage', 'call_check', 'log_key', d.due_key || ' +15',
           'rec', to_jsonb(public.bb_leads_owner_ids(d.owner)),
           'sort', extract(epoch from d.due_local),
           'title', 'Did you call ' || d.who || '?',
           'body', 'It was booked for ' || to_char(d.due_local, 'HH24:MI') || '. Log the call or tick it done. Lead: ' ||
                   left(d.name, 40) || '.' || public.bb_leads_owner_line(d.owner))),
         '[]'::jsonb)
    into v_check
    from d
   where exists (select 1 from bb_leads_reminder_log g where g.follow_up_id = d.id and g.due_key = d.due_key)
     and not exists (select 1 from bb_leads_reminder_log g where g.follow_up_id = d.id and g.due_key = d.due_key || ' +15')
     and not exists (select 1 from lead_activities a where a.pipeline_id = d.pipeline_id and a.type = 'call'
                        and a.created_at >= (d.due_local at time zone 'Asia/Colombo'));

  begin
    -- two sources, so the second alert does not replace the first on the phone
    v_sent_call := public.bb_leads_dispatch('leads_call_now', v_call, 'Calls due now: %n',
                     '%n calls are due now. First up: %list.');
    v_sent_check := public.bb_leads_dispatch('leads_call_check', v_check, 'Calls not logged: %n',
                     'Did you call %list?');
    update bb_notify_queue q
       set send_after = coalesce(
             (select (f.due_date + substring(btrim(f.due_time) from '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]')::time)
                       at time zone 'Asia/Colombo'
                from lead_follow_ups f
               where f.id = q.source_id and q.source_table = 'leads_call_now'), p_now)
     where q.id in (select (e->>'queue_id')::bigint from jsonb_array_elements(v_sent_call || v_sent_check) e);
    if p_dry then raise exception 'BB_DRY_RUN'; end if;
  exception when others then
    if sqlerrm <> 'BB_DRY_RUN' then raise; end if;
  end;
  return jsonb_build_object('dry', p_dry, 'local', to_char(v_local, 'Dy DD Mon HH24:MI'),
                            'call_now', v_sent_call, 'did_you_call', v_sent_check);
end $function$;

revoke all on function public.bb_leads_call_alerts(boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.bb_leads_call_alerts(boolean, timestamptz) to service_role;

-- timed follow-ups now belong to bb_leads_call_alerts; only this filter changed
CREATE OR REPLACE FUNCTION public.bb_leads_followups_due(p_dry boolean DEFAULT false, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_local timestamp := p_now at time zone 'Asia/Colombo';
  v_today date := (p_now at time zone 'Asia/Colombo')::date;
  v_t     time := (p_now at time zone 'Asia/Colombo')::time;
  v_items jsonb; v_n int := 0; v_sent jsonb := '[]'::jsonb;
begin
  if extract(isodow from v_local) > 5 or v_t < time '07:00' or v_t > time '18:00' then
    return jsonb_build_object('dry', p_dry, 'skipped', 'outside 07:00 to 18:00 Colombo on a weekday',
                              'local', to_char(v_local, 'Dy HH24:MI'));
  end if;
  with f as (
    select f.id, f.pipeline_id, f.note, p.name, p.stage, p.owner, f.due_date,
           case when btrim(coalesce(f.due_time, '')) ~ '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]'
                then f.due_date + substring(btrim(f.due_time) from '^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]')::time end due_local
      from lead_follow_ups f join pipeline p on p.id = f.pipeline_id
     where coalesce(f.is_done, false) = false and f.due_date = v_today
       and p.archived_at is null and coalesce(p.stage, '') not in ('closed_won', 'closed_lost')
       and coalesce(p.status, '') <> 'closed'),
  d as (
    select f.*, f.due_date::text || ' ' || coalesce(to_char(f.due_local, 'HH24:MI'), 'day') due_key from f
     where f.due_local is null and v_t >= time '08:30' and v_t < time '09:00')
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id, 'lead_id', d.pipeline_id, 'name', left(d.name, 40), 'stage', 'due', 'log_key', d.due_key,
           'rec', to_jsonb(public.bb_leads_owner_ids(d.owner)),
           'sort', extract(epoch from coalesce(d.due_local, v_today + time '08:30')),
           'title', case when d.due_local is null then 'Follow-up today: '
                         else 'Follow-up at ' || to_char(d.due_local, 'HH24:MI') || ': ' end || left(d.name, 40),
           'body', coalesce(public.bb_leads_safe_note(d.note) || '.', 'A follow-up is booked.') ||
                   ' Stage: ' || public.bb_leads_stage_label(d.stage) || '.' || public.bb_leads_owner_line(d.owner))),
         '[]'::jsonb), count(*)
    into v_items, v_n
    from d
   where not exists (select 1 from bb_leads_reminder_log g where g.follow_up_id = d.id and g.due_key = d.due_key);

  begin
    v_sent := public.bb_leads_dispatch('leads_followup', v_items, 'Follow-ups due: %n',
              '%n follow-ups are due. First up: %list.');
    if p_dry then raise exception 'BB_DRY_RUN'; end if;
  exception when others then
    if sqlerrm <> 'BB_DRY_RUN' then raise; end if;
  end;
  return jsonb_build_object('dry', p_dry, 'local', to_char(v_local, 'Dy DD Mon HH24:MI'), 'due', v_n, 'alerts', v_sent);
end $function$;

-- 06:30 to 21:29 Colombo (01:00 to 15:59 UTC), every day. The function itself holds the 07:00 to 21:00 rule.
select cron.schedule('bb-leads-call-alerts-1m', '* 1-15 * * *', $$select public.bb_leads_call_alerts(false)$$);
