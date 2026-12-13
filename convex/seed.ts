/**
 * Development seed data. Run with `node scripts/seed.mjs` (see that file).
 *
 * Seed users have a clerkId starting with "seed|", so nobody can sign in as them
 * and `clear` can find everything they own. Every real (signed-up) user is wired in:
 * they follow most seed users, and seed users follow, like and comment on them.
 */
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation } from "./_generated/server";

const SEED_PREFIX = "seed|";
const DAY = 24 * 60 * 60 * 1000;

const PEOPLE = [
  { username: "marie_voyage", name: "Marie Laurent", bio: "Slow travel, early trains and too many croissants 🥐", avatar: "avatar-marie.jpg" },
  { username: "alex_trips", name: "Alex Moreau", bio: "Backpacker. 42 countries and counting.", avatar: "avatar-alex.jpg" },
  { username: "lina_photo", name: "Lina Haddad", bio: "Photographer · Lisbon ↔ Beirut · prints in bio", avatar: "avatar-lina.jpg" },
  { username: "travel_crew", name: "Travel Crew", bio: "The best of the community, every day ✈️", avatar: "story-travel.jpg" },
  { username: "nomad.noah", name: "Noah Becker", bio: "Remote dev, van life, mountain coffee.", avatar: "avatar-me.jpg" },
  { username: "sofia.shoots", name: "Sofia Romano", bio: "Golden hour chaser 🌅", avatar: null },
  { username: "kenji_walks", name: "Kenji Watanabe", bio: "Walking cities one alley at a time.", avatar: "story-alex.jpg" },
  { username: "amelie.eats", name: "Amélie Dubois", bio: "Food first, views second.", avatar: null },
  { username: "theo.peaks", name: "Théo Martin", bio: "Alpinist. If it's above 3000 m I'm in.", avatar: null },
  { username: "oceanic.ines", name: "Inês Costa", bio: "Surf, salt and sunsets 🌊", avatar: null },
  { username: "urban.leo", name: "Leo Fischer", bio: "Architecture nerd. Domes > skyscrapers.", avatar: null },
  { username: "hana.frames", name: "Hana Kim", bio: "35mm & digital. Mostly landscapes.", avatar: null },
] as const;

const CAPTIONS = [
  "Woke up at 5am for this and it was worth every minute ☀️",
  "Still can't believe this place is real.",
  "Add this to your list. You're welcome.",
  "Somewhere between the clouds and the lake 🏔️",
  "Lost track of time here, in the best way.",
  "No filter needed.",
  "Golden hour hits different up here.",
  "Weekend recap 📸",
  "That first view after a long hike.",
  "Quiet mornings > busy afternoons.",
  "Swipe for the full story →",
  "The colors this evening were unreal 🎨",
  "Coffee, map, no plan. Perfect day.",
  "Found my new favourite spot.",
  "Throwback to one of the best trips ever.",
  "Every corner of this town is a postcard.",
  "Waves were perfect today 🌊",
  "Can we go back already?",
  "Trying to capture the scale of this… impossible.",
  "",
  "Dream destination ✔️",
  "Cold hands, warm heart ❄️",
];

const COMMENTS = [
  "Wow 😍",
  "This is unreal!",
  "Adding it to my bucket list",
  "Where is this??",
  "The colors 🔥",
  "Absolutely stunning shot",
  "Take me with you next time!",
  "What camera do you use?",
  "I was there last summer, such a magical place",
  "Goals 🙌",
  "Incredible light",
  "This made my day",
  "Need to go back asap",
  "Love this composition",
  "😮😮😮",
  "Saving this for my next trip",
];

