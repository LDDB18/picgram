import { Image, type ImageSource } from "expo-image";
import { Text, View } from "react-native";

import { colors } from "@/theme/colors";

type AvatarProps = {
  source: ImageSource | null;
  name: string;
  size: number;
};

/** Profile photo, or the first letter of the name on a tinted circle. */
export function Avatar({ source, name, size }: AvatarProps) {
  if (source) {
    return (
      <Image
        source={source}
        contentFit="cover"
        cachePolicy="memory-disk"
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.border }}
      />
    );
  }
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#EDE7FD" }}
    >
      <Text style={{ fontSize: size * 0.42, fontWeight: "600", color: colors.primary }}>
        {(name.trim()[0] ?? "?").toUpperCase()}
      </Text>
    </View>
  );
}
