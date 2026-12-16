-- Undo all of 011: untie what it tied (unless a person has moved the link since), then remove what it added.
-- Links given 2 more days keep their later expiry.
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
