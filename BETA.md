# Sending a beta to your group (TestFlight)

Friends can't just scan your Expo QR code: since May 2026, Expo Go on iPhone only opens projects
owned by the signed-in Expo account (or an Expo organization they belong to). TestFlight is the
normal way to send an iPhone beta, and it works for up to 10,000 people with a public link.

## What you need
- **Apple Developer Program** membership ($99/year) at developer.apple.com/programs.
  Enroll first: approval can take a while.
- A free **Expo** account (expo.dev).
- This project on a computer with Node 18+. You don't need a Mac: EAS builds the app in the cloud.

## 1. Check the bundle ID
`app.json` -> `ios.bundleIdentifier` is `com.groundedapp.uva`. It's the app's permanent ID on the
App Store. Change it now if you want something else (for example `com.yourlastname.grounded`);
you can't change it after the first upload.

## 2. Build and upload
```
npm install -g eas-cli
eas login
eas init
eas build --platform ios --profile production --auto-submit
```
- `eas init` links the project to your Expo account (it adds a project id to `app.json`).
- The build asks you to sign in with your Apple ID, then creates the certificates for you.
- It builds in the cloud (usually 15-30 minutes) and `--auto-submit` uploads it to App Store Connect.
- The Supabase URL and key for the build come from `eas.json` (`build.production.env`).

## 3. Turn on TestFlight
In App Store Connect (appstoreconnect.apple.com) -> your app -> **TestFlight**:
- **Internal testing:** up to 100 people who are members of your App Store Connect team.
  No review needed. Good for you and a co-founder.
- **External testing** (for your group):
  1. Create a group and add the build.
  2. Fill in Test Information: what to test, a feedback email, and a **sign-in account for
     Apple's reviewer**. The app needs a login, so create a test account in the app first and
     give Apple its email and password.
  3. Submit for Beta App Review. The first build of each version needs this.
  4. Once approved, turn on **Public Link** and send it to your group.

Testers install the free TestFlight app from the App Store, then open your link.

## 4. Sending an update
Run the build command from step 2 again. The build number goes up automatically, and testers get
the new version in TestFlight.

## Before a real App Store release (not needed for the beta)
- Apple requires apps with sign-up to let people delete their account inside the app.
- You'll need a privacy policy URL and App Store screenshots.
