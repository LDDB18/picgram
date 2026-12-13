import type { OptimisticUpdate } from "convex/browser";
import { insertAtTop, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Avatar } from "@/components/avatar";
import { ImageViewer } from "@/components/chat/image-viewer";
import { MessageRow, type ChatImage } from "@/components/chat/message-row";
import { Icon } from "@/components/icon";
import { openUser } from "@/hooks/use-post-actions";
import { errorMessage } from "@/lib/errors";
import { formatClock, formatDayLabel, isSameDay } from "@/lib/format";
import { fromPickerAsset, prepareMedia, uploadFile, type PickedMedia } from "@/lib/media";
import { colors } from "@/theme/colors";

const MESSAGE_MAX = 2000;
const MAX_PHOTOS = 10;
const PAGE = 30;

/** Text messages appear instantly; photo messages wait for their uploads. */
const showSentMessage: OptimisticUpdate<FunctionArgs<typeof api.messages.send>> = (store, args) => {
  if (args.images?.length) return;
  const now = Date.now();
  insertAtTop({
    paginatedQuery: api.messages.list,
    argsToMatch: { conversationId: args.conversationId },
    localQueryStore: store,
    item: {
      _id: `pending-${now}` as Id<"messages">,
      sentAt: now,
      text: args.text.trim(),
      mine: true,
      images: [],
    },
  });
};

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { conversationId: rawId } = useLocalSearchParams<{
    conversationId: string;
  }>();
  const conversationId = rawId as Id<"conversations">;

  const conversation = useQuery(api.messages.get, { conversationId });
  const messages = usePaginatedQuery(api.messages.list, conversation ? { conversationId } : "skip", {
    initialNumItems: PAGE,
  });
  const markRead = useMutation(api.messages.markRead);
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl);
  const sendMessage = useMutation(api.messages.send).withOptimisticUpdate(showSentMessage);

  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<PickedMedia[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{
    images: ChatImage[];
    index: number;
  } | null>(null);

  // Mark the chat read whenever a new message shows up while it's open.
  const newestId = messages.results[0]?._id;
  useEffect(() => {
    if (conversation && newestId) markRead({ conversationId }).catch(() => undefined);
  }, [conversation, newestId, conversationId, markRead]);

  const addPhotos = (assets: ImagePicker.ImagePickerAsset[]) => {
    const picked = assets.map(fromPickerAsset).filter((item) => item.kind === "image");
    setPhotos((current) => {
      const fresh = picked.filter((item) => !current.some((existing) => existing.key === item.key));
      const next = [...current, ...fresh];
      if (next.length > MAX_PHOTOS) Alert.alert(`You can send up to ${MAX_PHOTOS} photos at once.`);
      return next.slice(0, MAX_PHOTOS);
    });
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, MAX_PHOTOS - photos.length),
      quality: 1,
    });
    if (!result.canceled) addPhotos(result.assets);
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Camera access needed", "Allow camera access in Settings to take photos.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (!result.canceled) addPhotos(result.assets);
    } catch (error) {
      Alert.alert("Couldn't open the camera", errorMessage(error));
    }
  };

  const send = async () => {
    const body = text.trim();
    if ((!body && photos.length === 0) || uploading) return;

    if (photos.length === 0) {
      setText("");
      try {
        await sendMessage({ conversationId, text: body });
      } catch (error) {
        setText(body);
        Alert.alert("Message not sent", errorMessage(error));
      }
      return;
    }

    try {
      const images = [];
      for (const [index, photo] of photos.entries()) {
        setUploading(`Sending photo ${index + 1} of ${photos.length}…`);
        const prepared = await prepareMedia(photo);
        const url = await generateUploadUrl();
        const storageId = await uploadFile(url, prepared.uri, prepared.mime);
        images.push({
          storageId,
          width: prepared.width,
          height: prepared.height,
        });
      }
      await sendMessage({ conversationId, text: body, images });
      setText("");
      setPhotos([]);
    } catch (error) {
      Alert.alert("Message not sent", errorMessage(error));
    } finally {
      setUploading(null);
    }
  };

  const onImagePress = useCallback((images: ChatImage[], index: number) => setViewer({ images, index }), []);

  const header = (
    <View
      className="flex-row items-center"
      style={{
        height: 66,
        paddingLeft: 16,
        paddingRight: 14,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={10}
        className="active:opacity-60"
      >
        <Icon name="arrow-left" size={24} />
      </Pressable>
      {conversation ? (
        <>
          <Pressable
            onPress={() => openUser(conversation.other.username)}
            accessibilityRole="button"
            accessibilityLabel={`View ${conversation.other.username}'s profile`}
            className="flex-1 flex-row items-center active:opacity-70"
            style={{ marginLeft: 16 }}
          >
            <Avatar
              source={conversation.other.avatarUrl ? { uri: conversation.other.avatarUrl } : null}
              name={conversation.other.name || conversation.other.username}
              size={44}
            />
            <View className="flex-1" style={{ marginLeft: 12 }}>
              <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>
                {conversation.other.username}
              </Text>
              {conversation.other.name ? (
                <Text
                  numberOfLines={1}
                  style={{
                    marginTop: 1,
                    fontSize: 13,
                    color: colors.textMuted,
                  }}
                >
                  {conversation.other.name}
                </Text>
              ) : null}
            </View>
          </Pressable>
          <Pressable
            onPress={() =>
              Alert.alert(conversation.other.username, undefined, [
                {
                  text: "View profile",
                  onPress: () => openUser(conversation.other.username),
                },
                { text: "Cancel", style: "cancel" },
              ])
            }
            accessibilityRole="button"
            accessibilityLabel="More options"
            hitSlop={10}
            className="active:opacity-60"
          >
            <Icon name="more-vertical" size={22} />
          </Pressable>
        </>
      ) : null}
    </View>
  );

  if (conversation === undefined || conversation === null) {
    return (
      <View className="flex-1" style={{ backgroundColor: colors.surface, paddingTop: insets.top }}>
        <StatusBar style="dark" />
        {header}
        {conversation === undefined ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <View className="items-center" style={{ marginTop: 60, paddingHorizontal: 40 }}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>
              Conversation unavailable
            </Text>
            <Text
              style={{
                marginTop: 6,
                fontSize: 13.5,
                color: colors.textMuted,
                textAlign: "center",
              }}
            >
              This chat doesn&apos;t exist or the other account was deleted.
            </Text>
          </View>
        )}
      </View>
    );
  }

  const rows = messages.results;
  const allLoaded = messages.status === "Exhausted";
  const other = {
    avatarUrl: conversation.other.avatarUrl,
    name: conversation.other.name || conversation.other.username,
  };
  const bubbleMax = Math.min(width * 0.72, 340);
  const canSend = (text.trim().length > 0 || photos.length > 0) && !uploading;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      className="flex-1"
      style={{ backgroundColor: colors.surface, paddingTop: insets.top }}
    >
      <StatusBar style="dark" />
      {header}

      {allLoaded && rows.length === 0 ? (
        <View className="flex-1 items-center justify-center" style={{ padding: 40 }}>
          <Avatar source={other.avatarUrl ? { uri: other.avatarUrl } : null} name={other.name} size={84} />
          <Text
            style={{
              marginTop: 14,
              fontSize: 18,
              fontWeight: "700",
              color: colors.text,
            }}
          >
            {conversation.other.username}
          </Text>
          <Text
            style={{
              marginTop: 6,
              fontSize: 14,
              color: colors.textMuted,
              textAlign: "center",
            }}
          >
            Say hi to start the conversation 👋
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          inverted
          keyExtractor={(message) => message._id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (messages.status === "CanLoadMore") messages.loadMore(PAGE);
          }}
          contentContainerStyle={{
            paddingTop: 10,
            paddingBottom: 6,
            flexGrow: 1,
          }}
          ListFooterComponent={
            messages.status === "LoadingMore" || messages.status === "LoadingFirstPage" ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const older = rows[index + 1];
            const newer = rows[index - 1];
            const startsDay = older ? !isSameDay(older.sentAt, item.sentAt) : allLoaded;
            const groupedWithNext =
              !!newer && newer.mine === item.mine && isSameDay(newer.sentAt, item.sentAt);
            const read = item.mine && conversation.otherLastReadAt >= item.sentAt;
            return (
              <MessageRow
                message={item}
                dayLabel={startsDay ? formatDayLabel(item.sentAt) : null}
                showAvatar={!item.mine && !groupedWithNext}
                groupedWithNext={groupedWithNext}
                read={read}
                seenLabel={index === 0 && read ? `Seen · ${formatClock(conversation.otherLastReadAt)}` : null}
                other={other}
                maxWidth={bubbleMax}
                onImagePress={onImagePress}
              />
            );
          }}
        />
      )}

      {/* Selected photos waiting to be sent */}
      {photos.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{
            flexGrow: 0,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
          contentContainerStyle={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            gap: 8,
          }}
        >
          {photos.map((photo) => (
            <View key={photo.key}>
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                style={{ width: 64, height: 64, borderRadius: 12 }}
              />
              {!uploading ? (
                <Pressable
                  onPress={() => setPhotos((current) => current.filter((item) => item.key !== photo.key))}
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                  hitSlop={6}
                  className="absolute items-center justify-center rounded-full"
                  style={{
                    top: 3,
                    right: 3,
                    width: 20,
                    height: 20,
                    backgroundColor: "rgba(10,16,45,0.7)",
                  }}
                >
                  <Text style={{ fontSize: 11, lineHeight: 13, color: "#FFFFFF" }}>✕</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : null}

      {uploading ? (
        <Text
          style={{
            paddingHorizontal: 18,
            paddingBottom: 4,
            fontSize: 12.5,
            color: colors.textMuted,
          }}
        >
          {uploading}
        </Text>
      ) : null}

      {/* Composer */}
      <View
        className="flex-row items-end"
        style={{
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10) + 4,
        }}
      >
        <Pressable
          onPress={pickFromLibrary}
          disabled={!!uploading}
          accessibilityRole="button"
          accessibilityLabel="Add photos"
          className="items-center justify-center rounded-full active:opacity-70"
          style={{ width: 46, height: 46, backgroundColor: "#EFEAFD" }}
        >
          <Icon name="plus" size={22} color={colors.primary} />
        </Pressable>

        <View
          className="flex-1 flex-row items-end"
          style={{
            marginLeft: 10,
            minHeight: 48,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: "#E6E4EE",
            backgroundColor: colors.surface,
            paddingLeft: 18,
            paddingRight: 6,
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message…"
            placeholderTextColor={colors.textMuted}
            maxLength={MESSAGE_MAX}
            multiline
            accessibilityLabel="Message"
            style={{
              flex: 1,
              maxHeight: 120,
              paddingVertical: 12,
              fontSize: 15.5,
              color: colors.text,
            }}
          />
          {canSend || uploading ? (
            <Pressable
              onPress={send}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Send"
              className="items-center justify-center rounded-full active:opacity-80"
              style={{
                width: 36,
                height: 36,
                marginBottom: 5,
                marginLeft: 6,
                backgroundColor: colors.primary,
              }}
            >
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Icon name="send" size={17} color="#FFFFFF" />
              )}
            </Pressable>
          ) : (
            <View className="flex-row items-center" style={{ height: 46, gap: 16, paddingHorizontal: 8 }}>
              <Pressable
                onPress={pickFromLibrary}
                accessibilityRole="button"
                accessibilityLabel="Choose photos"
                hitSlop={8}
                className="active:opacity-60"
              >
                <Icon name="image" size={22} />
              </Pressable>
              <Pressable
                onPress={takePhoto}
                accessibilityRole="button"
                accessibilityLabel="Take a photo"
                hitSlop={8}
                className="active:opacity-60"
              >
                <Icon name="camera" size={22} />
              </Pressable>
            </View>
          )}
        </View>
      </View>

      {viewer ? (
        <ImageViewer images={viewer.images} startIndex={viewer.index} onClose={() => setViewer(null)} />
      ) : null}
    </KeyboardAvoidingView>
  );
}
