-- The agent's own picks carry the block number too.
create or replace function public.agent_home()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid(); st record;
begin
  perform public._require_agent();
  select * into st from public.agent_standing(me);
  return jsonb_build_object(
    'license_checked', exists (select 1 from public.agent_profiles a where a.user_id = me and a.license_checked_at is not null),
    'score', st.score,
    'late_drops_90d', st.late_drops_90d,
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'block_no', b.block_no, 'property_name', p.name, 'unit_label', u.label, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
        'fee_cents', b.fee_cents, 'bonus_cents', b.bonus_cents, 'note', b.note, 'spots', b.spots,
        'picked', (select count(*) from public.block_picks k where k.block_id = b.id and k.dropped_at is null),
        'mine', exists (select 1 from public.block_picks k where k.block_id = b.id and k.agent_id = me and k.dropped_at is null)
      ) order by b.starts_at)
      from public.showing_blocks b
      join public.properties p on p.id = b.property_id
      left join public.units u on u.id = b.unit_id
      where b.cancelled_at is null and b.starts_at > now() and b.starts_at < now() + interval '8 days'
    ), '[]'::jsonb),
    'picks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pick_id', k.id, 'block_id', b.id, 'block_no', b.block_no, 'property_name', p.name, 'unit_label', u.label,
        'starts_at', b.starts_at, 'ends_at', b.ends_at, 'fee_cents', b.fee_cents, 'bonus_cents', b.bonus_cents,
        'note', b.note, 'cancelled', b.cancelled_at is not null
      ) order by b.starts_at)
      from public.block_picks k
      join public.showing_blocks b on b.id = k.block_id
      join public.properties p on p.id = b.property_id
      left join public.units u on u.id = b.unit_id
      where k.agent_id = me and k.dropped_at is null and b.ends_at > now()
    ), '[]'::jsonb)
  );
end;
$$;
