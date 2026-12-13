import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { formatClock } from "@/lib/format";
import { colors } from "@/theme/colors";

export type ChatImage = { url: string | null; width: number; height: number };

export type ChatMessage = {
  _id: string;
  sentAt: number;
  text: string;
  mine: boolean;
  images: ChatImage[];
};

type MessageRowProps = {
  message: ChatMessage;
  /** Day chip shown above the message when it starts a new day. */
  dayLabel: string | null;
  /** Received messages show the avatar on the last message of a run. */
  showAvatar: boolean;
  /** True when the next (newer) message is from the same sender, so the gap is tighter. */
  groupedWithNext: boolean;
  /** The other person has read this message. */
  read: boolean;
  /** "Seen · 10:41" under the newest message the other person has read. */
  seenLabel: string | null;
  other: { avatarUrl: string | null; name: string };
  maxWidth: number;
  onImagePress: (images: ChatImage[], index: number) => void;
};

const AVATAR = 34;
const SENT_GRADIENT = "linear-gradient(120deg, #7A3CF3 0%, #5B2DE6 100%)";
const RECEIVED_BG = "#F0EFF5";

export const MessageRow = memo(function MessageRow({
  message,
  dayLabel,
  showAvatar,
  groupedWithNext,
  read,
  seenLabel,
  other,
  maxWidth,
  onImagePress,
}: MessageRowProps) {
  const time = formatClock(message.sentAt);
  const hasImages = message.images.length > 0;

  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: groupedWithNext ? 5 : 14 }}>
      {dayLabel ? (
        <View className="items-center" style={{ marginBottom: 14, marginTop: 4 }}>
          <View style={{ paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, backgroundColor: "#EEEAFB" }}>
            <Text style={{ fontSize: 12.5, fontWeight: "500", color: colors.text }}>{dayLabel}</Text>
          </View>
        </View>
      ) : null}

      <View className="flex-row items-end" style={{ justifyContent: message.mine ? "flex-end" : "flex-start" }}>
        {!message.mine ? (
          <View style={{ width: AVATAR, marginRight: 8 }}>
            {showAvatar ? (
              <Avatar source={other.avatarUrl ? { uri: other.avatarUrl } : null} name={other.name} size={AVATAR} />
            ) : null}
          </View>
        ) : null}

        <View style={{ maxWidth, alignItems: message.mine ? "flex-end" : "flex-start" }}>
          {hasImages ? (
            <ImageBlock images={message.images} maxWidth={maxWidth} onPress={onImagePress} />
          ) : null}

          {message.text ? (
            message.mine ? (
              <View
                style={{
                  marginTop: hasImages ? 5 : 0,
                  borderRadius: 22,
                  paddingHorizontal: 16,
                  paddingTop: 10,
                  paddingBottom: 7,
                  backgroundImage: SENT_GRADIENT,
                  backgroundColor: colors.primary,
                }}
              >
                <Text style={{ fontSize: 15.5, lineHeight: 21, color: "#FFFFFF" }}>{message.text}</Text>
                <View className="flex-row items-center" style={{ alignSelf: "flex-end", marginTop: 2 }}>
                  <Text style={{ fontSize: 11.5, color: "rgba(255,255,255,0.82)" }}>{time}</Text>
                  <View style={{ marginLeft: 4 }}>
                    <Icon name={read ? "check-check" : "check"} size={15} color="rgba(255,255,255,0.9)" />
                  </View>
                </View>
              </View>
            ) : (
              <View className="flex-row items-end" style={{ marginTop: hasImages ? 5 : 0 }}>
                <View
                  style={{
                    flexShrink: 1,
                    borderRadius: 22,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    backgroundColor: RECEIVED_BG,
                  }}
                >
                  <Text style={{ fontSize: 15.5, lineHeight: 21, color: colors.text }}>{message.text}</Text>
                </View>
                <Text style={{ marginLeft: 10, marginBottom: 2, fontSize: 11.5, color: colors.textMuted }}>
                  {time}
                </Text>
              </View>
            )
          ) : (
            // Photo-only messages show the time under the photos.
            <View className="flex-row items-center" style={{ marginTop: 5 }}>
              <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{time}</Text>
              {message.mine ? (
                <View style={{ marginLeft: 4 }}>
                  <Icon name={read ? "check-check" : "check"} size={15} color={colors.primary} />
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>

      {seenLabel ? (
        <Text style={{ alignSelf: "flex-end", marginTop: 6, fontSize: 12, color: colors.textMuted }}>{seenLabel}</Text>
      ) : null}
    </View>
  );
});

function ImageBlock({
  images,
  maxWidth,
  onPress,
}: {
  images: ChatImage[];
  maxWidth: number;
  onPress: (images: ChatImage[], index: number) => void;
}) {
  if (images.length === 1) {
    const image = images[0];
    const aspect = Math.min(1.6, Math.max(0.7, image.width / Math.max(1, image.height)));
    const width = maxWidth;
    return (
      <Pressable onPress={() => onPress(images, 0)} accessibilityRole="imagebutton" accessibilityLabel="Photo">
        <Image
          source={image.url ? { uri: image.url } : null}
          contentFit="cover"
          transition={150}
          style={{ width, height: width / aspect, borderRadius: 18, backgroundColor: colors.border }}
        />
      </Pressable>
    );
  }

  // Two or three tiles in a row; a "+N" badge on the third when there are more.
  const visible = images.slice(0, 3);
  const gap = 5;
  const tile = (maxWidth - gap * (visible.length - 1)) / visible.length;
  const hidden = images.length - visible.length;
  return (
    <View className="flex-row" style={{ gap }}>
      {visible.map((image, index) => (
        <Pressable
          key={index}
          onPress={() => onPress(images, index)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Photo ${index + 1} of ${images.length}`}
        >
          <Image
            source={image.url ? { uri: image.url } : null}
            contentFit="cover"
            transition={150}
            style={{ width: tile, height: tile * 1.05, borderRadius: 14, backgroundColor: colors.border }}
          />
          {hidden > 0 && index === visible.length - 1 ? (
            <View
              className="absolute items-center justify-center rounded-full"
              style={{ right: 8, bottom: 8, minWidth: 34, height: 30, paddingHorizontal: 8, backgroundColor: "rgba(10,16,45,0.7)" }}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#FFFFFF" }}>+{hidden}</Text>
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}
