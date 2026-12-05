import { Pressable } from "react-native";

import { AppHeader } from "@/components/app-header";
import { Icon } from "@/components/icon";
import { colors } from "@/theme/colors";

type HomeHeaderProps = {
  onCreatePress: () => void;
};

export function HomeHeader({ onCreatePress }: HomeHeaderProps) {
  return (
    <AppHeader
      style={{ marginTop: 13 }}
      right={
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
      }
    />
  );
}
