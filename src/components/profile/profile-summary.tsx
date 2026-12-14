import { Image, type ImageSource } from "expo-image";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { Icon, type IconName } from "@/components/icon";
import { formatCount } from "@/lib/format";
import { colors } from "@/theme/colors";

export type SummaryProfile = {
  name: string;
  username: string;
  avatar: ImageSource | null;
  cover: ImageSource;
  bio: string[];
  location?: string;
  website?: string;
  postCount: number;
  followerCount: number;
  followingCount: number;
};

export type PrimaryAction = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  /** "filled" is the purple Follow button; "soft" the grey Edit/Following one. */
  variant: "filled" | "soft";
  busy?: boolean;
};

const AVATAR_OUTER = 102;
const AVATAR_PHOTO = 95;
const COVER_HEIGHT = 110;
const SHEET_RADIUS = 11;

type ProfileSummaryProps = {
  profile: SummaryProfile;
  primaryAction: PrimaryAction;
  /** A second button next to the primary one, e.g. Message on other people's profiles. */
  secondaryAction?: PrimaryAction;
  onSharePress: () => void;
  /** Own profile only: shows the camera badge. */
  onAvatarPress?: () => void;
};

/** Cover, avatar, stats, bio and the edit/share actions. */
export function ProfileSummary({
  profile,
  primaryAction,
  secondaryAction,
  onSharePress,
  onAvatarPress,
}: ProfileSummaryProps) {
  return (
    <View>
      <Image
        source={profile.cover}
        contentFit="cover"
        style={{
          height: COVER_HEIGHT,
          borderTopLeftRadius: SHEET_RADIUS,
          borderTopRightRadius: SHEET_RADIUS,
        }}
      />

      <View
        style={{
          marginTop: -SHEET_RADIUS,
          backgroundColor: colors.surface,
          borderTopLeftRadius: SHEET_RADIUS,
          borderTopRightRadius: SHEET_RADIUS,
        }}
      >

        {/* Stats */}
        <View className="flex-row items-center" style={{ marginLeft: 128, marginRight: 3, height: 56, marginTop: 4 }}>
          <Stat value={profile.postCount} label="Posts" />
          <Divider />
          <Stat value={profile.followerCount} label="Followers" />
          <Divider />
          <Stat value={profile.followingCount} label="Following" />
        </View>

        {/* Identity and bio */}
        <View style={{ paddingHorizontal: 17, marginTop: 4 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{profile.name}</Text>
          <Text style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 1 }}>
            @{profile.username}
          </Text>
          <View style={{ marginTop: 6 }}>
            {profile.bio.map((line) => (
              <Text key={line} style={{ fontSize: 12.5, lineHeight: 16, color: colors.text }}>
                {line}
              </Text>
            ))}
          </View>
          {profile.location || profile.website ? (
            <View className="flex-row items-center" style={{ marginTop: 4 }}>
              {profile.location ? (
                <>
                  <Icon name="map-pin" size={12} color={colors.textMuted} />
                  <Text style={{ marginLeft: 6, marginRight: 22, fontSize: 11.5, color: colors.textMuted }}>
                    {profile.location}
                  </Text>
                </>
              ) : null}
              {profile.website ? (
                <>
                  <Icon name="link" size={13} color={colors.primary} />
                  <Text
                    style={{ marginLeft: 6, fontSize: 11.5, fontWeight: "600", color: colors.primary }}
                  >
                    {profile.website}
                  </Text>
                </>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Actions */}
        <View className="flex-row" style={{ paddingLeft: 14, paddingRight: 12, marginTop: 14 }}>
          <ActionButton action={primaryAction} />
          {secondaryAction ? (
            <View className="flex-1" style={{ marginLeft: 7.5 }}>
              <ActionButton action={secondaryAction} />
            </View>
          ) : null}
          <Pressable
            onPress={onSharePress}
            accessibilityRole="button"
            accessibilityLabel="Share profile"
            className="items-center justify-center active:opacity-80"
            style={{
              marginLeft: 7.5,
              width: 45,
              height: 33,
              borderRadius: 15,
              backgroundColor: "#EFEDF1",
            }}
          >
            <Icon name="share" size={17} />
          </Pressable>
        </View>
      </View>
      {/* Avatar overlapping the cover. A child of the outer view so its whole area takes touches on Android. */}
      <Pressable
        onPress={onAvatarPress}
        disabled={!onAvatarPress}
        accessibilityRole={onAvatarPress ? "button" : "image"}
        accessibilityLabel={onAvatarPress ? "Change profile photo" : `${profile.username} profile photo`}
        className="absolute items-center justify-center rounded-full"
        style={{
          top: COVER_HEIGHT - SHEET_RADIUS - 43,
          left: 12.5,
          width: AVATAR_OUTER,
          height: AVATAR_OUTER,
          backgroundColor: colors.surface,
          boxShadow: "0 2px 8px rgba(10,16,45,0.10)",
          zIndex: 1,
        }}
      >
        <Avatar source={profile.avatar} name={profile.name || profile.username} size={AVATAR_PHOTO} />
        {onAvatarPress ? (
        <View
          className="absolute items-center justify-center rounded-full"
          style={{
            left: 75,
            top: 72,
            width: 29.5,
            height: 29.5,
            backgroundColor: colors.primary,
            borderWidth: 2,
            borderColor: colors.surface,
          }}
        >
          <Icon name="camera" size={13} color="#FFFFFF" />
        </View>
        ) : null}
      </Pressable>
    </View>
  );
}

function ActionButton({ action }: { action: PrimaryAction }) {
  const filled = action.variant === "filled";
  return (
    <Pressable
      onPress={action.onPress}
      disabled={action.busy}
      accessibilityRole="button"
      className="flex-1 flex-row items-center justify-center active:opacity-80"
      style={{ height: 33, borderRadius: 15, backgroundColor: filled ? colors.primary : "#EEEEF4" }}
    >
      {action.busy ? (
        <ActivityIndicator size="small" color={filled ? "#FFFFFF" : colors.text} />
      ) : (
        <>
          {action.icon ? <Icon name={action.icon} size={16} color={filled ? "#FFFFFF" : colors.text} /> : null}
          <Text
            style={{
              marginLeft: action.icon ? 8 : 0,
              fontSize: 14.2,
              fontWeight: "600",
              color: filled ? "#FFFFFF" : colors.text,
            }}
          >
            {action.label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1 items-center">
      <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>
        {formatCount(value)}
      </Text>
      <Text style={{ fontSize: 12, color: "#3F4356", marginTop: 2 }}>{label}</Text>
    </View>
  );
}

function Divider() {
  return <View style={{ width: 1, height: 25, backgroundColor: colors.border }} />;
}
