import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, query } from "./_generated/server";
import { getViewer } from "./lib/auth";
import { hydratePost } from "./lib/hydrate";
import { LIMITS } from "./lib/validation";

export async function addFeedItem(
  ctx: MutationCtx,
  item: { ownerId: Id<"users">; postId: Id<"posts">; authorId: Id<"users">; postCreatedAt: number },
) {
  const existing = await ctx.db
    .query("feedItems")
    .withIndex("by_owner_post", (q) => q.eq("ownerId", item.ownerId).eq("postId", item.postId))
    .unique();
  if (!existing) await ctx.db.insert("feedItems", item);
}

/** Copies a new post into every follower's feed, a batch at a time. */
export const fanOut = internalMutation({
  args: {
    postId: v.id("posts"),
    authorId: v.id("users"),
    postCreatedAt: v.number(),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    // The post may have been deleted while the fan-out was queued.
    if (!(await ctx.db.get("posts", args.postId))) return;

    const batch = await ctx.db
      .query("follows")
      .withIndex("by_following", (q) => q.eq("followingId", args.authorId))
      .paginate({ cursor: args.cursor, numItems: LIMITS.batchSize });

    for (const follow of batch.page) {
      await addFeedItem(ctx, {
        ownerId: follow.followerId,
        postId: args.postId,
        authorId: args.authorId,
        postCreatedAt: args.postCreatedAt,
      });
    }
    if (!batch.isDone) {
      await ctx.scheduler.runAfter(0, internal.feed.fanOut, { ...args, cursor: batch.continueCursor });
    }
  },
});

/** After a follow: put the author's latest posts into the follower's feed. */
export const backfill = internalMutation({
  args: { ownerId: v.id("users"), authorId: v.id("users") },
  handler: async (ctx, { ownerId, authorId }) => {
    const recent = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", authorId))
      .order("desc")
      .take(LIMITS.backfillPosts);
    for (const post of recent) {
      await addFeedItem(ctx, { ownerId, postId: post._id, authorId, postCreatedAt: post.createdAt ?? post._creationTime });
    }
  },
});

/** After an unfollow: remove the author's posts from the follower's feed. */
export const removeAuthor = internalMutation({
  args: { ownerId: v.id("users"), authorId: v.id("users") },
  handler: async (ctx, args) => {
    const batch = await ctx.db
      .query("feedItems")
      .withIndex("by_owner_author", (q) => q.eq("ownerId", args.ownerId).eq("authorId", args.authorId))
      .take(LIMITS.batchSize);
    for (const item of batch) await ctx.db.delete("feedItems", item._id);
    if (batch.length === LIMITS.batchSize) {
      await ctx.scheduler.runAfter(0, internal.feed.removeAuthor, args);
    }
  },
});

/** The viewer's home feed, newest first. Guests get an empty feed. */
export const home = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return { page: [], isDone: true, continueCursor: "" };

    const result = await ctx.db
      .query("feedItems")
      .withIndex("by_owner_time", (q) => q.eq("ownerId", viewer._id))
      .order("desc")
      .paginate(paginationOpts);

    const page = await Promise.all(
      result.page.map(async (item) => {
        const post = await ctx.db.get("posts", item.postId);
        return post ? await hydratePost(ctx, post, viewer._id, { previewComments: 2 }) : null;
      }),
    );
    return { ...result, page: page.filter((post) => post !== null) };
  },
});
