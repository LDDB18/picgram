import { useAuth } from "@clerk/expo";
import { useAction, useQuery } from "convex/react";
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
import { ConfirmIdentity } from "@/components/profile/confirm-identity";
import { ProfileMenu } from "@/components/profile/profile-menu";
import { PostGrid, ProfileTabs, type ProfileTab } from "@/components/profile/post-grid";
import { ProfileSummary, type SummaryProfile } from "@/components/profile/profile-summary";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { openPost } from "@/hooks/use-post-actions";
import { useAuthorGrid, useSavedGrid } from "@/hooks/use-author-grid";
import { errorMessage } from "@/lib/errors";
import { setGuestMode } from "@/lib/guest-mode";
import { openLegalPage } from "@/lib/legal";
import { myProfile } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

export default function ProfileScreen() {
  const { isSignedIn, signOut } = useAuth();
  const deleteAccount = useAction(api.account.deleteAccount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingIdentity, setConfirmingIdentity] = useState(false);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<ProfileTab>("posts");
  const me = useQuery(api.users.me);
  const grid = useAuthorGrid(me?._id);
  const saved = useSavedGrid(tab === "saved");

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
    location: me.location || undefined,
    website: me.website ? me.website.replace(/^https?:\/\//, "") : undefined,
    postCount: me.postCount,
    followerCount: me.followerCount,
    followingCount: me.followingCount,
  };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    if (layoutMeasurement.height + contentOffset.y > contentSize.height - 400) (tab === "saved" ? saved : grid).loadMore();
  };

  // Runs after the user has confirmed it's them. The server deletes the Clerk user
  // (with the secret key) and then the Picgram data; on failure nothing is deleted.
  const runDelete = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
    } catch (error) {
      setDeleting(false);
      Alert.alert("Couldn't delete your account", errorMessage(error));
      return;
    }
    setConfirmingIdentity(false);
    setDeleting(false);
    await signOut().catch(() => undefined);
    router.replace("/sign-in");
  };

  const confirmDelete = () =>
    Alert.alert(
      "Delete your account?",
      "Your profile, posts, comments, stories and messages will be permanently deleted. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () => {
            setMenuOpen(false);
            setConfirmingIdentity(true);
          },
        },
      ],
    );

  const shareProfile = () =>
    Share.share({ message: `Follow @${profile.username} on Picgram` });

  const gridPosts =
    tab === "posts"
      ? grid.posts
      : tab === "reels"
        ? grid.posts.filter((post) => post.kind === "video")
        : saved.posts;
  const gridLoading = tab === "saved" ? saved.loading : grid.loading;

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <AppHeader
        style={{ marginTop: 5, height: 53, paddingRight: 16 }}
        right={
          <Pressable
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={8}
            className="active:opacity-60"
          >
            <Icon name="settings" size={23} />
          </Pressable>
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
            <ProfileTabs active={tab} onChange={setTab} />
          </View>
          <View style={{ marginTop: 9 }}>
            <PostGrid
              posts={gridPosts}
              onPostPress={openPost}
              emptyLabel={
                gridLoading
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

      <ProfileMenu
        visible={menuOpen}
        name={profile.name}
        username={profile.username}
        avatarUrl={me.avatarUrl}
        deleting={deleting}
        onClose={() => setMenuOpen(false)}
        onEditProfile={() => {
          setMenuOpen(false);
          router.push("/edit-profile");
        }}
        onShareProfile={() => {
          setMenuOpen(false);
          shareProfile();
        }}
        onSignOut={() => {
          setMenuOpen(false);
          signOut();
        }}
        onPrivacyPolicy={() => {
          setMenuOpen(false);
          openLegalPage("privacy");
        }}
        onTermsOfService={() => {
          setMenuOpen(false);
          openLegalPage("terms");
        }}
        onDeleteAccount={confirmDelete}
      />
      {confirmingIdentity ? (
        <ConfirmIdentity
          actionLabel="Delete account"
          onVerified={runDelete}
          onCancel={() => {
            if (!deleting) setConfirmingIdentity(false);
          }}
        />
      ) : null}
    </View>
  );
}
