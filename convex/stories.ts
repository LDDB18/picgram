import { v, type Infer } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { getViewer, requireUser } from "./lib/auth";
import { toPublicUser } from "./lib/hydrate";
import { assertValidMedia } from "./lib/media";
import { cleanText, fail, LIMITS } from "./lib/validation";
import { storySlideValidator } from "./schema";

type Slide = Infer<typeof storySlideValidator>;

const FILTERS = new Set(["none", "warm", "cool", "vivid", "mono", "fade"]);

async function assertValidSlides(ctx: MutationCtx, slides: Slide[]): Promise<Slide[]> {
  if (slides.length < 1 || slides.length > LIMITS.storySlidesMax) {
    fail("INVALID_ARGUMENT", `A story needs between 1 and ${LIMITS.storySlidesMax} photos or videos.`);
  }
  const clean: Slide[] = [];
  for (const slide of slides) {
    await assertValidMedia(ctx, slide.media);
    if (!FILTERS.has(slide.filter)) fail("INVALID_ARGUMENT", "Unknown filter.");
    if (slide.overlays.length > LIMITS.storyOverlaysMax) fail("INVALID_ARGUMENT", "Too many stickers on one slide.");
    clean.push({
      ...slide,
      overlays: slide.overlays.map((overlay) => ({
        ...overlay,
        text: cleanText(overlay.text, LIMITS.storyTextMax, "Story text"),
        x: Math.min(Math.max(overlay.x, 0), 1),
        y: Math.min(Math.max(overlay.y, 0), 1),
        scale: Math.min(Math.max(overlay.scale, 0.3), 5),
      })),
    });
  }
  return clean;
}

async function activeStories(ctx: QueryCtx, authorId: Id<"users">, now: number) {
  return await ctx.db
    .query("stories")
    .withIndex("by_author_expires", (q) => q.eq("authorId", authorId).gt("expiresAt", now))
    .collect();
}

async function hasViewed(ctx: QueryCtx, storyId: Id<"stories">, viewerId: Id<"users">) {
  const view = await ctx.db
    .query("storyViews")
    .withIndex("by_story_viewer", (q) => q.eq("storyId", storyId).eq("viewerId", viewerId))
    .unique();
  return view !== null;
}

async function slideUrls(ctx: QueryCtx, slide: Pick<Doc<"stories">, "media">) {
  return {
    url: await ctx.storage.getUrl(slide.media.storageId),
    thumbUrl: slide.media.thumbStorageId ? await ctx.storage.getUrl(slide.media.thumbStorageId) : null,
  };
}

/** Publishes every slide as its own story, live for 24 hours, and clears the saved draft. */
export const publish = mutation({
  args: { slides: v.array(storySlideValidator) },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const slides = await assertValidSlides(ctx, args.slides);
    const expiresAt = Date.now() + LIMITS.storyLifetimeMs;
    for (const slide of slides) {
      await ctx.db.insert("stories", { authorId: viewer._id, ...slide, expiresAt, viewCount: 0 });
    }

    // Files the draft used that the published story doesn't are no longer needed.
    const draft = await ctx.db
      .query("storyDrafts")
      .withIndex("by_author", (q) => q.eq("authorId", viewer._id))
      .unique();
    if (draft) {
      await deleteUnusedDraftFiles(ctx, draft.slides, slides);
      await ctx.db.delete("storyDrafts", draft._id);
    }
  },
});

/** Replaces the user's draft. */
export const saveDraft = mutation({
  args: { slides: v.array(storySlideValidator) },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const slides = await assertValidSlides(ctx, args.slides);
    const draft = await ctx.db
      .query("storyDrafts")
      .withIndex("by_author", (q) => q.eq("authorId", viewer._id))
      .unique();
    if (draft) {
      await deleteUnusedDraftFiles(ctx, draft.slides, slides);
      await ctx.db.replace("storyDrafts", draft._id, { authorId: viewer._id, slides });
    } else {
      await ctx.db.insert("storyDrafts", { authorId: viewer._id, slides });
    }
  },
});

export const discardDraft = mutation({
  args: {},
  handler: async (ctx) => {
    const viewer = await requireUser(ctx);
    const draft = await ctx.db
      .query("storyDrafts")
      .withIndex("by_author", (q) => q.eq("authorId", viewer._id))
      .unique();
    if (!draft) return;
    await deleteUnusedDraftFiles(ctx, draft.slides, []);
    await ctx.db.delete("storyDrafts", draft._id);
  },
});

async function deleteUnusedDraftFiles(ctx: MutationCtx, oldSlides: Slide[], keptSlides: Slide[]) {
  const kept = new Set<string>();
  for (const slide of keptSlides) {
    kept.add(slide.media.storageId);
    if (slide.media.thumbStorageId) kept.add(slide.media.thumbStorageId);
  }
  for (const slide of oldSlides) {
    for (const id of [slide.media.storageId, slide.media.thumbStorageId]) {
      if (id && !kept.has(id)) await ctx.storage.delete(id);
    }
  }
}

