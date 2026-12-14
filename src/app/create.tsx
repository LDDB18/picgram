import { useMutation } from "convex/react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Icon, type IconName } from "@/components/icon";
import { errorMessage } from "@/lib/errors";
import { formatDuration } from "@/lib/format";
import {
  fromPickerAsset,
  MAX_MEDIA,
  type PickedMedia,
  prepareMedia,
  uploadFile,
  validatePicked,
} from "@/lib/media";
import { colors } from "@/theme/colors";

const CAPTION_MAX = 2200;
const PREVIEW_ASPECT = 795 / 500;

type Uploaded = {
  storageId: Id<"_storage">;
  kind: "image" | "video";
  width: number;
  height: number;
  durationMs?: number;
  thumbStorageId?: Id<"_storage">;
};

type ItemStatus =
  | { state: "preparing"; fraction: number }
  | { state: "uploading" }
  | { state: "done" }
  | { state: "error" };

export default function CreatePostScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<PickedMedia[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [statuses, setStatuses] = useState<Record<string, ItemStatus>>({});
  const [sharing, setSharing] = useState(false);
  // Finished uploads survive a failed attempt, so "Share" again only retries what failed.
  const uploaded = useRef(new Map<string, Uploaded>());

  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl);
  const createPost = useMutation(api.posts.create);

  const active = items.find((item) => item.key === activeKey) ?? items[0];

  const pick = async () => {
    const remaining = MAX_MEDIA - items.length;
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
    });
    addAssets(result);
  };

  const takeWithCamera = async () => {
    if (MAX_MEDIA - items.length <= 0) return;
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Camera access needed",
        "Allow Picgram to use the camera in your phone's settings to take photos and videos.",
        permission.canAskAgain
          ? [{ text: "OK" }]
          : [
              { text: "Cancel", style: "cancel" },
              { text: "Open settings", onPress: () => Linking.openSettings() },
            ],
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images", "videos"],
      videoMaxDuration: 60,
      quality: 1,
    });
    addAssets(result);
  };

  const addAssets = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled) return;

    const picked = result.assets.map(fromPickerAsset);
    const rejected = picked.filter((item) => validatePicked(item));
    const accepted = picked
      .filter((item) => !validatePicked(item))
      .filter((item) => !items.some((existing) => existing.key === item.key));
    if (rejected.length > 0) {
      Alert.alert(
        rejected.length === 1 ? "Video too long" : `${rejected.length} videos too long`,
        "Videos can be up to 60 seconds long.",
      );
    }
    if (accepted.length === 0) return;
    setItems((current) => [...current, ...accepted].slice(0, MAX_MEDIA));
    setActiveKey((current) => current ?? accepted[0].key);
  };

  const removeItem = (key: string) => {
    uploaded.current.delete(key);
    setItems((current) => current.filter((item) => item.key !== key));
    if (activeKey === key) setActiveKey(null);
  };

  const makeCover = (key: string) =>
    setItems((current) => {
      const item = current.find((entry) => entry.key === key);
      return item ? [item, ...current.filter((entry) => entry.key !== key)] : current;
    });

  const setStatus = (key: string, status: ItemStatus) =>
    setStatuses((current) => ({ ...current, [key]: status }));

  const uploadOne = async (item: PickedMedia): Promise<Uploaded> => {
    const cached = uploaded.current.get(item.key);
    if (cached) return cached;

    setStatus(item.key, { state: "preparing", fraction: 0 });
    const prepared = await prepareMedia(item, (fraction) =>
      setStatus(item.key, { state: "preparing", fraction }),
    );
    setStatus(item.key, { state: "uploading" });
    const storageId = await uploadFile(await generateUploadUrl(), prepared.uri, prepared.mime);
    const thumbStorageId = prepared.thumb
      ? await uploadFile(await generateUploadUrl(), prepared.thumb.uri, prepared.thumb.mime)
      : undefined;

    const result: Uploaded = {
      storageId,
      kind: prepared.kind,
      width: prepared.width,
      height: prepared.height,
      durationMs: prepared.durationMs,
      thumbStorageId,
    };
    uploaded.current.set(item.key, result);
    setStatus(item.key, { state: "done" });
    return result;
  };

  const share = async () => {
    if (items.length === 0 || sharing) return;
    setSharing(true);
    try {
      // One at a time keeps memory and bandwidth predictable on phones.
      const media: Uploaded[] = [];
      for (const item of items) {
        try {
          media.push(await uploadOne(item));
        } catch (error) {
          setStatus(item.key, { state: "error" });
          throw error;
        }
      }
      await createPost({ caption, media });
      router.back();
    } catch (error) {
      Alert.alert(
        "Couldn't share your post",
        errorMessage(error, "An upload failed. Check your connection and tap Share to retry."),
      );
    } finally {
      setSharing(false);
    }
  };

  const close = () => {
    if (sharing) return;
    if (items.length === 0 && !caption) {
      router.back();
      return;
    }
    Alert.alert("Discard post?", "Your selection and caption will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => router.back() },
    ]);
  };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      className="flex-1"
      style={{ backgroundColor: colors.surface, paddingTop: insets.top }}
    >
      <StatusBar style="dark" />

      {/* Header */}
      <View
        className="flex-row items-center"
        style={{ height: 56, paddingLeft: 18, paddingRight: 14 }}
      >
        <Pressable
          onPress={close}
          disabled={sharing}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10}
          className="active:opacity-60"
        >
          <View style={{ transform: [{ rotate: "45deg" }] }}>
            <Icon name="plus" size={28} color={colors.text} />
          </View>
        </Pressable>
        <Text
          className="flex-1"
          style={{ marginLeft: 16, fontSize: 20, fontWeight: "700", color: colors.text }}
        >
          New post
        </Text>
        <Pressable
          onPress={share}
          disabled={items.length === 0 || sharing}
          accessibilityRole="button"
          accessibilityState={{ disabled: items.length === 0 || sharing, busy: sharing }}
          className="items-center justify-center rounded-full active:opacity-85"
          style={{
            minWidth: 78,
            height: 36,
            paddingHorizontal: 16,
            opacity: items.length === 0 ? 0.45 : 1,
            backgroundImage: "linear-gradient(180deg, #B262FC 0%, #8A2BF0 100%)",
            boxShadow: "0 4px 12px rgba(140,44,241,0.32)",
          }}
        >
          {sharing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#FFFFFF" }}>Share</Text>
          )}
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Preview */}
        <View
          className="items-center justify-center"
          style={{
            marginHorizontal: 14,
            borderRadius: 14,
            overflow: "hidden",
            aspectRatio: PREVIEW_ASPECT,
            backgroundColor: "#F3F3F7",
          }}
        >
          {active ? (
            <>
              <Image
                source={{ uri: active.uri }}
                contentFit="cover"
                style={{ width: "100%", height: "100%" }}
              />
              {active.kind === "video" ? <VideoBadge durationMs={active.durationMs} /> : null}
            </>
          ) : (
            <View className="items-center">
              <View
                className="items-center justify-center rounded-full"
                style={{ width: 54, height: 54, backgroundColor: "#EDE7FD" }}
              >
                <Icon name="camera" size={26} color={colors.primary} />
              </View>
              <Text style={{ marginTop: 10, fontSize: 15, fontWeight: "600", color: colors.text }}>
                Choose photos or videos
              </Text>
              <Text style={{ marginTop: 3, fontSize: 12.5, color: colors.textMuted }}>
                Up to {MAX_MEDIA} items · videos up to 60s
              </Text>
              <View className="flex-row" style={{ marginTop: 18, gap: 10 }}>
                <SourceButton icon="image" label="Library" onPress={pick} />
                <SourceButton icon="camera" label="Camera" onPress={takeWithCamera} />
              </View>
            </View>
          )}
        </View>

        {/* Selected items */}
        {items.length > 0 ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, gap: 8 }}
            >
              {items.map((item, index) => (
                <Thumb
                  key={item.key}
                  item={item}
                  index={index}
                  selected={item.key === active?.key}
                  status={statuses[item.key]}
                  disabled={sharing}
                  onPress={() => setActiveKey(item.key)}
                  onLongPress={() => makeCover(item.key)}
                  onRemove={() => removeItem(item.key)}
                />
              ))}
              {items.length < MAX_MEDIA ? (
                <Pressable
                  onPress={pick}
                  disabled={sharing}
                  accessibilityRole="button"
                  accessibilityLabel="Add more"
                  className="items-center justify-center active:opacity-70"
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderStyle: "dashed",
                    borderColor: "#C9CBD9",
                  }}
                >
                  <Icon name="plus" size={22} color={colors.textMuted} />
                </Pressable>
              ) : null}
              {items.length < MAX_MEDIA ? (
                <Pressable
                  onPress={takeWithCamera}
                  disabled={sharing}
                  accessibilityRole="button"
                  accessibilityLabel="Take a photo or video"
                  className="items-center justify-center active:opacity-70"
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderStyle: "dashed",
                    borderColor: "#C9CBD9",
                  }}
                >
                  <Icon name="camera" size={22} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </ScrollView>
            <Text style={{ marginHorizontal: 14, marginTop: 6, fontSize: 11.5, color: colors.textMuted }}>
              {items.length}/{MAX_MEDIA} · long-press an item to make it the cover
            </Text>
          </>
        ) : null}

        {/* Caption */}
        <View style={{ marginHorizontal: 14, marginTop: 18 }}>
          <Text style={{ fontSize: 14, color: "#525A78" }}>Caption</Text>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            editable={!sharing}
            placeholder="Write a caption…"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={CAPTION_MAX}
            textAlignVertical="top"
            style={{
              marginTop: 4,
              minHeight: 96,
              borderRadius: 11,
              borderWidth: 1,
              borderColor: "#D6D8E5",
              backgroundColor: "#F8F8FA",
              paddingHorizontal: 13,
              paddingTop: 9,
              paddingBottom: 9,
              fontSize: 15,
              lineHeight: 20,
              color: colors.text,
            }}
          />
          <Text className="text-right" style={{ marginTop: 4, fontSize: 12, color: colors.textMuted }}>
            {caption.length} / {CAPTION_MAX}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function VideoBadge({ durationMs }: { durationMs?: number }) {
  return (
    <View
      className="absolute flex-row items-center rounded-full"
      style={{ left: 10, bottom: 10, height: 22, paddingHorizontal: 8, backgroundColor: "rgba(10,12,20,0.6)" }}
    >
      <Icon name="play" size={11} color="#FFFFFF" />
      <Text style={{ marginLeft: 5, fontSize: 12, fontWeight: "500", color: "#FFFFFF" }}>
        {formatDuration(durationMs ?? 0)}
      </Text>
    </View>
  );
}