/** Scripted DM threads. "me" is the real user; a number means that many photos. */
type Line = { from: "me" | "them"; text?: string; photos?: number };
const THREADS: { with: string; endMinutesAgo: number; unread: boolean; seen: boolean; lines: Line[] }[] = [
  {
    with: "marie_voyage",
    endMinutesAgo: 4,
    unread: true,
    seen: true,
    lines: [
      { from: "them", text: "Hey! 👋" },
      { from: "them", text: "How was your trip to Santorini?\nThe photos looked amazing!" },
      { from: "me", text: "It was incredible ✨\nThe sunsets there are just unreal." },
      { from: "me", photos: 1 },
      { from: "them", text: "Wow 😍\nCan you send me the other photos too?" },
      { from: "me", photos: 5 },
      { from: "them", text: "Perfect, thanks! 🙏\nI'm already planning my next trip 😄" },
      { from: "me", text: "You should go! It's even more beautiful in real life. Let me know if you need any tips!" },
      { from: "them", text: "Deal! Which village did you stay in?" },
    ],
  },
  {
    with: "alex_trips",
    endMinutesAgo: 55,
    unread: true,
    seen: false,
    lines: [
      { from: "me", text: "Are you still in Lisbon?" },
      { from: "them", text: "Yes until Friday!" },
      { from: "them", text: "Want to grab a coffee near Alfama?" },
      { from: "me", text: "Sounds great 😊" },
      { from: "them", photos: 1 },
      { from: "them", text: "See you there!" },
    ],
  },
  {
    with: "lina_photo",
    endMinutesAgo: 60 * 3,
    unread: false,
    seen: true,
    lines: [
      { from: "them", text: "Loved your last post, the light was perfect" },
      { from: "me", text: "Thank you!! It was 6am, totally worth it" },
      { from: "them", text: "What lens did you use?" },
      { from: "me", text: "Just my phone honestly 😅" },
      { from: "them", text: "Amazing ❤️" },
      { from: "me", text: "Let's shoot together next time you're in town" },
    ],
  },
  {
    with: "travel_crew",
    endMinutesAgo: 60 * 26,
    unread: false,
    seen: false,
    lines: [
      { from: "them", text: "Hi! We'd love to feature your aurora photo on our page 🌌" },
      { from: "me", text: "Oh wow, of course! Please tag me" },
      { from: "them", text: "Will do. Let's plan the next trip 🗺️" },
    ],
  },
  {
    with: "kenji_walks",
    endMinutesAgo: 60 * 24 * 3,
    unread: false,
    seen: true,
    lines: [
      { from: "me", text: "Your Kyoto alley series is so good" },
      { from: "them", text: "Thanks! I walked 25 km that day haha" },
      { from: "them", photos: 3 },
      { from: "me", text: "That pagoda shot 🤯" },
    ],
  },
  {
    with: "sofia.shoots",
    endMinutesAgo: 60 * 24 * 9,
    unread: false,
    seen: true,
    lines: [
      { from: "them", text: "Golden hour meetup on Saturday?" },
      { from: "me", text: "Count me in!" },
      { from: "them", text: "🌅🌅🌅" },
    ],
  },
];

type Image = { name: string; storageId: Id<"_storage">; width: number; height: number };

/** Small deterministic PRNG so every seed run produces the same data. */
function makeRandom(seed: number) {
  let state = seed;
  const next = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]) => items[int(0, items.length - 1)];
  const sample = <T>(items: readonly T[], count: number) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, Math.min(count, copy.length));
  };
  return { next, int, pick, sample };
}

async function seedUsers(ctx: MutationCtx) {
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.gte("clerkId", SEED_PREFIX).lt("clerkId", "seed}"))
    .collect();
}

/** Every user who signed up for real (dev deployments only, so a full scan is fine). */
async function realUsersOf(ctx: MutationCtx) {
  return (await ctx.db.query("users").collect()).filter((user) => !user.clerkId.startsWith(SEED_PREFIX));
}

/** Returns upload URLs for the seed script to POST the image files to. */
export const uploadUrls = internalMutation({
  args: { count: v.number() },
  handler: async (ctx, { count }) => {
    const urls: string[] = [];
    for (let i = 0; i < count; i++) urls.push(await ctx.storage.generateUploadUrl());
    return urls;
  },
});

