import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalMutation, type MutationCtx } from "./_generated/server";
import { fail, LIMITS } from "./lib/validation";

/**
 * Deletes the signed-in user's account: the Clerk user first, through Clerk's Backend API
 * with CLERK_SECRET_KEY (a Convex environment variable, never shipped in the app), then
 * the Picgram data. If Clerk refuses, nothing is deleted and the user can try again.
 */
export const deleteAccount = action({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("UNAUTHENTICATED", "Sign in to continue.");
    await deleteClerkUser(identity.subject);
    await ctx.runMutation(internal.account.removeUser, { clerkId: identity.subject });
  },
});

async function deleteClerkUser(clerkId: string) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    console.error("CLERK_SECRET_KEY is not set on this Convex deployment");
    fail("UNAVAILABLE", "Account deletion isn't available right now. Try again later.");
  }
  const response = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  // 404: the Clerk user is already gone (an earlier attempt), so carry on with the data.
  if (!response.ok && response.status !== 404) {
    console.error("Clerk user delete failed", response.status, await response.text());
    fail("UNAVAILABLE", "Couldn't delete your account. Try again later.");
  }
}

/** Removes the user row at once, so the profile, username and posts disappear; the rest is purged in the background. */
export const removeUser = internalMutation({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
      .unique();
    if (!user) return;
    if (user.avatarStorageId) await deleteFile(ctx, user.avatarStorageId);
    await ctx.db.delete("users", user._id);
    await ctx.scheduler.runAfter(0, internal.account.purge, { userId: user._id, stage: 0 });
  },
});

async function deleteFile(ctx: MutationCtx, storageId: Id<"_storage">) {
  if (await ctx.db.system.get("_storage", storageId)) await ctx.storage.delete(storageId);
}

const batch = LIMITS.batchSize;

