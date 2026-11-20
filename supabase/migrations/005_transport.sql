-- Bucketlist 005: how the traveller gets into each stop (chosen train / ferry / flight option). Safe to run more than once.
alter table public.trip_stops add column if not exists arrival jsonb;
