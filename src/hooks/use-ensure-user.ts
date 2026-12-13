import { useUser } from "@clerk/expo";
import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useRef } from "react";

import { api } from "@convex/_generated/api";

/** Creates the Convex user row the first time a signed-in session reaches the backend. */
export function useEnsureUser() {
  const { isAuthenticated } = useConvexAuth();
  const { user } = useUser();
  const ensureUser = useMutation(api.users.ensureUser);
  const done = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      done.current = false;
      return;
    }
    if (done.current) return;
    done.current = true;
    ensureUser({
      name: user.fullName ?? undefined,
      imageUrl: user.imageUrl || undefined,
      usernameHint: user.username ?? user.primaryEmailAddress?.emailAddress.split("@")[0] ?? undefined,
    }).catch((error) => {
      done.current = false;
      console.warn("ensureUser failed", error);
    });
  }, [ensureUser, isAuthenticated, user]);
}
