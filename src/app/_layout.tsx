import "../global.css";

import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="dev-spikes"
        options={{ headerShown: true, title: "M0 spikes", presentation: "modal" }}
      />
    </Stack>
  );
}
