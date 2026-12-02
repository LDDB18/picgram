import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";

export default function HomeScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-white px-6 dark:bg-black">
      <Text className="text-2xl font-semibold text-black dark:text-white">Picgram</Text>
      <Text className="text-center text-neutral-500 dark:text-neutral-400">
        If this screen is white in light mode and black in dark mode, NativeWind works.
      </Text>
      <Link href="/dev-spikes" asChild>
        <Pressable className="rounded-full bg-black px-5 py-3 active:opacity-80 dark:bg-white">
          <Text className="font-medium text-white dark:text-black">Open M0 spikes</Text>
        </Pressable>
      </Link>
    </View>
  );
}
