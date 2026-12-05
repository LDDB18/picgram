import { StatusBar } from "expo-status-bar";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HomeHeader } from "@/components/home/home-header";
import { PostCard } from "@/components/home/post-card";
import { StoriesRow } from "@/components/home/stories-row";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { openCreatePost } from "@/lib/create-post";
import { posts, stories } from "@/lib/mock-feed";
import { colors } from "@/theme/colors";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <StatusBar style="dark" />
      <HomeHeader onCreatePress={openCreatePost} />

      <FlatList
        data={posts}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={
          <View style={{ paddingTop: 5, paddingBottom: 17 }}>
            <StoriesRow stories={stories} />
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}
