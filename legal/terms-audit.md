# Picgram — Terms of Service evidence audit

This is the factual basis for [terms-of-service.md](terms-of-service.md). Every clause in the Terms should trace back to a finding here. Line numbers are as of 13 December 2026, on branch `convex`.

## 1. What the service does

Picgram is an Android app for sharing photos and short videos. It currently ships for Android only (`app.json` → `"platforms": ["android"]`, package `com.benj.picgram`).

| Feature | What the code does | Evidence |
|---|---|---|
| Posts | 1–10 photos or videos per post, with a caption of up to 2,200 characters. The author can edit the caption or delete the post. | `convex/posts.ts` `create`, `updateCaption`, `remove`; `convex/lib/validation.ts:8,13-14` |
| Feed | Posts from accounts you follow, in time order. There is no ranking algorithm: posts are fanned out on write and read newest first. | `convex/feed.ts` `fanOut`, `home` |
| Likes and comments | Like posts and comments. Comments are up to 500 characters. **A post's author can delete anyone's comment on their post.** | `convex/likes.ts`; `convex/comments.ts:65-74`; `validation.ts:9` |
| Follows | Follow or unfollow anyone. There is no approval step and there are no private accounts. | `convex/follows.ts` |
| Stories | 1–10 slides with text, location-label and sticker overlays and photo filters. They expire after 24 hours and are deleted by an hourly job. **Only followers (and the author) can see them.** The author sees how many people viewed each story. One unpublished draft per user is stored on the server. | `convex/stories.ts` `publish`, `byAuthor` (follower check), `saveDraft`, `sweepExpired`; `convex/crons.ts`; `validation.ts:18-22` |
| Direct messages | One-to-one chat with text (up to 2,000 characters) and up to 10 photos. Anyone can message anyone unless a block exists. **Read receipts** ("Seen") are shown. | `convex/messages.ts` `open`, `send`, `markRead`; `src/components/chat/message-row.tsx:28-31`; `validation.ts:10-11` |
| Profiles and search | Username, name, bio and photo. Usernames are searchable by prefix. | `convex/users.ts` `getByUsername`, `search`, `updateProfile` |
| Sharing | Shares a text invitation through the Android share sheet. | `src/app/(tabs)/profile/index.tsx` `Share.share` |
| Explore | **Shows sample (mock) content only.** It is not yet connected to user content. | `src/lib/mock-explore.ts`; `src/app/(tabs)/explore/index.tsx:23` |
| Notifications | Not implemented ("Coming soon"). A push-token field exists but is never written. | `src/app/(tabs)/explore/index.tsx:57`; `convex/schema.ts` `expoPushToken` |

**Visibility.** Profiles, posts and comments are readable without signing in (`users.getByUsername`, `posts.get`, `posts.byAuthor` and `comments.list` all use `getViewer`, which allows guests). "Sign in later" lets people browse as guests (`src/lib/guest-mode.ts`). Stories, the home feed and messages require an account.

## 2. Accounts and authentication

- Accounts are provided by **Clerk**. Users sign in with Google, or with email and password plus an email verification code (`src/app/(auth)/sign-in.tsx`, `src/app/(auth)/email.tsx`).
- On first sign-in, a profile is created from the identity provider's name, photo and email prefix (`convex/users.ts` `ensureUser`).
- Usernames are 3–30 characters from lowercase letters, numbers, dots and underscores, and must be unique (`validation.ts:27`; `users.ts:171-178`).
- **There is no age gate and no date-of-birth field anywhere in the code.**

## 3. Payments

None. There are no billing dependencies (`package.json`), no purchase or subscription code and no price fields. The Terms describe the service as free and omit paid terms.

## 4. User content

- Accepted types: images under 10 MB, and videos under 50 MB and at most 60 seconds. The server checks this against the stored file metadata (`convex/lib/media.ts`).
- **Content is processed:** before upload, images are resized to 1080 px and recompressed, and videos are compressed with a thumbnail generated (`src/lib/media.ts:57-75`). Story filters change how media is displayed. The licence in the Terms therefore includes the right to reformat.
- Files are stored in **Convex** file storage (`convex/uploads.ts`).
- Owners can remove their own content: posts (`posts.remove`), comments (`comments.remove`), stories (`stories.remove`) and drafts (`stories.discardDraft`).

## 5. AI or automated features

None. There is no AI or ML dependency, and the feed is chronological. The Terms omit an AI section.

## 6. Third-party services that users touch

| Service | Role | Evidence |
|---|---|---|
| Clerk | Accounts, sign-in, sessions | `@clerk/expo`, `convex/auth.config.ts` |
| Google Sign-In | Optional sign-in method | `@clerk/expo-google-signin`, `app.json` plugins |
| Convex | Database, file storage, server functions | `convex/` |
| Google Play | Distribution | Android-only build |
| Android share sheet | Sharing invitations | `Share.share` |

## 7. Limits and acceptable-use boundaries enforced in code

Text and media limits are in `convex/lib/validation.ts:3-25`. Other boundaries:

- You can't follow or message yourself (`follows.ts:12`, `messages.ts:81`).
- Only the author can edit or delete their own posts and stories (`posts.ts:57,71`; `stories.ts:251`).
- Conversations are visible only to their two members (`messages.ts` `memberConversation`).
- Uploading requires an account (`uploads.ts`).
- **There are no rate limits.**

## 8. Moderation, suspension and termination

- **There is no in-app reporting.** A `reports` table exists in `convex/schema.ts` but no function writes to it.
- **There is no in-app blocking.** A `blocks` table is checked before messaging (`messages.ts:17-29,83,223`), but no function creates a block.
- **There are no admin, suspension or ban functions.** Any removal by the operator would currently be done by hand in the Convex and Clerk dashboards.

## 9. Account deletion

Users delete their account from the profile settings, after re-authenticating (`src/components/profile/confirm-identity.tsx`).

The server (`convex/account.ts`):
- deletes the Clerk user;
- removes the profile at once;
- then purges in the background: posts and their files, likes, comments, follows, feed entries, **conversations and messages on both sides**, blocks, stories, story views and drafts.

**Deleting an account also deletes the other participant's copy of every conversation with that user** (`account.ts:139-153`).

## 10. Gaps the code can't answer (placeholders in the Terms)

| Gap | Placeholder or assumption used |
|---|---|
| Operator's legal name, form and address | `[OPERATOR LEGAL NAME]`, `[ADDRESS]` |
| Contact email | `[CONTACT EMAIL]` |
| Minimum age | **Assumed 15**, the age of digital consent in France. Change it if you operate elsewhere or choose a stricter limit. |
| Governing law and courts | **Assumed France**; the code gives no signal either way. Placeholder `[GOVERNING LAW]` / `[COURTS]`. |
| Effective date | `[EFFECTIVE DATE]` |
| Pricing and refunds | Not applicable: the service is free. |
| Warranty and liability posture | Standard "as is" wording, with carve-outs for consumer law that can't be excluded |
| Privacy policy URL | `[PRIVACY POLICY URL]`. The policy itself isn't written yet. |
