import { useQuery } from "convex/react";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { useStartChat } from "@/hooks/use-start-chat";
import { colors } from "@/theme/colors";

export default function NewMessageScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const me = useQuery(api.users.me);
  const results = useQuery(api.users.search, debounced ? { query: debounced } : "skip");
  const people = (results ?? []).filter((user) => user._id !== me?._id);
  const { startChat, starting } = useStartChat();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <View className="flex-row items-center" style={{ height: 52, paddingHorizontal: 18 }}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
          className="active:opacity-60"
        >
          <Icon name="arrow-left" size={23} />
        </Pressable>
        <Text style={{ marginLeft: 18, fontSize: 19, fontWeight: "700", color: colors.text }}>New message</Text>
        {starting ? <ActivityIndicator color={colors.primary} style={{ marginLeft: "auto" }} /> : null}
      </View>

      <View
        className="flex-row items-center"
        style={{
          marginHorizontal: 17,
          marginTop: 6,
          height: 42,
          borderRadius: 13,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: "#F3F3F7",
          paddingHorizontal: 13,
        }}
      >
        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>To:</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by username"
          placeholderTextColor={colors.textMuted}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Search people"
          style={{ flex: 1, marginLeft: 10, padding: 0, fontSize: 14, color: colors.text }}
        />
      </View>

      <FlatList
        data={people}
        keyExtractor={(user) => user._id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 10, paddingBottom: insets.bottom + 24 }}
        ListEmptyComponent={
          <Text style={{ marginHorizontal: 20, marginTop: 8, fontSize: 13.5, color: colors.textMuted }}>
            {!debounced
              ? "Type a username to find someone."
              : results === undefined
                ? "Searching…"
                : `No people match “${debounced}”.`}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => startChat(item._id, { replace: true })}
            disabled={starting}
            accessibilityRole="button"
            accessibilityLabel={`Message ${item.username}`}
            className="flex-row items-center active:bg-[#F1EFF7]"
            style={{ paddingHorizontal: 20, paddingVertical: 9 }}
          >
            <Avatar source={item.avatarUrl ? { uri: item.avatarUrl } : null} name={item.name || item.username} size={46} />
            <View style={{ marginLeft: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{item.username}</Text>
              {item.name ? (
                <Text style={{ marginTop: 1, fontSize: 13, color: colors.textMuted }}>{item.name}</Text>
              ) : null}
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
