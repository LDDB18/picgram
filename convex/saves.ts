import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { getViewer, requireUser } from "./lib/auth";
import { toGridItem } from "./lib/hydrate";
import { fail } from "./lib/validation";

/** Saves or unsaves a post for the viewer. Returns the new state. */
export const toggle = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const viewer = await requireUser(ctx);
    if (!(await ctx.db.get("posts", postId))) fail("NOT_FOUND", "This post no longer exists.");

    const existing = await ctx.db
      .query("saves")
      .withIndex("by_user_post", (q) => q.eq("userId", viewer._id).eq("postId", postId))
      .unique();
    if (existing) {
      await ctx.db.delete("saves", existing._id);
      return false;
    }
    await ctx.db.insert("saves", { userId: viewer._id, postId });
    return true;
  },
});

/** The viewer's saved posts as grid tiles, most recently saved first. Empty for guests. */
export const mine = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return { page: [], isDone: true, continueCursor: "" };

    const result = await ctx.db
      .query("saves")
      .withIndex("by_user", (q) => q.eq("userId", viewer._id))
      .order("desc")
      .paginate(paginationOpts);

    const page = await Promise.all(
      result.page.map(async (save) => {
        const post = await ctx.db.get("posts", save.postId);
        return post ? await toGridItem(ctx, post) : null;
      }),
    );
    return { ...result, page: page.filter((item) => item !== null) };
  },
});
