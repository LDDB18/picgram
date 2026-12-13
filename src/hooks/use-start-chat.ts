import { useMutation } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { errorMessage } from "@/lib/errors";

/** Opens (creating if needed) the 1:1 chat with a user. */
export function useStartChat() {
  const open = useMutation(api.messages.open);
  const [starting, setStarting] = useState(false);

  const startChat = async (userId: Id<"users">, options: { replace?: boolean } = {}) => {
    if (starting) return;
    setStarting(true);
    try {
      const conversationId = await open({ userId });
      const href = { pathname: "/chat/[conversationId]", params: { conversationId } } as const;
      if (options.replace) router.replace(href);
      else router.push(href);
    } catch (error) {
      Alert.alert("Couldn't open chat", errorMessage(error));
    } finally {
      setStarting(false);
    }
  };

  return { startChat, starting };
}
