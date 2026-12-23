-- The server key (seed and test clean-up only) may read and tidy showing data.
-- Signed-in people still change blocks and picks only through the functions.
grant select, insert, update, delete on public.showing_blocks, public.block_picks to service_role;
