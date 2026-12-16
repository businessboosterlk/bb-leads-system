-- 011, step two, run once after 011_prospect_links.sql: tie the links made before today, by the same rule.
-- Each code tied is written to bb_portfolio_link_ties as 'backfill'. Undo only this step: 011_untie_old_links.sql.
with c as (
  select l.code, bb_portfolio_clear_lead(l.phone, l.for_name, l.contact) as lid
  from bb_portfolio_links l where l.lead_id is null and l.phone is not null),
t as (
  insert into bb_portfolio_link_ties (code, lead_id, how)
  select code, lid, 'backfill' from c where lid is not null
  on conflict (code) do update set lead_id = excluded.lead_id, how = 'backfill', tied_at = now()
  returning code, lead_id)
update bb_portfolio_links l set lead_id = t.lead_id from t where l.code = t.code and l.lead_id is null;
