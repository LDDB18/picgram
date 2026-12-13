import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { getViewer, requireUser } from "./lib/auth";
import { toPublicUser } from "./lib/hydrate";
import { cleanText, fail, LIMITS } from "./lib/validation";
import { messageImageValidator } from "./schema";

/** Conversations store their two members as a sorted pair, so each pair has one row. */
function sortedPair(a: Id<"users">, b: Id<"users">): [Id<"users">, Id<"users">] {
  return a < b ? [a, b] : [b, a];
}

async function isBlockedEitherWay(ctx: QueryCtx, a: Id<"users">, b: Id<"users">) {
  const [one, two] = await Promise.all([
    ctx.db
      .query("blocks")
      .withIndex("by_pair", (q) => q.eq("blockerId", a).eq("blockedId", b))
      .unique(),
    ctx.db
      .query("blocks")
      .withIndex("by_pair", (q) => q.eq("blockerId", b).eq("blockedId", a))
      .unique(),
  ]);
  return one !== null || two !== null;
}

/** The conversation seen from one member's side. */
function sideOf(conversation: Doc<"conversations">, userId: Id<"users">) {
  const isA = conversation.userA === userId;
  return {
    otherId: isA ? conversation.userB : conversation.userA,
    myLastReadAt: isA ? conversation.lastReadAtA : conversation.lastReadAtB,
    otherLastReadAt: isA ? conversation.lastReadAtB : conversation.lastReadAtA,
    readField: isA ? ("lastReadAtA" as const) : ("lastReadAtB" as const),
  };
}

function isUnread(conversation: Doc<"conversations">, userId: Id<"users">) {
  return (
    conversation.lastMessageAt > sideOf(conversation, userId).myLastReadAt &&
    conversation.lastSenderId !== userId
  );
}

/** Conversation the viewer belongs to, or null. Never reveals other people's conversations. */
async function memberConversation(ctx: QueryCtx, conversationId: Id<"conversations">, userId: Id<"users">) {
  const conversation = await ctx.db.get("conversations", conversationId);
  if (!conversation) return null;
  if (conversation.userA !== userId && conversation.userB !== userId) return null;
  return conversation;
}

/** The viewer's conversations that have at least one message, newest first. */
async function recentConversations(ctx: QueryCtx, userId: Id<"users">) {
  const [asA, asB] = await Promise.all([
    ctx.db
      .query("conversations")
      .withIndex("by_userA_time", (q) => q.eq("userA", userId).gt("lastMessageAt", 0))
      .order("desc")
      .take(LIMITS.conversationsMax),
    ctx.db
      .query("conversations")
      .withIndex("by_userB_time", (q) => q.eq("userB", userId).gt("lastMessageAt", 0))
      .order("desc")
      .take(LIMITS.conversationsMax),
  ]);
  return [...asA, ...asB]
    .sort((a, b) => b.lastMessageAt - a.lastMessageAt)
    .slice(0, LIMITS.conversationsMax);
}

/** Finds or creates the conversation with another user, for opening a chat. */
export const open = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const viewer = await requireUser(ctx);
    if (userId === viewer._id) fail("INVALID_ARGUMENT", "You can't message yourself.");
    if (!(await ctx.db.get("users", userId))) fail("NOT_FOUND", "This account no longer exists.");
    if (await isBlockedEitherWay(ctx, viewer._id, userId)) {
      fail("FORBIDDEN", "You can't message this account.");
    }

    const [userA, userB] = sortedPair(viewer._id, userId);
    const existing = await ctx.db
      .query("conversations")
      .withIndex("by_pair", (q) => q.eq("userA", userA).eq("userB", userB))
      .unique();
    if (existing) return existing._id;

    // lastMessageAt 0 keeps empty conversations out of the inbox until someone writes.
    return await ctx.db.insert("conversations", {
      userA,
      userB,
      lastMessageAt: 0,
      lastMessagePreview: "",
      lastReadAtA: 0,
      lastReadAtB: 0,
    });
  },
});

/** Inbox rows. */
export const inbox = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return [];
    const conversations = await recentConversations(ctx, viewer._id);
    const rows = await Promise.all(
      conversations.map(async (conversation) => {
        const other = await ctx.db.get("users", sideOf(conversation, viewer._id).otherId);
        if (!other) return null;
        return {
          _id: conversation._id,
          other: await toPublicUser(ctx, other),
          lastMessageAt: conversation.lastMessageAt,
          preview: conversation.lastMessagePreview,
          fromMe: conversation.lastSenderId === viewer._id,
          unread: isUnread(conversation, viewer._id),
        };
      }),
    );
    return rows.filter((row) => row !== null);
  },
});