export const run = internalMutation({
  args: {
    images: v.array(
      v.object({ name: v.string(), storageId: v.id("_storage"), width: v.number(), height: v.number() }),
    ),
  },
  handler: async (ctx, { images }) => {
    if ((await seedUsers(ctx)).length > 0) {
      throw new Error("Seed data already exists. Run seed:clear first.");
    }
    const random = makeRandom(20261212);
    const now = Date.now();
    const byName = new Map(images.map((image) => [image.name, image]));
    const avatarNames = new Set<string>(PEOPLE.flatMap((person) => (person.avatar ? [person.avatar] : [])));
    // Portraits (and the design's avatar with a baked-in camera badge) never appear as posts.
    const isPortrait = (name: string) => avatarNames.has(name) || /^(avatar-|profile-avatar)/.test(name);
    const postImages: Image[] = images.filter((image) => !isPortrait(image.name));
    // Uploaded files that end up unused are deleted at the end, so re-seeding doesn't leak storage.
    const used = new Set<Id<"_storage">>();

    const realUsers = await realUsersOf(ctx);

    // --- Users
    const seeded: Doc<"users">[] = [];
    for (const person of PEOPLE) {
      const id = await ctx.db.insert("users", {
        clerkId: `${SEED_PREFIX}${person.username}`,
        username: person.username,
        name: person.name,
        bio: person.bio,
        avatarStorageId: person.avatar ? byName.get(person.avatar)?.storageId : undefined,
        followerCount: 0,
        followingCount: 0,
        postCount: 0,
      });
      seeded.push((await ctx.db.get("users", id))!);
    }
    const seededIds = seeded.map((user) => user._id);

    // --- Follows. Real users follow most seed users but not all, so Follow can still be tried.
    const followers = new Map<Id<"users">, Id<"users">[]>(); // followingId -> followerIds
    const counts = new Map<Id<"users">, { followers: number; following: number; posts: number }>();
    const bump = (id: Id<"users">, key: "followers" | "following" | "posts") => {
      const entry = counts.get(id) ?? { followers: 0, following: 0, posts: 0 };
      entry[key] += 1;
      counts.set(id, entry);
    };
    const follow = async (followerId: Id<"users">, followingId: Id<"users">) => {
      await ctx.db.insert("follows", { followerId, followingId });
      followers.set(followingId, [...(followers.get(followingId) ?? []), followerId]);
      bump(followerId, "following");
      bump(followingId, "followers");
    };

    for (const user of seeded) {
      const others = seededIds.filter((id) => id !== user._id);
      for (const target of random.sample(others, random.int(4, 9))) await follow(user._id, target);
    }
    for (const real of realUsers) {
      for (const target of seededIds.slice(0, 8)) await follow(real._id, target);
      for (const fan of random.sample(seededIds, 9)) await follow(fan, real._id);
    }

    // --- Posts, spread over the last 30 days and inserted oldest first.
    const plans: { authorId: Id<"users">; createdAt: number }[] = [];
    for (const user of seeded) {
      const count = random.int(4, 9);
      for (let i = 0; i < count; i++) {
        plans.push({ authorId: user._id, createdAt: now - random.int(10 * 60 * 1000, 30 * DAY) });
      }
    }
    plans.sort((a, b) => a.createdAt - b.createdAt);

    const allUserIds = [...seededIds, ...realUsers.map((user) => user._id)];
    let posts = 0;
    let likes = 0;
    let comments = 0;
    let commentLikes = 0;

    const addEngagement = async (post: Doc<"posts">, from: Id<"users">[], postTime: number, backdate: boolean) => {
      const likers = random.sample(from, random.int(1, from.length));
      for (const userId of likers) await ctx.db.insert("likes", { postId: post._id, userId });
      likes += likers.length;

      const commentCount = random.int(0, 6);
      const times = Array.from({ length: commentCount }, () =>
        Math.min(now, postTime + random.int(60 * 1000, 3 * DAY)),
      ).sort((a, b) => a - b);
      for (const time of times) {
        // About half the comments get a few likes from other seed users.
        const commentLikers = random.next() < 0.5 ? random.sample(from, random.int(1, 6)) : [];
        const commentId = await ctx.db.insert("comments", {
          postId: post._id,
          authorId: random.pick(from),
          text: random.pick(COMMENTS),
          likeCount: commentLikers.length,
          createdAt: backdate ? time : undefined,
        });
        for (const userId of commentLikers) {
          await ctx.db.insert("commentLikes", { commentId, postId: post._id, userId });
        }
        commentLikes += commentLikers.length;
      }
      comments += commentCount;
      await ctx.db.patch("posts", post._id, {
        likeCount: post.likeCount + likers.length,
        commentCount: post.commentCount + commentCount,
      });
    };

    for (const plan of plans) {
      const media = random.sample(postImages, random.next() < 0.3 ? random.int(2, 4) : 1).map((image) => ({
        storageId: image.storageId,
        kind: "image" as const,
        width: image.width,
        height: image.height,
      }));
      for (const item of media) used.add(item.storageId);
      const postId = await ctx.db.insert("posts", {
        authorId: plan.authorId,
        caption: random.pick(CAPTIONS),
        media,
        likeCount: 0,
        commentCount: 0,
        createdAt: plan.createdAt,
      });
      bump(plan.authorId, "posts");
      posts += 1;

      for (const ownerId of [plan.authorId, ...(followers.get(plan.authorId) ?? [])]) {
        await ctx.db.insert("feedItems", {
          ownerId,
          postId,
          authorId: plan.authorId,
          postCreatedAt: plan.createdAt,
        });
      }

      // Real users are left out of likes so their own like state starts clean.
      const fans = allUserIds.filter((id) => id !== plan.authorId && !realUsers.some((u) => u._id === id));
      await addEngagement((await ctx.db.get("posts", postId))!, fans, plan.createdAt, true);
    }

    // --- Seed users react to the real users' existing posts, and those posts reach their feeds.
    for (const real of realUsers) {
      const realPosts = await ctx.db
        .query("posts")
        .withIndex("by_author", (q) => q.eq("authorId", real._id))
        .collect();
      for (const post of realPosts) {
        await addEngagement(post, seededIds, post._creationTime, false);
        for (const fan of followers.get(real._id) ?? []) {
          await ctx.db.insert("feedItems", {
            ownerId: fan,
            postId: post._id,
            authorId: real._id,
            postCreatedAt: post.createdAt ?? post._creationTime,
          });
        }
      }
    }

    // --- Direct messages between each real user and a few seed users.
    let messages = 0;
    const byUsername = new Map(seeded.map((user) => [user.username, user._id]));
    for (const real of realUsers) {
      for (const thread of THREADS) {
        const otherId = byUsername.get(thread.with);
        if (!otherId) continue;
        const [userA, userB] = real._id < otherId ? [real._id, otherId] : [otherId, real._id];
        const existing = await ctx.db
          .query("conversations")
          .withIndex("by_pair", (q) => q.eq("userA", userA).eq("userB", userB))
          .unique();
        if (existing) continue;

        const end = now - thread.endMinutesAgo * 60 * 1000;
        // Walk back from the last message with a few minutes between each one.
        const times: number[] = [end];
        for (let i = 1; i < thread.lines.length; i++) times.unshift(times[0] - random.int(1, 7) * 60 * 1000);
        const conversationId = await ctx.db.insert("conversations", {
          userA,
          userB,
          lastMessageAt: 0,
          lastMessagePreview: "",
          lastReadAtA: 0,
          lastReadAtB: 0,
        });
        for (const [i, line] of thread.lines.entries()) {
          const images = line.photos
            ? random.sample(postImages, line.photos).map(({ storageId, width, height }) => ({ storageId, width, height }))
            : undefined;
          for (const image of images ?? []) used.add(image.storageId);
          await ctx.db.insert("messages", {
            conversationId,
            senderId: line.from === "me" ? real._id : otherId,
            text: line.text ?? "",
            images,
            createdAt: times[i],
          });
          messages += 1;
        }

        const last = thread.lines[thread.lines.length - 1];
        const lastAt = times[times.length - 1];
        const realRead = thread.unread ? times[0] - 1 : lastAt + 60 * 1000;
        const otherRead = thread.seen ? lastAt + 2 * 60 * 1000 : lastAt - 1;
        await ctx.db.patch("conversations", conversationId, {
          lastMessageAt: lastAt,
          lastMessagePreview: last.text ?? (last.photos! > 1 ? `📷 ${last.photos} photos` : "📷 Photo"),
          lastSenderId: last.from === "me" ? real._id : otherId,
          lastReadAtA: userA === real._id ? realRead : otherRead,
          lastReadAtB: userB === real._id ? realRead : otherRead,
        });
      }
    }

    for (const user of seeded) if (user.avatarStorageId) used.add(user.avatarStorageId);
    for (const image of images) if (!used.has(image.storageId)) await ctx.storage.delete(image.storageId);

    // --- Counters
    for (const [id, entry] of counts) {
      const user = (await ctx.db.get("users", id))!;
      await ctx.db.patch("users", id, {
        followerCount: user.followerCount + entry.followers,
        followingCount: user.followingCount + entry.following,
        postCount: user.postCount + entry.posts,
      });
    }

    return { users: seeded.length, connectedRealUsers: realUsers.length, posts, likes, comments, commentLikes, messages };
  },
});

