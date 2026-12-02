# Picgram v1 — Implementation Plan

Companion to [SPEC.md](SPEC.md). That file covers what we're building and why; this one covers the build order.
Stack: Expo SDK 58 (RN 0.88, React 19.3, Expo Router 58) · Clerk · Convex · NativeWind · native tabs · Android only.
Package manager: **npm** (`package-lock.json`). Always add packages with `npx expo install` and run the Convex CLI with `npx convex`.

---

## 0. Version findings (checked 2026-12-02)

| Concern | Finding | Decision |
|---|---|---|
| Native tabs | SDK 58 import is **`expo-router/native-tabs`** (no longer `unstable-`). API: `NativeTabs`, `NativeTabs.Trigger`, `.Trigger.Icon md="…"`, `.Trigger.Label`, `.Trigger.Badge`. Each tab needs a nested `<Stack />` for headers. Max 5 tabs on Android. Tabs can't be added dynamically. | Use it. **Badge rendering on Android isn't documented** → test it in M0, with an in-screen unread dot as the fallback. |
| Clerk | Package is **`@clerk/expo`** (4.17.x), not `@clerk/clerk-expo`. `tokenCache` comes from `@clerk/expo/token-cache`. Native Google uses **`@clerk/expo-google-signin`** (1.1.x) → `useSignInWithGoogle` from `@clerk/expo/google`. Not supported in Expo Go. | Native Google flow, dev build from day one. |
| Convex + Clerk | `ConvexProviderWithClerk` from `convex/react-clerk`. `convex/auth.config.ts` uses `env.CLERK_JWT_ISSUER_DOMAIN`, `applicationID: "convex"`. Env vars are declared in `defineApp({ env })` in `convex/convex.config.ts`. Activate the Convex integration in the Clerk dashboard. | As documented. Use `useConvexAuth()` for gating. |
| NativeWind | **4.2.7** is stable (Tailwind 3). **5.0.0-rc.2** is a release candidate (Tailwind 4, `react-native-css`). The docs name Expo 57 / RN 0.86 as the newest tested target. **SDK 58 isn't confirmed for either version.** | M0 spike: try **v4.2.7** first. If it fails to build or render on RN 0.88 / Reanimated 4.7, switch to v5 RC pinned exactly. Decide before writing any UI. |
| Image picking | `expo-image-picker`: `allowsMultipleSelection` + `selectionLimit: 10` work on Android. `videoQuality` and `videoExportPreset` are **iOS-only**. `duration` is in **ms**. `width`/`height` can be 0. | Compress on the device ourselves. |
| Video compression | `react-native-compressor` **2.0.6** (Nitro, has a config plugin; peer dependency `react-native-nitro-modules` ≥0.35). Not tested upstream on RN 0.88. | Use it, verified in M0. Fallback: upload uncompressed with a 50 MB server cap and a ≤60s duration check. |
| Image resize | `expo-image-manipulator` context API: `ImageManipulator.manipulate(uri).resize({width:1080}).renderAsync()` → `saveAsync({format: SaveFormat.JPEG, compress: 0.8})`. | Use it. |
| Video thumbnails | `expo-video-thumbnails` is **deprecated in SDK 58** (removed in 59). | Use `generateThumbnailsAsync` from **`expo-video`** (check its signature in M3). |
| Convex libs | `convex` 1.51.0, `@convex-dev/rate-limiter` 0.4.3, `convex-test` 0.0.75, `svix` 2.11.2. | Read each README when installing (not checked yet). |

---

## 1. Target structure

