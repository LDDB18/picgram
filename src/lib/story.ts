import type { Infer } from "convex/values";

import type { storyOverlayValidator } from "@convex/schema";

export type StoryOverlay = Infer<typeof storyOverlayValidator>;
export type TextStyleKey = "classic" | "script" | "bold";

/** Stories are framed 2:3. Overlays are laid out for a frame this wide, then scaled to fit. */
export const STORY_ASPECT = 3 / 2;
export const STORY_BASE_WIDTH = 380;
export const IMAGE_STORY_MS = 5_000;

export const filters = [
  { key: "none", label: "Normal", css: undefined },
  { key: "warm", label: "Warm", css: "sepia(0.3) saturate(1.25)" },
  { key: "cool", label: "Cool", css: "hue-rotate(-14deg) saturate(1.1)" },
  { key: "vivid", label: "Vivid", css: "saturate(1.55) contrast(1.08)" },
  { key: "mono", label: "Mono", css: "grayscale(1) contrast(1.05)" },
  { key: "fade", label: "Fade", css: "contrast(0.82) brightness(1.08) saturate(0.85)" },
] as const;

export type FilterKey = (typeof filters)[number]["key"];

export function filterCss(key: string): string | undefined {
  return filters.find((filter) => filter.key === key)?.css;
}

export const textStyles: { key: TextStyleKey; label: string }[] = [
  { key: "classic", label: "Classic" },
  { key: "script", label: "Script" },
  { key: "bold", label: "Bold" },
];

export const textColors = ["#FFFFFF", "#0A102D", "#7C3AED", "#EC4899", "#F97316", "#FACC15", "#22C55E", "#3B82F6"];

/** Drawn stickers use an icon; the rest are emoji. */
export const stickers: { key: string; label: string; icon?: "doodle-heart" | "sparkles"; emoji?: string }[] = [
  { key: "heart", label: "Heart doodle", icon: "doodle-heart" },
  { key: "sparkle", label: "Sparkles", icon: "sparkles" },
  { key: "sun", label: "Sunset", emoji: "🌅" },
  { key: "love", label: "Heart eyes", emoji: "😍" },
  { key: "fire", label: "Fire", emoji: "🔥" },
  { key: "stars", label: "Stars", emoji: "✨" },
  { key: "camera", label: "Camera", emoji: "📸" },
  { key: "plane", label: "Plane", emoji: "✈️" },
  { key: "wave", label: "Wave", emoji: "🌊" },
  { key: "laugh", label: "Laughing", emoji: "😂" },
  { key: "party", label: "Party", emoji: "🥳" },
  { key: "red-heart", label: "Red heart", emoji: "❤️" },
];

export function newOverlayId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
