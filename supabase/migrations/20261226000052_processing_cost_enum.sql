-- Card processing cost is an HBI operating expense (founder decision 2026-12-26, Option A).
alter type public.ledger_kind add value if not exists 'processing_cost';