```
src/
  app/
    _layout.tsx                 # providers + auth gate (Stack: (auth) | onboarding | (tabs) | modals)
    (auth)/sign-in.tsx
    onboarding.tsx
    (tabs)/_layout.tsx          # NativeTabs: home, explore, messages, profile
    (tabs)/home/_layout.tsx     # <Stack/>  (same pattern for each tab)
    (tabs)/home/index.tsx
    (tabs)/explore/index.tsx
    (tabs)/messages/index.tsx
    (tabs)/messages/[conversationId].tsx
    (tabs)/messages/new.tsx
    (tabs)/profile/index.tsx
    (tabs)/profile/edit.tsx
    (tabs)/profile/settings.tsx
    user/[username].tsx         # other user's profile (pushed)
    post/[postId].tsx           # post detail + comments
    create.tsx                  # modal: compose post
  components/                   # PostCard, MediaCarousel, VideoItem, Avatar, PostGrid, CommentRow, Button, EmptyState…
  hooks/                        # useCurrentUser, useUploadMedia, usePushRegistration
  lib/                          # media.ts (resize/compress/thumbnail), validation.ts, strings.ts
  global.css
convex/
  convex.config.ts  auth.config.ts  schema.ts  http.ts  crons.ts
  lib/auth.ts                   # requireUser(ctx), getViewer(ctx), assertNotBlocked()
  lib/rateLimits.ts
  users.ts posts.ts feed.ts follows.ts likes.ts comments.ts
  messages.ts blocks.ts reports.ts uploads.ts push.ts account.ts
  *.test.ts
```

Every Convex public function starts with `requireUser(ctx)` (`convex/lib/auth.ts`). Authorization is never left to the client.

---

## 2. Milestones

Each milestone ends with: `npx tsc --noEmit`, `npx expo lint`, `npx convex dev` deploying cleanly, and the manual check listed for it.

### M0 — Foundations and risk spikes
1. `app.json`: set `android.package` (e.g. `com.<you>.picgram`), remove the `web` block, add plugins as they're installed. `userInterfaceStyle: "automatic"` is already set.
2. `npx expo install expo-dev-client`. Create `eas.json` with profiles `development` (dev client, APK), `preview` (APK), `production` (AAB). Then `npx eas-cli@latest build --profile development -p android`.
3. **NativeWind spike** (see §0): install, add `global.css`, metro/babel config, `nativewind-env.d.ts`, and import CSS in the root `_layout.tsx`. Render `bg-white dark:bg-black` and confirm it follows the system theme on device.
4. **Native tabs skeleton**: `(tabs)/_layout.tsx` with 4 triggers (`md` icons: home, search, chat, person), a nested Stack in each, and a test `Trigger.Badge` on Messages.
5. **Compressor spike**: install `react-native-compressor` + `react-native-nitro-modules` and add the plugin. Compress one 60s clip on device and record the output size and time.
6. Convex: `npx convex dev` (creates the dev deployment and `.env.local` with `EXPO_PUBLIC_CONVEX_URL`). Add `.env*` to `.gitignore` and check it.

**Exit:** the dev build runs on an Android device with themed tabs, a visible badge (or a fallback is chosen), and a compressed video file. The NativeWind version is chosen.

