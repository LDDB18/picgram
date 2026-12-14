import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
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
import { Icon } from "@/components/icon";
import { PostGrid, ProfileTabs, type ProfileTab } from "@/components/profile/post-grid";
import { ProfileSummary, type PrimaryAction } from "@/components/profile/profile-summary";
import { useAuthorGrid } from "@/hooks/use-author-grid";
import { openPost } from "@/hooks/use-post-actions";
import { useStartChat } from "@/hooks/use-start-chat";
import { errorMessage } from "@/lib/errors";
import { setGuestMode } from "@/lib/guest-mode";
import { myProfile } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

export default function UserProfileScreen() {
  const insets = useSafeAreaInsets();
  const { username } = useLocalSearchParams<{ username: string }>();
  const user = useQuery(api.users.getByUsername, { username });
  const me = useQuery(api.users.me);
  const grid = useAuthorGrid(user?._id);
  const follow = useMutation(api.follows.follow);
  const unfollow = useMutation(api.follows.unfollow);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("posts");
  const { startChat, starting } = useStartChat();

  const requireSignIn = (title: string, body: string) =>
    Alert.alert(title, body, [
      { text: "Not now", style: "cancel" },
      {
        text: "Sign in",
        onPress: () => {
          setGuestMode(false);
          router.replace("/sign-in");
        },
      },
    ]);

  const header = (
    <View className="flex-row items-center" style={{ height: 52, paddingHorizontal: 18 }}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={10}
        className="active:opacity-60"
      >
        <Icon name="arrow-left" size={23} />
      </Pressable>
      <Text
        numberOfLines={1}
        style={{ marginLeft: 18, fontSize: 19, fontWeight: "700", color: colors.text, flexShrink: 1 }}
      >
        @{username}
      </Text>
    </View>
  );

  if (user === undefined || user === null) {
    return (
      <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
        <StatusBar style="dark" />
        {header}
        {user === undefined ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <View className="items-center" style={{ marginTop: 60, paddingHorizontal: 40 }}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>User not found</Text>
            <Text style={{ marginTop: 6, fontSize: 13.5, color: colors.textMuted, textAlign: "center" }}>
              This account doesn&apos;t exist or was deleted.
            </Text>
          </View>
        )}
      </View>
    );
  }

  const toggleFollow = async () => {
    if (!me) {
      requireSignIn("Sign in to follow", "Create an account to follow people.");
      return;
    }
    setBusy(true);
    try {
      if (user.isFollowing) await unfollow({ userId: user._id });
      else await follow({ userId: user._id });
    } catch (error) {
      Alert.alert("Couldn't update follow", errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const primaryAction: PrimaryAction = user.isMe
    ? { label: "Edit profile", icon: "pencil", variant: "soft", onPress: () => router.push("/edit-profile") }
    : user.isFollowing
      ? { label: "Following", icon: "check", variant: "soft", onPress: toggleFollow, busy }
      : { label: "Follow", icon: "plus", variant: "filled", onPress: toggleFollow, busy };

  const messageAction: PrimaryAction | undefined = user.isMe
    ? undefined
    : {
        label: "Message",
        icon: "messages",
        variant: "soft",
        busy: starting,
        onPress: () => (me ? startChat(user._id) : requireSignIn("Sign in to message", "Create an account to chat with people.")),
      };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    if (layoutMeasurement.height + contentOffset.y > contentSize.height - 400) grid.loadMore();
  };

  const gridPosts =
    tab === "posts" ? grid.posts : tab === "reels" ? grid.posts.filter((post) => post.kind === "video") : [];

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      {header}
      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={200}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View style={{ backgroundColor: colors.surface }}>
          <ProfileSummary
            profile={{
              name: user.name,
              username: user.username,
              avatar: user.avatarUrl ? { uri: user.avatarUrl } : null,
              cover: myProfile.cover,
              bio: user.bio ? user.bio.split("\n") : [],
              location: user.location || undefined,
              website: user.website ? user.website.replace(/^https?:\/\//, "") : undefined,
              postCount: user.postCount,
              followerCount: user.followerCount,
              followingCount: user.followingCount,
            }}
            primaryAction={primaryAction}
            secondaryAction={messageAction}
            onSharePress={() => Share.share({ message: `Check out @${user.username} on Picgram` })}
          />
          <View style={{ marginTop: 16 }}>
            <ProfileTabs active={tab} onChange={setTab} />
          </View>
          <View style={{ marginTop: 9 }}>
            <PostGrid
              posts={gridPosts}
              onPostPress={openPost}
              emptyLabel={grid.loading ? "Loading…" : tab === "posts" ? "No posts yet." : tab === "reels" ? "No videos yet." : "Saved posts are private."}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
