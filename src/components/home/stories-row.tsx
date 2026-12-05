import { Image } from "expo-image";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import type { Story } from "@/lib/mock-feed";
import { colors, seenStoryRingGradient, storyRingGradient } from "@/theme/colors";

const RING_SIZE = 64;
const ITEM_WIDTH = 79.5;
const RING_WIDTH = 1.8;
const GAP_WIDTH = 1.4;
const PHOTO_SIZE = RING_SIZE - 2 * (RING_WIDTH + GAP_WIDTH);

type StoriesRowProps = {
  stories: Story[];
  onStoryPress?: (story: Story) => void;
};

export function StoriesRow({ stories, onStoryPress }: StoriesRowProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 11 }}
    >
      {stories.map((story) => (
        <Pressable
          key={story.id}
          onPress={() => onStoryPress?.(story)}
          accessibilityRole="button"
          accessibilityLabel={story.isMine ? "Your story" : `${story.username}'s story`}
          className="items-center"
          style={{ width: ITEM_WIDTH }}
        >
          <View
            className="items-center justify-center rounded-full"
            style={{
              width: RING_SIZE,
              height: RING_SIZE,
              backgroundImage: story.seen ? seenStoryRingGradient : storyRingGradient,
            }}
          >
            <View
              className="items-center justify-center rounded-full"
              style={{
                width: RING_SIZE - 2 * RING_WIDTH,
                height: RING_SIZE - 2 * RING_WIDTH,
                backgroundColor: colors.background,
              }}
            >
              <Image
                source={story.avatar}
                style={{ width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: PHOTO_SIZE / 2 }}
                contentFit="cover"
              />
            </View>

            {story.isMine ? (
              <View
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
              </View>
            ) : null}
          </View>

          <Text
            numberOfLines={1}
            style={{
              marginTop: 4,
              fontSize: 9.5,
              fontWeight: story.isMine ? "600" : "400",
              color: colors.text,
            }}
          >
            {story.username}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