/** Each stage deletes up to one batch and returns how many rows it handled. */
const stages: ((ctx: MutationCtx, userId: Id<"users">) => Promise<number>)[] = [
  // Posts: removed like posts.remove does, files and child rows by posts.cleanup.
  async (ctx, userId) => {
    const posts = await ctx.db.query("posts").withIndex("by_author", (q) => q.eq("authorId", userId)).take(batch);
    for (const post of posts) {
      await ctx.db.delete("posts", post._id);
      const storageIds = post.media.flatMap((item) =>
        item.thumbStorageId ? [item.storageId, item.thumbStorageId] : [item.storageId],
      );
      await ctx.scheduler.runAfter(0, internal.posts.cleanup, { postId: post._id, storageIds });
    }
    return posts.length;
  },
  // Likes on other people's posts.
  async (ctx, userId) => {
    const likes = await ctx.db.query("likes").withIndex("by_user", (q) => q.eq("userId", userId)).take(batch);
    for (const like of likes) {
      const post = await ctx.db.get("posts", like.postId);
      if (post) await ctx.db.patch("posts", post._id, { likeCount: Math.max(0, post.likeCount - 1) });
      await ctx.db.delete("likes", like._id);
    }
    return likes.length;
  },
  // Likes on comments.
  async (ctx, userId) => {
    const likes = await ctx.db.query("commentLikes").withIndex("by_user", (q) => q.eq("userId", userId)).take(batch);
    for (const like of likes) {
      const comment = await ctx.db.get("comments", like.commentId);
      if (comment) {
        await ctx.db.patch("comments", comment._id, { likeCount: Math.max(0, (comment.likeCount ?? 0) - 1) });
      }
      await ctx.db.delete("commentLikes", like._id);
    }
    return likes.length;
  },
  // Comments on other people's posts, with the likes they received.
  async (ctx, userId) => {
    const comments = await ctx.db.query("comments").withIndex("by_author", (q) => q.eq("authorId", userId)).take(10);
    for (const comment of comments) {
      const likes = await ctx.db
        .query("commentLikes")
        .withIndex("by_comment", (q) => q.eq("commentId", comment._id))
        .take(batch);
      for (const like of likes) await ctx.db.delete("commentLikes", like._id);
      if (likes.length === batch) return batch; // Finish this comment's likes first.
      const post = await ctx.db.get("posts", comment.postId);
      if (post) await ctx.db.patch("posts", post._id, { commentCount: Math.max(0, post.commentCount - 1) });
      await ctx.db.delete("comments", comment._id);
    }
    return comments.length === 10 ? batch : comments.length;
  },
  // People the user followed.
  async (ctx, userId) => {
    const rows = await ctx.db.query("follows").withIndex("by_follower", (q) => q.eq("followerId", userId)).take(batch);
    for (const row of rows) {
      const user = await ctx.db.get("users", row.followingId);
      if (user) await ctx.db.patch("users", user._id, { followerCount: Math.max(0, user.followerCount - 1) });
      await ctx.db.delete("follows", row._id);
    }
    return rows.length;
  },
  // People who followed the user. Their feed rows go with the posts (posts.cleanup).
  async (ctx, userId) => {
    const rows = await ctx.db.query("follows").withIndex("by_following", (q) => q.eq("followingId", userId)).take(batch);
    for (const row of rows) {
      const user = await ctx.db.get("users", row.followerId);
      if (user) await ctx.db.patch("users", user._id, { followingCount: Math.max(0, user.followingCount - 1) });
      await ctx.db.delete("follows", row._id);
    }
    return rows.length;
  },
  // The user's own home feed.
  async (ctx, userId) => {
    const rows = await ctx.db.query("feedItems").withIndex("by_owner_time", (q) => q.eq("ownerId", userId)).take(batch);
    for (const row of rows) await ctx.db.delete("feedItems", row._id);
    return rows.length;
  },
  // Conversations on either side, with their messages and photos.
  async (ctx, userId) => {
    const conversation =
      (await ctx.db.query("conversations").withIndex("by_userA_time", (q) => q.eq("userA", userId)).first()) ??
      (await ctx.db.query("conversations").withIndex("by_userB_time", (q) => q.eq("userB", userId)).first());
    if (!conversation) return 0;
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversation._id))
      .take(batch);
    for (const message of messages) {
      for (const image of message.images ?? []) await deleteFile(ctx, image.storageId);
      await ctx.db.delete("messages", message._id);
    }
    if (messages.length < batch) await ctx.db.delete("conversations", conversation._id);
    return batch; // Come back until no conversation is left.
  },
  // Blocks either way.
  async (ctx, userId) => {
    const rows = [
      ...(await ctx.db.query("blocks").withIndex("by_blocker", (q) => q.eq("blockerId", userId)).take(batch)),
      ...(await ctx.db.query("blocks").withIndex("by_blocked", (q) => q.eq("blockedId", userId)).take(batch)),
    ];
    for (const row of rows) await ctx.db.delete("blocks", row._id);
    return rows.length;
  },
  // Stories, their views and files.
  async (ctx, userId) => {
    const story = await ctx.db
      .query("stories")
      .withIndex("by_author_expires", (q) => q.eq("authorId", userId))
      .first();
    if (!story) return 0;
    const views = await ctx.db.query("storyViews").withIndex("by_story", (q) => q.eq("storyId", story._id)).take(batch);
    for (const view of views) await ctx.db.delete("storyViews", view._id);
    if (views.length < batch) {
      await deleteFile(ctx, story.media.storageId);
      if (story.media.thumbStorageId) await deleteFile(ctx, story.media.thumbStorageId);
      await ctx.db.delete("stories", story._id);
    }
    return batch;
  },
  // Views the user left on other people's stories.
  async (ctx, userId) => {
    const views = await ctx.db.query("storyViews").withIndex("by_viewer", (q) => q.eq("viewerId", userId)).take(batch);
    for (const view of views) {
      const story = await ctx.db.get("stories", view.storyId);
      if (story) await ctx.db.patch("stories", story._id, { viewCount: Math.max(0, story.viewCount - 1) });
      await ctx.db.delete("storyViews", view._id);
    }
    return views.length;
  },
  // The saved story draft.
  async (ctx, userId) => {
    const draft = await ctx.db.query("storyDrafts").withIndex("by_author", (q) => q.eq("authorId", userId)).unique();
    if (!draft) return 0;
    for (const slide of draft.slides) {
      await deleteFile(ctx, slide.media.storageId);
      if (slide.media.thumbStorageId) await deleteFile(ctx, slide.media.thumbStorageId);
    }
    await ctx.db.delete("storyDrafts", draft._id);
    return 0;
  },
  // Posts the user saved.
  async (ctx, userId) => {
    const saves = await ctx.db.query("saves").withIndex("by_user", (q) => q.eq("userId", userId)).take(batch);
    for (const save of saves) await ctx.db.delete("saves", save._id);
    return saves.length;
  },
];

/** Runs the stages in order, one batch per call, rescheduling itself until all are done. */
export const purge = internalMutation({
  args: { userId: v.id("users"), stage: v.number() },
  handler: async (ctx, { userId, stage }) => {
    if (stage >= stages.length) return;
    const handled = await stages[stage](ctx, userId);
    const nextStage = handled >= batch ? stage : stage + 1;
    await ctx.scheduler.runAfter(0, internal.account.purge, { userId, stage: nextStage });
  },
});
