import { Image } from "expo-image";
import { Pressable, ScrollView, Text, View } from "react-native";

import type { Highlight } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

const OUTER = 69;
const PHOTO = 60;
const ITEM_WIDTH = 79;

export function HighlightsRow({ highlights }: { highlights: Highlight[] }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 10 }}
    >
      {highlights.map((highlight) => (
        <Pressable
          key={highlight.id}
          accessibilityRole="button"
          accessibilityLabel={`${highlight.title} highlight`}
          className="items-center"
          style={{ width: ITEM_WIDTH }}
        >
          <View
            className="items-center justify-center rounded-full"
            style={{
              width: OUTER,
              height: OUTER,
              borderWidth: 1.2,
              borderColor: "#E4E4EC",
              backgroundColor: colors.surface,
            }}
          >
            <Image
              source={highlight.cover}
              contentFit="cover"
              style={{ width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2 }}
            />
          </View>
          <Text style={{ marginTop: 3, fontSize: 11.5, color: colors.text }}>
            {highlight.title}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
