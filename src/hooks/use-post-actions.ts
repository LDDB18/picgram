import { optimisticallyUpdateValueInPaginatedQuery, useMutation } from "convex/react";
import { router } from "expo-router";
import { Alert } from "react-native";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { errorMessage } from "@/lib/errors";

function flipLike<T extends { likedByMe: boolean; likeCount: number }>(post: T): T {
  return {
    ...post,
    likedByMe: !post.likedByMe,
    likeCount: Math.max(0, post.likeCount + (post.likedByMe ? -1 : 1)),
  };
}

/** Like/unlike with an instant UI update in the feed and on the post screen. */
export function useToggleLike() {
  const toggle = useMutation(api.likes.toggle).withOptimisticUpdate((store, { postId }) => {
    optimisticallyUpdateValueInPaginatedQuery(store, api.feed.home, {}, (post) =>
      post._id === postId ? flipLike(post) : post,
    );
    const detail = store.getQuery(api.posts.get, { postId });
    if (detail) store.setQuery(api.posts.get, { postId }, flipLike(detail));
  });

  return (postId: string) =>
    toggle({ postId: postId as Id<"posts"> }).catch((error) =>
      Alert.alert("Couldn't update like", errorMessage(error)),
    );
}

function flipSave<T extends { savedByMe: boolean }>(post: T): T {
  return { ...post, savedByMe: !post.savedByMe };
}

/** Save/unsave a post, updating the bookmark instantly. The profile's Saved tab updates from the server. */
export function useToggleSave() {
  const toggle = useMutation(api.saves.toggle).withOptimisticUpdate((store, { postId }) => {
    optimisticallyUpdateValueInPaginatedQuery(store, api.feed.home, {}, (post) =>
      post._id === postId ? flipSave(post) : post,
    );
    const detail = store.getQuery(api.posts.get, { postId });
    if (detail) store.setQuery(api.posts.get, { postId }, flipSave(detail));
  });

  return (postId: string) =>
    toggle({ postId: postId as Id<"posts"> }).catch((error) =>
      Alert.alert("Couldn't save post", errorMessage(error)),
    );
}

/** Like/unlike a comment on the post screen, updating its heart instantly. */
export function useToggleCommentLike(postId: Id<"posts">) {
  const toggle = useMutation(api.comments.toggleLike).withOptimisticUpdate((store, { commentId }) => {
    optimisticallyUpdateValueInPaginatedQuery(store, api.comments.list, { postId }, (comment) =>
      comment._id === commentId ? flipLike(comment) : comment,
    );
  });

  return (commentId: Id<"comments">) =>
    toggle({ commentId }).catch((error) => Alert.alert("Couldn't update like", errorMessage(error)));
}

/** The "⋮" menu on a post. Only the author gets actions for now. */
export function usePostMenu() {
  const remove = useMutation(api.posts.remove);

  return (post: { id: string; isMine: boolean }, options: { onDeleted?: () => void } = {}) => {
    if (!post.isMine) {
      Alert.alert("Post", "Reporting posts is coming soon.");
      return;
    }
    Alert.alert("Your post", undefined, [
      {
        text: "Delete post",
        style: "destructive",
        onPress: () =>
          Alert.alert("Delete this post?", "This can't be undone.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: () =>
                remove({ postId: post.id as Id<"posts"> })
                  .then(() => options.onDeleted?.())
                  .catch((error) => Alert.alert("Couldn't delete post", errorMessage(error))),
            },
          ]),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };
}

export const openPost = (postId: string) => router.push({ pathname: "/post/[postId]", params: { postId } });
export const openUser = (username: string) =>
  router.push({ pathname: "/user/[username]", params: { username } });