/** Removes every seed user and everything they created, and fixes the real users' counters. */
export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    const seeded = await seedUsers(ctx);
    if (seeded.length === 0) return { removedUsers: 0 };
    const seedIds = new Set<Id<"users">>(seeded.map((user) => user._id));
    const files = new Set<Id<"_storage">>();

    const deletePostChildren = async (postId: Id<"posts">, onlySeed: boolean) => {
      for (const like of await ctx.db.query("likes").withIndex("by_post", (q) => q.eq("postId", postId)).collect()) {
        if (!onlySeed || seedIds.has(like.userId)) await ctx.db.delete("likes", like._id);
      }
      const removedComments = new Set<Id<"comments">>();
      for (const comment of await ctx.db
        .query("comments")
        .withIndex("by_post", (q) => q.eq("postId", postId))
        .collect()) {
        if (!onlySeed || seedIds.has(comment.authorId)) {
          removedComments.add(comment._id);
          await ctx.db.delete("comments", comment._id);
        }
      }
      // Likes by seed users, and likes on comments that were just removed.
      for (const like of await ctx.db
        .query("commentLikes")
        .withIndex("by_post", (q) => q.eq("postId", postId))
        .collect()) {
        if (!onlySeed || seedIds.has(like.userId) || removedComments.has(like.commentId)) {
          await ctx.db.delete("commentLikes", like._id);
        }
      }
      for (const item of await ctx.db
        .query("feedItems")
        .withIndex("by_post", (q) => q.eq("postId", postId))
        .collect()) {
        if (!onlySeed || seedIds.has(item.ownerId)) await ctx.db.delete("feedItems", item._id);
      }
    };

    for (const user of seeded) {
      if (user.avatarStorageId) files.add(user.avatarStorageId);
      const posts = await ctx.db
        .query("posts")
        .withIndex("by_author", (q) => q.eq("authorId", user._id))
        .collect();
      for (const post of posts) {
        for (const item of post.media) files.add(item.storageId);
        await deletePostChildren(post._id, false);
        await ctx.db.delete("posts", post._id);
      }
      for (const row of await ctx.db
        .query("follows")
        .withIndex("by_follower", (q) => q.eq("followerId", user._id))
        .collect()) {
        await ctx.db.delete("follows", row._id);
      }
      for (const row of await ctx.db
        .query("follows")
        .withIndex("by_following", (q) => q.eq("followingId", user._id))
        .collect()) {
        await ctx.db.delete("follows", row._id);
      }
      for (const item of await ctx.db
        .query("feedItems")
        .withIndex("by_owner_time", (q) => q.eq("ownerId", user._id))
        .collect()) {
        await ctx.db.delete("feedItems", item._id);
      }
      // Conversations with this seed user, and their messages.
      const conversations = [
        ...(await ctx.db.query("conversations").withIndex("by_userA_time", (q) => q.eq("userA", user._id)).collect()),
        ...(await ctx.db.query("conversations").withIndex("by_userB_time", (q) => q.eq("userB", user._id)).collect()),
      ];
      for (const conversation of conversations) {
        if (!(await ctx.db.get("conversations", conversation._id))) continue;
        for (const message of await ctx.db
          .query("messages")
          .withIndex("by_conversation", (q) => q.eq("conversationId", conversation._id))
          .collect()) {
          // Nothing else references photos sent in these chats once the chat is gone.
          for (const image of message.images ?? []) files.add(image.storageId);
          await ctx.db.delete("messages", message._id);
        }
        await ctx.db.delete("conversations", conversation._id);
      }
      await ctx.db.delete("users", user._id);
    }

    // Real users: drop seed likes, comments and feed rows on their posts, then recount.
    const realUsers = await realUsersOf(ctx);
    for (const user of realUsers) {
      const posts = await ctx.db
        .query("posts")
        .withIndex("by_author", (q) => q.eq("authorId", user._id))
        .collect();
      for (const post of posts) {
        await deletePostChildren(post._id, true);
        const likeCount = (await ctx.db.query("likes").withIndex("by_post", (q) => q.eq("postId", post._id)).collect())
          .length;
        const commentCount = (
          await ctx.db
            .query("comments")
            .withIndex("by_post", (q) => q.eq("postId", post._id))
            .collect()
        ).length;
        await ctx.db.patch("posts", post._id, { likeCount, commentCount });
        // Remaining comments on real posts: recount their likes.
        for (const comment of await ctx.db
          .query("comments")
          .withIndex("by_post", (q) => q.eq("postId", post._id))
          .collect()) {
          const count = (
            await ctx.db
              .query("commentLikes")
              .withIndex("by_comment", (q) => q.eq("commentId", comment._id))
              .collect()
          ).length;
          if ((comment.likeCount ?? 0) !== count) await ctx.db.patch("comments", comment._id, { likeCount: count });
        }
      }
      const following = await ctx.db
        .query("follows")
        .withIndex("by_follower", (q) => q.eq("followerId", user._id))
        .collect();
      const followerRows = await ctx.db
        .query("follows")
        .withIndex("by_following", (q) => q.eq("followingId", user._id))
        .collect();
      await ctx.db.patch("users", user._id, {
        followingCount: following.length,
        followerCount: followerRows.length,
        postCount: posts.length,
      });
    }

    for (const file of files) await ctx.storage.delete(file);
    return { removedUsers: seeded.length, removedFiles: files.size };
  },
});
