import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export type PublicUser = {
  _id: Id<"users">;
  username: string;
  name: string;
  avatarUrl: string | null;
};

export async function avatarUrl(ctx: QueryCtx, user: Doc<"users">): Promise<string | null> {
  if (user.avatarStorageId) return await ctx.storage.getUrl(user.avatarStorageId);
  return user.externalImageUrl ?? null;
}

export async function toPublicUser(ctx: QueryCtx, user: Doc<"users">): Promise<PublicUser> {
  return {
    _id: user._id,
    username: user.username,
    name: user.name,
    avatarUrl: await avatarUrl(ctx, user),
  };
}

/** A post with author, resolved media URLs and the viewer's like state. Null if the author is gone. */
export async function hydratePost(
  ctx: QueryCtx,
  post: Doc<"posts">,
  viewerId: Id<"users"> | null,
  options: { previewComments?: number } = {},
) {
  const author = await ctx.db.get("users", post.authorId);
  if (!author) return null;

  const media = await Promise.all(
    post.media.map(async (item) => ({
      kind: item.kind,
      width: item.width,
      height: item.height,
      durationMs: item.durationMs,
      url: await ctx.storage.getUrl(item.storageId),
      thumbUrl: item.thumbStorageId ? await ctx.storage.getUrl(item.thumbStorageId) : null,
    })),
  );

  const likedByMe = viewerId
    ? (await ctx.db
        .query("likes")
        .withIndex("by_post_user", (q) => q.eq("postId", post._id).eq("userId", viewerId))
        .unique()) !== null
    : false;

  const savedByMe = viewerId
    ? (await ctx.db
        .query("saves")
        .withIndex("by_user_post", (q) => q.eq("userId", viewerId).eq("postId", post._id))
        .unique()) !== null
    : false;

  const previewCount = options.previewComments ?? 0;
  const previewComments =
    previewCount > 0
      ? await Promise.all(
          (
            await ctx.db
              .query("comments")
              .withIndex("by_post", (q) => q.eq("postId", post._id))
              .order("desc")
              .take(previewCount)
          )
            .reverse()
            .map(async (comment) => {
              const commenter = await ctx.db.get("users", comment.authorId);
              return {
                _id: comment._id,
                text: comment.text,
                username: commenter?.username ?? "deleted",
              };
            }),
        )
      : [];

  return {
    _id: post._id,
    _creationTime: post.createdAt ?? post._creationTime,
    caption: post.caption,
    editedAt: post.editedAt,
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    likedByMe,
    savedByMe,
    isMine: viewerId === post.authorId,
    author: await toPublicUser(ctx, author),
    media,
    previewComments,
  };
}

/** A post as a profile-grid tile: its first item's still image. */
export async function toGridItem(ctx: QueryCtx, post: Doc<"posts">) {
  const cover = post.media[0];
  const url = cover.thumbStorageId
    ? await ctx.storage.getUrl(cover.thumbStorageId)
    : cover.kind === "image"
      ? await ctx.storage.getUrl(cover.storageId)
      : null;
  return {
    _id: post._id,
    coverUrl: url,
    kind: cover.kind,
    durationMs: cover.durationMs,
    mediaCount: post.media.length,
  };
}
