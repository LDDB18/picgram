import { ConvexError } from "convex/values";

export const LIMITS = {
  usernameMin: 3,
  usernameMax: 30,
  nameMax: 50,
  bioMax: 150,
  websiteMax: 100,
  locationMax: 50,
  captionMax: 2200,
  commentMax: 500,
  messageMax: 2000,
  messageImagesMax: 10,
  conversationsMax: 100,
  mediaMin: 1,
  mediaMax: 10,
  imageBytesMax: 10 * 1024 * 1024,
  videoBytesMax: 50 * 1024 * 1024,
  videoDurationMsMax: 60_000,
  storySlidesMax: 10,
  storyOverlaysMax: 30,
  storyTextMax: 200,
  storyLifetimeMs: 24 * 60 * 60 * 1000,
  storyTrayMax: 100,
  backfillPosts: 20,
  batchSize: 100,
} as const;

export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "INVALID_ARGUMENT"
  | "USERNAME_TAKEN"
  | "UNAVAILABLE";

export function fail(code: ErrorCode, message: string): never {
  throw new ConvexError({ code, message });
}

export function cleanText(value: string, max: number, field: string): string {
  const text = value.trim();
  if (text.length > max) fail("INVALID_ARGUMENT", `${field} must be ${max} characters or fewer.`);
  return text;
}
