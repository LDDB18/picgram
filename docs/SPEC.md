# Picgram v1 — Spec Summary (output of discovery interview)

## Context
Picgram is a fresh Expo **SDK 58** project (RN 0.88, Expo Router 58, React 19.3). The template boilerplate has already been deleted. The goal is a minimal, modern Instagram-style social app for **Android**, built on **Clerk** (auth), **Convex** (backend, DB, file storage), **NativeWind** (styling) and **Expo Router native tabs**. This document captures every decision from the interview so we can write an implementation plan without guessing.

---

## 1. Product & scope

**User:** a mobile user sharing photos and short videos with people they follow, and chatting 1:1.
**Must do well:** posting a carousel smoothly, and scrolling a fast chronological feed.

### In scope (v1)
- Google sign-in (Clerk). Onboarding sets a unique @username, name, bio and avatar, prefilled from Google.
- Posts: a carousel of 1–10 images and/or videos (≤60s each, compressed to ~720p on the device) with a caption. The author can **edit the caption** and delete the post.
- Follow / unfollow (all accounts public, follows take effect immediately).
- Likes. Flat comments (oldest first), each of which can be liked (heart + like count on the comment). Delete your own comment; a post's author can delete any comment on their post.
- 1:1 text DMs, live updates, read receipts, unread badge on the Messages tab. Anyone can DM anyone (except when blocked).
- Push notifications **for new DMs only**.
- View and edit your profile; view other users' profiles (posts grid, follower/following counts).
- Safety: block, report (post or user), delete account, rate limits.
- Light and dark theme following the system. Monochrome, content-first.
- Delivery: **Play Store internal testing** via EAS Build and Submit.

### Out of scope (v1)
iOS and web. Apple and email sign-in. Private accounts and follow requests. Stories and reels. Ranked or suggested feeds. Popular Explore. Replies to comments. Group DMs, media in DMs, message requests. Push for likes, comments and follows, and an activity screen. Editing post media. Video transcoding and HLS. Client crash reporting (Sentry). E2E tests. Moderation admin UI (reports are reviewed in the Convex dashboard).

---

## 2. Core flows
1. **First launch:** sign-in screen → Google OAuth (Clerk) → no Convex user with a username yet → **Onboarding** (username availability checked live, name and avatar prefilled, optional bio) → Home.
2. **Returning user:** Clerk session restored from secure storage → straight to Home.
3. **Home tab:** paginated chronological feed (followed users + me). Each post has a carousel, like, comment and author header. Empty state: "Follow people" CTA → Explore.
4. **Create post** (header "+" on Home, modal): pick up to 10 items → reorder or remove → caption → Share. Images are resized and videos compressed, then uploaded with per-item progress, then the post is created. The feed shows it optimistically or once it's ready.
5. **Explore tab:** username search bar (prefix search) above a 3-column grid of the newest posts → post detail / profile.
6. **Messages tab:** conversation list (last message, unread dot) → chat screen (live updates, "Seen" marker). "New message" → user search.
7. **Profile tab:** avatar, name, bio, counts, posts grid. Edit profile. Settings: theme follows system, blocked users, sign out, **delete account**.
8. **Other user's profile:** Follow/Unfollow, Message, overflow menu (Block, Report).

---

## 3. Data model (Convex)
| Table | Key fields | Indexes / rules |
|---|---|---|
| `users` | clerkId, username (lowercase, 3–30 chars, `[a-z0-9._]`), name, bio (≤150), avatarStorageId?, followerCount, followingCount, postCount, expoPushToken? | `by_clerkId`, `by_username` (uniqueness enforced inside the mutation) |
| `posts` | authorId, caption (≤2200), media[] {storageId, kind: image\|video, width, height, durationMs?, thumbStorageId?}, likeCount, commentCount, editedAt? | `by_author`, `by_creationTime`. media length 1–10 |
| `feedItems` | ownerId, postId, authorId, postCreatedAt | `by_owner_time` (fan-out on write; see Architecture) |
| `follows` | followerId, followingId | `by_follower`, `by_following`, `by_pair` (unique; no self-follow) |
| `likes` | postId, userId | `by_post_user` (unique), `by_post` |
| `comments` | postId, authorId, text (≤500), likeCount | `by_post` |
| `commentLikes` | commentId, postId, userId | `by_comment_user` (unique), `by_comment`, `by_post` (post deletion clears them in batches) |
| `conversations` | userA, userB (sorted pair), lastMessageAt, lastMessagePreview, lastReadAtA, lastReadAtB | `by_pair` (unique), `by_userA_time`, `by_userB_time` |
| `messages` | conversationId, senderId, text (≤2000) | `by_conversation` |
| `blocks` | blockerId, blockedId | `by_blocker`, `by_blocked`, `by_pair` |
| `reports` | reporterId, targetType (post\|user), targetId, reason, status | `by_status` |

Rate limits use the `@convex-dev/rate-limiter` component (no table of our own).
**Source of truth:** Convex for all app data. Clerk only for identity.

---

