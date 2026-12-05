import { useSyncExternalStore } from "react";

// In-memory "Sign in later" flag. Not persisted: a relaunch shows sign-in again.
let isGuest = false;
const listeners = new Set<() => void>();

export function setGuestMode(value: boolean) {
  isGuest = value;
  listeners.forEach((listener) => listener());
}

export function useGuestMode() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => isGuest,
  );
}
