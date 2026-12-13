import type { Infer } from "convex/values";

import type { MutationCtx } from "../_generated/server";
import type { mediaValidator } from "../schema";
import { fail, LIMITS } from "./validation";

/** Checks an uploaded item against the stored file metadata, not what the client says. */
export async function assertValidMedia(ctx: MutationCtx, item: Infer<typeof mediaValidator>) {
  const file = await ctx.db.system.get("_storage", item.storageId);
  if (!file) fail("INVALID_ARGUMENT", "An uploaded file is missing. Try again.");
  const type = file.contentType ?? "";
  if (item.kind === "image") {
    if (!type.startsWith("image/")) fail("INVALID_ARGUMENT", "That file isn't an image.");
    if (file.size > LIMITS.imageBytesMax) fail("INVALID_ARGUMENT", "Photos must be under 10 MB.");
  } else {
    if (!type.startsWith("video/")) fail("INVALID_ARGUMENT", "That file isn't a video.");
    if (file.size > LIMITS.videoBytesMax) fail("INVALID_ARGUMENT", "Videos must be under 50 MB.");
    if ((item.durationMs ?? 0) > LIMITS.videoDurationMsMax + 500) {
      fail("INVALID_ARGUMENT", "Videos can be up to 60 seconds long.");
    }
  }
  if (item.thumbStorageId) {
    const thumb = await ctx.db.system.get("_storage", item.thumbStorageId);
    if (!thumb?.contentType?.startsWith("image/")) fail("INVALID_ARGUMENT", "Invalid video thumbnail.");
  }
}
