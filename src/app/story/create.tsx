import { Sacramento_400Regular, useFonts } from "@expo-google-fonts/sacramento";
import { useMutation, useQuery } from "convex/react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Icon } from "@/components/icon";
import { FilterSheet, StickerSheet, TextEditor, type TextDraft } from "@/components/story/editor-sheets";
import { DraggableOverlay, StoryMedia } from "@/components/story/story-frame";
import { errorMessage } from "@/lib/errors";
import { fromPickerAsset, type PickedMedia, prepareMedia, uploadFile, validatePicked } from "@/lib/media";
import { newOverlayId, STORY_ASPECT, type FilterKey, type StoryOverlay } from "@/lib/story";
import { colors } from "@/theme/colors";

const MAX_SLIDES = 10;
const SIDE = 16;
const HEADER_HEIGHT = 84;
const FRAME_TOP_GAP = 6;
const STRIP_GAP = 20;
const THUMB_HEIGHT = 74;
const THUMB_GAP = 8.5;
const ADD_TILE_WIDTH = 62.5;
const BUTTONS_GAP = 37;
const BUTTON_HEIGHT = 46;
const BOTTOM_GAP = 28;
const TOOL_SIZE = 47;

const PURPLE = "#7C3AED";
const LAVENDER = "#F1EDFA";
const TOOL_BG = "rgba(246,243,255,0.9)";

type UploadedMedia = {
  storageId: Id<"_storage">;
  kind: "image" | "video";
  width: number;
  height: number;
  durationMs?: number;
  thumbStorageId?: Id<"_storage">;
};

type Slide = {
  key: string;
  kind: "image" | "video";
  /** What the canvas shows: a local file or a URL from a saved draft. */
  uri: string | null;
  thumbUri: string | null;
  local?: PickedMedia;
  uploaded?: UploadedMedia;
  overlays: StoryOverlay[];
  filter: FilterKey;
};

type Editing =
  | { kind: "text"; overlayId: string | null; initial: TextDraft }
  | { kind: "location"; overlayId: string | null; initial: TextDraft };

