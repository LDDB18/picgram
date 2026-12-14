import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const mediaValidator = v.object({
  storageId: v.id("_storage"),
  kind: v.union(v.literal("image"), v.literal("video")),
  width: v.number(),
  height: v.number(),
  durationMs: v.optional(v.number()),
  thumbStorageId: v.optional(v.id("_storage")),
});

/** A text, location or sticker placed on a story. x/y are the centre, as fractions of the frame. */
export const storyOverlayValidator = v.object({
  id: v.string(),
  type: v.union(v.literal("text"), v.literal("location"), v.literal("sticker")),
  text: v.string(),
  // text: "classic" | "script" | "bold"; sticker: the sticker key (heart, sparkle, emoji…).
  style: v.string(),
  color: v.string(),
  x: v.number(),
  y: v.number(),
  scale: v.number(),
  rotation: v.number(),
});

export const storySlideValidator = v.object({
  media: mediaValidator,
  overlays: v.array(storyOverlayValidator),
  filter: v.string(),
});

/** A photo attached to a direct message. */
export const messageImageValidator = v.object({
  storageId: v.id("_storage"),
  width: v.number(),
  height: v.number(),
});

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    username: v.string(),
    name: v.string(),
    bio: v.string(),
    website: v.optional(v.string()),
    location: v.optional(v.string()),
    avatarStorageId: v.optional(v.id("_storage")),
    // Profile photo from the identity provider (Google), used until the user uploads one.
    externalImageUrl: v.optional(v.string()),
    followerCount: v.number(),
    followingCount: v.number(),
    postCount: v.number(),
    expoPushToken: v.optional(v.string()),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_username", ["username"]),

  posts: defineTable({
    authorId: v.id("users"),
    caption: v.string(),
    media: v.array(mediaValidator),
    likeCount: v.number(),
    commentCount: v.number(),
    editedAt: v.optional(v.number()),
    // Backdated time, set only on seed data. Real posts use _creationTime.
    createdAt: v.optional(v.number()),
  })
    .index("by_author", ["authorId"])
    .index("by_likes", ["likeCount"]),

  // Fan-out on write: one row per (feed owner, post).
  feedItems: defineTable({
    ownerId: v.id("users"),
    postId: v.id("posts"),
    authorId: v.id("users"),
    postCreatedAt: v.number(),
  })
    .index("by_owner_time", ["ownerId", "postCreatedAt"])
    .index("by_owner_post", ["ownerId", "postId"])
    .index("by_owner_author", ["ownerId", "authorId"])
    .index("by_post", ["postId"]),

  follows: defineTable({
    followerId: v.id("users"),
    followingId: v.id("users"),
  })
    .index("by_follower", ["followerId"])
    .index("by_following", ["followingId"])
    .index("by_pair", ["followerId", "followingId"]),

  likes: defineTable({
    postId: v.id("posts"),
    userId: v.id("users"),
  })
    .index("by_post_user", ["postId", "userId"])
    .index("by_post", ["postId"])
    .index("by_user", ["userId"]),

  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.id("users"),
    text: v.string(),
    // Optional so comments written before comment likes existed stay valid; missing means 0.
    likeCount: v.optional(v.number()),
    // Backdated time, set only on seed data. Real comments use _creationTime.
    createdAt: v.optional(v.number()),
  })
    .index("by_post", ["postId"])
    .index("by_author", ["authorId"]),

  // postId is kept so deleting a post can clear its comment likes in batches.
  commentLikes: defineTable({
    commentId: v.id("comments"),
    postId: v.id("posts"),
    userId: v.id("users"),
  })
    .index("by_comment_user", ["commentId", "userId"])
    .index("by_comment", ["commentId"])
    .index("by_post", ["postId"])
    .index("by_user", ["userId"]),

  conversations: defineTable({
    userA: v.id("users"),
    userB: v.id("users"),
    lastMessageAt: v.number(),
    lastMessagePreview: v.string(),
    lastSenderId: v.optional(v.id("users")),
    lastReadAtA: v.number(),
    lastReadAtB: v.number(),
  })
    .index("by_pair", ["userA", "userB"])
    .index("by_userA_time", ["userA", "lastMessageAt"])
    .index("by_userB_time", ["userB", "lastMessageAt"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    text: v.string(),
    images: v.optional(v.array(messageImageValidator)),
    // Backdated time, set only on seed data. Real messages use _creationTime.
    createdAt: v.optional(v.number()),
  }).index("by_conversation", ["conversationId"]),

  // One row per published slide. Expired rows are swept hourly (stories.sweepExpired).
  stories: defineTable({
    authorId: v.id("users"),
    media: mediaValidator,
    overlays: v.array(storyOverlayValidator),
    filter: v.string(),
    expiresAt: v.number(),
    viewCount: v.number(),
  })
    .index("by_author_expires", ["authorId", "expiresAt"])
    .index("by_expires", ["expiresAt"]),

  storyViews: defineTable({
    storyId: v.id("stories"),
    viewerId: v.id("users"),
  })
    .index("by_story_viewer", ["storyId", "viewerId"])
    .index("by_story", ["storyId"])
    .index("by_viewer", ["viewerId"]),

  // At most one unpublished story per user, saved from the create screen.
  storyDrafts: defineTable({
    authorId: v.id("users"),
    slides: v.array(storySlideValidator),
  }).index("by_author", ["authorId"]),

  // Posts a user bookmarked. Private: only the user sees their saved posts.
  saves: defineTable({
    userId: v.id("users"),
    postId: v.id("posts"),
  })
    .index("by_user", ["userId"])
    .index("by_user_post", ["userId", "postId"])
    .index("by_post", ["postId"]),

  blocks: defineTable({
    blockerId: v.id("users"),
    blockedId: v.id("users"),
  })
    .index("by_blocker", ["blockerId"])
    .index("by_blocked", ["blockedId"])
    .index("by_pair", ["blockerId", "blockedId"]),

  reports: defineTable({
    reporterId: v.id("users"),
    targetType: v.union(v.literal("post"), v.literal("user")),
    targetId: v.string(),
    reason: v.string(),
    details: v.optional(v.string()),
    status: v.union(v.literal("open"), v.literal("resolved")),
  }).index("by_status", ["status"]),
});
