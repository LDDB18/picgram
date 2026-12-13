import { isClerkAPIResponseError, useSignIn, useSignUp } from "@clerk/expo";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { setGuestMode } from "@/lib/guest-mode";

const backArrow = require("../../../assets/images/back-arrow.svg");

type Mode = "signIn" | "signUp";
/** credentials: email + password. code: a 6-digit code emailed by Clerk. */
type Step = "credentials" | "code";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function clerkErrorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (isClerkAPIResponseError(error)) {
    return error.errors[0]?.longMessage ?? error.errors[0]?.message ?? fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** "jane.doe+x@mail.com" → "janedoex1234": Clerk usernames allow [a-z0-9_-]. */
function usernameFromEmail(email: string): string {
  const base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20) || "user";
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${base.length < 3 ? `${base}user` : base}${suffix}`;
}

/** Email + password sign-in and sign-up. New accounts confirm their address with an emailed code. */
export default function EmailAuthScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();

  const [mode, setMode] = useState<Mode>("signIn");
  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedEmail = email.trim();
  const isSignUp = mode === "signUp";
  const isCodeStep = step === "code";
  const credentialsValid =
    EMAIL_PATTERN.test(trimmedEmail) && password.length >= (isSignUp ? MIN_PASSWORD_LENGTH : 1);
  const canSubmit = !busy && (isCodeStep ? code.length === 6 : credentialsValid);

  const finish = () => {
    setGuestMode(false);
    router.replace("/home");
  };

  const run = async (task: () => Promise<void>, fallback?: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      console.warn("Email auth failed", err);
      setError(clerkErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  /** Completes the sign-in, or asks for the emailed code when Clerk wants a second check. */
  const continueSignIn = async () => {
    if (signIn.status === "complete") {
      const { error: finalizeError } = await signIn.finalize();
      if (finalizeError) throw finalizeError;
      finish();
      return;
    }
    // New device ("client trust") or email-code two-step: Clerk emails a code.
    const canUseEmailCode =
      signIn.status === "needs_client_trust" ||
      (signIn.status === "needs_second_factor" &&
        signIn.supportedSecondFactors.some((factor) => factor.strategy === "email_code"));
    if (!canUseEmailCode) {
      throw new Error("This account needs a verification step the app doesn't support yet.");
    }
    const { error: sendError } = await signIn.mfa.sendEmailCode();
    if (sendError) throw sendError;
    setStep("code");
  };

  const continueSignUp = async () => {
    // The Clerk instance may require a username; derive one the user can change later.
    if (signUp.status === "missing_requirements" && signUp.missingFields.includes("username")) {
      const { error: updateError } = await signUp.update({ username: usernameFromEmail(trimmedEmail) });
      if (updateError) throw updateError;
    }
    if (signUp.status !== "complete") {
      throw new Error(`Sign-up still needs: ${signUp.missingFields.join(", ") || "more information"}.`);
    }
    const { error: finalizeError } = await signUp.finalize();
    if (finalizeError) throw finalizeError;
    finish();
  };

  const submitCredentials = () =>
    run(async () => {
      if (isSignUp) {
        const { error: createError } = await signUp.password({ emailAddress: trimmedEmail, password });
        if (createError) throw createError;
        const { error: sendError } = await signUp.verifications.sendEmailCode();
        if (sendError) throw sendError;
        setStep("code");
        return;
      }
      const { error: passwordError } = await signIn.password({ emailAddress: trimmedEmail, password });
      if (passwordError) throw passwordError;
      await continueSignIn();
    });

  const submitCode = () =>
    run(async () => {
      if (isSignUp) {
        const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code });
        if (verifyError) throw verifyError;
        await continueSignUp();
        return;
      }
      const { error: verifyError } = await signIn.mfa.verifyEmailCode({ code });
      if (verifyError) throw verifyError;
      await continueSignIn();
    }, "That code didn't work. Try again.");

  const resendCode = () =>
    run(async () => {
      const { error: sendError } = isSignUp
        ? await signUp.verifications.sendEmailCode()
        : await signIn.mfa.sendEmailCode();
      if (sendError) throw sendError;
    });

  const startOver = async () => {
    await Promise.all([signIn.reset(), signUp.reset()]);
    setCode("");
    setError(null);
    setStep("credentials");
  };

  const switchMode = () => {
    setMode(isSignUp ? "signIn" : "signUp");
    setError(null);
  };

  const title = isCodeStep ? "Check your inbox" : isSignUp ? "Create your account" : "Welcome back";
  const subtitle = isCodeStep
    ? `Enter the 6-digit code we sent to ${trimmedEmail}.`
    : isSignUp
      ? "Sign up with your email and a password."
      : "Sign in with your email and password.";

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-[#14161F]">
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-8"
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
      >
        <Pressable
          onPress={() => (isCodeStep ? startOver() : router.back())}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="h-10 w-10 items-start justify-center"
          style={{ marginTop: 40 }}
        >
          <Image source={backArrow} style={{ width: 30, height: 30 }} />
        </Pressable>

        <Text className="text-white" style={{ marginTop: 32, fontSize: 32, fontWeight: "600" }}>
          {title}
        </Text>
        <Text className="text-white/70" style={{ marginTop: 10, fontSize: 16, lineHeight: 22 }}>
          {subtitle}
        </Text>

        {isCodeStep ? (
          <TextInput
            key="code"
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, 6))}
            onSubmitEditing={submitCode}
            placeholder="123456"
            placeholderTextColor="rgba(255,255,255,0.3)"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            editable={!busy}
            className="rounded-2xl bg-white/10 px-5 text-center text-white"
            style={{ marginTop: 32, height: 64, fontSize: 28, letterSpacing: 10 }}
          />
        ) : (
          <View style={{ marginTop: 32, gap: 14 }}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor="rgba(255,255,255,0.4)"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              autoFocus
              editable={!busy}
              className="rounded-2xl bg-white/10 px-5 text-white"
              style={{ height: 60, fontSize: 18 }}
            />
            <View className="flex-row items-center rounded-2xl bg-white/10" style={{ height: 60 }}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={submitCredentials}
                placeholder={isSignUp ? `Password (${MIN_PASSWORD_LENGTH}+ characters)` : "Password"}
                placeholderTextColor="rgba(255,255,255,0.4)"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                textContentType={isSignUp ? "newPassword" : "password"}
                returnKeyType="go"
                editable={!busy}
                className="flex-1 px-5 text-white"
                style={{ height: 60, fontSize: 18 }}
              />
              <Pressable
                onPress={() => setShowPassword((shown) => !shown)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                className="px-5"
              >
                <Text className="text-white/70" style={{ fontSize: 15, fontWeight: "500" }}>
                  {showPassword ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {error ? (
          <Text className="text-[#FF6B6B]" style={{ marginTop: 12, fontSize: 15 }}>
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={isCodeStep ? submitCode : submitCredentials}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: !canSubmit }}
          className="items-center justify-center rounded-full bg-white active:opacity-80"
          style={{ marginTop: 24, height: 60, opacity: canSubmit || busy ? 1 : 0.5 }}
        >
          {busy ? (
            <ActivityIndicator color="#23263B" />
          ) : (
            <Text className="text-[#23263B]" style={{ fontSize: 18, fontWeight: "600" }}>
              {isCodeStep ? "Verify" : isSignUp ? "Create account" : "Sign in"}
            </Text>
          )}
        </Pressable>

        {isCodeStep ? (
          <View className="flex-row justify-center" style={{ marginTop: 24, gap: 24 }}>
            <Pressable onPress={resendCode} disabled={busy} hitSlop={8} accessibilityRole="button">
              <Text className="text-white underline" style={{ fontSize: 15 }}>
                Resend code
              </Text>
            </Pressable>
            <Pressable onPress={startOver} disabled={busy} hitSlop={8} accessibilityRole="button">
              <Text className="text-white underline" style={{ fontSize: 15 }}>
                Start over
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={switchMode}
            disabled={busy}
            hitSlop={8}
            accessibilityRole="button"
            className="items-center"
            style={{ marginTop: 24 }}
          >
            <Text className="text-white/80" style={{ fontSize: 15 }}>
              {isSignUp ? "Already have an account? " : "New to Picgram? "}
              <Text className="text-white underline" style={{ fontWeight: "600" }}>
                {isSignUp ? "Sign in" : "Create one"}
              </Text>
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
