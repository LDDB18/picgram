import * as WebBrowser from "expo-web-browser";
import { Alert } from "react-native";

import { colors } from "@/theme/colors";

/** Hosted legal pages. Set the URLs in .env; the Play Store needs the privacy policy one. */
export const legalLinks = {
  privacy: { title: "Privacy policy", url: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL },
  terms: { title: "Terms of service", url: process.env.EXPO_PUBLIC_TERMS_URL },
} as const;

/** Opens a legal page in an in-app browser tab. */
export async function openLegalPage(key: keyof typeof legalLinks) {
  const { title, url } = legalLinks[key];
  if (!url) {
    Alert.alert(title, "This page isn't available yet.");
    return;
  }
  try {
    await WebBrowser.openBrowserAsync(url, { toolbarColor: colors.surface, controlsColor: colors.primary });
  } catch {
    Alert.alert(title, "Couldn't open the page. Check your connection and try again.");
  }
}