export default function CreateStoryScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  useFonts({ Sacramento_400Regular });

  const draft = useQuery(api.stories.myDraft);
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl);
  const publish = useMutation(api.stories.publish);
  const saveDraft = useMutation(api.stories.saveDraft);

  const [slides, setSlides] = useState<Slide[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [sheet, setSheet] = useState<"stickers" | "filters" | null>(null);
  const [busy, setBusy] = useState<"share" | "draft" | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const active = slides.find((slide) => slide.key === activeKey) ?? slides[0];

  // Frame size: 2:3, as wide as the screen allows once header, strip and buttons fit.
  const available =
    screenHeight - insets.top - HEADER_HEIGHT - FRAME_TOP_GAP - STRIP_GAP - THUMB_HEIGHT - BUTTONS_GAP - BUTTON_HEIGHT - BOTTOM_GAP - insets.bottom;
  const frameHeight = Math.min((screenWidth - 2 * SIDE) * STORY_ASPECT, available);
  const frameWidth = frameHeight / STORY_ASPECT;
  // Four thumbnails and the add tile span the frame's width; more slides scroll.
  const thumbWidth = (frameWidth - ADD_TILE_WIDTH - 4 * THUMB_GAP) / 4;

  const pick = async () => {
    const remaining = MAX_SLIDES - slides.length;
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
    });
    if (result.canceled) return;
    const picked = result.assets.map(fromPickerAsset);
    if (picked.some((item) => validatePicked(item))) {
      Alert.alert("Video too long", "Story videos can be up to 60 seconds long.");
    }
    const added: Slide[] = picked
      .filter((item) => !validatePicked(item))
      .map((item) => ({
        key: `${item.key}-${newOverlayId()}`,
        kind: item.kind,
        uri: item.uri,
        thumbUri: item.uri,
        local: item,
        overlays: [],
        filter: "none",
      }));
    if (added.length === 0) return;
    setSlides((current) => [...current, ...added].slice(0, MAX_SLIDES));
    setActiveKey(added[0].key);
  };

  // Resume a saved draft (decided once, while rendering), or go straight to the library.
  const [restored, setRestored] = useState(false);
  if (!restored && draft !== undefined) {
    setRestored(true);
    if (draft) {
      const fromDraft: Slide[] = draft.slides.map((slide, index) => ({
        key: `draft-${index}-${slide.media.storageId}`,
        kind: slide.media.kind,
        uri: slide.url,
        thumbUri: slide.thumbUrl ?? slide.url,
        uploaded: slide.media,
        overlays: slide.overlays,
        filter: slide.filter as FilterKey,
      }));
      setSlides(fromDraft);
      setActiveKey(fromDraft[0]?.key ?? null);
    }
  }
  const openedPicker = useRef(false);
  useEffect(() => {
    if (draft !== null || openedPicker.current) return;
    openedPicker.current = true;
    pick().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const updateActive = (update: (slide: Slide) => Slide) =>
    setSlides((current) => current.map((slide) => (slide.key === active?.key ? update(slide) : slide)));

  const upsertOverlay = (overlay: StoryOverlay) =>
    updateActive((slide) => ({
      ...slide,
      overlays: slide.overlays.some((entry) => entry.id === overlay.id)
        ? slide.overlays.map((entry) => (entry.id === overlay.id ? overlay : entry))
        : [...slide.overlays, overlay],
    }));

  const removeOverlay = (id: string) =>
    updateActive((slide) => ({ ...slide, overlays: slide.overlays.filter((entry) => entry.id !== id) }));

  const openTextEditor = () =>
    setEditing({ kind: "text", overlayId: null, initial: { text: "", style: "classic", color: "#FFFFFF" } });

  const openLocationEditor = () => {
    setSheet(null);
    setEditing({ kind: "location", overlayId: null, initial: { text: "", style: "classic", color: "#FFFFFF" } });
  };

  const onOverlayPress = (overlay: StoryOverlay) => {
    if (overlay.type === "sticker") {
      Alert.alert("Sticker", undefined, [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => removeOverlay(overlay.id) },
      ]);
      return;
    }
    setEditing({
      kind: overlay.type === "location" ? "location" : "text",
      overlayId: overlay.id,
      initial: { text: overlay.text, style: overlay.style as TextDraft["style"], color: overlay.color },
    });
  };

  const finishEditing = (result: TextDraft) => {
    if (!editing) return;
    const existing = active?.overlays.find((entry) => entry.id === editing.overlayId);
    if (!result.text) {
      if (existing) removeOverlay(existing.id);
    } else if (existing) {
      upsertOverlay({ ...existing, text: result.text, style: result.style, color: result.color });
    } else if (editing.kind === "location") {
      upsertOverlay({ id: newOverlayId(), type: "location", text: result.text, style: "chip", color: "#FFFFFF", x: 0.25, y: 0.13, scale: 1, rotation: -8 });
    } else {
      upsertOverlay({
        id: newOverlayId(),
        type: "text",
        text: result.text,
        style: result.style,
        color: result.color,
        // Script sits up-left at an angle, like a handwritten note; other styles start centred.
        x: result.style === "script" ? 0.33 : 0.5,
        y: result.style === "script" ? 0.25 : 0.4,
        scale: 1,
        rotation: result.style === "script" ? -14 : 0,
      });
    }
    setEditing(null);
  };

  const addSticker = (key: string) => {
    setSheet(null);
    upsertOverlay({ id: newOverlayId(), type: "sticker", text: "", style: key, color: "#FFFFFF", x: 0.6, y: 0.19, scale: 1, rotation: key === "heart" ? -8 : 0 });
  };

  const removeSlide = (key: string) =>
    Alert.alert("Remove this photo?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          setSlides((current) => current.filter((slide) => slide.key !== key));
          if (activeKey === key) setActiveKey(null);
        },
      },
    ]);

  /** Uploads what is still local, one file at a time, and returns the slides for the server. */
  const uploadSlides = async () => {
    const result = [];
    for (const [index, slide] of slides.entries()) {
      let media = slide.uploaded;
      if (!media && slide.local) {
        setProgress(slides.length > 1 ? `Uploading ${index + 1}/${slides.length}…` : "Uploading…");
        const prepared = await prepareMedia(slide.local);
        const storageId = await uploadFile(await generateUploadUrl(), prepared.uri, prepared.mime);
        const thumbStorageId = prepared.thumb
          ? await uploadFile(await generateUploadUrl(), prepared.thumb.uri, prepared.thumb.mime)
          : undefined;
        media = {
          storageId,
          kind: prepared.kind,
          width: prepared.width,
          height: prepared.height,
          durationMs: prepared.durationMs,
          thumbStorageId,
        };
        // A retry after a failure skips what already went up.
        const uploaded = media;
        setSlides((current) => current.map((entry) => (entry.key === slide.key ? { ...entry, uploaded } : entry)));
      }
      if (!media) throw new Error("A photo is missing.");
      result.push({ media, overlays: slide.overlays, filter: slide.filter });
    }
    return result;
  };

  const submit = async (action: "share" | "draft") => {
    if (busy || slides.length === 0) return;
    setBusy(action);
    try {
      const payload = await uploadSlides();
      setProgress(action === "share" ? "Sharing…" : "Saving…");
      if (action === "share") await publish({ slides: payload });
      else await saveDraft({ slides: payload });
      router.back();
      if (action === "draft") Alert.alert("Draft saved", "Open Create Story again to pick up where you left off.");
    } catch (error) {
      Alert.alert(
        action === "share" ? "Couldn't share your story" : "Couldn't save your draft",
        errorMessage(error, "An upload failed. Check your connection and try again."),
      );
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const close = () => {
    if (busy) return;
    if (slides.length === 0) {
      router.back();
      return;
    }
    Alert.alert("Discard story?", "Changes since your last saved draft will be lost.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => router.back() },
    ]);
  };

  const tools = [
    { key: "text", label: "Add text", icon: "sticker", iconSize: 0, onPress: openTextEditor },
    { key: "sticker", label: "Add sticker", icon: "sticker", iconSize: 28, onPress: () => setSheet("stickers") },
    { key: "music", label: "Add music", icon: "music", iconSize: 25, onPress: () => Alert.alert("Music", "Adding music to stories is coming soon.") },
    { key: "filters", label: "Filters", icon: "sparkles", iconSize: 30, onPress: () => setSheet("filters") },
  ] as const;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top }}>
      <StatusBar style="dark" />

      <View className="justify-center" style={{ height: HEADER_HEIGHT, paddingTop: 22 }}>
        <Text
          className="text-center"
          style={{ fontSize: 22.5, fontWeight: "700", color: colors.text, letterSpacing: -0.2 }}
        >
          Create Story
        </Text>
        <Pressable
          onPress={close}
          disabled={!!busy}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="absolute active:opacity-60"
          style={{ left: 16, top: 22 + (HEADER_HEIGHT - 22) / 2 - 16 }}
        >
          <Icon name="x" size={32} color={colors.text} />
        </Pressable>
      </View>

      {/* Canvas */}
      <View
        className="self-center"
        style={{ marginTop: FRAME_TOP_GAP, width: frameWidth, height: frameHeight, borderRadius: 24, overflow: "hidden", backgroundColor: "#ECE9F5" }}
      >
        {active ? (
          <>
            <StoryMedia key={active.key} uri={active.uri} kind={active.kind} filter={active.filter} />
            {active.overlays.map((overlay) => (
              <DraggableOverlay
                key={overlay.id}
                overlay={overlay}
                frameWidth={frameWidth}
                frameHeight={frameHeight}
                onChange={upsertOverlay}
                onPress={onOverlayPress}
              />
            ))}
          </>
        ) : (
          <Pressable onPress={pick} className="flex-1 items-center justify-center" accessibilityRole="button">
            {draft === undefined ? (
              <ActivityIndicator color={PURPLE} />
            ) : (
              <>
                <Icon name="image" size={40} color="#9A8FC0" />
                <Text style={{ marginTop: 10, fontSize: 15, color: "#6B6390" }}>Choose photos or videos</Text>
              </>
            )}
          </Pressable>
        )}

        {active ? (
          <View className="absolute" style={{ right: 17, top: 20, gap: 9 }}>
            {tools.map((tool) => (
              <Pressable
                key={tool.key}
                onPress={tool.onPress}
                accessibilityRole="button"
                accessibilityLabel={tool.label}
                className="items-center justify-center rounded-full active:opacity-70"
                style={{
                  width: TOOL_SIZE,
                  height: TOOL_SIZE,
                  backgroundColor: TOOL_BG,
                  boxShadow: "0 2px 10px rgba(10,16,45,0.12)",
                }}
              >
                {tool.key === "text" ? (
                  <Text style={{ fontSize: 21.5, fontWeight: "600", color: "#6A2BEA", letterSpacing: -0.3 }}>Aa</Text>
                ) : (
                  <Icon name={tool.icon} size={tool.iconSize} color="#1E2235" />
                )}
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {/* Slides */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginTop: STRIP_GAP }}
        contentContainerStyle={{ paddingHorizontal: (screenWidth - frameWidth) / 2, gap: THUMB_GAP }}
      >
        {slides.map((slide) => {
          const selected = slide.key === active?.key;
          return (
            <Pressable
              key={slide.key}
              onPress={() => setActiveKey(slide.key)}
              onLongPress={() => removeSlide(slide.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityHint="Long press to remove"
              style={{
                width: thumbWidth,
                height: THUMB_HEIGHT,
                borderRadius: 14,
                borderWidth: selected ? 3 : 0,
                borderColor: PURPLE,
                padding: selected ? 1.5 : 0,
              }}
            >
              <View style={{ flex: 1, borderRadius: selected ? 10 : 14, overflow: "hidden" }}>
                <Image source={slide.thumbUri ? { uri: slide.thumbUri } : null} contentFit="cover" style={{ flex: 1 }} />
              </View>
            </Pressable>
          );
        })}
        {slides.length < MAX_SLIDES ? (
          <Pressable
            onPress={pick}
            accessibilityRole="button"
            accessibilityLabel="Add photos"
            className="items-center justify-center active:opacity-70"
            style={{ width: ADD_TILE_WIDTH, height: THUMB_HEIGHT, borderRadius: 14, backgroundColor: LAVENDER }}
          >
            <Icon name="plus" size={28} color={colors.text} />
          </Pressable>
        ) : null}
      </ScrollView>

      <View className="flex-1" />

      {/* Actions */}
      <View
        className="flex-row self-center"
        style={{ width: frameWidth, gap: 10, marginBottom: BOTTOM_GAP + insets.bottom }}
      >
        <Pressable
          onPress={() => submit("draft")}
          disabled={!!busy || slides.length === 0}
          accessibilityRole="button"
          className="flex-row items-center justify-center rounded-full active:opacity-80"
          style={{ width: frameWidth * 0.4, height: BUTTON_HEIGHT, backgroundColor: LAVENDER, gap: 12 }}
        >
          {busy === "draft" ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <>
              <Icon name="download" size={22} color={colors.text} />
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>Save draft</Text>
            </>
          )}
        </Pressable>
        <Pressable
          onPress={() => submit("share")}
          disabled={!!busy || slides.length === 0}
          accessibilityRole="button"
          className="flex-1 flex-row items-center justify-center rounded-full active:opacity-90"
          style={{
            height: BUTTON_HEIGHT,
            gap: 12,
            opacity: slides.length === 0 ? 0.6 : 1,
            backgroundImage: "linear-gradient(90deg, #8D4BF6 0%, #6B2BEF 100%)",
            boxShadow: "0 6px 16px rgba(108,43,240,0.32)",
          }}
        >
          {busy === "share" ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Icon name="send" size={22} color="#FFFFFF" />
              <Text style={{ fontSize: 17, fontWeight: "600", color: "#FFFFFF" }}>Share to story</Text>
            </>
          )}
        </Pressable>
      </View>

      {progress ? (
        <View
          pointerEvents="none"
          className="absolute self-center rounded-full"
          style={{ top: insets.top + HEADER_HEIGHT + 16, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: "rgba(10,16,45,0.75)" }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "500" }}>{progress}</Text>
        </View>
      ) : null}

      {editing ? (
        <TextEditor
          mode={editing.kind}
          initial={editing.initial}
          canDelete={!!editing.overlayId}
          onDone={finishEditing}
          onDelete={() => {
            if (editing.overlayId) removeOverlay(editing.overlayId);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : null}
      <StickerSheet
        visible={sheet === "stickers"}
        onClose={() => setSheet(null)}
        onLocation={openLocationEditor}
        onSticker={addSticker}
      />
      <FilterSheet
        visible={sheet === "filters"}
        onClose={() => setSheet(null)}
        previewUri={active?.thumbUri ?? null}
        active={active?.filter ?? "none"}
        onSelect={(filter) => updateActive((slide) => ({ ...slide, filter }))}
      />
    </GestureHandlerRootView>
  );
}
