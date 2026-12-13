import { Pressable, ScrollView, Text } from "react-native";

import { Icon } from "@/components/icon";
import { exploreCategories, type ExploreCategory } from "@/lib/mock-explore";
import { colors } from "@/theme/colors";

const ACTIVE_TEXT = "#6A2BEA";
const ACTIVE_BG = "#F2EAFE";

type CategoryChipsProps = {
  active: ExploreCategory;
  onChange: (category: ExploreCategory) => void;
};

export function CategoryChips({ active, onChange }: CategoryChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 11, gap: 9 }}
    >
      {exploreCategories.map((category) => {
        const selected = category.key === active;
        return (
          <Pressable
            key={category.key}
            onPress={() => onChange(category.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className="flex-row items-center rounded-full active:opacity-80"
            style={{
              height: 33.5,
              paddingLeft: 10,
              paddingRight: 11.5,
              borderWidth: 1,
              borderColor: selected ? ACTIVE_BG : "#E3E4EC",
              backgroundColor: selected ? ACTIVE_BG : colors.surface,
            }}
          >
            <Icon name={category.icon} size={14} color={selected ? ACTIVE_TEXT : colors.text} />
            <Text
              style={{
                marginLeft: 7,
                fontSize: 12.5,
                fontWeight: selected ? "500" : "400",
                color: selected ? ACTIVE_TEXT : colors.text,
              }}
            >
              {category.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