/** Number of conversations with unread messages, for the tab badge. */
export const unreadCount = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return 0;
    const conversations = await recentConversations(ctx, viewer._id);
    return conversations.filter((conversation) => isUnread(conversation, viewer._id)).length;
  },
});

/** Chat header data. Null if the conversation doesn't exist or isn't the viewer's. */
export const get = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const conversation = await memberConversation(ctx, conversationId, viewer._id);
    if (!conversation) return null;
    const side = sideOf(conversation, viewer._id);
    const other = await ctx.db.get("users", side.otherId);
    if (!other) return null;
    return {
      _id: conversation._id,
      other: await toPublicUser(ctx, other),
      otherLastReadAt: side.otherLastReadAt,
    };
  },
});

/** Messages, newest first (the chat list is inverted). */
export const list = query({
  args: { conversationId: v.id("conversations"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { conversationId, paginationOpts }) => {
    const viewer = await requireUser(ctx);
    if (!(await memberConversation(ctx, conversationId, viewer._id))) {
      fail("NOT_FOUND", "Conversation not found.");
    }
    const result = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .order("desc")
      .paginate(paginationOpts);

    const page = await Promise.all(
      result.page.map(async (message) => ({
        _id: message._id,
        sentAt: message.createdAt ?? message._creationTime,
        text: message.text,
        mine: message.senderId === viewer._id,
        images: await Promise.all(
          (message.images ?? []).map(async (image) => ({
            url: await ctx.storage.getUrl(image.storageId),
            width: image.width,
            height: image.height,
          })),
        ),
      })),
    );
    return { ...result, page };
  },
});

async function checkImages(ctx: MutationCtx, images: { storageId: Id<"_storage"> }[]) {
  if (images.length > LIMITS.messageImagesMax) {
    fail("INVALID_ARGUMENT", `You can send up to ${LIMITS.messageImagesMax} photos at once.`);
  }
  for (const image of images) {
    const file = await ctx.db.system.get("_storage", image.storageId);
    if (!file) fail("INVALID_ARGUMENT", "An uploaded photo is missing. Try again.");
    if (!(file.contentType ?? "").startsWith("image/")) fail("INVALID_ARGUMENT", "Only photos can be sent.");
    if (file.size > LIMITS.imageBytesMax) fail("INVALID_ARGUMENT", "Photos must be under 10 MB.");
  }
}

function previewFor(text: string, imageCount: number) {
  if (text) return text.length > 120 ? `${text.slice(0, 117)}…` : text;
  return imageCount > 1 ? `📷 ${imageCount} photos` : "📷 Photo";
}

export const send = mutation({
  args: {
    conversationId: v.id("conversations"),
    text: v.string(),
    images: v.optional(v.array(messageImageValidator)),
  },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const conversation = await memberConversation(ctx, args.conversationId, viewer._id);
    if (!conversation) fail("NOT_FOUND", "Conversation not found.");
    const side = sideOf(conversation, viewer._id);
    if (await isBlockedEitherWay(ctx, viewer._id, side.otherId)) {
      fail("FORBIDDEN", "You can't message this account.");
    }

    const text = cleanText(args.text, LIMITS.messageMax, "Message");
    const images = args.images ?? [];
    if (!text && images.length === 0) fail("INVALID_ARGUMENT", "Write a message or add a photo.");
    await checkImages(ctx, images);

    const messageId = await ctx.db.insert("messages", {
      conversationId: conversation._id,
      senderId: viewer._id,
      text,
      images: images.length > 0 ? images : undefined,
    });
    const sentAt = (await ctx.db.get("messages", messageId))!._creationTime;

    // Sending also means the sender has read everything before it.
    await ctx.db.patch("conversations", conversation._id, {
      lastMessageAt: sentAt,
      lastMessagePreview: previewFor(text, images.length),
      lastSenderId: viewer._id,
      [side.readField]: sentAt,
    });
    return messageId;
  },
});

export const markRead = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const viewer = await requireUser(ctx);
    const conversation = await memberConversation(ctx, conversationId, viewer._id);
    if (!conversation) return;
    const side = sideOf(conversation, viewer._id);
    // Skip the write when nothing is new, so opening a chat doesn't churn the inbox.
    if (side.myLastReadAt >= conversation.lastMessageAt) return;
    // Record when it was read, which the sender sees as "Seen · 10:41".
    await ctx.db.patch("conversations", conversation._id, {
      [side.readField]: Math.max(Date.now(), conversation.lastMessageAt),
    });
  },
});
