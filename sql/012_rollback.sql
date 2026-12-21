-- Undo 012: stop the minute job, drop the call alert function, put the old follow-up alert back exactly as it was.
-- Nothing in any table is deleted.
select cron.unschedule('bb-leads-call-alerts-1m') where exists (select 1 from cron.job where jobname = 'bb-leads-call-alerts-1m');
drop function if exists public.bb_leads_call_alerts(boolean, timestamptz);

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
     where (f.due_local is not null and f.due_local > v_local - interval '15 minutes'
                                    and f.due_local <= v_local + interval '15 minutes')
        or (f.due_local is null and v_t >= time '08:30' and v_t < time '09:00'))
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
