-- Job board, Step A (part 1): new kinds for quote jobs. Kept in their own
-- migration because Postgres can't use a new enum value in the same transaction.
alter type public.job_route add value if not exists 'take_bids';
alter type public.job_status add value if not exists 'quoting' before 'awaiting_payment';
