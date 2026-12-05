import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { colors } from "@/theme/colors";

const logo = require("../../../assets/images/picgram-logo-gradient.svg");

type HomeHeaderProps = {
  onCreatePress: () => void;
};

export function HomeHeader({ onCreatePress }: HomeHeaderProps) {
  return (
    <View
      className="flex-row items-center justify-between"
      style={{ paddingLeft: 25, paddingRight: 20, marginTop: 13, height: 50 }}
    >
      <View className="flex-row items-center">
        <Image source={logo} style={{ width: 36, height: 20 }} contentFit="contain" />
        <Text
          style={{
            marginLeft: 10,
            fontSize: 22,
            fontWeight: "600",
            color: colors.text,
            letterSpacing: -0.3,
          }}
        >
          Picgram
        </Text>
      </View>

      <Pressable
        onPress={onCreatePress}
        accessibilityRole="button"
        accessibilityLabel="Create post"
        hitSlop={8}
        className="items-center justify-center rounded-full active:opacity-80"
        style={{
          width: 33,
          height: 33,
          backgroundColor: colors.primary,
          boxShadow: "0 4px 10px rgba(97,49,240,0.35)",
        }}
      >
        <Icon name="plus" size={19} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}
