import { Image } from "expo-image";
import { Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { formatDuration } from "@/lib/format";
import type { ExploreItem } from "@/lib/mock-explore";

type ExploreTileProps = {
  item: ExploreItem;
  width: number;
  height: number;
};

export function ExploreTile({ item, width, height }: ExploreTileProps) {
  const label = `${item.kind === "video" ? "Video" : "Photo"} by ${item.author} in ${item.place}`;
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{ width, height, borderRadius: 10, overflow: "hidden" }}
    >
      <Image source={item.thumbnail} contentFit="cover" style={{ flex: 1 }} transition={150} />
      {item.kind === "video" ? (
        <View
          className="absolute flex-row items-center rounded-full"
          style={{
            right: 7,
            ...(item.badgeCorner === "bottom" ? { bottom: 9 } : { top: 7 }),
            height: 19,
            paddingLeft: 8,
            paddingRight: 9,
            backgroundColor: "rgba(16,18,28,0.62)",
          }}
        >
          <Icon name="play" size={11} color="#FFFFFF" />
          <Text style={{ marginLeft: 6, color: "#FFFFFF", fontSize: 12.5, fontWeight: "500" }}>
            {formatDuration(item.durationMs ?? 0)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
