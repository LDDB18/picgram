import { Image } from "expo-image";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { formatDuration } from "@/lib/format";
import type { GridPost } from "@/lib/mock-profile";
import { colors } from "@/theme/colors";

export type ProfileTab = "posts" | "reels" | "saved";

const tabs: { key: ProfileTab; icon: IconName; label: string }[] = [
  { key: "posts", icon: "grid", label: "Posts" },
  { key: "reels", icon: "play-circle", label: "Videos" },
  { key: "saved", icon: "bookmark", label: "Saved" },
];

type ProfileTabsProps = {
  active: ProfileTab;
  onChange: (tab: ProfileTab) => void;
};

export function ProfileTabs({ active, onChange }: ProfileTabsProps) {
  return (
    <View
      className="flex-row"
      style={{ marginHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "#E8E8F0" }}
    >
      {tabs.map((tab) => {
        const focused = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            className="flex-1 items-center justify-center"
            style={{ height: 39 }}
          >
            <Icon name={tab.icon} size={22} color={focused ? colors.primary : colors.text} />
            {focused ? (
              <View
                className="absolute rounded-full"
                style={{ bottom: -1, width: 104, height: 2.5, backgroundColor: colors.primary }}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const GAP = 3;
const SIDE = 3;
const CORNER = 7;
// The design's middle column is a little narrower than the outer two.
const MIDDLE_RATIO = 0.94;
// The first row is taller than the rest, as in the design.
const FIRST_ROW_ASPECT = 1.245;
const ROW_ASPECT = 1.54;

type PostGridProps = {
  posts: GridPost[];
  emptyLabel: string;
  onPostPress?: (id: string) => void;
};

export function PostGrid({ posts, emptyLabel, onPostPress }: PostGridProps) {
  const { width } = useWindowDimensions();
  const inner = width - 2 * SIDE - 2 * GAP;
  const middle = (inner * MIDDLE_RATIO) / (2 + MIDDLE_RATIO);
  const outer = (inner - middle) / 2;

  if (posts.length === 0) {
    return (
      <View className="items-center" style={{ paddingVertical: 48 }}>
        <Text style={{ fontSize: 13, color: colors.textMuted }}>{emptyLabel}</Text>
      </View>
    );
  }

  const rows: GridPost[][] = [];
  for (let i = 0; i < posts.length; i += 3) rows.push(posts.slice(i, i + 3));

  return (
    <View style={{ paddingHorizontal: SIDE, gap: GAP }}>
      {rows.map((row, rowIndex) => (
        <View key={row[0].id} className="flex-row" style={{ gap: GAP }}>
          {row.map((post, colIndex) => {
            const height = outer / (rowIndex === 0 ? FIRST_ROW_ASPECT : ROW_ASPECT);
            return (
              <Pressable
                key={post.id}
                onPress={onPostPress ? () => onPostPress(post.id) : undefined}
                accessibilityRole="imagebutton"
                accessibilityLabel={post.kind === "video" ? "Video post" : "Photo post"}
                style={{
                  width: colIndex === 1 ? middle : outer,
                  height,
                  overflow: "hidden",
                  borderTopLeftRadius: rowIndex === 0 && colIndex === 0 ? CORNER : 0,
                  borderTopRightRadius: rowIndex === 0 && colIndex === 2 ? CORNER : 0,
                  backgroundColor: colors.border,
                }}
              >
                <Image source={post.thumbnail} contentFit="cover" style={{ flex: 1 }} />
                {post.kind === "video" ? (
                  <View
                    className="absolute flex-row items-center rounded-full"
                    style={{
                      right: 7,
                      bottom: 5.5,
                      height: 19,
                      paddingHorizontal: 7,
                      backgroundColor: "rgba(10,12,20,0.55)",
                    }}
                  >
                    <Icon name="play" size={11} color="#FFFFFF" />
                    <Text style={{ marginLeft: 4, color: "#FFFFFF", fontSize: 11.5, fontWeight: "500" }}>
                      {formatDuration(post.durationMs ?? 0)}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
