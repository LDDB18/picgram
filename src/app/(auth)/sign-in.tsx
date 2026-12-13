import { isClerkAPIResponseError } from "@clerk/expo";
import { useSignInWithGoogle } from "@clerk/expo/google";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { setGuestMode } from "@/lib/guest-mode";

const background = require("../../../assets/images/auth-demo-img.png");
const logo = require("../../../assets/images/picgram-logo.svg");
const backArrow = require("../../../assets/images/back-arrow.svg");
const googleG = require("../../../assets/images/google-g.svg");

export default function SignInScreen() {
  const insets = useSafeAreaInsets();

  const { startGoogleAuthenticationFlow } = useSignInWithGoogle();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleGoogle = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      // Handles both sign-in and sign-up with the same Google account.
      const { createdSessionId, setActive } = await startGoogleAuthenticationFlow();
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        setGuestMode(false);
        router.replace("/home");
      }
    } catch (err: unknown) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "SIGN_IN_CANCELLED" || code === "-5") return;
      const message = isClerkAPIResponseError(err)
        ? (err.errors[0]?.longMessage ?? err.errors[0]?.message)
        : err instanceof Error
          ? err.message
          : undefined;
      console.warn("Google sign-in failed", err);
      Alert.alert("Sign-in failed", message ?? "Please try again.");
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSkip = () => {
    setGuestMode(true);
    router.replace("/home");
  };

  return (
    <View className="flex-1 bg-black">
      <StatusBar style="light" />

      <Image
        source={background}
        contentFit="cover"
        contentPosition={{ left: "18%", top: "50%" }}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />

      {/* Darken the top for the title and the bottom for the actions. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundImage:
            "linear-gradient(to bottom, rgba(38,84,160,0.92) 0%, rgba(62,110,180,0.7) 22%, rgba(120,120,170,0.25) 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.35) 78%, rgba(20,14,10,0.75) 100%)",
        }}
      />

      <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <Pressable
          onPress={() => router.canGoBack() && router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="h-10 w-10 items-start justify-center"
          style={{ marginLeft: 26, marginTop: 40 }}
        >
          <Image source={backArrow} style={{ width: 30, height: 30 }} />
        </Pressable>

        <View className="items-center" style={{ marginTop: 52 }}>
          <Image source={logo} style={{ width: 92, height: 50 }} contentFit="contain" />

          <View style={{ marginTop: 0 }}>
            <Text
              className="text-white"
              style={{ fontSize: 56, fontWeight: "600", letterSpacing: -0.5 }}
            >
              Picgram
            </Text>
            <View
              className="absolute rounded-full bg-[#E5262B]"
              style={{ width: 10, height: 10, top: 17, right: 60 }}
            />
          </View>

          <Text className="text-white/90" style={{ marginTop: 20, fontSize: 22, fontWeight: "400" }}>
            Capture. Share. Discover.
          </Text>
        </View>

        <View className="flex-1" />

        <View className="items-center px-8" style={{ marginBottom: 40 }}>
          <Pressable
            onPress={handleGoogle}
            disabled={isSigningIn}
            accessibilityRole="button"
            accessibilityState={{ busy: isSigningIn }}
            className="w-full flex-row items-center justify-center rounded-full bg-white active:opacity-80"
            style={{
              height: 70,
              boxShadow: "0 6px 20px rgba(0,0,0,0.25)",
            }}
          >
            {isSigningIn ? (
              <ActivityIndicator color="#23263B" />
            ) : (
              <Image source={googleG} style={{ width: 28, height: 28 }} />
            )}
            <Text className="ml-3 text-[#23263B]" style={{ fontSize: 20, fontWeight: "600" }}>
              Continue with Google
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/email")}
            disabled={isSigningIn}
            accessibilityRole="button"
            className="mt-4 w-full items-center justify-center rounded-full border-2 border-white/90 active:opacity-80"
            style={{ height: 70 }}
          >
            <Text className="text-white" style={{ fontSize: 20, fontWeight: "600" }}>
              Continue with email
            </Text>
          </Pressable>

          <Pressable onPress={handleSkip} hitSlop={10} accessibilityRole="button" style={{ marginTop: 36 }}>
            <Text
              className="text-white underline"
              style={{ fontSize: 20, fontWeight: "500" }}
            >
              Sign in later
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
