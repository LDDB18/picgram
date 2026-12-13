import { v } from "convex/values";

import { mutation } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/validation";

/** Likes or unlikes a post. Returns the new state. */
export const toggle = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const viewer = await requireUser(ctx);
    const post = await ctx.db.get("posts", postId);
    if (!post) fail("NOT_FOUND", "This post no longer exists.");

    const existing = await ctx.db
      .query("likes")
      .withIndex("by_post_user", (q) => q.eq("postId", postId).eq("userId", viewer._id))
      .unique();

    if (existing) {
      await ctx.db.delete("likes", existing._id);
      await ctx.db.patch("posts", postId, { likeCount: Math.max(0, post.likeCount - 1) });
      return false;
    }
    await ctx.db.insert("likes", { postId, userId: viewer._id });
    await ctx.db.patch("posts", postId, { likeCount: post.likeCount + 1 });
    return true;
  },
});