/** The signed-in user's draft with playable URLs, or null. */
export const myDraft = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const draft = await ctx.db
      .query("storyDrafts")
      .withIndex("by_author", (q) => q.eq("authorId", viewer._id))
      .unique();
    if (!draft) return null;
    return {
      slides: await Promise.all(draft.slides.map(async (slide) => ({ ...slide, ...(await slideUrls(ctx, slide)) }))),
    };
  },
});

/**
 * The stories row: the viewer first, then followed accounts with live stories,
 * unseen ones before seen ones, newest first.
 */
export const tray = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const now = Date.now();

    const follows = await ctx.db
      .query("follows")
      .withIndex("by_follower", (q) => q.eq("followerId", viewer._id))
      .take(LIMITS.storyTrayMax);

    const entries = [];
    for (const authorId of [viewer._id, ...follows.map((follow) => follow.followingId)]) {
      const stories = await activeStories(ctx, authorId, now);
      if (authorId !== viewer._id && stories.length === 0) continue;
      const author = authorId === viewer._id ? viewer : await ctx.db.get("users", authorId);
      if (!author) continue;

      let seen = true;
      for (const story of stories) {
        if (!(await hasViewed(ctx, story._id, viewer._id))) {
          seen = false;
          break;
        }
      }
      entries.push({
        author: await toPublicUser(ctx, author),
        isMine: authorId === viewer._id,
        storyCount: stories.length,
        seen: authorId === viewer._id ? true : seen,
        latestAt: stories.at(-1)?._creationTime ?? 0,
      });
    }

    const [mine, ...others] = entries;
    others.sort((a, b) => Number(a.seen) - Number(b.seen) || b.latestAt - a.latestAt);
    return [mine, ...others];
  },
});

/** One author's live stories, oldest first, with the viewer's seen state. */
export const byAuthor = query({
  args: { authorId: v.id("users") },
  handler: async (ctx, args) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const author = await ctx.db.get("users", args.authorId);
    if (!author) return null;
    const isMine = author._id === viewer._id;
    if (!isMine) {
      const follow = await ctx.db
        .query("follows")
        .withIndex("by_pair", (q) => q.eq("followerId", viewer._id).eq("followingId", author._id))
        .unique();
      if (!follow) return null;
    }

    const stories = await activeStories(ctx, author._id, Date.now());
    return {
      author: await toPublicUser(ctx, author),
      isMine,
      stories: await Promise.all(
        stories.map(async (story) => ({
          _id: story._id,
          createdAt: story._creationTime,
          kind: story.media.kind,
          width: story.media.width,
          height: story.media.height,
          durationMs: story.media.durationMs,
          overlays: story.overlays,
          filter: story.filter,
          seen: isMine || (await hasViewed(ctx, story._id, viewer._id)),
          // Only the author sees how many people viewed it.
          viewCount: isMine ? story.viewCount : null,
          ...(await slideUrls(ctx, story)),
        })),
      ),
    };
  },
});

export const markViewed = mutation({
  args: { storyId: v.id("stories") },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const story = await ctx.db.get("stories", args.storyId);
    if (!story || story.authorId === viewer._id) return;
    if (await hasViewed(ctx, story._id, viewer._id)) return;
    await ctx.db.insert("storyViews", { storyId: story._id, viewerId: viewer._id });
    await ctx.db.patch("stories", story._id, { viewCount: story.viewCount + 1 });
  },
});

export const remove = mutation({
  args: { storyId: v.id("stories") },
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const story = await ctx.db.get("stories", args.storyId);
    if (!story) return;
    if (story.authorId !== viewer._id) fail("FORBIDDEN", "Only the author can delete this story.");
    await deleteStory(ctx, story);
  },
});

async function deleteStory(ctx: MutationCtx, story: Doc<"stories">) {
  const views = await ctx.db
    .query("storyViews")
    .withIndex("by_story", (q) => q.eq("storyId", story._id))
    .take(LIMITS.batchSize);
  for (const view of views) await ctx.db.delete("storyViews", view._id);
  if (views.length === LIMITS.batchSize) return false;

  await ctx.storage.delete(story.media.storageId);
  if (story.media.thumbStorageId) await ctx.storage.delete(story.media.thumbStorageId);
  await ctx.db.delete("stories", story._id);
  return true;
}

/** Hourly cron: deletes expired stories, their views and files, in batches. */
export const sweepExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const expired = await ctx.db
      .query("stories")
      .withIndex("by_expires", (q) => q.lte("expiresAt", Date.now()))
      .take(20);
    let more = expired.length === 20;
    for (const story of expired) {
      if (!(await deleteStory(ctx, story))) more = true;
    }
    if (more) await ctx.scheduler.runAfter(0, internal.stories.sweepExpired, {});
  },
});
