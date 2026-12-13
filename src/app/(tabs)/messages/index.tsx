import { useAuth } from "@clerk/expo";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { formatShortAgo } from "@/lib/format";
import { setGuestMode } from "@/lib/guest-mode";
import { colors } from "@/theme/colors";

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuth();
  const conversations = useQuery(api.messages.inbox, isSignedIn ? {} : "skip");

  const newMessage = () => router.push("/new-message");

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <AppHeader style={{ marginTop: 5, height: 53, paddingRight: 21 }} />

      <View className="flex-row items-center" style={{ paddingLeft: 20, paddingRight: 21, marginTop: 12 }}>
        <Text
          style={{ flex: 1, fontSize: 26, lineHeight: 32, fontWeight: "700", color: colors.text, letterSpacing: -0.3 }}
        >
          Messages
        </Text>
        {isSignedIn ? (
          <Pressable
            onPress={newMessage}
            accessibilityRole="button"
            accessibilityLabel="New message"
            hitSlop={10}
            className="active:opacity-60"
          >
            <Icon name="square-pen" size={23} />
          </Pressable>
        ) : null}
      </View>

      {!isSignedIn ? (
        <EmptyState
          title="Sign in to chat"
          body="Create an account to message people on Picgram."
          action="Sign in"
          onPress={() => {
            setGuestMode(false);
            router.replace("/sign-in");
          }}
        />
      ) : conversations === undefined ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(row) => row._id}
          contentContainerStyle={{ paddingTop: 10, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyState
              title="No conversations yet"
              body="Say hello to someone you follow, or find new people to talk to."
              action="Start a new chat"
              onPress={newMessage}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                router.push({ pathname: "/chat/[conversationId]", params: { conversationId: item._id } })
              }
              accessibilityRole="button"
              accessibilityLabel={`Chat with ${item.other.username}${item.unread ? ", unread" : ""}`}
              className="flex-row items-center active:bg-[#F1EFF7]"
              style={{ paddingHorizontal: 20, paddingVertical: 10 }}
            >
              <Avatar
                source={item.other.avatarUrl ? { uri: item.other.avatarUrl } : null}
                name={item.other.name || item.other.username}
                size={54}
              />
              <View className="flex-1" style={{ marginLeft: 14 }}>
                <View className="flex-row items-center">
                  <Text
                    numberOfLines={1}
                    style={{ flexShrink: 1, fontSize: 15.5, fontWeight: "700", color: colors.text }}
                  >
                    {item.other.username}
                  </Text>
                  <Text style={{ marginLeft: "auto", paddingLeft: 10, fontSize: 12.5, color: colors.textMuted }}>
                    {formatShortAgo(item.lastMessageAt)}
                  </Text>
                </View>
                <View className="flex-row items-center" style={{ marginTop: 3 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontSize: 14,
                      color: item.unread ? colors.text : colors.textMuted,
                      fontWeight: item.unread ? "600" : "400",
                    }}
                  >
                    {item.fromMe ? "You: " : ""}
                    {item.preview}
                  </Text>
                  {item.unread ? (
                    <View
                      className="rounded-full"
                      style={{ marginLeft: 10, width: 10, height: 10, backgroundColor: colors.primary }}
                    />
                  ) : null}
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function EmptyState({
  title,
  body,
  action,
  onPress,
}: {
  title: string;
  body: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View className="flex-1 items-center justify-center" style={{ paddingHorizontal: 40, paddingBottom: 60 }}>
      <View
        className="items-center justify-center rounded-full"
        style={{ width: 84, height: 84, backgroundColor: "#EDE7FD" }}
      >
        <Icon name="messages" size={38} color={colors.primary} />
      </View>
      <Text style={{ marginTop: 18, fontSize: 17, fontWeight: "700", color: colors.text }}>{title}</Text>
      <Text style={{ marginTop: 6, fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: "center" }}>
        {body}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        className="active:opacity-80"
        style={{
          marginTop: 20,
          paddingHorizontal: 24,
          height: 42,
          borderRadius: 21,
          justifyContent: "center",
          backgroundColor: colors.primary,
        }}
      >
        <Text style={{ fontSize: 14.5, fontWeight: "600", color: "#FFFFFF" }}>{action}</Text>
      </Pressable>
    </View>
  );
}
