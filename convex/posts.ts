import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { getViewer, requireUser } from "./lib/auth";
import { hydratePost, toGridItem } from "./lib/hydrate";
import { assertValidMedia } from "./lib/media";
import { cleanText, fail, LIMITS } from "./lib/validation";
import { addFeedItem } from "./feed";
import { mediaValidator } from "./schema";

export const create = mutation({
  args: { caption: v.string(), media: v.array(mediaValidator) },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const caption = cleanText(args.caption, LIMITS.captionMax, "Caption");
    if (args.media.length < LIMITS.mediaMin || args.media.length > LIMITS.mediaMax) {
      fail("INVALID_ARGUMENT", `A post needs between ${LIMITS.mediaMin} and ${LIMITS.mediaMax} photos or videos.`);
    }

    for (const item of args.media) await assertValidMedia(ctx, item);

    const postId = await ctx.db.insert("posts", {
      authorId: viewer._id,
      caption,
      media: args.media,
      likeCount: 0,
      commentCount: 0,
    });
    const post = (await ctx.db.get("posts", postId))!;
    await ctx.db.patch("users", viewer._id, { postCount: viewer.postCount + 1 });

    // The author sees it right away; followers get it from the scheduled fan-out.
    await addFeedItem(ctx, {
      ownerId: viewer._id,
      postId,
      authorId: viewer._id,
      postCreatedAt: post._creationTime,
    });
    await ctx.scheduler.runAfter(0, internal.feed.fanOut, {
      postId,
      authorId: viewer._id,
      postCreatedAt: post._creationTime,
      cursor: null,
    });
    return postId;
  },
});

export const updateCaption = mutation({
  args: { postId: v.id("posts"), caption: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const post = await ctx.db.get("posts", args.postId);
    if (!post) fail("NOT_FOUND", "This post no longer exists.");
    if (post.authorId !== viewer._id) fail("FORBIDDEN", "Only the author can edit this post.");
    await ctx.db.patch("posts", post._id, {
      caption: cleanText(args.caption, LIMITS.captionMax, "Caption"),
      editedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const viewer = await requireUser(ctx);
    const post = await ctx.db.get("posts", postId);
    if (!post) return;
    if (post.authorId !== viewer._id) fail("FORBIDDEN", "Only the author can delete this post.");

    await ctx.db.delete("posts", postId);
    await ctx.db.patch("users", viewer._id, { postCount: Math.max(0, viewer.postCount - 1) });

    const storageIds = post.media.flatMap((item) =>
      item.thumbStorageId ? [item.storageId, item.thumbStorageId] : [item.storageId],
    );
    await ctx.scheduler.runAfter(0, internal.posts.cleanup, { postId, storageIds });
  },
});

/** Deletes a removed post's files, likes, comments and feed rows, in batches. */
export const cleanup = internalMutation({
  args: { postId: v.id("posts"), storageIds: v.array(v.id("_storage")) },
  handler: async (ctx, { postId, storageIds }) => {
    for (const storageId of storageIds) {
      if (await ctx.db.system.get("_storage", storageId)) await ctx.storage.delete(storageId);
    }

    let remaining = LIMITS.batchSize;
    for (const table of ["likes", "commentLikes", "comments", "feedItems", "saves"] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_post", (q) => q.eq("postId", postId))
        .take(remaining);
      for (const row of rows) await ctx.db.delete(table, row._id);
      remaining -= rows.length;
      if (remaining === 0) {
        await ctx.scheduler.runAfter(0, internal.posts.cleanup, { postId, storageIds: [] });
        return;
      }
    }
  },
});

/** A single post for the detail screen, or null if it was deleted. */
export const get = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const viewer = await getViewer(ctx);
    const post = await ctx.db.get("posts", postId);
    if (!post) return null;
    return await hydratePost(ctx, post, viewer?._id ?? null);
  },
});

/** One user's posts for their profile grid, newest first. */
export const byAuthor = query({
  args: { authorId: v.id("users"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { authorId, paginationOpts }) => {
    const result = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", authorId))
      .order("desc")
      .paginate(paginationOpts);

    const page = await Promise.all(result.page.map((post) => toGridItem(ctx, post)));
    return { ...result, page };
  },
});

/**
 * Everyone's posts for the Explore grid: newest first, or most liked first.
 * Posts are public, so guests can browse too. The viewer's own posts are left out.
 */
export const explore = query({
  args: {
    sort: v.union(v.literal("latest"), v.literal("popular")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { sort, paginationOpts }) => {
    const viewer = await getViewer(ctx);
    const result =
      sort === "popular"
        ? await ctx.db.query("posts").withIndex("by_likes").order("desc").paginate(paginationOpts)
        : await ctx.db.query("posts").order("desc").paginate(paginationOpts);

    const page = await Promise.all(
      result.page.filter((post) => post.authorId !== viewer?._id).map((post) => toGridItem(ctx, post)),
    );
    return { ...result, page };
  },
});
