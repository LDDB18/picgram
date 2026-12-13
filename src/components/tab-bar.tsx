import { useQuery } from "convex/react";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import { Icon, type IconName } from "@/components/icon";
import { colors } from "@/theme/colors";

export const TAB_BAR_HEIGHT = 54;

const tabs: Record<string, { label: string; icon: IconName; activeIcon: IconName }> =
  {
    home: { label: "Home", icon: "home", activeIcon: "home-filled" },
    explore: { label: "Explore", icon: "search", activeIcon: "compass-filled" },
    messages: { label: "Messages", icon: "messages", activeIcon: "messages-filled" },
    profile: { label: "Profile", icon: "user", activeIcon: "user-filled" },
  };

type PicgramTabBarProps = BottomTabBarProps & {
  onCreatePress: () => void;
};

export function PicgramTabBar({ state, emitter, navigateToTab, onCreatePress }: PicgramTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((route) => route.name in tabs);
  const middle = Math.ceil(routes.length / 2);
  // Conversations with unread messages; 0 for guests.
  const unread = useQuery(api.messages.unreadCount) ?? 0;

  const renderTab = (route: (typeof state.routes)[number]) => {
    const tab = tabs[route.name];
    const badge = route.name === "messages" && unread > 0 ? (unread > 9 ? "9+" : String(unread)) : null;
    const focused = state.routes[state.index]?.key === route.key;
    const color = focused ? colors.primary : colors.text;

    const onPress = () => {
      const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };

    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={badge ? `${tab.label}, ${badge} unread` : tab.label}
        className="flex-1 items-center justify-center"
        style={{ height: TAB_BAR_HEIGHT }}
      >
        <View>
          <Icon name={focused ? tab.activeIcon : tab.icon} size={22} color={color} />
          {badge ? (
            <View
              className="absolute items-center justify-center rounded-full"
              style={{
                top: -6,
                right: -9,
                minWidth: 14,
                height: 14,
                paddingHorizontal: 3,
                backgroundColor: colors.badge,
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 9, fontWeight: "700" }}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text
          style={{
            marginTop: 3,
            fontSize: 9.5,
            fontWeight: focused ? "600" : "400",
            color,
          }}
        >
          {tab.label}
        </Text>
        {focused ? (
          <View
            className="absolute rounded-full"
            style={{ bottom: 0, width: 38, height: 2.5, backgroundColor: colors.primary }}
          />
        ) : null}
      </Pressable>
    );
  };

  return (
    <View
      pointerEvents="box-none"
      className="absolute bottom-0 left-0 right-0"
      style={{
        paddingBottom: Math.max(insets.bottom - 5, 8),
        paddingTop: 12,
        backgroundImage: `linear-gradient(to bottom, rgba(250,250,252,0) 0%, rgba(250,250,252,0) 45%, ${colors.background} 45%)`,
      }}
    >
      <View
        className="flex-row items-center"
        style={{
          marginHorizontal: 12,
          height: TAB_BAR_HEIGHT,
          borderRadius: 16,
          backgroundColor: colors.surface,
          boxShadow: "0 2px 14px rgba(10,16,45,0.08)",
        }}
      >
        {routes.slice(0, middle).map(renderTab)}
        <View className="items-center" style={{ width: 59 }}>
          <Pressable
            onPress={onCreatePress}
            accessibilityRole="button"
            accessibilityLabel="Create post"
            className="items-center justify-center rounded-full active:opacity-90"
            style={{
              marginTop: -TAB_BAR_HEIGHT / 2 - 6,
              width: 38,
              height: 38,
              backgroundColor: colors.primary,
              boxShadow: "0 3px 8px rgba(97,49,240,0.3)",
            }}
          >
            <Icon name="plus" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        {routes.slice(middle).map(renderTab)}
      </View>
    </View>
  );
}
