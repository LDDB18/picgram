import { usePaginatedQuery } from "convex/react";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { GridPost } from "@/lib/mock-profile";

const PAGE = 30;

/** A user's posts mapped for PostGrid, newest first. Pass null to skip. */
export function useAuthorGrid(authorId: Id<"users"> | null | undefined) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.posts.byAuthor,
    authorId ? { authorId } : "skip",
    { initialNumItems: PAGE },
  );
  const posts: GridPost[] = results.map((post) => ({
    id: post._id,
    thumbnail: post.coverUrl ? { uri: post.coverUrl } : {},
    kind: post.kind,
    durationMs: post.durationMs,
  }));
  return {
    posts,
    loading: status === "LoadingFirstPage",
    loadMore: () => {
      if (status === "CanLoadMore") loadMore(PAGE);
    },
  };
}
