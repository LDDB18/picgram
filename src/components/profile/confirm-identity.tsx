import { isClerkAPIResponseError, useSession } from "@clerk/expo";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { colors } from "@/theme/colors";

const DANGER = "#E5383B";

type Step =
  | { kind: "starting" }
  | { kind: "password"; emailFactor: EmailFactor | null }
  | { kind: "code"; email: string }
  | { kind: "unsupported" };

type EmailFactor = { emailAddressId: string; safeIdentifier: string };

type ConfirmIdentityProps = {
  /** What the user is confirming, e.g. "Delete account". */
  actionLabel: string;
  /** Runs once Clerk has re-verified the user. The sheet shows a spinner until it settles. */
  onVerified: () => Promise<void>;
  onCancel: () => void;
};

function clerkMessage(error: unknown, fallback: string) {
  if (isClerkAPIResponseError(error)) return error.errors[0]?.longMessage ?? error.errors[0]?.message ?? fallback;
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Asks the signed-in user to prove it's them (password, or a code sent by email)
 * before a sensitive action. Mount it only while needed.
 */
export function ConfirmIdentity({ actionLabel, onVerified, onCancel }: ConfirmIdentityProps) {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const [step, setStep] = useState<Step>({ kind: "starting" });
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const finish = async () => {
    setBusy(true);
    try {
      await onVerified();
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async (factor: EmailFactor) => {
    if (!session) return;
    await session.prepareFirstFactorVerification({ strategy: "email_code", emailAddressId: factor.emailAddressId });
    setValue("");
    setStep({ kind: "code", email: factor.safeIdentifier });
  };

  // Start a fresh verification when the sheet opens.
  useEffect(() => {
    if (started.current || !session) return;
    started.current = true;
    (async () => {
      try {
        const verification = await session.startVerification({ level: "first_factor" });
        if (verification.status === "complete") {
          await finish();
          return;
        }
        const factors = verification.supportedFirstFactors ?? [];
        const email = factors.find((factor) => factor.strategy === "email_code");
        const emailFactor =
          email && "emailAddressId" in email
            ? { emailAddressId: email.emailAddressId, safeIdentifier: email.safeIdentifier }
            : null;
        if (factors.some((factor) => factor.strategy === "password")) setStep({ kind: "password", emailFactor });
        else if (emailFactor) await sendCode(emailFactor);
        else setStep({ kind: "unsupported" });
      } catch (err) {
        console.warn("Reverification start failed", err);
        setError(clerkMessage(err, "Couldn't start the check. Try again."));
        setStep({ kind: "unsupported" });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const submit = async () => {
    if (!session || busy || !value.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const verification =
        step.kind === "password"
          ? await session.attemptFirstFactorVerification({ strategy: "password", password: value })
          : await session.attemptFirstFactorVerification({ strategy: "email_code", code: value.trim() });
      if (verification.status === "complete") {
        await onVerified();
      } else {
        setError("Your account needs a second verification step the app doesn't support yet.");
      }
    } catch (err) {
      setError(clerkMessage(err, step.kind === "password" ? "Wrong password. Try again." : "That code didn't work."));
    } finally {
      setBusy(false);
    }
  };

  const switchToCode = async (factor: EmailFactor) => {
    setBusy(true);
    setError(null);
    try {
      await sendCode(factor);
    } catch (err) {
      setError(clerkMessage(err, "Couldn't send the code. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = !busy && (step.kind === "code" ? value.trim().length === 6 : value.length > 0);

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={busy ? undefined : onCancel}>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end">
        <Pressable
          className="flex-1"
          style={{ backgroundColor: "rgba(10,16,45,0.45)" }}
          onPress={busy ? undefined : onCancel}
          accessibilityLabel="Cancel"
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 10,
            paddingHorizontal: 20,
            paddingBottom: insets.bottom + 18,
          }}
        >
          <View className="self-center rounded-full" style={{ width: 38, height: 4, backgroundColor: "#DCDDE6" }} />

          <View
            className="items-center justify-center self-center rounded-full"
            style={{ marginTop: 22, width: 56, height: 56, backgroundColor: "#FBDADA" }}
          >
            <Icon name="lock" size={26} color={DANGER} />
          </View>
          <Text className="text-center" style={{ marginTop: 14, fontSize: 20, fontWeight: "700", color: colors.text }}>
            Confirm it&apos;s you
          </Text>
          <Text
            className="text-center"
            style={{ marginTop: 6, fontSize: 14.5, lineHeight: 20, color: colors.textMuted, paddingHorizontal: 8 }}
          >
            {step.kind === "code"
              ? `For your security, enter the 6-digit code we sent to ${step.email}.`
              : step.kind === "password"
                ? "For your security, enter your password to continue."
                : step.kind === "unsupported"
                  ? "We can't confirm your identity on this device. Sign out, sign in again, then retry."
                  : "Checking your account…"}
          </Text>

          {step.kind === "starting" ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 28 }} />
          ) : step.kind === "password" || step.kind === "code" ? (
            <TextInput
              key={step.kind}
              value={value}
              onChangeText={(text) => setValue(step.kind === "code" ? text.replace(/\D/g, "").slice(0, 6) : text)}
              onSubmitEditing={submit}
              placeholder={step.kind === "code" ? "123456" : "Password"}
              placeholderTextColor="#A3A7B8"
              secureTextEntry={step.kind === "password"}
              keyboardType={step.kind === "code" ? "number-pad" : "default"}
              autoComplete={step.kind === "code" ? "one-time-code" : "current-password"}
              textContentType={step.kind === "code" ? "oneTimeCode" : "password"}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              editable={!busy}
              className="rounded-2xl"
              style={{
                marginTop: 22,
                height: 54,
                paddingHorizontal: 18,
                backgroundColor: "#F5F4FA",
                color: colors.text,
                fontSize: step.kind === "code" ? 22 : 16,
                letterSpacing: step.kind === "code" ? 8 : 0,
                textAlign: step.kind === "code" ? "center" : "left",
              }}
            />
          ) : null}

          {error ? <Text style={{ marginTop: 10, fontSize: 14, color: DANGER }}>{error}</Text> : null}

          {step.kind === "password" && step.emailFactor ? (
            <Pressable
              onPress={() => step.emailFactor && switchToCode(step.emailFactor)}
              disabled={busy}
              hitSlop={8}
              className="self-start"
              style={{ marginTop: 12 }}
            >
              <Text style={{ fontSize: 14, fontWeight: "500", color: colors.primary }}>Email me a code instead</Text>
            </Pressable>
          ) : null}

          {step.kind === "password" || step.kind === "code" ? (
            <Pressable
              onPress={submit}
              disabled={!canSubmit}
              accessibilityRole="button"
              accessibilityState={{ busy, disabled: !canSubmit }}
              className="items-center justify-center rounded-full active:opacity-80"
              style={{ marginTop: 22, height: 52, backgroundColor: DANGER, opacity: canSubmit || busy ? 1 : 0.5 }}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#FFFFFF" }}>{actionLabel}</Text>
              )}
            </Pressable>
          ) : null}

          <Pressable
            onPress={onCancel}
            disabled={busy}
            accessibilityRole="button"
            className="items-center justify-center active:opacity-60"
            style={{ marginTop: 8, height: 46 }}
          >
            <Text style={{ fontSize: 15.5, fontWeight: "500", color: colors.text }}>Cancel</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
