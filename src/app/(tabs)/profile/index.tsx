import { useAuth } from "@clerk/expo";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/components/app-header";
import { Icon } from "@/components/icon";
import { HighlightsRow } from "@/components/profile/highlights-row";
import { PostGrid, ProfileTabs, type ProfileTab } from "@/components/profile/post-grid";
import { ProfileSummary } from "@/components/profile/profile-summary";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { setGuestMode } from "@/lib/guest-mode";
import { myProfile } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

const comingSoon = (feature: string) => Alert.alert(feature, "Coming soon.");

export default function ProfileScreen() {
  const { isSignedIn, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<ProfileTab>("posts");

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

  const profile = myProfile;

  const openMenu = () =>
    Alert.alert(profile.name, undefined, [
      { text: "Settings", onPress: () => comingSoon("Settings") },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
      { text: "Cancel", style: "cancel" },
    ]);

  const shareProfile = () =>
    Share.share({ message: `Follow @${profile.username} on Picgram: https://${profile.website}` });

  const gridPosts =
    tab === "posts"
      ? profile.posts
      : tab === "reels"
        ? profile.posts.filter((post) => post.kind === "video")
        : profile.saved;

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
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }}
      >
        <View style={{ backgroundColor: colors.surface }}>
          <ProfileSummary
            profile={profile}
            onEditPress={() => router.push("/edit-profile")}
            onSharePress={shareProfile}
            onAvatarPress={() => router.push("/edit-profile")}
          />
          <View style={{ marginTop: 14 }}>
            <HighlightsRow highlights={profile.highlights} />
          </View>
          <View style={{ marginTop: 9 }}>
            <ProfileTabs active={tab} onChange={setTab} />
          </View>
          <View style={{ marginTop: 9 }}>
            <PostGrid
              posts={gridPosts}
              emptyLabel={tab === "saved" ? "No saved posts yet." : "No videos yet."}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
