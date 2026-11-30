# Grounded

A phone app (iOS, React Native + Expo + TypeScript) that puts every UVA club event and
Charlottesville student pop-up in one calendar, with a personalized "For You" feed.
Styled after the Grounded pitch deck.

**New here? Read `START_HERE.md` first.**

## Run it
1. Install Node 18+ and VS Code (the Prettier + Expo Tools extensions are suggested).
2. `cd grounded && npm install`
3. Make sure `.env` exists (it holds the Supabase URL and publishable key). If it's missing, copy
   `.env.example` to `.env` and fill it in; `BACKEND_SETUP.md` explains where the values come from.
4. `npx expo start -c`, then scan the QR code with the camera on your iPhone (install **Expo Go**
   and sign in with the same Expo account). On a Mac with Xcode, press `i` for the iOS Simulator.
5. `npm run typecheck` to check types.
6. To send a beta to friends, follow `BETA.md` (TestFlight).

## Where things live
| What | File |
|---|---|
| Colors / fonts (deck look) | `src/theme.ts` |
| Tables (Users, Events, Organizations, ...) | `src/types.ts` |
| Database tables + security rules | `supabase/schema.sql` |
| Demo club + demo event | `supabase/seed.sql` |
| Registration email + Approve link | `supabase/functions/*` |
| "AI" recommendations | `src/recommend.ts` |
| Supabase connection | `src/supabase.ts` |
| App state + database calls | `src/store.tsx` |
| Screens | `src/screens/*` (club/business tools are in `MoreScreen.tsx`) |
| Event and club profile sheet | `src/components/DetailSheet.tsx` |
| App icon | `assets/icon.png` |

## Feature map
- **Events**: gallery with category filters; **All** or **Following** (clubs you follow + events you follow)
- **Calendar**: month grid and day list; **Following** (your calendar) or **All**
- **Discover**: Clubs & Organizations and Local Businesses, search, follow; tap one for its profile
- **For You**: onboarding survey -> recommendations with reason chips
- **You**: Following list; **Register a club or business** -> after approval, a dashboard to edit the
  profile and post/edit/delete events; admins get the **Review queue** (approve, reject, revoke)
- Registrations email the admin an Approve link (see `BACKEND_SETUP.md`)

## Next steps
- `recommend()` is rule-based. To use an LLM, call your backend from there and return
  `{ kind, id, score, reasons[] }[]`. Never put an API key in the app.
- Subscriptions (businesses ~$10/mo, premium ~$0.99/mo) are not implemented; use RevenueCat/StoreKit.
- Event images are gradients for now; add `expo-image-picker` for photos.
- Before an App Store release: in-app account deletion (Apple requires it for apps with sign-up).
