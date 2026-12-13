import { Image } from "expo-image";
import { useState } from "react";
import { FlatList, Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ChatImage } from "@/components/chat/message-row";

type ImageViewerProps = {
  images: ChatImage[];
  startIndex: number;
  onClose: () => void;
};

/** Full-screen, swipeable photos from one message. */
export function ImageViewer({ images, startIndex, onClose }: ImageViewerProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1" style={{ backgroundColor: "#000000" }}>
        <FlatList
          data={images}
          horizontal
          pagingEnabled
          initialScrollIndex={startIndex}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, i) => String(i)}
          onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <Image
              source={item.url ? { uri: item.url } : null}
              contentFit="contain"
              style={{ width, height }}
            />
          )}
        />
        <View
          className="absolute flex-row items-center"
          style={{ top: insets.top + 8, left: 0, right: 0, paddingHorizontal: 18 }}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={12}
            className="items-center justify-center rounded-full active:opacity-70"
            style={{ width: 38, height: 38, backgroundColor: "rgba(255,255,255,0.16)" }}
          >
            <Text style={{ fontSize: 20, lineHeight: 22, color: "#FFFFFF" }}>✕</Text>
          </Pressable>
          {images.length > 1 ? (
            <Text style={{ marginLeft: "auto", fontSize: 15, fontWeight: "600", color: "#FFFFFF" }}>
              {index + 1}/{images.length}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
