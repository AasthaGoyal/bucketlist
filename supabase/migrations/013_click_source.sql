-- Bucketlist 013: where a partner click's visit came from. Safe to run more than once.
-- Adds one optional column: "youtube" when the visitor arrived from YouTube (?utm_source=youtube or a YouTube
-- referrer), empty otherwise. No personal data. Existing rows are not changed.
alter table public.affiliate_clicks add column if not exists source text;
alter table public.affiliate_clicks drop constraint if exists affiliate_clicks_source_check;
alter table public.affiliate_clicks add constraint affiliate_clicks_source_check check (source is null or length(source) <= 40);
-- To see YouTube clicks (as an admin, in the SQL editor):
--   select partner, page, count(*) from public.affiliate_clicks where source = 'youtube' group by 1, 2 order by 3 desc;
