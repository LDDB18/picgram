import type { ImageSource } from "expo-image";
import type { FunctionReturnType } from "convex/server";

import type { api } from "@convex/_generated/api";

export type ServerPost = NonNullable<FunctionReturnType<typeof api.posts.get>>;

export type MediaView = {
  id: string;
  kind: "image" | "video";
  /** Still image to show: the photo itself, or a video's thumbnail. */
  source: ImageSource;
  videoUrl?: string;
  durationMs?: number;
};

export type PostView = {
  id: string;
  author: { username: string; avatar: ImageSource | null };
  createdAt: number;
  media: MediaView[];
  caption: string;
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  commentCount: number;
  previewComments: { id: string; username: string; text: string }[];
  isMine: boolean;
};

export function toPostView(post: ServerPost): PostView {
  return {
    id: post._id,
    author: {
      username: post.author.username,
      avatar: post.author.avatarUrl ? { uri: post.author.avatarUrl } : null,
    },
    createdAt: post._creationTime,
    media: post.media.map((item, index) => {
      const still = item.kind === "image" ? item.url : item.thumbUrl;
      return {
        id: `${post._id}-${index}`,
        kind: item.kind,
        source: still ? { uri: still } : {},
        videoUrl: item.kind === "video" ? (item.url ?? undefined) : undefined,
        durationMs: item.durationMs,
      };
    }),
    caption: post.caption,
    likeCount: post.likeCount,
    likedByMe: post.likedByMe,
    savedByMe: post.savedByMe,
    commentCount: post.commentCount,
    previewComments: post.previewComments.map((comment) => ({
      id: comment._id,
      username: comment.username,
      text: comment.text,
    })),
    isMine: post.isMine,
  };
}