## 4. Architecture
- **Client:** Expo Router. `(auth)` group, `onboarding`, and a `(tabs)` group using **native tabs** (Home, Explore, Messages, Profile). Modals for create-post and post detail. NativeWind for styles. `expo-image` for images, `expo-video` for playback.
- **Auth:** `@clerk/clerk-expo` + `ConvexProviderWithClerk`. A Convex `auth.config.ts` points to the Clerk JWT issuer. Every Convex function resolves the caller through `ctx.auth.getUserIdentity()` → `users.by_clerkId`. **All authorization lives in Convex functions**, never on the client.
- **User sync:** a Clerk webhook (`user.created/updated/deleted`) goes to a Convex HTTP action, verified with svix. An idempotent `ensureUser` mutation also runs on the client after sign-in, so a slow webhook never blocks onboarding.
- **Uploads:** `generateUploadUrl` mutation → client POSTs each file → `createPost` with storageIds. The server checks content type and size through `_storage` metadata and rejects anything that isn't image/video or is over the size cap.
- **Feed:** **fan-out on write** into `feedItems` (author + followers) using a scheduled batched mutation. Follow backfills the last N posts and unfollow/block removes them. This gives a single index for `usePaginatedQuery`. It's cheap below 1k users.
- **Counts:** denormalized counters updated in the same mutation as the like, follow or comment.
- **Push:** on message insert, schedule an action → Expo Push API → FCM. The token is registered with `expo-notifications` and stored on the user.
- **Account deletion:** the client calls Clerk `user.delete()` → `user.deleted` webhook → a scheduled, batched cascade delete (posts, storage files, likes, comments, comment likes, follows, feedItems, messages/conversations, blocks), with counters fixed up.

## 5. Background work & failure behavior
- Fan-out, cascade delete and push sends are Convex scheduled functions. They are idempotent (check before insert/delete) and batched to stay inside mutation limits.
- **Uploads:** if one item fails, retry it. The post is only created once every file is stored. Orphaned storage files are swept by a daily cron.
- **Push failure:** logged and ignored. The DM still arrives live in the app.

## 6. Edge cases
Empty feed, Explore and inbox states. Taken or invalid usernames. Deleted post opened from a stale link → "Post unavailable". A blocked user can't see your profile or posts, follow you, comment or DM; blocking removes follows both ways. Slow networks: skeletons plus upload progress. Rate-limit hits show a friendly toast. Videos are muted by default; autoplay only the visible item.

## 7. Non-functional
- Under 1k users, Convex and Clerk free tiers. Watch storage and bandwidth closely (video).
- Privacy: avatars and posts are public in the app. Collect only Google name, email and photo. A privacy policy and Play **Data safety** form are needed even for testing tracks.
- Accessibility: labels on icon buttons, dynamic font sizes respected. i18n: English only, strings kept in one place.

## 8. Environments & delivery
- Convex **dev** + **prod** deployments. Clerk **dev** + **prod** instances. `.env` holds `EXPO_PUBLIC_CONVEX_URL` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. The webhook secret is a Convex env var.
- EAS profiles: `development` (dev client, needed for native modules), `preview` (APK), `production` (AAB → Play internal track).
- Observability: Convex dashboard logs only, plus structured `console.error` in functions.

## 9. Testing / definition of done
- `convex-test` unit tests for: delete-own-only (posts and comments), a post author deleting others' comments, unique usernames, follow/unfollow counters, comment like toggle and counter, block side effects, rate limits, DM participant access, cascade delete.
- `npx expo lint` and `npx tsc --noEmit` clean. `npx expo-doctor` passes.
- Manual QA checklist on a real Android device covering every flow in §2.

---

## ASSUMPTIONS (not explicitly confirmed)
1. **Blocking** hides each user's content from the other both ways and removes follows both ways.
2. Username rules: 3–30 chars, `[a-z0-9._]`, case-insensitive, changeable later in Edit Profile.
3. Comment order is oldest first. Feed page size is 10, the Explore grid shows the newest 60 with pagination.
4. Image upload max is 1080px on the long edge (JPEG/WebP ~80%). Per-file server cap: 10 MB images, 50 MB video.
5. Posts open from Explore/profile grids into a detail screen. No double-tap-to-like (it can be added cheaply).
6. Rate limits: 10 posts/hour, 30 comments/min, 60 DMs/min, 100 follows/hour.
7. No deep links in v1 beyond the Expo scheme needed for OAuth redirects.
8. Reports are reviewed by hand in the Convex dashboard. No automated takedown.
9. Following a user backfills their last 20 posts into the follower's feed.
10. The app name/package is `picgram` / `com.<you>.picgram`. We still need your Play Console account and package ID.

## OPEN RISKS / unknowns
1. **Android video compression:** `expo-image-picker` quality and export presets are mostly iOS-only. We'll probably need a third-party native lib (e.g. `react-native-compressor`). Check SDK 58 / RN 0.88 compatibility, and confirm that a development build is mandatory.
2. **NativeWind + SDK 58:** verify which NativeWind major (v4 vs v5 / Tailwind v4) supports RN 0.88 + Reanimated 4.7 before installing.
3. **Native tabs API stability:** `expo-router` native tabs may still be `unstable-*` in SDK 58. Check the versioned docs. Badge support (DM unread) on Android needs checking too.
4. **Clerk Expo on Android:** confirm the current `@clerk/clerk-expo` OAuth API (`useSSO`/`useOAuth`), the redirect scheme setup, and the SHA-1 / OAuth client config for the prod instance.
5. **Convex free-tier storage and bandwidth:** video-heavy usage could exceed it quickly. Mux/R2 is the likely v2 migration path, so keep `media[]` storage-agnostic.
6. **Fan-out write cost:** fine below 1k users, but a user with many followers posting triggers big batches. Revisit (fan-out on read / hybrid) if we scale.
7. **Play Store requirements:** the in-app account deletion flow plus a web URL for deletion requests, a privacy policy URL, and a Data safety form are needed before even closed testing goes broad.
8. **No client crash reporting:** we chose to rely on Convex logs only, so client-side crashes on testers' devices will be invisible unless they're reported by hand. Easy to add Sentry later.
