import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { formatDuration } from "@/lib/format";
import type { GridPost } from "@/lib/mock-profile";

type ExploreTileProps = {
  item: GridPost;
  width: number;
  height: number;
  onPress: () => void;
};

export function ExploreTile({ item, width, height, onPress }: ExploreTileProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={item.kind === "video" ? "Open video post" : "Open photo post"}
      className="active:opacity-80"
      style={{ width, height, borderRadius: 6, overflow: "hidden" }}
    >
      <Image source={item.thumbnail} contentFit="cover" style={{ flex: 1, backgroundColor: "#ECECF2" }} transition={150} />
      {item.kind === "video" ? (
        <View
          className="absolute flex-row items-center rounded-full"
          style={{
            right: 6,
            top: 7,
            height: 18,
            paddingLeft: 7,
            paddingRight: 8,
            backgroundColor: "rgba(16,18,28,0.62)",
          }}
        >
          <Icon name="play" size={11} color="#FFFFFF" />
          <Text style={{ marginLeft: 5, color: "#FFFFFF", fontSize: 12.5, fontWeight: "500" }}>
            {formatDuration(item.durationMs ?? 0)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
