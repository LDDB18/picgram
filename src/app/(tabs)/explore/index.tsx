import { useQuery } from "convex/react";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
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

import { api } from "@convex/_generated/api";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { CategoryChips } from "@/components/explore/category-chips";
import { ExploreTile } from "@/components/explore/explore-tile";
import { Icon } from "@/components/icon";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { openUser } from "@/hooks/use-post-actions";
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

  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const searching = debounced.length > 0;
  const users = useQuery(api.users.search, searching ? { query: debounced } : "skip");

  // The photo grid is still design data (M6 replaces it with posts.recent); search finds real people.
  const items = useMemo(() => (searching ? [] : filterExplore(category, "")), [category, searching]);
  const tileWidth = (width - 2 * SIDE - 2 * GAP) / 3;
  const tileHeight = tileWidth * TILE_ASPECT;

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <AppHeader
        style={{ marginTop: 14, height: 53, paddingRight: 21 }}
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
                top: -1,
                right: -1,
                width: 8,
                height: 8,
                backgroundColor: "#7B3FF2",
                borderWidth: 1.5,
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
            <View style={{ paddingHorizontal: 20, marginTop: 6 }}>
              <Text
                style={{
                  fontSize: 27.5,
                  lineHeight: 33,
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

            {searching ? (
              <View style={{ marginTop: 14, paddingHorizontal: 17 }}>
                {users === undefined ? (
                  <Text style={{ fontSize: 13.5, color: colors.textMuted }}>Searching…</Text>
                ) : users.length === 0 ? (
                  <Text style={{ fontSize: 13.5, color: colors.textMuted }}>No people match “{debounced}”.</Text>
                ) : (
                  users.map((user) => (
                    <Pressable
                      key={user._id}
                      onPress={() => openUser(user.username)}
                      accessibilityRole="button"
                      className="flex-row items-center active:opacity-70"
                      style={{ paddingVertical: 8 }}
                    >
                      <Avatar source={user.avatarUrl ? { uri: user.avatarUrl } : null} name={user.name || user.username} size={42} />
                      <View style={{ marginLeft: 12 }}>
                        <Text style={{ fontSize: 14.5, fontWeight: "600", color: colors.text }}>{user.username}</Text>
                        {user.name ? (
                          <Text style={{ marginTop: 1, fontSize: 12.5, color: colors.textMuted }}>{user.name}</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            ) : (
              <View style={{ marginTop: 18 }}>
                <CategoryChips active={category} onChange={setCategory} />
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <ExploreTile item={item} width={tileWidth} height={tileHeight} />
        )}
      />
    </View>
  );
}
