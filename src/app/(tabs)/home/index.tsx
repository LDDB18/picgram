import { useConvexAuth, usePaginatedQuery, useQuery } from "convex/react";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import { HomeHeader } from "@/components/home/home-header";
import { PostCard } from "@/components/home/post-card";
import { StoriesRow } from "@/components/home/stories-row";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { openPost, openUser, usePostMenu, useToggleLike, useToggleSave } from "@/hooks/use-post-actions";
import { toPostView } from "@/lib/post-view";
import { colors } from "@/theme/colors";

const PAGE_SIZE = 10;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  const { results, status, loadMore } = usePaginatedQuery(api.feed.home, {}, { initialNumItems: PAGE_SIZE });
  const storyTray = useQuery(api.stories.tray);
  const toggleLike = useToggleLike();
  const toggleSave = useToggleSave();
  const openMenu = usePostMenu();

  const loadingFirstPage = authLoading || status === "LoadingFirstPage";

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <HomeHeader />

      <FlatList
        data={results}
        keyExtractor={(post) => post._id}
        renderItem={({ item }) => {
          const post = toPostView(item);
          return (
            <PostCard
              post={post}
              onLikePress={() => toggleLike(post.id)}
              onSavePress={() => toggleSave(post.id)}
              onCommentsPress={() => openPost(post.id)}
              onMediaPress={() => openPost(post.id)}
              onAuthorPress={() => openUser(post.author.username)}
              onOptionsPress={() => openMenu(post)}
            />
          );
        }}
        onEndReached={() => {
          if (status === "CanLoadMore") loadMore(PAGE_SIZE);
        }}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          storyTray ? (
            <View style={{ paddingTop: 5, paddingBottom: 17 }}>
              <StoriesRow entries={storyTray} />
            </View>
          ) : (
            <View style={{ height: 8 }} />
          )
        }
        ListEmptyComponent={
          loadingFirstPage ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : (
            <EmptyFeed signedIn={isAuthenticated} />
          )
        }
        ListFooterComponent={
          status === "LoadingMore" ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
          ) : undefined
        }
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function EmptyFeed({ signedIn }: { signedIn: boolean }) {
  return (
    <View className="items-center" style={{ paddingHorizontal: 40, paddingTop: 36 }}>
      <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text, textAlign: "center" }}>
        {signedIn ? "Your feed is empty" : "Sign in to see your feed"}
      </Text>
      <Text style={{ marginTop: 6, fontSize: 13.5, lineHeight: 19, color: colors.textMuted, textAlign: "center" }}>
        {signedIn
          ? "Follow people to see their posts here, or share your first photo."
          : "Posts from people you follow show up here."}
      </Text>
      <Pressable
        onPress={() => router.push(signedIn ? "/explore" : "/sign-in")}
        accessibilityRole="button"
        className="items-center justify-center rounded-full active:opacity-80"
        style={{ marginTop: 18, height: 40, paddingHorizontal: 22, backgroundColor: colors.primary }}
      >
        <Text style={{ fontSize: 14.5, fontWeight: "600", color: "#FFFFFF" }}>
          {signedIn ? "Find people" : "Sign in"}
        </Text>
      </Pressable>
    </View>
  );
}
