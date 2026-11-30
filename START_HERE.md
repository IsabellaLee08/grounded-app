# Start here

This folder is the Grounded app, already connected to a working backend (a Supabase project
called **Grounded**). Login, club/business registration, approvals, posting events and following
are built and tested. Do these steps in order.

## 1. Run it on your iPhone
1. Install Node 18 or newer from nodejs.org.
2. Unzip this folder, open a terminal in it, and run:
   ```
   npm ci
   npx expo login
   npx expo start -c
   ```
3. On your iPhone, install **Expo Go**, sign in with the **same Expo account**, and scan the QR code
   with the camera. Your phone and computer need to be on the same Wi-Fi.

## 2. One-time backend setup (about 10 minutes)
João will invite you to the Supabase project (supabase.com, check your email). Open the
**Grounded** project, then:

1. **Authentication -> Sign In / Providers -> Email**: turn **off** "Confirm email".
   Until you do, nobody can create an account.
2. In the app, tap **Create account** and sign up with your UVA email.
3. Make yourself the admin: **SQL Editor** -> New query -> paste this with your email -> Run:
   ```
   update public.profiles set is_admin = true where email = 'YOUR_UVA_EMAIL';
   ```
   Reopen the app. **You -> Review queue** is now there.
4. Optional, so you can post as the demo "Grounded" club (and delete its demo event):
   ```
   update public.organizations
   set owner_id = (select id from auth.users where email = 'YOUR_UVA_EMAIL')
   where name = 'Grounded';
   ```
5. **Approval emails:** registration emails already go to your UVA address; they just need a
   sender. Create a free account at resend.com **with your UVA email**, then go to API Keys ->
   Create. In Supabase, go to **Edge Functions -> Secrets** and add `RESEND_API_KEY` with that key.
   Until then, new registrations still show up in your Review queue in the app.

## 3. Try the whole flow (5 minutes)
1. Sign out, create a second account (any other email you own), go to **You -> Register a club or
   business**, fill it in and submit.
2. Check your UVA inbox for "Approve ...?" and tap **Approve**. (Or: your account -> You ->
   Review queue -> Approve.)
3. Back on the second account: **You -> your club -> + Post an event**.
4. On your account: **Discover** -> tap the club -> **Follow**. Its event now shows up in
   **Calendar** (Following) and **Events -> Following**.

## 4. Send a beta to your group
Follow **BETA.md** (TestFlight). You need the Apple Developer Program ($99/year), so enroll first.

## 5. Put the code on GitHub
Make a new repo from this folder (`.env` is ignored, so keys don't get uploaded). The last line
needs the GitHub CLI (`gh auth login`); without it, create an empty repo on github.com and use
the push commands it shows you.
```
git init
git add .
git commit -m "Grounded"
gh repo create grounded --private --source=. --push
```
Your old repo has a Supabase **secret** key in its history. Revoke that key in your old Supabase
project (Project Settings -> API Keys) and delete the old repo or make it private.

## Good to know
- **Changing things:** README.md -> "Where things live" says which file does what.
- **Backend details:** BACKEND_SETUP.md explains how it works, and how to set up your own Supabase
  project from scratch if you ever want the backend on your own account.
- **Email scanners:** UVA's email may open links automatically to scan them, which could use an
  Approve link before you do. If something gets approved that you didn't want, tap **Revoke** in
  the Review queue. To reject, use the Review queue.
- **"Postar no feed":** events a club posts show up in the feed (Events tab), For You and
  followers' calendars. Separate text/photo posts aren't built.
- **Before a real App Store release:** Apple requires in-app account deletion and a privacy policy.
