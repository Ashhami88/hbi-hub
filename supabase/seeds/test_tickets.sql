-- 8 fake tickets for the Tickets tab. Every one starts with (TEST).
-- Remove them all with supabase/seeds/remove_test_tickets.sql
with r as (
  select id, unit_id, user_id, row_number() over (order by id) rn
  from residents where user_id is not null and moved_out_at is null
), base as (select 1 m)
insert into tenant_reports (resident_id, unit_id, reported_by, issue, details, status, created_at)
select r.id, r.unit_id, r.user_id, v.issue::repair_issue, v.details, 'with_hbi', now() - v.age
from base, (values
  (1, 'leak',       '(TEST) Kitchen sink dripping under the cabinet',  interval '12 minutes', 1),
  (2, 'no_heat',    '(TEST) No heat in the bedroom since last night',  interval '95 minutes', 2),
  (3, 'electrical', '(TEST) Hallway outlet not working',               interval '5 hours 20 minutes', 3),
  (4, 'lock',       '(TEST) Back door lock sticks',                    interval '2 hours 10 minutes', 4)
) as v(n, issue, details, age, rn)
join r on r.rn = ((v.rn - 1) % (select count(*) from r)) + 1;

insert into problem_reports (job_id, reported_by, reason, note, case_status, created_at)
select j.id, 'b3a3c6bc-0fd8-401a-85dd-6de32963b3c4', v.reason, '(TEST) ' || v.note, 'open', now() - v.age
from (values
  (1, 'Not fixed',  'Pro says the part was wrong', interval '40 minutes'),
  (2, 'Incomplete', 'Photos missing from the job',  interval '3 hours')
) as v(n, reason, note, age)
join (select id, row_number() over (order by id) n from jobs) j on j.n = v.n;

insert into followup_tasks (job_id, kind, status, note, created_at)
select j.id, v.kind, 'open', '(TEST) ' || v.note, now() - v.age
from (values
  (3, 'question_unanswered', 'Owner asked a question and nobody answered', interval '20 minutes'),
  (4, 'review_expired',      'Review window ended, payment is held',        interval '4 hours 30 minutes')
) as v(n, kind, note, age)
join (select id, row_number() over (order by id) n from jobs) j on j.n = v.n;
