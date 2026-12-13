import { AuthConfig } from "convex/server";

import { env } from "./_generated/server";

export default {
  providers: [
    {
      // Clerk Frontend API URL, set with `npx convex env set CLERK_JWT_ISSUER_DOMAIN …`.
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
