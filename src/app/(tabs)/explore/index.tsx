import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/components/app-header";
import { CategoryChips } from "@/components/explore/category-chips";
import { ExploreTile } from "@/components/explore/explore-tile";
import { Icon } from "@/components/icon";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { filterExplore, type ExploreCategory } from "@/lib/mock-explore";
import { colors } from "@/theme/colors";

const SIDE = 1;
const GAP = 3;
const ROW_GAP = 4;
const TILE_ASPECT = 137 / 134.5;

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [category, setCategory] = useState<ExploreCategory>("for-you");
  const [query, setQuery] = useState("");

  const items = useMemo(() => filterExplore(category, query), [category, query]);
  const tileWidth = (width - 2 * SIDE - 2 * GAP) / 3;
  const tileHeight = tileWidth * TILE_ASPECT;

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <AppHeader
        style={{ marginTop: 5, height: 53, paddingRight: 21 }}
        right={
          <Pressable
            onPress={() => Alert.alert("Notifications", "Coming soon.")}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            hitSlop={8}
            className="active:opacity-60"
          >
            <Icon name="bell" size={22} />
            <View
              className="absolute rounded-full"
              style={{
                top: 1,
                right: 1,
                width: 6,
                height: 6,
                backgroundColor: colors.primary,
                borderWidth: 1,
                borderColor: colors.background,
              }}
            />
          </Pressable>
        }
      />

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        numColumns={3}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={{ gap: GAP }}
        ItemSeparatorComponent={() => <View style={{ height: ROW_GAP }} />}
        contentContainerStyle={{
          paddingHorizontal: SIDE,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24,
        }}
        ListHeaderComponent={
          <View style={{ marginHorizontal: -SIDE, paddingBottom: 16.5 }}>
            <View style={{ paddingHorizontal: 20, marginTop: 12 }}>
              <Text
                style={{
                  fontSize: 26,
                  lineHeight: 32,
                  fontWeight: "700",
                  color: colors.text,
                  letterSpacing: -0.3,
                }}
              >
                Explore
              </Text>
              <Text style={{ fontSize: 14.2, lineHeight: 19, color: "#525A78" }}>
                Discover photos, videos and new creators
              </Text>
            </View>

            <View
              className="flex-row items-center"
              style={{
                marginHorizontal: 17,
                marginTop: 15.5,
                height: 39,
                borderRadius: 13,
                borderWidth: 1,
                borderColor: "#ECECF2",
                backgroundColor: "#F3F3F7",
                paddingLeft: 13,
                paddingRight: 12,
              }}
            >
              <Icon name="search" size={17} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search for users, places or topics"
                placeholderTextColor="#5F6680"
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                accessibilityLabel="Search"
                style={{ flex: 1, marginLeft: 12, padding: 0, fontSize: 13, color: colors.text }}
              />
            </View>

            <View style={{ marginTop: 18 }}>
              <CategoryChips active={category} onChange={setCategory} />
            </View>
          </View>
        }
        ListEmptyComponent={
          <View className="items-center" style={{ paddingVertical: 48 }}>
            <Text style={{ fontSize: 14, color: colors.textMuted }}>No results</Text>
          </View>
        }
        renderItem={({ item }) => (
          <ExploreTile item={item} width={tileWidth} height={tileHeight} />
        )}
      />
    </View>
  );
}
