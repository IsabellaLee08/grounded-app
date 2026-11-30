# Backend setup (Supabase)

The app already points at a working Supabase project (the values are in `.env` and `eas.json`).
Follow these steps only if you're setting up a new project from scratch.

1. Create a free project at supabase.com (note the database password; you won't need it in the app).
2. **SQL Editor** -> New query -> paste `supabase/schema.sql` -> Run. Then do the same with `supabase/seed.sql`.
   Then set the address that gets club/business registration emails:
       insert into public.app_settings values ('admin_email', 'you@virginia.edu');
3. **Authentication -> Sign In / Providers -> Email**: turn OFF "Confirm email".
   Supabase's built-in email only sends to members of your Supabase team, so while it's on,
   nobody else can create an account. Only turn it back on after you set up your own email (SMTP).
4. Deploy the two Edge Functions with the Supabase CLI (`YOUR_REF` is the id in your project URL):
       npx supabase login
       npx supabase functions deploy notify-admin --no-verify-jwt --project-ref YOUR_REF
       npx supabase functions deploy review-org --no-verify-jwt --project-ref YOUR_REF
   `--no-verify-jwt` is on purpose: `review-org` is opened from an email link with no login,
   and `notify-admin` checks the login itself.
5. Approval emails: create a free account at resend.com **using the admin email from step 2**.
   Without your own domain, Resend's test sender only delivers to the account's own address.
   Create an API key, then add it as an Edge Function secret named `RESEND_API_KEY`
   (**Edge Functions -> Secrets**, or `npx supabase secrets set RESEND_API_KEY=... --project-ref YOUR_REF`).
   Until you do, registrations still show up in the app's Review queue.
6. **Project Settings -> API**: copy the Project URL and the publishable key (starts with
   `sb_publishable_`; older projects call it the `anon` public key). Paste both into:
   - `.env` (copy `.env.example` to `.env`; keep the variable names exactly as they are)
   - `eas.json` under `build.production.env` (TestFlight builds don't read `.env`)
7. Restart with a cleared cache: `npx expo start -c`
8. Create an account in the app. Then make yourself an admin (SQL Editor):
       update public.profiles set is_admin = true where email = 'you@virginia.edu';
   Reopen the app: You -> Review queue appears.
9. Optional: let your account post as the demo "Grounded" club:
       update public.organizations set owner_id = (select id from auth.users where email = 'you@virginia.edu')
       where name = 'Grounded';

## How it works
- **Logins:** Supabase Auth. A profile row is created automatically at sign-up.
- **Clubs & businesses:** any account can register one club or business (You -> Register).
  It starts as pending, and the admin gets an email with an Approve link that works once.
  The admin can also approve, reject or revoke in the app (You -> Review queue).
  Once approved, the account can edit its profile and post, edit and delete its events,
  which go live in the feed right away.
- **Following:** following a club or business puts its events in your calendar and in your
  Following lists. Following a single event does the same for that event.
- **Security:** Row Level Security in `schema.sql` does the enforcing. Users only see and change
  their own data; only approved clubs/businesses post, and only for themselves; nobody can approve
  themselves; approval tokens and the admin email can't be read from the app.
- **Email scanners:** UVA's email may open links automatically to scan them, which could use the
  Approve link before you do. If something gets approved that you didn't want, tap Revoke in the
  Review queue. To reject, use the Review queue (the email only has an Approve link on purpose).
- **Live updates:** the app listens for changes to events and organizations, so an approval or a
  new event on one phone shows up on every other phone.
- Never put the secret key (`sb_secret_...`, or `service_role` on older projects) in the app,
  `.env` or `eas.json`.