### M1 — Auth and onboarding
1. Install `@clerk/expo @clerk/expo-google-signin expo-secure-store expo-crypto`. Add plugins `expo-secure-store`, `@clerk/expo`, `@clerk/expo-google-signin`.
2. Google Cloud: Web client + Android client (package + SHA-1 of the **EAS** keystore). Clerk: custom Google credentials, Native applications entry (package + SHA-256), Convex integration on. Env vars `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_CLERK_GOOGLE_ANDROID_CLIENT_ID` (also mirrored in `expo.extra` for EAS builds → convert to `app.config.ts`).
3. Convex: `convex.config.ts` (env + rate-limiter component), `auth.config.ts`, `npx convex env set CLERK_JWT_ISSUER_DOMAIN …`.
4. `schema.ts`: all tables from SPEC §3 (written in full now so later milestones don't need migrations).
5. `users.ts`: `ensureUser` (idempotent upsert by clerkId), `me`, `isUsernameAvailable`, `completeOnboarding` (validate the regex, lowercase, uniqueness via `by_username` inside the mutation), `updateProfile`. `uploads.ts`: `generateUploadUrl`.
6. `http.ts`: `POST /clerk-webhook` → verify with `svix` (`CLERK_WEBHOOK_SIGNING_SECRET`) → `internal.users.upsertFromClerk` / `internal.account.deleteUserData`.
7. Root `_layout.tsx`: `ClerkProvider` → `ConvexProviderWithClerk` → a gate using `useConvexAuth` + `me`: signed out → `(auth)`, no username → `onboarding`, otherwise → `(tabs)`. Use `Stack.Protected` if SDK 58 supports it (check the docs); otherwise use redirects.
8. Screens: `sign-in.tsx` (single "Continue with Google" button) and `onboarding.tsx` (avatar picker, name, @username with debounced availability check, bio).

**Exit:** a fresh install → Google → onboarding → tabs. Relaunching skips straight to tabs. A duplicate username is rejected server-side.

### M2 — Profiles and follows
1. `follows.ts`: `follow`, `unfollow` (idempotent, no self-follow, update counters, schedule feed backfill/removal), `followers`, `following` (paginated).
2. `users.ts`: `getByUsername` (returns null if blocked either way), `searchByUsername` (prefix range on `by_username`, limit 20).
3. UI: `profile/index.tsx`, `user/[username].tsx` (header, counts, Follow/Message buttons, post grid placeholder), `profile/edit.tsx`.

**Exit:** two test accounts can find each other and follow/unfollow, and the counts stay correct.

### M3 — Create post (uploads)
1. `src/lib/media.ts`: `prepareImage` (resize to 1080px long edge, JPEG 0.8), `prepareVideo` (reject >60s using `asset.duration` ms → compress to ~720p → generate a thumbnail with `expo-video`), `uploadFile(url, uri, mime)` using `fetch` with a blob body. Use `expo-file-system` upload instead if per-file progress is needed (check the SDK 58 API).
2. `src/hooks/useUploadMedia.ts`: sequential uploads with per-item status, retry on failure, and nothing committed until every item succeeds.
3. `posts.ts`: `create` (1–10 media items; checks each storageId via `ctx.db.system.get` for contentType and size caps; rate limit; inserts the post, bumps postCount, schedules `feed.fanOut`), `updateCaption` (author only), `remove` (author only → deletes storage files, likes, comments, feedItems in batches via the scheduler, decrements counters).
4. UI: `create.tsx` modal: picker (`mediaTypes: ['images','videos']`, `allowsMultipleSelection`, `selectionLimit: 10`), a strip of selected items with remove/reorder, caption, Share with progress.

**Exit:** a 10-item mixed carousel posts successfully on mobile data. Oversized or long videos are rejected with a clear message.

### M4 — Home feed
1. `feed.ts`: `fanOut` (internal, batches of ~100 followers, idempotent through an existence check), `backfill` / `removeAuthor` (follow/unfollow/block), `home` (paginated over `feedItems.by_owner_time` and joins post + author + `likedByMe`; skips deleted posts).
2. Components: `PostCard`, `MediaCarousel` (horizontal paged FlatList + dots), `VideoItem` (`expo-video`, muted, plays only while visible via `onViewableItemsChanged`), `Avatar`, skeletons, `EmptyState`.
3. `home/index.tsx`: `usePaginatedQuery`, pull-to-refresh, "+" header button → `/create`.

**Exit:** the feed shows your own and followed users' posts newest first, scrolls smoothly at 60fps with videos, and unfollowing removes that user's posts.

### M5 — Likes, comments, post detail
1. `likes.ts`: `toggle` (unique via `by_post_user`, counter). `comments.ts`: `add` (rate limit, block check), `list` (oldest first, paginated), `remove` (comment author OR post author).
2. `post/[postId].tsx`: post card + comments + input, with "Post unavailable" if the post is missing. Caption editing and delete go in the overflow menu for the author.
3. Optimistic like using Convex `withOptimisticUpdate`.

**Exit:** the permission rules in SPEC §1 hold when tried from two accounts.

### M6 — Explore
1. `posts.ts`: `recent` (paginated over `by_creationTime`, excludes blocked authors), `byAuthor` (profile grid).
2. `explore/index.tsx`: search bar (debounced → user results list) above a 3-column `PostGrid` (first frame / video thumbnail) → post detail. Hook up the profile grids too.

### M7 — Messages and push
1. `messages.ts`: `getOrCreateConversation(otherUserId)` (sorted pair, block check), `listConversations` (merges the userA/userB indexes, sorted by lastMessageAt, with unread flag), `list` (paginated, newest first, inverted list), `send` (rate limit, participant check, updates preview/lastMessageAt, schedules `push.notifyMessage`), `markRead`, `unreadCount` (drives the tab badge).
2. `push.ts`: `savePushToken` mutation, `notifyMessage` internal action → Expo Push API. Ignore and log failures. Clear the token if the response says `DeviceNotRegistered`.
3. Client: `expo-notifications` + plugin. FCM credentials uploaded through EAS (`google-services.json` / FCM V1 key; follow the SDK 58 push setup docs). Ask for the Android 13+ notification permission after the first DM screen visit, not at launch. Tapping a notification deep-links to `/messages/[conversationId]`.
4. UI: inbox, chat screen (bubbles, "Seen" under your last read message, keyboard handling), and new-message user search.

**Exit:** two devices chat live, the unread badge/dot updates, and a backgrounded device gets a push that opens the right chat.

### M8 — Safety and account
1. `blocks.ts`: `block` (removes follows both ways + feed items, schedules cleanup), `unblock`, `listBlocked`. Apply `assertNotBlocked` in follow/comment/send/getByUsername/feed/explore.
2. `reports.ts`: `create` (post or user, reason enum + optional text, rate limited). Review happens in the Convex dashboard.
3. `lib/rateLimits.ts`: limits from SPEC Assumption 6, applied in the mutations above. The client shows a toast on `ConvexError({ code: 'RATE_LIMITED' })`.
4. `account.ts`: `deleteUserData` internal, batched + self-rescheduling: posts (+ storage), comments, likes, follows (fix counters), feedItems, conversations/messages, blocks, push token, then the user row.
5. `profile/settings.tsx`: blocked users, sign out, Delete account (confirmation dialog → `user.delete()` → sign-out). Check that Clerk's "allow users to delete their accounts" setting is enabled.
6. `crons.ts`: daily sweep of orphaned `_storage` files older than 24h that no post or avatar references.

### M9 — Tests, polish, release
1. `convex-test` + `vitest` (`edge-runtime` environment, per the README). Test files `convex/*.test.ts` cover the SPEC §9 list. Add an `npm run test` script.
2. Polish: dark mode pass, empty/error states, a11y labels, strings in `src/lib/strings.ts`, app icon/splash.
3. Prod: Convex prod deployment (`npx convex deploy`), Clerk prod instance + prod Google client (Play app-signing SHA-1/SHA-256!), webhook to the prod URL, EAS env vars per profile.
4. Play Console: app, privacy policy URL, Data safety form, account-deletion URL. `npx eas-cli@latest build -p android --profile production` → `eas submit` to the **internal testing** track.
5. `npx expo-doctor` clean. Run the manual QA checklist (every SPEC §2 flow, light and dark, slow network, two accounts) on a real device.

---

## 3. Cross-cutting rules
- **Errors:** server throws `ConvexError({ code, message })`. The client maps codes to friendly toasts. No raw errors in the UI.
- **Validation:** Convex validators (`v.*`) on every arg, plus length and regex checks in a shared `convex/lib/validation.ts`.
- **Lists:** `FlatList`/`FlashList`-style virtualization everywhere, `expo-image` with `cachePolicy` for thumbnails. Never `.collect()` an unbounded table in Convex; always use an index + `paginate`/`take`.
- **Media URLs:** resolved server-side with `ctx.storage.getUrl` in queries and stored on `media[]` as `storageId`, so a v2 switch to Mux/R2 only changes the resolver.
- **Commits:** one branch per milestone off `main`, committed when its exit check passes.

## 4. Known risks carried into the build
1. NativeWind on SDK 58 isn't confirmed (decided in M0).
2. `react-native-compressor` on RN 0.88 isn't tested upstream (decided in M0, with a fallback).
3. Native tab badge on Android isn't documented (decided in M0, with a fallback).
4. Google sign-in needs the **Play app-signing** fingerprints for internal-track builds, not just the EAS upload key. This is a common cause of "sign-in works in dev, fails from Play".
5. The Clerk→Convex svix webhook code wasn't found in either set of docs. Write it from the `svix` README in M1 and cover it with a test.
