import { useAuth, useUser } from "@clerk/expo";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { setGuestMode } from "@/lib/guest-mode";

export default function ProfileScreen() {
  const { isSignedIn, signOut } = useAuth();
  const { user } = useUser();

  if (!isSignedIn) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-8 dark:bg-black">
        <Text className="text-center text-base text-neutral-500 dark:text-neutral-400">
          Sign in to see your profile.
        </Text>
        <Pressable
          onPress={() => {
            setGuestMode(false);
            router.replace("/sign-in");
          }}
          accessibilityRole="button"
          className="rounded-full bg-neutral-900 px-6 py-3 active:opacity-80 dark:bg-white"
        >
          <Text className="font-semibold text-white dark:text-black">Sign in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 items-center justify-center gap-2 bg-white px-8 dark:bg-black">
      <Text className="text-lg font-semibold text-neutral-900 dark:text-white">
        {user?.fullName ?? "Signed in"}
      </Text>
      <Text className="text-base text-neutral-500 dark:text-neutral-400">
        {user?.primaryEmailAddress?.emailAddress}
      </Text>
      <Pressable
        onPress={() => signOut()}
        accessibilityRole="button"
        className="mt-4 rounded-full border border-neutral-300 px-6 py-3 active:opacity-80 dark:border-neutral-700"
      >
        <Text className="font-semibold text-neutral-900 dark:text-white">Sign out</Text>
      </Pressable>
    </View>
  );
}
