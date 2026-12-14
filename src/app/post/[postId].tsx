import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Avatar } from "@/components/avatar";
import { PostCard } from "@/components/home/post-card";
import { Icon } from "@/components/icon";
import { openUser, usePostMenu, useToggleCommentLike, useToggleLike, useToggleSave } from "@/hooks/use-post-actions";
import { errorMessage } from "@/lib/errors";
import { formatTimeAgo } from "@/lib/format";
import { toPostView } from "@/lib/post-view";
import { colors } from "@/theme/colors";

const COMMENT_MAX = 500;

export default function PostScreen() {
  const insets = useSafeAreaInsets();
  const { postId: rawId } = useLocalSearchParams<{ postId: string }>();
  const postId = rawId as Id<"posts">;

  const post = useQuery(api.posts.get, { postId });
  const comments = usePaginatedQuery(api.comments.list, { postId }, { initialNumItems: 30 });
  const addComment = useMutation(api.comments.add);
  const removeComment = useMutation(api.comments.remove);
  const toggleLike = useToggleLike();
  const toggleSave = useToggleSave();
  const toggleCommentLike = useToggleCommentLike(postId);
  const openMenu = usePostMenu();

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await addComment({ postId, text: trimmed });
      setText("");
    } catch (error) {
      Alert.alert("Couldn't post comment", errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const confirmDelete = (commentId: Id<"comments">) =>
    Alert.alert("Delete comment?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          removeComment({ commentId }).catch((error) =>
            Alert.alert("Couldn't delete comment", errorMessage(error)),
          ),
      },
    ]);

  const header = (
    <View
      className="flex-row items-center"
      style={{ height: 52, paddingLeft: 18, paddingRight: 18 }}
    >
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={10}
        className="active:opacity-60"
      >
        <Icon name="arrow-left" size={23} />
      </Pressable>
      <Text style={{ marginLeft: 18, fontSize: 19, fontWeight: "700", color: colors.text }}>Post</Text>
    </View>
  );

  if (post === undefined) {
    return (
      <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
        {header}
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </View>
    );
  }

  if (post === null) {
    return (
      <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
        <StatusBar style="dark" />
        {header}
        <View className="items-center" style={{ marginTop: 60, paddingHorizontal: 40 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>Post unavailable</Text>
          <Text style={{ marginTop: 6, fontSize: 13.5, color: colors.textMuted, textAlign: "center" }}>
            This post was deleted or never existed.
          </Text>
        </View>
      </View>
    );
  }

  const view = toPostView(post);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      className="flex-1"
      style={{ backgroundColor: colors.background, paddingTop: insets.top }}
    >
      <StatusBar style="dark" />
      {header}

      <FlatList
        data={comments.results}
        keyExtractor={(comment) => comment._id}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => {
          if (comments.status === "CanLoadMore") comments.loadMore(30);
        }}
        ListHeaderComponent={
          <View style={{ paddingBottom: 10 }}>
            <PostCard
              post={view}
              playVideos
              hideComments
              onLikePress={() => toggleLike(view.id)}
              onSavePress={() => toggleSave(view.id)}
              onCommentsPress={() => undefined}
              onAuthorPress={() => openUser(view.author.username)}
              onOptionsPress={() => openMenu(view, { onDeleted: () => router.back() })}
            />
            <Text style={{ marginTop: 16, marginHorizontal: 18, fontSize: 14, fontWeight: "700", color: colors.text }}>
              Comments
            </Text>
          </View>
        }
        ListEmptyComponent={
          comments.status === "LoadingFirstPage" ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />
          ) : (
            <Text style={{ marginHorizontal: 18, marginTop: 4, fontSize: 13, color: colors.textMuted }}>
              No comments yet. Start the conversation.
            </Text>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onLongPress={item.canDelete ? () => confirmDelete(item._id) : undefined}
            accessibilityHint={item.canDelete ? "Long-press to delete" : undefined}
            className="flex-row"
            style={{ paddingHorizontal: 18, paddingVertical: 8 }}
          >
            <Pressable onPress={() => item.author && openUser(item.author.username)} disabled={!item.author}>
              <Avatar
                source={item.author?.avatarUrl ? { uri: item.author.avatarUrl } : null}
                name={item.author?.username ?? "?"}
                size={32}
              />
            </Pressable>
            <View className="flex-1" style={{ marginLeft: 10 }}>
              <Text style={{ fontSize: 13.5, lineHeight: 19, color: colors.text }}>
                <Text style={{ fontWeight: "600" }}>{item.author?.username ?? "deleted"}</Text>
                {"  "}
                {item.text}
              </Text>
              <Text style={{ marginTop: 2, fontSize: 11, color: colors.textMuted }}>
                {formatTimeAgo(item._creationTime)}
                {item.likeCount > 0 ? `  ·  ${item.likeCount} ${item.likeCount === 1 ? "like" : "likes"}` : ""}
                {item.canDelete ? "  ·  hold to delete" : ""}
              </Text>
            </View>
            <Pressable
              onPress={() => toggleCommentLike(item._id)}
              accessibilityRole="button"
              accessibilityLabel={item.likedByMe ? "Unlike comment" : "Like comment"}
              accessibilityState={{ selected: item.likedByMe }}
              hitSlop={10}
              className="items-center active:opacity-60"
              style={{ marginLeft: 10, paddingTop: 2, width: 22 }}
            >
              <Icon
                name={item.likedByMe ? "heart-filled" : "heart"}
                size={15}
                color={item.likedByMe ? colors.like : colors.textMuted}
              />
            </Pressable>
          </Pressable>
        )}
        contentContainerStyle={{ paddingBottom: 16 }}
      />

      {/* Composer */}
      <View
        className="flex-row items-center"
        style={{
          paddingHorizontal: 14,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8) + 4,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Add a comment…"
          placeholderTextColor={colors.textMuted}
          maxLength={COMMENT_MAX}
          multiline
          style={{
            flex: 1,
            maxHeight: 100,
            minHeight: 40,
            borderRadius: 20,
            backgroundColor: "#F3F3F7",
            paddingHorizontal: 16,
            paddingVertical: 9,
            fontSize: 14.5,
            color: colors.text,
          }}
        />
        <Pressable
          onPress={send}
          disabled={!text.trim() || sending}
          accessibilityRole="button"
          accessibilityLabel="Post comment"
          className="items-center justify-center rounded-full active:opacity-80"
          style={{
            marginLeft: 10,
            width: 40,
            height: 40,
            backgroundColor: colors.primary,
            opacity: text.trim() ? 1 : 0.4,
          }}
        >
          {sending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Icon name="send" size={18} color="#FFFFFF" />}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
