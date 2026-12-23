-- A quote job cancelled before any quote was picked never had a price.
alter table public.jobs drop constraint jobs_pro_amount_cents_check;
alter table public.jobs add constraint jobs_pro_amount_cents_check
  check (pro_amount_cents > 0 or (route = 'take_bids' and status in ('quoting', 'cancelled')));
