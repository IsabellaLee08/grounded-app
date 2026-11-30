-- One demo club and one demo event, so the app isn't empty. Run AFTER schema.sql.
-- Real clubs and businesses register from the app (You > Register a club or business).
insert into public.organizations (name, type, category, description, status) values
 ('Grounded', 'club', 'Social',
  'The team behind Grounded. Follow us for app news and launch events.', 'approved');

insert into public.events (name, date, time, location, description, cost, category, org_id, status)
select 'Grounded Demo Night', current_date + 7, '7:00 PM', 'Newcomb Hall',
       'A demo event that shows how events look in Grounded. Tap Follow and it shows up in your calendar.',
       'Free', 'Social', id, 'approved'
from public.organizations where name = 'Grounded';
