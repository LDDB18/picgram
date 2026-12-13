import { Sacramento_400Regular, useFonts } from "@expo-google-fonts/sacramento";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { PlacedOverlay, StoryMedia } from "@/components/story/story-frame";
import { openUser } from "@/hooks/use-post-actions";
import { errorMessage } from "@/lib/errors";
import { formatShortAgo } from "@/lib/format";
import { IMAGE_STORY_MS, STORY_ASPECT } from "@/lib/story";

export default function StoryViewerScreen() {
  const { authorId } = useLocalSearchParams<{ authorId: Id<"users"> }>();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  useFonts({ Sacramento_400Regular });

  const data = useQuery(api.stories.byAuthor, { authorId });
  const tray = useQuery(api.stories.tray);
  const markViewed = useMutation(api.stories.markViewed);
  const removeStory = useMutation(api.stories.remove);

  const [picked, setPicked] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  // Bumped by "back" on the first story to replay it from the start.
  const [restarts, setRestarts] = useState(0);
  const progress = useSharedValue(0);
  const stories = data?.stories ?? [];

  // Open at the first story the viewer hasn't seen (decided once, while rendering).
  if (picked === null && data && data.stories.length > 0) {
    const firstUnseen = data.stories.findIndex((entry) => !entry.seen);
    setPicked(firstUnseen === -1 ? 0 : firstUnseen);
  }
  // The list can shrink while open (deleted or expired stories).
  const index = picked === null || stories.length === 0 ? null : Math.min(picked, stories.length - 1);
  const story = index !== null ? stories[index] : undefined;

  const isEmpty = data !== undefined && data !== null && data.stories.length === 0;
  useEffect(() => {
    if (isEmpty) router.back();
  }, [isEmpty]);

  const goToNextAuthor = useCallback(() => {
    const others = (tray ?? []).filter((entry) => entry.storyCount > 0);
    const position = others.findIndex((entry) => entry.author._id === authorId);
    const next = position >= 0 ? others[position + 1] : undefined;
    if (next && !next.isMine) router.replace({ pathname: "/story/[authorId]", params: { authorId: next.author._id } });
    else router.back();
  }, [tray, authorId]);

  const next = useCallback(() => {
    if (index === null) return;
    if (index + 1 < stories.length) setPicked(index + 1);
    else goToNextAuthor();
  }, [index, stories.length, goToNextAuthor]);

  const previous = () => {
    if (index === null) return;
    if (index > 0) setPicked(index - 1);
    else setRestarts((count) => count + 1);
  };

  const durationMs = story?.kind === "video" ? Math.max(story.durationMs ?? IMAGE_STORY_MS, 1000) : IMAGE_STORY_MS;
  const storyId = story?._id;

  // Mark as seen and restart the progress bar on each story.
  const viewedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!storyId || data?.isMine || viewedRef.current === storyId) return;
    viewedRef.current = storyId;
    markViewed({ storyId }).catch(() => undefined);
  }, [storyId, data?.isMine, markViewed]);

  // Time is tracked on the JS side; reading the shared value back from here can be stale.
  const elapsedRef = useRef(0);
  const shownIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!storyId) return;
    const shownKey = `${storyId}:${restarts}`;
    if (shownIdRef.current !== shownKey) {
      shownIdRef.current = shownKey;
      elapsedRef.current = 0;
    }
    if (paused) return;
    const startedAt = Date.now();
    const elapsed = elapsedRef.current;
    progress.set(elapsed / durationMs);
    progress.set(
      withTiming(1, { duration: Math.max(durationMs - elapsed, 0), easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(next);
      }),
    );
    return () => {
      cancelAnimation(progress);
      elapsedRef.current = Math.min(elapsed + Date.now() - startedAt, durationMs);
    };
  }, [storyId, restarts, paused, durationMs, next, progress]);

  const activeBarStyle = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  const confirmDelete = () => {
    if (!story) return;
    setPaused(true);
    Alert.alert("Delete this story?", "It will be removed for everyone.", [
      { text: "Cancel", style: "cancel", onPress: () => setPaused(false) },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          removeStory({ storyId: story._id })
            .catch((error) => Alert.alert("Couldn't delete", errorMessage(error)))
            .finally(() => setPaused(false));
        },
      },
    ]);
  };

  // The 2:3 frame fills the width, or the height on tall-and-narrow screens.
  const frameWidth = Math.min(screenWidth, (screenHeight - insets.top - insets.bottom - 56) / STORY_ASPECT);
  const frameHeight = frameWidth * STORY_ASPECT;

  if (!data || !story) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: "#000" }}>
        <StatusBar style="light" />
        {data === null ? (
          <Text style={{ color: "#FFFFFF", fontSize: 15 }}>This story isn&apos;t available.</Text>
        ) : (
          <ActivityIndicator color="#FFFFFF" />
        )}
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: "#000", paddingTop: insets.top }}>
      <StatusBar style="light" />

      <View className="self-center" style={{ width: frameWidth, height: frameHeight, borderRadius: 14, overflow: "hidden" }}>
        <StoryMedia
          key={story._id}
          uri={story.url}
          kind={story.kind}
          filter={story.filter}
          playing={!paused}
          muted={false}
          onVideoEnd={next}
        />
        {story.overlays.map((overlay) => (
          <PlacedOverlay key={overlay.id} overlay={overlay} frameWidth={frameWidth} frameHeight={frameHeight} />
        ))}

        {/* Readability behind the header */}
        <View
          pointerEvents="none"
          className="absolute left-0 right-0 top-0"
          style={{ height: 110, backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0))" }}
        />

        {/* Tap zones: left goes back, right goes forward, hold pauses. */}
        <View className="absolute bottom-0 left-0 right-0 top-0 flex-row">
          <Pressable
            className="flex-1"
            onPress={previous}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
            delayLongPress={180}
            accessibilityRole="button"
            accessibilityLabel="Previous story"
          />
          <Pressable
            style={{ flex: 2 }}
            onPress={next}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
            delayLongPress={180}
            accessibilityRole="button"
            accessibilityLabel="Next story"
          />
        </View>

        <View className="absolute left-0 right-0 top-0" style={{ paddingHorizontal: 10, paddingTop: 10 }}>
          <View className="flex-row" style={{ gap: 4 }}>
            {stories.map((entry, position) => (
              <View
                key={entry._id}
                className="flex-1 overflow-hidden rounded-full"
                style={{ height: 2.5, backgroundColor: "rgba(255,255,255,0.35)" }}
              >
                {position < (index ?? 0) ? (
                  <View style={{ flex: 1, backgroundColor: "#FFFFFF" }} />
                ) : position === index ? (
                  <Animated.View style={[{ height: "100%", backgroundColor: "#FFFFFF" }, activeBarStyle]} />
                ) : null}
              </View>
            ))}
          </View>

          <View className="flex-row items-center" style={{ marginTop: 12 }}>
            <Pressable
              onPress={() => {
                router.back();
                openUser(data.author.username);
              }}
              accessibilityRole="button"
              className="flex-row items-center"
            >
              <Avatar source={data.author.avatarUrl ? { uri: data.author.avatarUrl } : null} name={data.author.name || data.author.username} size={34} />
              <Text style={{ marginLeft: 10, color: "#FFFFFF", fontSize: 15, fontWeight: "600" }}>
                {data.isMine ? "Your story" : data.author.username}
              </Text>
            </Pressable>
            <Text style={{ marginLeft: 8, color: "rgba(255,255,255,0.75)", fontSize: 13.5 }}>
              {formatShortAgo(story.createdAt)}
            </Text>
            <View className="flex-1" />
            {data.isMine ? (
              <Pressable onPress={confirmDelete} hitSlop={10} accessibilityRole="button" accessibilityLabel="Story options" style={{ marginRight: 14 }}>
                <Icon name="more-vertical" size={22} color="#FFFFFF" />
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <Icon name="x" size={28} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      {data.isMine ? (
        <View className="flex-row items-center" style={{ paddingHorizontal: 18, height: 52 }}>
          <Text style={{ color: "#FFFFFF", fontSize: 14.5, fontWeight: "500" }}>
            {story.viewCount === 1 ? "1 view" : `${story.viewCount ?? 0} views`}
          </Text>
          <View className="flex-1" />
          <Pressable
            onPress={() => {
              router.back();
              router.push("/story/create");
            }}
            accessibilityRole="button"
            className="flex-row items-center"
          >
            <Icon name="plus" size={18} color="#FFFFFF" />
            <Text style={{ marginLeft: 6, color: "#FFFFFF", fontSize: 14.5, fontWeight: "500" }}>Add to story</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
