import { Image } from "expo-image";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { SCRIPT_FONT } from "@/components/story/overlay-content";
import { filterCss, filters, stickers, textColors, textStyles, type FilterKey, type TextStyleKey } from "@/lib/story";
import { colors } from "@/theme/colors";

export type TextDraft = { text: string; style: TextStyleKey; color: string };

type TextEditorProps = {
  /** "location" edits a place name; "text" edits a caption with style and colour. */
  mode: "text" | "location";
  initial: TextDraft;
  canDelete: boolean;
  onDone: (draft: TextDraft) => void;
  onDelete: () => void;
  onCancel: () => void;
};

/** Full-screen editor over the story for a text or location overlay. */
/** Mount it only while editing: it starts from `initial`. */
export function TextEditor({ mode, initial, canDelete, onDone, onDelete, onCancel }: TextEditorProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(initial);

  const isText = mode === "text";
  const inputStyle = isText
    ? draft.style === "script"
      ? { fontFamily: SCRIPT_FONT, fontSize: 64, color: draft.color }
      : { fontSize: draft.style === "bold" ? 28 : 30, fontWeight: draft.style === "bold" ? ("800" as const) : ("700" as const), color: draft.color }
    : { fontSize: 22, fontWeight: "500" as const, color: "#FFFFFF" };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1"
        style={{ backgroundColor: "rgba(10,16,45,0.86)", paddingTop: insets.top, paddingBottom: insets.bottom + 8 }}
      >
        <View className="flex-row items-center justify-between" style={{ height: 56, paddingHorizontal: 18 }}>
          <Pressable onPress={onCancel} hitSlop={10} accessibilityRole="button">
            <Text style={{ color: "#FFFFFF", fontSize: 16 }}>Cancel</Text>
          </Pressable>
          {canDelete ? (
            <Pressable onPress={onDelete} hitSlop={10} accessibilityRole="button">
              <Text style={{ color: "#FF8A8A", fontSize: 16, fontWeight: "500" }}>Delete</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => onDone({ ...draft, text: draft.text.trim() })}
            hitSlop={10}
            accessibilityRole="button"
            className="items-center justify-center rounded-full"
            style={{ height: 34, paddingHorizontal: 16, backgroundColor: "#FFFFFF" }}
          >
            <Text style={{ color: colors.primary, fontSize: 15, fontWeight: "600" }}>Done</Text>
          </Pressable>
        </View>

        {isText ? (
          <View className="flex-row justify-center" style={{ gap: 8, marginTop: 4 }}>
            {textStyles.map((style) => {
              const selected = style.key === draft.style;
              return (
                <Pressable
                  key={style.key}
                  onPress={() => setDraft((current) => ({ ...current, style: style.key }))}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className="items-center justify-center rounded-full"
                  style={{
                    height: 32,
                    paddingHorizontal: 14,
                    backgroundColor: selected ? "#FFFFFF" : "rgba(255,255,255,0.16)",
                  }}
                >
                  <Text
                    style={{
                      color: selected ? "#0A102D" : "#FFFFFF",
                      fontSize: style.key === "script" ? 22 : 14,
                      fontWeight: style.key === "bold" ? "800" : "500",
                      fontFamily: style.key === "script" ? SCRIPT_FONT : undefined,
                    }}
                  >
                    {style.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View className="flex-1 items-center justify-center" style={{ paddingHorizontal: 24 }}>
          {!isText ? (
            <View className="flex-row items-center">
              <Icon name="map-pin-filled" size={24} color="#C4B5FD" />
              <Text style={{ marginLeft: 8, color: "rgba(255,255,255,0.7)", fontSize: 15 }}>Location</Text>
            </View>
          ) : null}
          <TextInput
            value={draft.text}
            onChangeText={(text) => setDraft((current) => ({ ...current, text }))}
            placeholder={isText ? "Type something…" : "Where was this?"}
            placeholderTextColor="rgba(255,255,255,0.5)"
            autoFocus
            multiline={isText}
            maxLength={isText ? 200 : 60}
            textAlign="center"
            style={[{ minWidth: 200, maxWidth: "100%", textAlign: "center", padding: 0, marginTop: 8 }, inputStyle]}
          />
        </View>

        {isText ? (
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}
            style={{ flexGrow: 0 }}
          >
            {textColors.map((color) => (
              <Pressable
                key={color}
                onPress={() => setDraft((current) => ({ ...current, color }))}
                accessibilityRole="button"
                accessibilityLabel={`Colour ${color}`}
                accessibilityState={{ selected: color === draft.color }}
                className="rounded-full"
                style={{
                  width: 30,
                  height: 30,
                  backgroundColor: color,
                  borderWidth: color === draft.color ? 3 : 2,
                  borderColor: color === draft.color ? "#FFFFFF" : "rgba(255,255,255,0.5)",
                }}
              />
            ))}
          </ScrollView>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

type SheetProps = { visible: boolean; onClose: () => void; title: string; children: React.ReactNode };

function BottomSheet({ visible, onClose, title, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <Pressable className="flex-1" style={{ backgroundColor: "rgba(10,16,45,0.35)" }} onPress={onClose} />
      <View
        style={{
          backgroundColor: colors.surface,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingTop: 10,
          paddingBottom: insets.bottom + 18,
        }}
      >
        <View className="self-center rounded-full" style={{ width: 38, height: 4, backgroundColor: "#DCDDE6" }} />
        <Text style={{ marginTop: 14, marginBottom: 12, paddingHorizontal: 20, fontSize: 17, fontWeight: "700", color: colors.text }}>
          {title}
        </Text>
        {children}
      </View>
    </Modal>
  );
}

type StickerSheetProps = {
  visible: boolean;
  onClose: () => void;
  onLocation: () => void;
  onSticker: (key: string) => void;
};

export function StickerSheet({ visible, onClose, onLocation, onSticker }: StickerSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Stickers">
      <Pressable
        onPress={onLocation}
        accessibilityRole="button"
        className="flex-row items-center self-start rounded-full active:opacity-70"
        style={{ marginLeft: 20, height: 38, paddingLeft: 12, paddingRight: 16, backgroundColor: "#F2EAFE" }}
      >
        <Icon name="map-pin-filled" size={17} color="#7C3AED" />
        <Text style={{ marginLeft: 8, fontSize: 15, fontWeight: "600", color: "#6A2BEA" }}>Location</Text>
      </Pressable>
      <View className="flex-row flex-wrap" style={{ paddingHorizontal: 14, marginTop: 14, rowGap: 6 }}>
        {stickers.map((sticker) => (
          <Pressable
            key={sticker.key}
            onPress={() => onSticker(sticker.key)}
            accessibilityRole="button"
            accessibilityLabel={sticker.label}
            className="items-center justify-center rounded-2xl active:opacity-60"
            style={{ width: "16.66%", height: 64 }}
          >
            {sticker.icon ? (
              <View className="items-center justify-center rounded-full" style={{ width: 52, height: 52, backgroundColor: "#1E2235" }}>
                <Icon name={sticker.icon} size={30} color="#FFFFFF" />
              </View>
            ) : (
              <Text style={{ fontSize: 36 }}>{sticker.emoji}</Text>
            )}
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

type FilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  previewUri: string | null;
  active: FilterKey;
  onSelect: (key: FilterKey) => void;
};

export function FilterSheet({ visible, onClose, previewUri, active, onSelect }: FilterSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Filters">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
        {filters.map((filter) => {
          const selected = filter.key === active;
          return (
            <Pressable
              key={filter.key}
              onPress={() => onSelect(filter.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className="items-center"
            >
              <View
                style={{
                  width: 72,
                  height: 96,
                  borderRadius: 14,
                  overflow: "hidden",
                  borderWidth: selected ? 3 : 0,
                  borderColor: "#7C3AED",
                }}
              >
                <View style={{ flex: 1, filter: filterCss(filter.key) }}>
                  <Image source={previewUri ? { uri: previewUri } : null} contentFit="cover" style={{ flex: 1 }} />
                </View>
              </View>
              <Text
                style={{
                  marginTop: 6,
                  fontSize: 13,
                  fontWeight: selected ? "600" : "400",
                  color: selected ? "#6A2BEA" : colors.text,
                }}
              >
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}
