import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

import { Icon } from "@/components/icon";
import { formatCount } from "@/lib/format";
import type { Profile } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

const AVATAR_OUTER = 102;
const AVATAR_PHOTO = 95;
const COVER_HEIGHT = 110;
const SHEET_RADIUS = 11;

type ProfileSummaryProps = {
  profile: Profile;
  onEditPress: () => void;
  onSharePress: () => void;
  onAvatarPress: () => void;
};

/** Cover, avatar, stats, bio and the edit/share actions. */
export function ProfileSummary({
  profile,
  onEditPress,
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
        {/* Avatar overlapping the cover */}
        <Pressable
          onPress={onAvatarPress}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          className="absolute items-center justify-center rounded-full"
          style={{
            top: -43,
            left: 12.5,
            width: AVATAR_OUTER,
            height: AVATAR_OUTER,
            backgroundColor: colors.surface,
            boxShadow: "0 2px 8px rgba(10,16,45,0.10)",
            zIndex: 1,
          }}
        >
          <Image
            source={profile.avatar}
            contentFit="cover"
            style={{ width: AVATAR_PHOTO, height: AVATAR_PHOTO, borderRadius: AVATAR_PHOTO / 2 }}
          />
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
        </Pressable>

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
          <View className="flex-row items-center" style={{ marginTop: 4 }}>
            <Icon name="map-pin" size={12} color={colors.textMuted} />
            <Text style={{ marginLeft: 6, fontSize: 11.5, color: colors.textMuted }}>
              {profile.location}
            </Text>
            <View style={{ marginLeft: 22 }}>
              <Icon name="link" size={13} color={colors.primary} />
            </View>
            <Text
              style={{ marginLeft: 6, fontSize: 11.5, fontWeight: "600", color: colors.primary }}
            >
              {profile.website}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View className="flex-row" style={{ paddingLeft: 14, paddingRight: 12, marginTop: 14 }}>
          <Pressable
            onPress={onEditPress}
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center active:opacity-80"
            style={{ height: 33, borderRadius: 15, backgroundColor: "#EEEEF4" }}
          >
            <Icon name="pencil" size={16} />
            <Text style={{ marginLeft: 8, fontSize: 14.2, fontWeight: "600", color: colors.text }}>
              Edit profile
            </Text>
          </Pressable>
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
    </View>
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
