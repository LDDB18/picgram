import { v } from "convex/values";

import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { getViewer, requireUser } from "./lib/auth";
import { avatarUrl, toPublicUser } from "./lib/hydrate";
import { cleanText, fail, LIMITS, USERNAME_PATTERN } from "./lib/validation";

/**
 * Idempotent: creates the Convex user for the signed-in Clerk identity on first call,
 * returns the existing one afterwards. The client calls it right after sign-in.
 */
// Clerk's default Convex token has no profile claims, so the client also sends the
// signed-in user's own Clerk profile. It only seeds fields the user can edit anyway.
const FALLBACK_USERNAME = /^picgrammer\d*$/;

export const ensureUser = mutation({
  args: {
    name: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    usernameHint: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("UNAUTHENTICATED", "Sign in to continue.");

    const name = (
      identity.name ||
      [identity.givenName, identity.familyName].filter(Boolean).join(" ") ||
      args.name ||
      ""
    )
      .trim()
      .slice(0, LIMITS.nameMax);
    const imageUrl = identity.pictureUrl ?? (args.imageUrl?.startsWith("https://") ? args.imageUrl : undefined);
    const hint = identity.nickname || identity.email?.split("@")[0] || args.usernameHint || name;

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (existing) {
      // Fill in anything the first sync couldn't, without overwriting the user's edits.
      const patch: { name?: string; externalImageUrl?: string; username?: string } = {};
      if (!existing.name && name) patch.name = name;
      if (!existing.externalImageUrl && imageUrl) patch.externalImageUrl = imageUrl;
      if (FALLBACK_USERNAME.test(existing.username) && hint) patch.username = await uniqueUsername(ctx, hint);
      if (Object.keys(patch).length > 0) await ctx.db.patch("users", existing._id, patch);
      return existing._id;
    }

    const seed = hint || "picgrammer";

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      username: await uniqueUsername(ctx, seed),
      name,
      bio: "",
      externalImageUrl: imageUrl,
      followerCount: 0,
      followingCount: 0,
      postCount: 0,
    });
  },
});

async function uniqueUsername(ctx: MutationCtx, seed: string): Promise<string> {
  let base = seed
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, LIMITS.usernameMax - 5);
  if (base.length < LIMITS.usernameMin) base = `user${base}`;

  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = attempt === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    const taken = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", candidate))
      .unique();
    if (!taken) return candidate;
  }
  fail("USERNAME_TAKEN", "Couldn't pick a username. Try again.");
}

/** The signed-in user's own profile, or null for guests / before ensureUser has run. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    return {
      _id: viewer._id,
      username: viewer.username,
      name: viewer.name,
      bio: viewer.bio,
      website: viewer.website ?? "",
      location: viewer.location ?? "",
      avatarUrl: await avatarUrl(ctx, viewer),
      followerCount: viewer.followerCount,
      followingCount: viewer.followingCount,
      postCount: viewer.postCount,
    };
  },
});

export const getByUsername = query({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const viewer = await getViewer(ctx);
    const user = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", username.toLowerCase()))
      .unique();
    if (!user) return null;

    const isFollowing =
      viewer && viewer._id !== user._id
        ? (await ctx.db
            .query("follows")
            .withIndex("by_pair", (q) => q.eq("followerId", viewer._id).eq("followingId", user._id))
            .unique()) !== null
        : false;

    return {
      ...(await toPublicUser(ctx, user)),
      bio: user.bio,
      website: user.website ?? "",
      location: user.location ?? "",
      followerCount: user.followerCount,
      followingCount: user.followingCount,
      postCount: user.postCount,
      isMe: viewer?._id === user._id,
      isFollowing,
    };
  },
});

/** Prefix search on usernames, at most 20 results. */
export const search = query({
  args: { query: v.string() },
  handler: async (ctx, args) => {
    const prefix = args.query.trim().toLowerCase().replace(/^@/, "");
    if (!prefix) return [];
    const users = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.gte("username", prefix).lt("username", `${prefix}\uffff`))
      .take(20);
    return await Promise.all(users.map((user) => toPublicUser(ctx, user)));
  },
});

export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    username: v.optional(v.string()),
    bio: v.optional(v.string()),
    website: v.optional(v.string()),
    location: v.optional(v.string()),
    avatarStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const patch: Partial<{
      name: string;
      username: string;
      bio: string;
      website: string | undefined;
      location: string | undefined;
      avatarStorageId: typeof args.avatarStorageId;
    }> = {};

    if (args.name !== undefined) {
      const name = cleanText(args.name, LIMITS.nameMax, "Name");
      if (!name) fail("INVALID_ARGUMENT", "Name can't be empty.");
      patch.name = name;
    }
    if (args.bio !== undefined) patch.bio = cleanText(args.bio, LIMITS.bioMax, "Bio");
    // Empty clears the field.
    if (args.website !== undefined) patch.website = cleanWebsite(args.website) || undefined;
    if (args.location !== undefined) patch.location = cleanText(args.location, LIMITS.locationMax, "Location") || undefined;
    if (args.username !== undefined) {
      const username = args.username.trim().toLowerCase();
      if (!USERNAME_PATTERN.test(username)) {
        fail("INVALID_ARGUMENT", "Usernames use 3–30 lowercase letters, numbers, dots or underscores.");
      }
      if (username !== viewer.username) {
        const taken = await ctx.db
          .query("users")
          .withIndex("by_username", (q) => q.eq("username", username))
          .unique();
        if (taken) fail("USERNAME_TAKEN", "That username is taken.");
        patch.username = username;
      }
    }
    if (args.avatarStorageId !== undefined) {
      const file = await ctx.db.system.get("_storage", args.avatarStorageId);
      if (!file?.contentType?.startsWith("image/") || file.size > LIMITS.imageBytesMax) {
        fail("INVALID_ARGUMENT", "Profile photos must be images under 10 MB.");
      }
      if (viewer.avatarStorageId) await ctx.storage.delete(viewer.avatarStorageId);
      patch.avatarStorageId = args.avatarStorageId;
    }

    await ctx.db.patch("users", viewer._id, patch);
  },
});

/** A web address shown on the profile: http(s) only, "https://" added when no scheme is given. */
function cleanWebsite(value: string): string {
  const text = cleanText(value, LIMITS.websiteMax, "Website");
  if (!text) return "";
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    fail("INVALID_ARGUMENT", "Enter a valid website, like example.com.");
  }
  if (!url.hostname.includes(".")) fail("INVALID_ARGUMENT", "Enter a valid website, like example.com.");
  return withScheme;
}
