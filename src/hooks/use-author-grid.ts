import { usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { GridPost } from "@/lib/mock-profile";

const PAGE = 30;

type GridItem = FunctionReturnType<typeof api.posts.byAuthor>["page"][number];

function toGrid(results: GridItem[], status: string, loadMore: (n: number) => void) {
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

/** A user's posts mapped for PostGrid, newest first. Pass null to skip. */
export function useAuthorGrid(authorId: Id<"users"> | null | undefined) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.posts.byAuthor,
    authorId ? { authorId } : "skip",
    { initialNumItems: PAGE },
  );
  return toGrid(results, status, loadMore);
}

/** The signed-in user's saved posts for PostGrid, most recently saved first. Pass false to skip. */
export function useSavedGrid(enabled: boolean) {
  const { results, status, loadMore } = usePaginatedQuery(api.saves.mine, enabled ? {} : "skip", {
    initialNumItems: PAGE,
  });
  return toGrid(results, status, loadMore);
}

/** Everyone's posts for the Explore grid, newest or most liked first. Pass false to skip. */
export function useExploreGrid(sort: "latest" | "popular", enabled: boolean) {
  const { results, status, loadMore } = usePaginatedQuery(api.posts.explore, enabled ? { sort } : "skip", {
    initialNumItems: PAGE,
  });
  return toGrid(results, status, loadMore);
}
