<div align="center">

# Picgram

**Capture. Share. Discover.**

A photo and video sharing app for Android, built with Expo, React Native and Convex.

<img src="legal/site/images/ex1.webp" width="250" alt="Picgram sign-in screen with Google and email options" />
<img src="legal/site/images/ex2.webp" width="250" alt="Home feed with photo posts, likes and comments" />
<img src="legal/site/images/ex3.webp" width="250" alt="Direct message conversation with shared photos" />

**[Ask to test the app](#test-the-app)**

</div>

## About

Picgram is a social app for sharing moments with the people you follow. You can post photos and videos, publish stories that disappear after 24 hours, and chat privately. Feeds, likes and messages update in real time.

The app is in testing and isn't on Google Play yet.

## Features

- **Feed:** posts from the people you follow, with likes, comments and saved posts.
- **Posts:** up to 10 photos or videos each, from your library or the camera. Videos can be up to 60 seconds long.
- **Stories:** text, stickers, locations and filters, with drafts and view counts.
- **Messages:** one-to-one chat with photo sharing, read receipts and unread counts.
- **Explore:** the latest and most popular posts, plus people search.
- **Profiles:** photo, bio, website and location, with your posts and your private saved posts.
- **Accounts:** sign in with Google or email, browse as a guest, and delete your account from the app.

## Test the app

Want to try Picgram on your Android phone? **[Open an issue on GitHub](https://github.com/LDDB18/picgram/issues/new?title=I%20want%20to%20test%20Picgram)** with your phone model and Android version, and I'll reply with how to get a test build.

Issues are public, so please don't post your email address or other personal details. Bug reports and feedback are welcome there too.

## Tech stack

| Area | Technology |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript |
| Navigation | Expo Router with typed routes |
| Styling and motion | NativeWind (Tailwind CSS), Reanimated |
| Backend | Convex: database, server functions, file storage and scheduled jobs |
| Authentication | Clerk: native Google sign-in and email |
| Media | expo-image, expo-video, expo-image-picker, react-native-compressor |
| Error monitoring | Sentry, in release builds only |
| Builds | EAS Build and EAS Submit |

## How it works

```mermaid
flowchart LR
    App["Picgram app<br/>Expo + React Native"]
    Clerk["Clerk<br/>authentication"]
    Convex["Convex<br/>functions + database"]
    Files["Convex<br/>file storage"]
    Sentry["Sentry<br/>error reports"]

    App -->|sign in| Clerk
    Clerk -->|session token| App
    App <-->|real-time queries, mutations| Convex
    App -->|compressed media| Files
    Convex -->|delete account| Clerk
    App -.->|errors| Sentry
```

- **Real-time data:** screens subscribe to Convex queries and update when the data changes. Likes and saves show instantly through optimistic updates.
- **Fast feed reads:** a new post is copied into each follower's feed in background batches, so loading the feed doesn't require searching every followed account.
- **Media pipeline:** photos are resized to 1080 px and videos are compressed on the phone before upload. The server then checks each file's type and size.
- **Story expiry:** stories last 24 hours, and an hourly job deletes the expired ones.
- **Account deletion:** a server action deletes the Clerk user, then removes the profile and the rest of the user's data in batches. The Clerk secret key never reaches the app.

### Project structure

```text
src/
  app/          Screens and navigation (Expo Router)
  components/   UI components, grouped by feature
  hooks/        Shared data and action hooks
  lib/          Media, formatting and other helpers
convex/         Database schema and server functions
assets/         Icons and images
docs/           Product spec and implementation plan
legal/          Terms of service and landing page
scripts/        Demo data seeding
```

## Run it locally

You need Node.js, Android Studio with an emulator or a connected phone, and free [Convex](https://convex.dev) and [Clerk](https://clerk.com) accounts. Picgram uses native modules, so it doesn't run in Expo Go.

1. **Install the project**

   ```bash
   git clone https://github.com/LDDB18/picgram.git
   cd picgram
   npm install
   ```

2. **Add your keys** in a `.env` file at the project root:

   ```bash
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=
   EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID=   # for Google sign-in
   EXPO_PUBLIC_SENTRY_DSN=                   # optional
   ```

3. **Set up Convex.** Enable the Convex integration in your Clerk dashboard, then start the backend. The first run creates your deployment and writes its URL to `.env.local`.

   ```bash
   npx convex dev
   ```

   If it asks for missing variables, set them from a second terminal:

   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN <your Clerk Frontend API URL>
   npx convex env set CLERK_SECRET_KEY <your Clerk secret key>
   ```

   Keep `CLERK_SECRET_KEY` in Convex only. Never add it to `.env` with an `EXPO_PUBLIC_` prefix, because those values ship inside the app.

4. **Build and open the app** in another terminal, with `npx convex dev` still running:

   ```bash
   npm run android
   ```

Google sign-in also needs an Android OAuth client in Google Cloud for the package name `com.benj.picgram` and your signing key's SHA-1.

### Useful commands

| Command | What it does |
| --- | --- |
| `npm start` | Start the development server |
| `npm run seed` | Replace the demo data in your Convex deployment |
| `npm run seed:clear` | Remove the demo data |
| `npm run lint` | Check code style |
| `npm run typecheck` | Check TypeScript types |
| `npx eas-cli@latest build --platform android --profile preview` | Build an installable test APK |
