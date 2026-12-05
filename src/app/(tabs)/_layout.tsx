import { Tabs } from "expo-router/tabs";

import { PicgramTabBar } from "@/components/tab-bar";
import { openCreatePost } from "@/lib/create-post";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <PicgramTabBar {...props} onCreatePress={openCreatePost} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
