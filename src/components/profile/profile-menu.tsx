import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { Icon, type IconName } from "@/components/icon";
import { colors } from "@/theme/colors";

const DANGER = "#E5383B";
const GROUP_BG = "#F5F4FA";

type ProfileMenuProps = {
  visible: boolean;
  name: string;
  username: string;
  avatarUrl: string | null;
  deleting: boolean;
  onClose: () => void;
  onEditProfile: () => void;
  onShareProfile: () => void;
  onSignOut: () => void;
  onPrivacyPolicy: () => void;
  onTermsOfService: () => void;
  onDeleteAccount: () => void;
};

/** Bottom sheet behind the profile's settings button. */
export function ProfileMenu(props: ProfileMenuProps) {
  const insets = useSafeAreaInsets();
  const { visible, name, username, avatarUrl, deleting, onClose } = props;

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        className="flex-1"
        style={{ backgroundColor: "rgba(10,16,45,0.4)" }}
        onPress={deleting ? undefined : onClose}
        accessibilityLabel="Close menu"
      />
      <View
        style={{
          backgroundColor: colors.surface,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingTop: 10,
          paddingHorizontal: 16,
          paddingBottom: insets.bottom + 16,
        }}
      >
        <View className="self-center rounded-full" style={{ width: 38, height: 4, backgroundColor: "#DCDDE6" }} />

        <View className="flex-row items-center" style={{ marginTop: 18, marginBottom: 18, paddingHorizontal: 4 }}>
          <Avatar source={avatarUrl ? { uri: avatarUrl } : null} name={name || username} size={52} />
          <View className="flex-1" style={{ marginLeft: 14 }}>
            <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>
              {name || username}
            </Text>
            <Text numberOfLines={1} style={{ marginTop: 2, fontSize: 14, color: colors.textMuted }}>
              @{username}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            disabled={deleting}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="items-center justify-center rounded-full active:opacity-60"
            style={{ width: 34, height: 34, backgroundColor: GROUP_BG }}
          >
            <Icon name="x" size={18} color={colors.text} />
          </Pressable>
        </View>

        <Group>
          <Row icon="pencil" label="Edit profile" onPress={props.onEditProfile} disabled={deleting} />
          <Divider />
          <Row icon="share" label="Share profile" onPress={props.onShareProfile} disabled={deleting} />
        </Group>

        <Group style={{ marginTop: 12 }}>
          <Row icon="shield" label="Privacy policy" onPress={props.onPrivacyPolicy} disabled={deleting} />
          <Divider />
          <Row icon="file-text" label="Terms of service" onPress={props.onTermsOfService} disabled={deleting} />
        </Group>

        <Group style={{ marginTop: 12 }}>
          <Row icon="log-out" label="Sign out" onPress={props.onSignOut} disabled={deleting} chevron={false} />
        </Group>

        <Text
          style={{
            marginTop: 22,
            marginBottom: 8,
            marginLeft: 6,
            fontSize: 12.5,
            fontWeight: "600",
            letterSpacing: 0.6,
            color: colors.textMuted,
          }}
        >
          DANGER ZONE
        </Text>
        <Group style={{ backgroundColor: "#FDF1F1" }}>
          <Row
            icon="trash"
            label="Delete account"
            detail="Permanently removes your profile, posts, stories and messages"
            onPress={props.onDeleteAccount}
            disabled={deleting}
            busy={deleting}
            tone="danger"
            chevron={false}
          />
        </Group>
      </View>
    </Modal>
  );
}

function Group({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[{ backgroundColor: GROUP_BG, borderRadius: 18, overflow: "hidden" }, style]}>{children}</View>;
}

function Divider() {
  return <View style={{ height: 1, marginLeft: 62, backgroundColor: "#E8E7F0" }} />;
}

type RowProps = {
  icon: IconName;
  label: string;
  detail?: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: "default" | "danger";
  chevron?: boolean;
};

function Row({ icon, label, detail, onPress, disabled, busy, tone = "default", chevron = true }: RowProps) {
  const danger = tone === "danger";
  const color = danger ? DANGER : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      className="flex-row items-center active:opacity-60"
      style={{ minHeight: 58, paddingVertical: 10, paddingHorizontal: 12 }}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{ width: 36, height: 36, backgroundColor: danger ? "#FBDADA" : colors.surface }}
      >
        <Icon name={icon} size={19} color={color} />
      </View>
      <View className="flex-1" style={{ marginLeft: 14 }}>
        <Text style={{ fontSize: 15.5, fontWeight: danger ? "600" : "500", color }}>{label}</Text>
        {detail ? (
          <Text style={{ marginTop: 2, fontSize: 12.5, lineHeight: 17, color: danger ? "#B4474A" : colors.textMuted }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {busy ? (
        <ActivityIndicator color={color} />
      ) : chevron ? (
        <Icon name="chevron-right" size={18} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}
