import { Image } from "expo-image";
import { Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { stickers, type StoryOverlay } from "@/lib/story";

const swash = require("../../../assets/icons/doodle-swash.svg");

export const SCRIPT_FONT = "Sacramento_400Regular";

/** One overlay at its base size (for a 380pt-wide frame), before position, scale and rotation. */
export function OverlayContent({ overlay }: { overlay: Pick<StoryOverlay, "type" | "text" | "style" | "color"> }) {
  if (overlay.type === "location") {
    return (
      <View
        className="flex-row items-center rounded-full"
        style={{
          height: 33,
          paddingLeft: 13,
          paddingRight: 16,
          backgroundColor: "rgba(246,243,255,0.92)",
          boxShadow: "0 2px 8px rgba(10,16,45,0.12)",
        }}
      >
        <Icon name="map-pin-filled" size={16} color="#7C3AED" />
        <Text style={{ marginLeft: 8, fontSize: 15, fontWeight: "500", color: "#0A102D" }}>{overlay.text}</Text>
      </View>
    );
  }

  if (overlay.type === "sticker") {
    const sticker = stickers.find((entry) => entry.key === overlay.style);
    if (sticker?.icon) {
      return <Icon name={sticker.icon} size={sticker.icon === "doodle-heart" ? 48 : 46} color={overlay.color} />;
    }
    return <Text style={{ fontSize: 54 }}>{sticker?.emoji ?? overlay.text}</Text>;
  }

  if (overlay.style === "script") {
    return (
      <View className="items-center">
        <Text
          style={{
            fontFamily: SCRIPT_FONT,
            fontSize: 64,
            lineHeight: 76,
            color: overlay.color,
            textShadowColor: "rgba(0,0,0,0.12)",
            textShadowRadius: 6,
            paddingHorizontal: 12,
          }}
        >
          {overlay.text}
        </Text>
        <Image
          source={swash}
          tintColor={overlay.color}
          contentFit="contain"
          style={{ width: 142, height: 38, marginTop: -22, marginLeft: 22 }}
        />
      </View>
    );
  }

  if (overlay.style === "bold") {
    return (
      <Text
        style={{
          fontSize: 26,
          fontWeight: "800",
          color: overlay.color === "#FFFFFF" ? "#0A102D" : "#FFFFFF",
          backgroundColor: overlay.color,
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: 8,
          overflow: "hidden",
          textAlign: "center",
        }}
      >
        {overlay.text}
      </Text>
    );
  }

  return (
    <Text
      style={{
        fontSize: 28,
        fontWeight: "700",
        color: overlay.color,
        textAlign: "center",
        textShadowColor: "rgba(0,0,0,0.35)",
        textShadowRadius: 6,
        maxWidth: 320,
      }}
    >
      {overlay.text}
    </Text>
  );
}
