# Grounded: notes for Claude

iOS app built with Expo (SDK 58), React Native and TypeScript. The backend is a Supabase project
that is **already set up and live**: tables, security rules, demo data, two Edge Functions and the
admin email are all in place. The app reaches it through `.env` (local dev) and `eas.json`
(TestFlight builds). Both hold only the public project URL and publishable key.

The owner isn't a developer. Explain each step in plain words, one at a time, give exact
dashboard click-paths, and check that each step worked before moving on.

## Ground rules
- Don't run `supabase/schema.sql` or `supabase/seed.sql` against the live project. They're only for
  a brand-new project (see BACKEND_SETUP.md).
- Never put a Supabase secret key (`sb_secret_...` or `service_role`) in any file. Never commit
  `.env` (it's in `.gitignore`).
- Security is enforced by Row Level Security in `supabase/schema.sql`. Don't loosen policies or
  grants to make something work; find the real cause.
- Ask the owner before anything that publishes or costs money: pushing to GitHub, EAS builds or
  submits, App Store Connect.

## Setup on a new computer (in order)
1. `node -v` must be 18 or newer. If not, have her install Node from nodejs.org.
2. `npm ci`
3. `.env` must exist with exactly two lines, `EXPO_PUBLIC_SUPABASE_URL=...` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY=...`, matching `build.production.env` in `eas.json`.
4. `npm run typecheck` must pass.
5. Supabase access: she should have an email invite to the Supabase organization that owns the
   **Grounded** project. She accepts it and logs in at supabase.com.
6. "Confirm email" must be OFF: Dashboard -> Authentication -> Sign In / Providers -> Email.
   Supabase's built-in email only sends to members of the Supabase team, so with it on, nobody
   else can sign up. Verify with:
   `curl -s "$EXPO_PUBLIC_SUPABASE_URL/auth/v1/settings" -H "apikey: $EXPO_PUBLIC_SUPABASE_ANON_KEY"`
   (load `.env` first); it must show `"mailer_autoconfirm":true`.
7. Run the app: she runs `npx expo login`, then `npx expo start -c`. On the iPhone, Expo Go must
   be signed in with the same Expo account. Scan the QR code with the camera on the same Wi-Fi
   (otherwise `npx expo start --tunnel`).
8. She creates her account in the app. Then make her admin in Dashboard -> SQL Editor:
   `update public.profiles set is_admin = true where email = '<her email>';`
9. Approval emails: check the admin address with
   `select value from public.app_settings where key = 'admin_email';`
   She creates a free Resend account (resend.com) with that same address, creates an API key, and
   adds it in Dashboard -> Edge Functions -> Secrets as `RESEND_API_KEY`. Without a verified domain,
   Resend only delivers to the account's own address. Test with START_HERE.md section 3.
10. GitHub: make a new private repo from this folder (START_HERE.md section 5). Check `.env` isn't
    staged before committing.
11. Beta for her group: BETA.md (TestFlight; needs the Apple Developer Program).

## Where things are
- `src/store.tsx`: all app state and every Supabase call.
- `src/screens/*`: the five tabs. `MoreScreen.tsx` is the You tab: Following list, register a
  club/business, the club dashboard (edit profile, post/edit/delete events) and the admin Review queue.
- `src/components/DetailSheet.tsx`: one sheet for event details and club profiles.
- `supabase/functions/notify-admin`: emails the admin an Approve link when a club registers. It
  reads the admin email from `app_settings` with the server key and needs `RESEND_API_KEY`.
- `supabase/functions/review-org`: the Approve link's target. It replies in plain text (Supabase
  serves Edge Function pages as text). Both functions run with JWT verification off on purpose.
- Deploy a function change:
  `npx supabase functions deploy <name> --no-verify-jwt --project-ref xbvbkenzxrztpwbtbrio`
- `src/env.d.ts` gives TypeScript the `process.env` types. Don't rename it to `expo-env.d.ts`:
  `expo start` deletes a file with that name.
- `babel-preset-expo` is listed in `package.json` on purpose: `babel.config.js` needs it at the top
  level of `node_modules`.

## Check after any change
`npm run typecheck`, then `npx expo export --platform ios` (proves the app still bundles).
