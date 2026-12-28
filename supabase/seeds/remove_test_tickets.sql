delete from ticket_handling th using tenant_reports t where th.source='tenant_report' and th.source_id=t.id and t.details like '(TEST)%';
delete from ticket_handling th using problem_reports p where th.source='problem_report' and th.source_id=p.id and p.note like '(TEST)%';
delete from ticket_handling th using followup_tasks f where th.source='followup_task' and th.source_id=f.id and f.note like '(TEST)%';
delete from tenant_reports where details like '(TEST)%';
delete from problem_reports where note like '(TEST)%';
delete from followup_tasks where note like '(TEST)%';
