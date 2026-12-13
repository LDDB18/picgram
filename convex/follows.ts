import { v } from "convex/values";

import { internal } from "./_generated/api";
import { mutation } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/validation";

export const follow = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const viewer = await requireUser(ctx);
    if (viewer._id === userId) fail("INVALID_ARGUMENT", "You can't follow yourself.");
    const target = await ctx.db.get("users", userId);
    if (!target) fail("NOT_FOUND", "This account no longer exists.");

    const existing = await ctx.db
      .query("follows")
      .withIndex("by_pair", (q) => q.eq("followerId", viewer._id).eq("followingId", userId))
      .unique();
    if (existing) return;

    await ctx.db.insert("follows", { followerId: viewer._id, followingId: userId });
    await ctx.db.patch("users", viewer._id, { followingCount: viewer.followingCount + 1 });
    await ctx.db.patch("users", userId, { followerCount: target.followerCount + 1 });
    await ctx.scheduler.runAfter(0, internal.feed.backfill, { ownerId: viewer._id, authorId: userId });
  },
});

export const unfollow = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const viewer = await requireUser(ctx);
    const existing = await ctx.db
      .query("follows")
      .withIndex("by_pair", (q) => q.eq("followerId", viewer._id).eq("followingId", userId))
      .unique();
    if (!existing) return;

    await ctx.db.delete("follows", existing._id);
    await ctx.db.patch("users", viewer._id, {
      followingCount: Math.max(0, viewer.followingCount - 1),
    });
    const target = await ctx.db.get("users", userId);
    if (target) {
      await ctx.db.patch("users", userId, { followerCount: Math.max(0, target.followerCount - 1) });
    }
    await ctx.scheduler.runAfter(0, internal.feed.removeAuthor, { ownerId: viewer._id, authorId: userId });
  },
});
