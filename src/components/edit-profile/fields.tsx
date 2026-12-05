import { useEffect, type ReactNode } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { Icon, type IconName } from "@/components/icon";
import { colors } from "@/theme/colors";

export const formColors = {
  label: "#525A78",
  value: "#4A5070",
  inputBackground: "#F8F8FA",
  inputBorder: "#D6D8E5",
  divider: "#E6E7EF",
  accent: "#6A2BEA",
  accentSoft: "#F3EBFD",
  success: "#1F8A4C",
  successSoft: "#DDF8EA",
  danger: "#C62D3F",
};

export function FieldLabel({ children, style }: { children: string; style?: ViewStyle }) {
  return (
    <View style={style}>
      <Text style={{ fontSize: 14, lineHeight: 19, color: formColors.label }}>{children}</Text>
    </View>
  );
}

/** Rounded grey box that wraps a TextInput, with an optional leading icon and trailing slot. */
export function InputBox({
  icon,
  trailing,
  children,
  invalid,
}: {
  icon?: IconName;
  trailing?: ReactNode;
  children: ReactNode;
  invalid?: boolean;
}) {
  return (
    <View
      className="flex-row items-center"
      style={{
        marginTop: 3.5,
        height: 41,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: invalid ? formColors.danger : formColors.inputBorder,
        backgroundColor: formColors.inputBackground,
        paddingLeft: 13,
        paddingRight: 8,
      }}
    >
      {icon ? <Icon name={icon} size={19} /> : null}
      <View className="flex-1" style={{ marginLeft: icon ? 11 : 0 }}>
        {children}
      </View>
      {trailing}
    </View>
  );
}

export function StatusPill({ label }: { label: string }) {
  return (
    <View
      className="flex-row items-center rounded-full"
      style={{ height: 22, paddingHorizontal: 8, backgroundColor: formColors.successSoft }}
    >
      <Icon name="check" size={12} color={formColors.success} />
      <Text style={{ marginLeft: 4, fontSize: 12.5, color: formColors.success }}>{label}</Text>
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  return <View style={{ marginLeft: inset, height: 1, backgroundColor: formColors.divider }} />;
}

/** Tappable "label …… value ›" row used for website and location. */
export function ValueRow({
  icon,
  label,
  value,
  placeholder,
  onPress,
  style,
}: {
  style?: ViewStyle;
  icon: IconName;
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || placeholder}`}
      className="flex-row items-center active:opacity-70"
      style={[{ height: 48, paddingLeft: 3 }, style]}
    >
      <Icon name={icon} size={20} color={formColors.accent} />
      <Text style={{ marginLeft: 16, fontSize: 15.5, fontWeight: "600", color: colors.text }}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        className="flex-1 text-right"
        style={{
          marginLeft: 16,
          marginRight: 12,
          fontSize: 14.5,
          color: value ? formColors.value : colors.textMuted,
        }}
      >
        {value || placeholder}
      </Text>
      <Icon name="chevron-right" size={16} />
    </Pressable>
  );
}

const TRACK_WIDTH = 42;
const TRACK_HEIGHT = 22;
const THUMB = 18;

export function Toggle({
  value,
  onChange,
  accessibilityLabel,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  accessibilityLabel: string;
}) {
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration: 160 });
  }, [progress, value]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], ["#A9ACBD", colors.primary]),
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [2, TRACK_WIDTH - THUMB - 2]) }],
  }));

  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
    >
      <Animated.View
        style={[
          {
            width: TRACK_WIDTH,
            height: TRACK_HEIGHT,
            borderRadius: TRACK_HEIGHT / 2,
            justifyContent: "center",
          },
          trackStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              width: THUMB,
              height: THUMB,
              borderRadius: THUMB / 2,
              backgroundColor: "#FFFFFF",
              boxShadow: "0 1px 3px rgba(10,16,45,0.25)",
            },
            thumbStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}
