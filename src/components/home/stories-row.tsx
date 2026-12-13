import type { FunctionReturnType } from "convex/server";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import type { api } from "@convex/_generated/api";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { colors, seenStoryRingGradient, storyRingGradient } from "@/theme/colors";

const RING_SIZE = 64;
const ITEM_WIDTH = 79.5;
const RING_WIDTH = 1.8;
const GAP_WIDTH = 1.4;
const PHOTO_SIZE = RING_SIZE - 2 * (RING_WIDTH + GAP_WIDTH);

type TrayEntry = NonNullable<FunctionReturnType<typeof api.stories.tray>>[number];

const openCreateStory = () => router.push("/story/create");
const openStories = (authorId: string) => router.push({ pathname: "/story/[authorId]", params: { authorId } });

/** "Your story" first, then followed accounts with live stories (unseen first). */
export function StoriesRow({ entries }: { entries: TrayEntry[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 11 }}>
      {entries.map((entry) => {
        const hasStories = entry.storyCount > 0;
        // My ring lights up while I have live stories; others dim once seen.
        const ring = entry.isMine ? (hasStories ? storyRingGradient : seenStoryRingGradient) : entry.seen ? seenStoryRingGradient : storyRingGradient;
        return (
          <Pressable
            key={entry.author._id}
            onPress={() => (entry.isMine && !hasStories ? openCreateStory() : openStories(entry.author._id))}
            accessibilityRole="button"
            accessibilityLabel={entry.isMine ? (hasStories ? "View your story" : "Add to your story") : `${entry.author.username}'s story`}
            className="items-center"
            style={{ width: ITEM_WIDTH }}
          >
            <View
              className="items-center justify-center rounded-full"
              style={{ width: RING_SIZE, height: RING_SIZE, backgroundImage: ring }}
            >
              <View
                className="items-center justify-center rounded-full"
                style={{ width: RING_SIZE - 2 * RING_WIDTH, height: RING_SIZE - 2 * RING_WIDTH, backgroundColor: colors.background }}
              >
                <Avatar
                  source={entry.author.avatarUrl ? { uri: entry.author.avatarUrl } : null}
                  name={entry.author.name || entry.author.username}
                  size={PHOTO_SIZE}
                />
              </View>

              {entry.isMine ? (
                <Pressable
                  onPress={openCreateStory}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Add to your story"
                  className="absolute items-center justify-center rounded-full"
                  style={{
                    right: 0,
                    bottom: 2,
                    width: 19,
                    height: 19,
                    backgroundColor: colors.primary,
                    borderWidth: 1.5,
                    borderColor: colors.background,
                  }}
                >
                  <Icon name="plus" size={11} color="#FFFFFF" />
                </Pressable>
              ) : null}
            </View>

            <Text
              numberOfLines={1}
              style={{ marginTop: 4, fontSize: 9.5, fontWeight: entry.isMine ? "600" : "400", color: colors.text }}
            >
              {entry.isMine ? "Your story" : entry.author.username}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
