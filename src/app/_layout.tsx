import "../global.css";

import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import * as Sentry from "@sentry/react-native";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { useEnsureUser } from "@/hooks/use-ensure-user";
import { useGuestMode } from "@/lib/guest-mode";

SplashScreen.preventAutoHideAsync();

// Crash and error reporting. Off without a DSN and in development builds.
// No session replay and no default PII: screens show private messages and photos.
Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: !__DEV__ && !!process.env.EXPO_PUBLIC_SENTRY_DSN,
  sendDefaultPii: false,
  tracesSampleRate: 0.2,
});

const publishableKey: string = (() => {
  const key = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!key) throw new Error("Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in .env");
  return key;
})();

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!convexUrl) throw new Error("Missing EXPO_PUBLIC_CONVEX_URL in .env.local");
const convex = new ConvexReactClient(convexUrl, { unsavedChangesWarning: false });

function RootLayout() {
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <RootNavigator />
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

export default Sentry.wrap(RootLayout);

function RootNavigator() {
  const { isLoaded, isSignedIn } = useAuth();
  const isGuest = useGuestMode();
  useEnsureUser();

  // Keep the native splash visible until Clerk has restored the session.
  useEffect(() => {
    if (isLoaded) SplashScreen.hideAsync();
  }, [isLoaded]);

  if (!isLoaded) return null;

  const canBrowse = !!isSignedIn || isGuest;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={canBrowse}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Protected guard={!!isSignedIn}>
        <Stack.Screen name="edit-profile" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="create" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="post/[postId]" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="chat/[conversationId]" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="new-message" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="story/create" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="story/[authorId]" options={{ animation: "fade", contentStyle: { backgroundColor: "#000" } }} />
      </Stack.Protected>
      <Stack.Protected guard={canBrowse}>
        <Stack.Screen name="user/[username]" options={{ animation: "slide_from_right" }} />
      </Stack.Protected>
      <Stack.Screen
        name="dev-spikes"
        options={{ headerShown: true, title: "M0 spikes", presentation: "modal" }}
      />
    </Stack>
  );
}
