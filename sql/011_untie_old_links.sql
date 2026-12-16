-- Undo 011_tie_old_links.sql. Only links this step tied, and only if nobody has moved them to another lead since.
update public.bb_portfolio_links l set lead_id = null
  from public.bb_portfolio_link_ties t where t.how = 'backfill' and t.code = l.code and l.lead_id = t.lead_id;
delete from public.bb_portfolio_link_ties where how = 'backfill';
