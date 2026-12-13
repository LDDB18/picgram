import { mutation } from "./_generated/server";
import { requireUser } from "./lib/auth";

/** Short-lived URL the client POSTs one file to. Only signed-in users may upload. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});
