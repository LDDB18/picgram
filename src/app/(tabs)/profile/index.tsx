import { useAuth } from "@clerk/expo";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import { AppHeader } from "@/components/app-header";
import { Icon } from "@/components/icon";
import { HighlightsRow } from "@/components/profile/highlights-row";
import { PostGrid, ProfileTabs, type ProfileTab } from "@/components/profile/post-grid";
import { ProfileSummary, type SummaryProfile } from "@/components/profile/profile-summary";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { openPost } from "@/hooks/use-post-actions";
import { useAuthorGrid } from "@/hooks/use-author-grid";
import { setGuestMode } from "@/lib/guest-mode";
import { myProfile } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

const comingSoon = (feature: string) => Alert.alert(feature, "Coming soon.");

export default function ProfileScreen() {
  const { isSignedIn, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<ProfileTab>("posts");
  const me = useQuery(api.users.me);
  const grid = useAuthorGrid(me?._id);

  if (!isSignedIn) {
    return (
      <View
        className="flex-1 items-center justify-center gap-4 px-8"
        style={{ backgroundColor: colors.background }}
      >
        <StatusBar style="dark" />
        <Text className="text-center text-base" style={{ color: colors.textMuted }}>
          Sign in to see your profile.
        </Text>
        <Pressable
          onPress={() => {
            setGuestMode(false);
            router.replace("/sign-in");
          }}
          accessibilityRole="button"
          className="rounded-full px-6 py-3 active:opacity-80"
          style={{ backgroundColor: colors.primary }}
        >
          <Text className="font-semibold text-white">Sign in</Text>
        </Pressable>
      </View>
    );
  }

  if (!me) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // Cover and highlights have no backend yet (stories are out of scope), so they stay design-only.
  const profile: SummaryProfile = {
    name: me.name,
    username: me.username,
    avatar: me.avatarUrl ? { uri: me.avatarUrl } : null,
    cover: myProfile.cover,
    bio: me.bio ? me.bio.split("\n") : [],
    postCount: me.postCount,
    followerCount: me.followerCount,
    followingCount: me.followingCount,
  };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    if (layoutMeasurement.height + contentOffset.y > contentSize.height - 400) grid.loadMore();
  };

  const openMenu = () =>
    Alert.alert(profile.name || profile.username, undefined, [
      { text: "Settings", onPress: () => comingSoon("Settings") },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
      { text: "Cancel", style: "cancel" },
    ]);

  const shareProfile = () =>
    Share.share({ message: `Follow @${profile.username} on Picgram` });

  const gridPosts =
    tab === "posts"
      ? grid.posts
      : tab === "reels"
        ? grid.posts.filter((post) => post.kind === "video")
        : [];

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <AppHeader
        style={{ marginTop: 5, height: 53, paddingRight: 16 }}
        right={
          <View className="flex-row items-center">
            <Pressable
              onPress={() => comingSoon("Notifications")}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              hitSlop={8}
              className="active:opacity-60"
            >
              <Icon name="bell" size={22} />
              <View
                className="absolute rounded-full"
                style={{
                  top: 1,
                  right: 1,
                  width: 6,
                  height: 6,
                  backgroundColor: colors.primary,
                  borderWidth: 1,
                  borderColor: colors.background,
                }}
              />
            </Pressable>
            <Pressable
              onPress={openMenu}
              accessibilityRole="button"
              accessibilityLabel="More options"
              hitSlop={8}
              className="active:opacity-60"
              style={{ marginLeft: 22 }}
            >
              <Icon name="more-vertical" size={22} />
            </Pressable>
          </View>
        }
      />

      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={200}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }}
      >
        <View style={{ backgroundColor: colors.surface }}>
          <ProfileSummary
            profile={profile}
            primaryAction={{
              label: "Edit profile",
              icon: "pencil",
              variant: "soft",
              onPress: () => router.push("/edit-profile"),
            }}
            onSharePress={shareProfile}
            onAvatarPress={() => router.push("/edit-profile")}
          />
          <View style={{ marginTop: 14 }}>
            <HighlightsRow highlights={myProfile.highlights} />
          </View>
          <View style={{ marginTop: 9 }}>
            <ProfileTabs active={tab} onChange={setTab} />
          </View>
          <View style={{ marginTop: 9 }}>
            <PostGrid
              posts={gridPosts}
              onPostPress={openPost}
              emptyLabel={
                grid.loading
                  ? "Loading…"
                  : tab === "saved"
                    ? "No saved posts yet."
                    : tab === "reels"
                      ? "No videos yet."
                      : "No posts yet. Tap + on Home to share one."
              }
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
