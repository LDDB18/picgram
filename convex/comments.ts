import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { getViewer, requireUser } from "./lib/auth";
import { toPublicUser } from "./lib/hydrate";
import { cleanText, fail, LIMITS } from "./lib/validation";

export const add = mutation({
  args: { postId: v.id("posts"), text: v.string() },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const post = await ctx.db.get("posts", args.postId);
    if (!post) fail("NOT_FOUND", "This post no longer exists.");
    const text = cleanText(args.text, LIMITS.commentMax, "Comment");
    if (!text) fail("INVALID_ARGUMENT", "Comment can't be empty.");

    const commentId = await ctx.db.insert("comments", {
      postId: post._id,
      authorId: viewer._id,
      text,
    });
    await ctx.db.patch("posts", post._id, { commentCount: post.commentCount + 1 });
    return commentId;
  },
});

/** Comments on a post, oldest first. */
export const list = query({
  args: { postId: v.id("posts"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { postId, paginationOpts }) => {
    const viewer = await getViewer(ctx);
    const post = await ctx.db.get("posts", postId);
    const result = await ctx.db
      .query("comments")
      .withIndex("by_post", (q) => q.eq("postId", postId))
      .order("asc")
      .paginate(paginationOpts);

    const page = await Promise.all(
      result.page.map(async (comment) => {
        const author = await ctx.db.get("users", comment.authorId);
        return {
          _id: comment._id,
          _creationTime: comment.createdAt ?? comment._creationTime,
          text: comment.text,
          author: author ? await toPublicUser(ctx, author) : null,
          likeCount: comment.likeCount ?? 0,
          likedByMe: viewer
            ? (await ctx.db
                .query("commentLikes")
                .withIndex("by_comment_user", (q) => q.eq("commentId", comment._id).eq("userId", viewer._id))
                .unique()) !== null
            : false,
          // The comment's author, or the post's author, may delete it.
          canDelete:
            !!viewer && (comment.authorId === viewer._id || post?.authorId === viewer._id),
        };
      }),
    );
    return { ...result, page };
  },
});

export const remove = mutation({
  args: { commentId: v.id("comments") },
  handler: async (ctx, { commentId }) => {
    const viewer = await requireUser(ctx);
    const comment = await ctx.db.get("comments", commentId);
    if (!comment) return;
    const post = await ctx.db.get("posts", comment.postId);
    if (comment.authorId !== viewer._id && post?.authorId !== viewer._id) {
      fail("FORBIDDEN", "You can only delete your own comments or comments on your posts.");
    }
    const likes = await ctx.db
      .query("commentLikes")
      .withIndex("by_comment", (q) => q.eq("commentId", commentId))
      .collect();
    for (const like of likes) await ctx.db.delete("commentLikes", like._id);
    await ctx.db.delete("comments", commentId);
    if (post) {
      await ctx.db.patch("posts", post._id, { commentCount: Math.max(0, post.commentCount - 1) });
    }
  },
});

/** Likes or unlikes a comment. Returns the new state. */
export const toggleLike = mutation({
  args: { commentId: v.id("comments") },
  handler: async (ctx, { commentId }) => {
    const viewer = await requireUser(ctx);
    const comment = await ctx.db.get("comments", commentId);
    if (!comment) fail("NOT_FOUND", "This comment was deleted.");
    const count = comment.likeCount ?? 0;

    const existing = await ctx.db
      .query("commentLikes")
      .withIndex("by_comment_user", (q) => q.eq("commentId", commentId).eq("userId", viewer._id))
      .unique();

    if (existing) {
      await ctx.db.delete("commentLikes", existing._id);
      await ctx.db.patch("comments", commentId, { likeCount: Math.max(0, count - 1) });
      return false;
    }
    await ctx.db.insert("commentLikes", { commentId, postId: comment.postId, userId: viewer._id });
    await ctx.db.patch("comments", commentId, { likeCount: count + 1 });
    return true;
  },
});