type ThumbProps = {
  item: PickedMedia;
  index: number;
  selected: boolean;
  status?: ItemStatus;
  disabled: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onRemove: () => void;
};

function Thumb({ item, index, selected, status, disabled, onPress, onLongPress, onRemove }: ThumbProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${item.kind === "video" ? "Video" : "Photo"} ${index + 1}`}
      style={{
        width: 64,
        height: 64,
        borderRadius: 10,
        overflow: "hidden",
        borderWidth: 2,
        borderColor: selected ? colors.primary : "transparent",
      }}
    >
      <Image source={{ uri: item.uri }} contentFit="cover" style={{ flex: 1 }} />
      {index === 0 ? (
        <View
          className="absolute items-center"
          style={{ left: 0, right: 0, bottom: 0, paddingVertical: 1, backgroundColor: "rgba(10,12,20,0.55)" }}
        >
          <Text style={{ fontSize: 9.5, fontWeight: "600", color: "#FFFFFF" }}>Cover</Text>
        </View>
      ) : null}
      {status && status.state !== "done" ? (
        <View
          className="absolute inset-0 items-center justify-center"
          style={{ backgroundColor: status.state === "error" ? "rgba(198,45,63,0.55)" : "rgba(10,12,20,0.45)" }}
        >
          {status.state === "error" ? (
            <Text style={{ fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>Failed</Text>
          ) : status.state === "preparing" && status.fraction > 0 ? (
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
              {Math.round(status.fraction * 100)}%
            </Text>
          ) : (
            <ActivityIndicator color="#FFFFFF" size="small" />
          )}
        </View>
      ) : null}
      {status?.state === "done" ? (
        <View
          className="absolute items-center justify-center rounded-full"
          style={{ top: 3, left: 3, width: 16, height: 16, backgroundColor: "#1F8A4C" }}
        >
          <Icon name="check" size={10} color="#FFFFFF" />
        </View>
      ) : null}
      {!disabled ? (
        <Pressable
          onPress={onRemove}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Remove"
          className="absolute items-center justify-center rounded-full"
          style={{ top: 3, right: 3, width: 18, height: 18, backgroundColor: "rgba(10,12,20,0.65)" }}
        >
          <View style={{ transform: [{ rotate: "45deg" }] }}>
            <Icon name="plus" size={13} color="#FFFFFF" />
          </View>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function SourceButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label === "Camera" ? "Take a photo or video" : "Choose from library"}
      className="flex-row items-center rounded-full active:opacity-80"
      style={{ height: 40, paddingHorizontal: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: "#E3E4EC" }}
    >
      <Icon name={icon} size={17} color={colors.primary} />
      <Text style={{ marginLeft: 7, fontSize: 14, fontWeight: "600", color: colors.text }}>{label}</Text>
    </Pressable>
  );
}
