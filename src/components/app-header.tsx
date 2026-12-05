import { Image } from "expo-image";
import type { ReactNode } from "react";
import { Text, View, type ViewStyle } from "react-native";

import { colors } from "@/theme/colors";

const logo = require("../../assets/images/picgram-logo-gradient.svg");

type AppHeaderProps = {
  right?: ReactNode;
  style?: ViewStyle;
};

/** Logo + wordmark bar shared by the tab screens. */
export function AppHeader({ right, style }: AppHeaderProps) {
  return (
    <View
      className="flex-row items-center justify-between"
      style={[{ paddingLeft: 25, paddingRight: 20, height: 50 }, style]}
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
      {right ? <View className="flex-row items-center">{right}</View> : null}
    </View>
  );
}
